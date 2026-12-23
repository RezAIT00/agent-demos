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

scene=rc.reset('S9 | Feather fitting')
def file(name):
    if 'stage' in args and os.path.exists(os.path.join(OUT,'.'+name+'.new.blend')):return os.path.join(OUT,'.'+name+'.new.blend')
    return os.path.join(OUT,name+'.blend')
birdname='bird_rig_v0' if 'proxy' in args else 'bird'
if 'nestonly' not in args:
    for l in 'AB':rc.append_collection(file(birdname),'BIRD_'+l)
nest='nest' in args
if nest:
    for c in ('NEST','TUFT'):rc.append_collection(file('nest'),c)
    tuft=bpy.data.objects['TUFT']
    tuft.location=(0,-.01,.776)
scene.frame_set(600)
if 'nestonly' not in args:
    def place(l):
        ob=bpy.data.objects['BIRD_'+l+'_rig']
        d=getattr(rc,'BIRD_'+l+'_DIR')
        ob.location=getattr(rc,'BIRD_'+l+'_FEET')
        if nest:ob.location.z-=.012*bpy.data.objects['CTRL']['nest_dip']
        ob.rotation_euler.z=atan2(d.y,d.x)
        ob.update_tag();return ob
    a,b=place('A'),place('B')
    bpy.context.view_layer.update()
    if nest:
        tuft.location=b.matrix_world@b.pose.bones['beak_tip'].head
        b.pose.bones['root']['beak']=.14;b.update_tag()
rc.test_light(scene,3);film_setup(scene)
scene.view_settings.look='AgX - Medium High Contrast'
nt=scene.world.node_tree
back=next(n for n in nt.nodes if n.type=='BACKGROUND')
mixbg=nt.nodes.new('ShaderNodeMixRGB')
mixbg.inputs[1].default_value=back.inputs[0].default_value;mixbg.inputs[2].default_value=(.015,.021,.027,1)
nt.links.new(nt.nodes.new('ShaderNodeLightPath').outputs[0],mixbg.inputs[0]);nt.links.new(mixbg.outputs[0],back.inputs[0])
print('RENDER device',scene.cycles.device,scene.cycles.denoiser,flush=True)
def shot(name):
    bpy.context.view_layer.update()
    rc.render_still(scene,os.path.join(TEST,label+'_'+name+'.png'))
if 'pair' in args:
    with bpy.data.libraries.load(rc.ROOT+'/seat01/out/camera.blend',link=False) as (src,dst):dst.objects=['CAM_main']
    cam=dst.objects[0];scene.collection.objects.link(cam);scene.camera=cam
    scene.frame_set(600);shot('pair')
if 'tuft' in args:
    rc.look_at_camera(scene,tuft.location-Z*.013,.087,15,7,70);shot('tuft')
if 'bowl' in args:
    tuft.hide_render=True;rc.look_at_camera(scene,(0,0,.656),.304,5,18,65);shot('bowl')
if 'weave' in args:
    scene.frame_set(304);rc.look_at_camera(scene,(0,0,.66),.27,6,31,75);shot('weave');scene.frame_set(600)
if 'close' in args:
    rc.look_at_camera(scene,a.location+V((-.008,0,.052)),.191,-7,6,75);shot('close')
if 'female' in args:
    rc.look_at_camera(scene,b.location+V((.009,0,.05)),.19,8,12,75);shot('female')
if 'flight' in args:
    for l in 'B':bpy.data.collections['BIRD_'+l].hide_render=True
    if nest:
        bpy.data.collections['NEST'].hide_render=True;bpy.data.collections['TUFT'].hide_render=True
    a.location=(0,0,0);a.rotation_euler=(0,.18,-.54)
    root=a.pose.bones['root'];root['tail_fan']=.9;root['crest']=.22
    for side in SIDES:root['fold'+side]=0;root['flap'+side]=18
    a.update_tag();rc.look_at_camera(scene,(0,0,.052),.34,22,54,75);shot('flight')
if 'lift' in args:
    for side in SIDES:root['fold'+side]=.12;root['flap'+side]=64
    root['beak']=1;root['crest']=.82
    a.update_tag();rc.look_at_camera(scene,(0,0,.093),.32,11,8,65);shot('lift')
if 'sing' in args:
    root=a.pose.bones['root'];root['beak']=1;root['crest']=1
    a.update_tag();rc.look_at_camera(scene,a.location+V((.016,0,.077)),.113,3,3,65);shot('sing')
if 'blink' in args:
    a.pose.bones['root']['blink']=1;a.update_tag()
    rc.look_at_camera(scene,a.location+V((.021,0,.073)),.112,-12,6,65);shot('blink')
