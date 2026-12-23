import os, sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.realpath(__file__)))
from avian import *

"""Load the published master in memory. Only the two local test renders are written."""
args=sys.argv[sys.argv.index('--')+1:]
label=args[0]
bpy.ops.wm.open_mainfile(filepath=rc.ROOT+'/master/master.blend',load_ui=False)
s=bpy.context.scene
def rig_of(collection):return next(o for o in collection.all_objects if o.type=='ARMATURE')
file=os.path.join(OUT,'.bird.new.blend' if 'stage' in args else 'bird.blend')
pairs=[]
for letter in 'AB':
    name='BIRD_'+letter
    old=bpy.data.collections[name]
    oldrig=rig_of(old)
    col=rc.append_collection(file,name)
    rig=rig_of(col)
    col.hide_render=True
    # Keep the animator's live rig, individual crest offsets, extended ruffle range
    # and eye-clearance mask. Only the staged mesh data is changed in this test.
    for ob in old.objects:
        if ob.type!='MESH':continue
        fresh=next(o for o in col.objects if o.name.startswith(ob.name+'.'))
        assert [g.name for g in ob.vertex_groups]==[g.name for g in fresh.vertex_groups],ob.name
        oldmesh=ob.data
        if 'contours' in ob.name or ob.name.endswith('_body'):
            src=fresh.data.shape_keys.key_blocks;target=oldmesh.shape_keys.key_blocks
            assert len(src[0].data)==len(target[0].data),ob.name
            def coords(k):
                a=np.empty(3*len(k.data),np.float32);k.data.foreach_get('co',a);return a
            diff=coords(src[0])-coords(target[0])
            for key in target:key.data.foreach_set('co',coords(key)+diff)
            oldmesh.vertices.foreach_set('co',coords(src[0]))
            colors=np.empty(len(oldmesh.vertices)*4,np.float32)
            fresh.data.color_attributes['pigment'].data.foreach_get('color',colors)
            oldmesh.color_attributes['pigment'].data.foreach_set('color',colors)
            oldmesh.update()
        else:
            ob.data=fresh.data
            if ob.data.shape_keys:
                for fc in ob.data.shape_keys.animation_data.drivers:
                    for var in fc.driver.variables:var.targets[0].id=oldrig
    pairs.append((oldrig,rig))
    print('REPLACEMENT',oldrig.name,rig.name,len(col.objects),rc.tris(old))
# Apply Seat 05's haze only to newly added surfaces. Old lights, world and grading stay intact.
g=bpy.data.node_groups.get('S5_haze')
if g:
    for mat in bpy.data.materials:
        if not mat.name.startswith('S9_') or not mat.node_tree:continue
        nt=mat.node_tree
        if nt.nodes.get('S5_haze'):continue
        out=next((o for o in nt.nodes if o.type=='OUTPUT_MATERIAL'),None)
        if not out or not out.inputs[0].links:continue
        src=out.inputs[0].links[0].from_socket
        h=nt.nodes.new('ShaderNodeGroup');h.node_tree=g;h.name='S5_haze'
        nt.links.new(src,h.inputs[0]);nt.links.new(h.outputs[0],out.inputs[0])
        mat.cycles.emission_sampling='NONE'
assert s.camera.name=='CAM_main'
if 'dry' not in args:
    film_setup(s)
    s.render.resolution_percentage=100
    s.render.use_border=True;s.render.use_crop_to_border=True
    s.render.border_min_x=.034;s.render.border_max_x=.937
    s.render.border_min_y=.174;s.render.border_max_y=.79
    print('Render engine',s.render.engine,s.cycles.device,s.cycles.denoiser)
for fr in ([int(x) for x in args[1:] if x.isdigit()] or [600,690]):
    s.frame_set(fr);bpy.context.view_layer.update()
    for rig,_ in pairs:
        root=rig.pose.bones['root']
        print('POSE OK',fr,rig.name,[(prop,round(root[prop],3)) for prop in ('beak','crest','blink','fluff','fold.R')])
    # No long edges after the animator's removal of hidden strands.
    ob=bpy.data.objects['NEST'];data=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    v=np.empty(len(data.vertices)*3,np.float32);data.vertices.foreach_get('co',v);v=v.reshape(-1,3)
    ed=np.empty(len(data.edges)*2,np.int32);data.edges.foreach_get('vertices',ed)
    assert np.linalg.norm(v[ed[::2]]-v[ed[1::2]],axis=1).max()<.04,'stale master nest'

    if 'dry' not in args:rc.render_still(s,os.path.join(TEST,label+'_'+str(fr)+'.png'))
