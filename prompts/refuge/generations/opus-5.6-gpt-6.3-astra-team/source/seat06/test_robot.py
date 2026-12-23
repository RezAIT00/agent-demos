"""Queue this script for GPU test renders. E.g. -P test_robot.py -- --stage trial 181 face 380"""
import os,sys
if sys.platform=="win32":
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
import bpy,math
from pathlib import Path
from mathutils import Vector
HERE=Path(__file__).resolve().parent
base=HERE.parent
sys.path.insert(0,str(base/"common"))
import refuge_common as rc
scene=rc.reset("Robot tests")
argv=sys.argv[sys.argv.index("--")+1:]
mode=[v for v in argv if v.startswith("--")]
folder,*frames=[v for v in argv if v not in mode]
materials=base/"seat07/out/materials.blend"
study=base/"seat07/tests/candidate.blend"
if "--reflect" in mode and study.is_file() and (not materials.exists() or study.stat().st_mtime>materials.stat().st_mtime):
    materials=study
if materials.exists() and "--plain" not in mode:
    with bpy.data.libraries.load(str(materials),link=False) as (src,dst):
        dst.materials=[m for m in src.materials if m.startswith("M_")]
    rc.fix_duplicates()
    print("MATERIALS",str(materials))
file=HERE/"out"/("robot_work.blend" if "--work" in mode else "robot_next.blend" if "--stage" in mode else "robot.blend")
robot=rc.append_collection(str(file),"ROBOT")
cavity=base/"seat02/out/cavity.blend"
if cavity.exists() and "--plain" not in mode:
    rc.append_collection(str(cavity),"CAVITY")
    print("CAVITY",str(cavity))
    # For bedding tests use only the two visible ground surfaces from the terrain.
    if (base/"seat08/out/world.blend").is_file() and "--light" in mode:
        with bpy.data.libraries.load(str(base/"seat08/out/world.blend"),link=False) as (src,dst):
            dst.objects=[n for n in src.objects if n in ("GROUND_near","SOIL_heap")]
        for surf in dst.objects:scene.collection.objects.link(surf)
        rc.fix_duplicates()
    else:rc.standins(parts=("ground",))
else:
    rc.standins(parts=("ground","hoses"))
if "--beat" not in mode: rc.append_collection(str(base/"seat01/out/camera.blend"),"CAMERA")
rc.preview_setup(scene,32,50)
scene.cycles.seed=42
scene.cycles.adaptive_min_samples=4
scene.cycles.max_bounces=4
scene.cycles.diffuse_bounces=1
scene.cycles.glossy_bounces=2
scene.cycles.transparent_max_bounces=4
scene.cycles.use_light_tree=True
scene.render.use_motion_blur=True
scene.render.motion_blur_shutter=.42
if hasattr(scene.cycles,'denoising_use_gpu'):scene.cycles.denoising_use_gpu=True
print("RENDER DEVICE",scene.cycles.device,scene.cycles.denoiser)
scene.render.use_persistent_data=True
scene.view_settings.look="AgX - Medium High Contrast"
# Soft sky gaps for reflector highlights
def softbox(name,pos,target,size,power,color):
    ob=bpy.data.objects.new(name,bpy.data.lights.new(name,"AREA"))
    scene.collection.objects.link(ob)
    ob.location=pos;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat("-Z","Y").to_euler()
    ob.data.shape="RECTANGLE"
    ob.data.size=size[0]; ob.data.size_y=size[1]
    ob.data.energy=power;ob.data.color=color
    return ob
key=softbox("Sky opening",(.8,-2.7,3.4),(-.7,0,1.65),(1.55,1.1),110,(.85,.91,1))
rim=softbox("Rim",(-2.3,1.5,2.8),(-.7,0,1.5),(1.2,2.4),150,(.85,.91,1))
if "--light" in mode:
    sys.path.insert(0,str(base/"seat05"))
    import light
    key.hide_render=rim.hide_render=True
    light.grade(scene)
    print("LIGHT",scene.world.name)
if "--fill" in mode or "--reflect" in mode:
    edge=softbox("S6_Skylight",(-.035,-1.37,2.16),(-.64,-.17,1.602),(.45,.185),8.8,(.70,.88,1))
    edge.data.spread=math.radians(58)
    edge.visible_camera=False
    if "--fill" in mode:
        rc.drive(edge.data,"energy","tod","max(0.0,1.20 - .35*v)")
    edge.light_linking.receiver_collection=bpy.data.collections["S6_HEAD"]
for fr in frames:
    iswire=fr.startswith("wire")
    f=int(fr[4:]) if iswire else int(fr) if fr.isnumeric() else 181
    scene.frame_set(f)
    if "--fill" in mode:edge.hide_render=fr not in ("181","face")
    if fr=="face":rc.look_at_camera(scene,(-.708,-.03,1.65),1.235,6,4,74)
    elif fr=="neck":rc.look_at_camera(scene,(-.82,.00,1.45),1.04,3,4,72)
    elif fr=="helmet":rc.look_at_camera(scene,(-.66,.00,1.637),1.21,24,26,68)
    elif fr=="threequarter":rc.look_at_camera(scene,(-.68,0,1.615),1.22,33,-3,80)
    elif fr=="mark":rc.look_at_camera(scene,(-1.082,-.31,1.205),.817,0,3,65)
    elif fr=="arms":rc.look_at_camera(scene,(-1.20,-.31,.723),2.76,0,3,65)
    elif fr=="feet":rc.look_at_camera(scene,(-.936,-.29,.277),1.68,6,8,72)
    elif fr=="ribs":rc.look_at_camera(scene,(-.42,-.2,.703),1.34,4,8,60)
    elif fr=="hinge":rc.look_at_camera(scene,(.544,0,.484),1.95,7,6,65)
    elif "--beat" not in mode:
        scene.camera=bpy.data.objects["CAM_main"]
        scene.camera.data.dof.use_dof=True
    else:rc.beat_camera(scene,f)
    if "--light" not in mode:rc.test_light(scene,2 if f>=317 else 0)
    if f>=317:
        rim.data.color=(1,.68,.34); key.data.energy=38
    else:
        rim.data.color=(.85,.91,1); key.data.energy=110
    dest=HERE/"tests"/folder/(fr+".png")
    if iswire:
        assert fr==frames[-1] and f not in (85,300,345,520)
        from types import SimpleNamespace
        sys.path.insert(0,str(base/"seat10"))
        import wire_pass
        os.environ.pop('REFUGE_SAVE_RAW',None)
        options=SimpleNamespace(python=r"{{PYTHON}}")
        worker=wire_pass.prepare(scene,options)
        try:
            scene.cycles.samples=8
            scene.render.image_settings.color_mode="RGB"
            raw=dest.with_suffix(".raw.png")
            rc.render_still(scene,str(raw))
            worker.finish_frame(raw,dest,f)
        finally:
            worker.close()
    else:
        rc.render_still(scene,str(dest))
