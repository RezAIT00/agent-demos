"""Run inside the queued Blender process on tests/stress.blend."""
import os, sys, ctypes, time
if sys.platform == "win32":
    k = ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode = True
import bpy, json
from pathlib import Path
here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'common'))
import refuge_common as rc
t0=time.perf_counter()
engine,ns,tag,*frames=sys.argv[sys.argv.index('--')+1:]
ns=int(ns)
s=bpy.context.scene
if engine in ('cam','sprays','probe'):
    sys.path.insert(0,str(here))
    from bench_sprays import use_camera
    use_camera(s,rc,here,engine!='cam')
    if engine=='probe':
        print('S10 checked no render')
s.render.engine='BLENDER_EEVEE' if engine.startswith('eevee') else 'CYCLES'
s.render.use_motion_blur = engine!='wire'
s.render.use_persistent_data=True
s.render.resolution_percentage=100
s.render.resolution_x=1920
s.render.resolution_y=1080
s.render.image_settings.compression=12
if engine=='probe':
    pass
elif s.render.engine=='CYCLES':
    rc.preview_setup(s,ns,100)
    c=s.cycles
    c.denoising_use_gpu=True
    c.use_animated_seed=False
    c.seed=42
    c.use_light_tree=True
    c.max_bounces=4
    c.diffuse_bounces=1
    c.glossy_bounces=2
    c.transmission_bounces=4
    c.transparent_max_bounces=4
    c.adaptive_min_samples=4
    c.adaptive_threshold=.05
    c.use_denoising=True
    c.use_adaptive_sampling=True
    if engine=='fast':
        c.max_bounces=3
        c.glossy_bounces=1
        c.transmission_bounces=3
        c.adaptive_threshold=.08
        c.adaptive_min_samples=3
    if engine=='wire':
        s.camera.data.dof.use_dof=False
        c.max_bounces=0
        c.use_denoising=False
        c.use_adaptive_sampling=False
        c.use_light_tree=False
        s.world.node_tree.nodes.get('Background').inputs[0].default_value=(.007,.01,.018,1)
        mat=bpy.data.materials.new("S10_wiretest")
        mat.use_nodes=True
        nt=mat.node_tree
        nt.nodes.clear()
        out=nt.nodes.new('ShaderNodeOutputMaterial')
        em=nt.nodes.new('ShaderNodeEmission')
        wire=nt.nodes.new('ShaderNodeWireframe')
        wire.use_pixel_size=True
        wire.inputs[0].default_value=.8
        mix=nt.nodes.new('ShaderNodeMixRGB')
        mix.inputs[1].default_value=(.013,.02,.032,1)
        mix.inputs[2].default_value=(.23,.36,.5,1)
        nt.links.new(wire.outputs[0],mix.inputs[0])
        nt.links.new(mix.outputs[0],em.inputs[0])
        nt.links.new(em.outputs[0],out.inputs[0])
        bpy.context.view_layer.material_override=mat
    prefs=bpy.context.preferences.addons['cycles'].preferences
    devices=[d.name+" "+d.type for d in prefs.devices if d.use]
    assert devices and all(i.endswith("OPTIX") for i in devices),devices
    print("S10 CYCLES",devices,c.device,"denoise",c.use_denoising,c.denoiser,c.denoising_use_gpu,"threshold",c.adaptive_threshold,flush=True)
else:
    e=s.eevee
    e.taa_render_samples=ns
    e.use_raytracing=(engine=='eevee')
    e.use_fast_gi=False
    e.use_shadows=True
    e.use_bokeh_jittered=False
    e.shadow_pool_size='256'
    e.motion_blur_steps=1
    print("S10 EEVEE",e.taa_render_samples,"rays",e.use_raytracing,"shadows",e.use_shadows,"DOF",s.camera.data.dof.use_dof,flush=True)
s.view_settings.look="AgX - Medium High Contrast"
print("S10 setup",str(bpy.app.version_string),s['stress_tris'],s['stress_instances'],s.render.use_motion_blur,s.render.use_persistent_data,"seconds",time.perf_counter()-t0,flush=True)
for frame in frames:
    f=int(frame)
    path=here/'tests'/('%s_%04d.png'%(tag,f))
    tmp=path.with_suffix('.partial.png')
    ta=time.perf_counter()
    s.frame_set(f)
    tb=time.perf_counter()
    s.render.filepath=str(tmp)
    bpy.ops.render.render(write_still=True)
    os.replace(tmp,path)
    tc=time.perf_counter()
    print('S10 FRAME',json.dumps(dict(engine=engine,samples=ns,frame=f,tag=tag,start=ta,finish=tc,update=tb-ta,total=tc-ta,size=path.stat().st_size)),flush=True)
print("S10 all done",time.perf_counter()-t0,flush=True)
