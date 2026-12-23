import os, sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.realpath(__file__)))
from avian import *

args=sys.argv[sys.argv.index('--')+1:]
label=args[0]

scene=rc.reset('S9 | Rehearsal')
sys.path.insert(0,rc.ROOT+'/seat03')
import animate_birds as ab
B=rc.collection('BIRDS')
for c,n in [('BIRD_A','bird'),('BIRD_B','bird'),('NEST','nest'),('TUFT','nest')]:
    if 'proxy' in args and n=='bird':n='bird_rig_v0'
    staged=os.path.join(OUT,'.'+n+'.new.blend')
    path=staged if 'stage' in args and os.path.isfile(staged) else os.path.join(OUT,n+'.blend')
    rc.append_collection(path,c,B)
nc=bpy.data.objects['NEST_ctrl']
with bpy.data.libraries.load(rc.ROOT+'/seat01/out/camera.blend',link=False) as (src,dst):dst.objects=['CAM_main']
cam=dst.objects[0];scene.collection.objects.link(cam);scene.camera=cam
ground=ab.foot_ground(bpy.data.objects['NEST'])
tables={l:ab.wing_table(bpy.data.objects['BIRD_'+l+'_rig'],l) for l in 'AB'}
res=ab.animate(nest_ctrl=nc,ground=ground,export=False,tables=tables)
ab.animate_tuft(res,bpy.data.objects['TUFT'],nc);ab.finish(res,nc,B)
if 'images' in args:
    rc.test_light(scene,3);film_setup(scene)
    scene.view_settings.look='AgX - Medium High Contrast'
    nt=scene.world.node_tree;back=next(n for n in nt.nodes if n.type=='BACKGROUND')
    mixbg=nt.nodes.new('ShaderNodeMixRGB')
    mixbg.inputs[1].default_value=back.inputs[0].default_value;mixbg.inputs[2].default_value=(.015,.021,.027,1)
    nt.links.new(nt.nodes.new('ShaderNodeLightPath').outputs[0],mixbg.inputs[0]);nt.links.new(mixbg.outputs[0],back.inputs[0])
    if 'chest' in args:
        # Use the film's chest-light rig with a dark test world. The sun is occluded in the real chest.
        lights=rc.append_collection(rc.ROOT+'/seat05/out/light.blend','LIGHT')
        bpy.data.objects['SUN_test'].hide_render=True
        for obj in list(lights.all_objects):
            if obj is None:continue
            if obj.type!='EMPTY' and not obj.name.startswith(('KEY_chest','FILL_chest','AMBER_light','WALL_graze')):
                obj.hide_render=True
                if obj.animation_data:
                    for fc in obj.animation_data.drivers:
                        if fc.data_path=='hide_render':fc.mute=True
    print('RENDER device',scene.cycles.device,scene.cycles.denoiser,flush=True)
    for a in args:
        if a.isdigit():
            scene.camera=cam;scene.frame_set(int(a));bpy.context.view_layer.update()
            if 'macro' in args and a=='606':
                rig=bpy.data.objects['BIRD_A_rig'];p=rig.matrix_world@rig.pose.bones['head'].head
                rc.look_at_camera(scene,p+V((-.012,0,-.014)),.194,3,8,65)
            if 'macro' in args and a=='621':
                rc.look_at_camera(scene,bpy.data.objects['TUFT'].matrix_world.translation-Z*.011,.178,3,9,60)
            if 'dry' in args:
                print('Test lights',a,[(ob.name,round(ob.data.energy,3)) for ob in list(lights.all_objects) if ob and ob.type=='LIGHT' and not ob.hide_render])
            else:rc.render_still(scene,os.path.join(TEST,label+'_'+a+'.png'))
else:
    times=[]
    for f in range(486,721,3):
        start=time.perf_counter();scene.frame_set(f);bpy.context.view_layer.update();times.append(time.perf_counter()-start)
        if f in (486,504,552,570,600,621,654,690,720):
            print('frame',f,'tri',rc.tris(B))
            for who in 'AB':
                rig=bpy.data.objects['BIRD_'+who+'_rig']
                pb=rig.pose.bones
                tip=rig.matrix_world@pb['beak_tip'].head
                foot_error=[round(1000*(pb['foot.'+s].head-pb['ik_foot.'+s].head).length,2) for s in 'LR']
                print(who,'tip mm',tuple(round(1000*x,1) for x in tip),'leg extension shortfall mm',foot_error)
    print('Mean, p95 and max eval',np.mean(times),np.percentile(times,95),max(times))
