"""Only read master_C2. Write two local render borders, never the scene."""
import os,sys,time,ctypes
from pathlib import Path
if sys.platform=='win32':
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path[:0]=[str(here),str(here.parent/'common')]
import bpy, refuge_common as rc
args=sys.argv[sys.argv.index('--')+1:]
label=args[0]
start=time.monotonic()
bpy.ops.wm.open_mainfile(filepath=str(here.parent/'master/master_C2.blend'),load_ui=False)
s=bpy.context.scene
r=s.render
print('S7 opened',r.resolution_x,r.resolution_y,s.camera.name,'after',time.monotonic()-start,flush=True)
if 'fresh' in args:
    sys.path.insert(0,str(here.parent/'seat09'))
    from avian import OUT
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
        for ob in list(old.objects):
            if ob.type=='MESH':bpy.data.objects.remove(ob,do_unlink=True)
        for ob in list(col.objects):
            if ob.type!='MESH':continue
            col.objects.unlink(ob);old.objects.link(ob)
            ob.name=ob.name.removesuffix('.001')
            ob.parent=oldrig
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
for mat in bpy.data.materials:
    if mat.name.startswith('S9_') and mat.node_tree:
        print(mat.name,[n.name for n in mat.node_tree.nodes if n.type=='GROUP' or n.name=='Jay markings'])
if not label.startswith('base'):
    import feather2
    with bpy.data.libraries.load(str(here/'out/feather2.blend'),link=False) as (src,dst):
        dst.node_groups=['S7_feather']
    g=dst.node_groups[0]
    for mat in list(bpy.data.materials):
        if mat.name.startswith('S9_') and mat.node_tree and (mat.node_tree.nodes.get('S7_feather') or 'short barbs' in mat.name):
            feather2.apply_feather(mat,group=g)
    feather2.apply_eyes()
    for o in bpy.data.objects:
        if o.name.endswith('_catchlight') and len(o.data.vertices)==168:
            for i in [42,126]:
                for v in o.data.vertices[i:i+42]: v.co=o.data.vertices[i-42].co
print('Source engine',r.engine,flush=True)
rc.use_gpu();r.engine='CYCLES';c=s.cycles;c.device='GPU';c.samples=24
r.use_persistent_data=True;r.use_compositing=False;r.use_sequencer=False
r.use_motion_blur=True;r.motion_blur_shutter=.42
c.use_adaptive_sampling=True;c.adaptive_threshold=.05;c.adaptive_min_samples=4
c.max_bounces=4;c.diffuse_bounces=1;c.glossy_bounces=2;c.transmission_bounces=4;c.transparent_max_bounces=4
c.use_denoising=True;c.denoiser='OPTIX';c.denoising_use_gpu=True;c.seed=42
c.caustics_reflective=False;c.caustics_refractive=False;c.sample_clamp_indirect=4.
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
r.resolution_percentage=100 if 'native' in args else 50
r.use_border=True;r.use_crop_to_border=True
r.border_min_x=.065;r.border_max_x=.94;r.border_min_y=.17;r.border_max_y=.82
r.image_settings.color_depth='8'
r.image_settings.color_mode='RGB'
if 'dry' in args: sys.exit(0)
for frame in [620,716]:
    t=time.monotonic()
    s.frame_set(frame)
    rc.render_still(s,str(here/'tests'/f'{label}_{frame}.png'))
    print('S7 cost',frame,time.monotonic()-t,'total',time.monotonic()-start,flush=True)
