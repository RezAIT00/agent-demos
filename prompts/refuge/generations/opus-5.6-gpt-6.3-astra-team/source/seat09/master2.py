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
bpy.ops.wm.open_mainfile(filepath=rc.ROOT+'/master/master_C2.blend',load_ui=False)
s=bpy.context.scene
def rig_of(collection):return next(o for o in collection.all_objects if o.type=='ARMATURE')
file=os.path.join(OUT,'.bird2.new.blend' if 'stage' in args else 'bird2.blend')
pairs=[]
for letter in 'AB':
    name='BIRD_'+letter
    old=bpy.data.collections[name]
    oldrig=rig_of(old)
    col=rc.append_collection(file,name)
    rig=rig_of(col)
    col.hide_render=True
    saved={ob.name:[coll for coll in ob.users_collection if coll.name.startswith('S5_')] for ob in old.objects}
    for ob in list(old.objects):
        if ob.type=='MESH':bpy.data.objects.remove(ob,do_unlink=True)
    for ob in list(col.objects):
        if ob.type!='MESH':continue
        col.objects.unlink(ob);old.objects.link(ob)
        ob.name=ob.name.removesuffix('.001')
        ob.parent=oldrig
        for coll in saved.get(ob.name,saved[name+'_body']):coll.objects.link(ob)
        for mod in ob.modifiers:
            if mod.type=='ARMATURE':mod.object=oldrig
        if ob.data.shape_keys:
            sk=ob.data.shape_keys
            if 'Fluff' in sk.key_blocks:sk.key_blocks['Fluff'].slider_max=3.
            for fc in sk.animation_data.drivers:
                for var in fc.driver.variables:var.targets[0].id=oldrig
    pairs.append((oldrig,rig))
    print('REPLACEMENT',oldrig.name,rig.name,len(old.objects),rc.tris(old))

def clear_eyes():
    """feathers next to the eye do not fluff, so the ruffle never covers it. Works on the freshly loaded meshes only."""
    import numpy as np
    for w in "AB":
        ir = bpy.data.objects.get("BIRD_%s_iris" % w)
        if not ir: continue
        v = np.array([x.co[:] for x in ir.data.vertices]); eyes = [v[v[:, 1] > 0].mean(0), v[v[:, 1] < 0].mean(0)]
        for n in ("contours", "body", "fuzz"):
            o = bpy.data.objects.get("BIRD_%s_%s" % (w, n)); sk = o.data.shape_keys if o else None
            if not sk or "Fluff" not in sk.key_blocks: continue
            m = len(o.data.vertices); b = np.empty(3 * m, np.float32); sk.key_blocks[0].data.foreach_get("co", b); b = b.reshape(-1, 3); k = np.empty(3 * m, np.float32); sk.key_blocks["Fluff"].data.foreach_get("co", k); k = k.reshape(-1, 3)
            d = np.min([np.linalg.norm(b - e, axis=1) for e in eyes], axis=0); u = np.clip((d - .0055) / .0075, 0, 1); u = u * u * (3 - 2 * u)
            sk.key_blocks["Fluff"].data.foreach_set("co", (b + (k - b) * u[:, None]).astype(np.float32).ravel())



clear_eyes()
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
    import importlib.util, types
    spec=importlib.util.spec_from_file_location('refuge_render',rc.ROOT+'/seat10/render.py')
    renderer=importlib.util.module_from_spec(spec);spec.loader.exec_module(renderer)
    sys.path.insert(0,rc.ROOT+'/master')
    flags=types.SimpleNamespace(preview=False,threshold=.05,animated_seed=False,bloom=.105,compare_seeds=False)
    print('Before',s.world.name,s.render.engine,s.view_settings.view_transform,s.view_settings.look,s.view_settings.exposure)
    renderer.configure(s,flags,1920,1080)
    renderer.beauty_pass(s,flags)
    print('After',s.world.name,s.render.engine,s.view_settings.view_transform,s.view_settings.look,s.view_settings.exposure)
    s.render.resolution_percentage=100
    s.render.use_border=s.render.use_crop_to_border='full' not in args
    s.cycles.samples=32 if 'speed' in args else 48
    s.cycles.sample_clamp_indirect=4
    s.render.border_min_x=.02;s.render.border_max_x=.965
    s.render.border_min_y=.174;s.render.border_max_y=.79
    print('Render engine',s.render.engine,s.cycles.device,s.cycles.denoiser)
for fr in ([int(x) for x in args[1:] if x.isdigit()] or [620,716]):
    s.frame_set(fr);bpy.context.view_layer.update()
    print('Scene',fr,s.view_settings.exposure,s.cycles.samples,s.camera.name,s.camera.data.dof.focus_distance,s.render.use_compositing,flush=True)
    for rig,_ in pairs:
        root=rig.pose.bones['root']
        print('POSE OK',fr,rig.name,[(prop,round(root[prop],3)) for prop in ('beak','crest','blink','fluff','fold.R')])
    # No long edges after the animator's removal of hidden strands.
    ob=bpy.data.objects['NEST'];data=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    v=np.empty(len(data.vertices)*3,np.float32);data.vertices.foreach_get('co',v);v=v.reshape(-1,3)
    ed=np.empty(len(data.edges)*2,np.int32);data.edges.foreach_get('vertices',ed)
    assert np.linalg.norm(v[ed[::2]]-v[ed[1::2]],axis=1).max()<.04,'stale master nest'

    if 'dry' not in args:
        t0=time.perf_counter();rc.render_still(s,os.path.join(TEST,label+'_'+str(fr)+'.png'));print('Render time',time.perf_counter()-t0)
