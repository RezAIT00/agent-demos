import os, sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.realpath(__file__)))
from avian import *

args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
lod=0 if 'proxy' in args else 2
if lod:from plumage import songbird
scene=rc.reset('S9 | REFUGE | Songbirds')
for letter in 'AB':
    col=rc.collection('BIRD_'+letter)
    rig=make_rig(letter,col)
    (songbird if lod else proxy)(col,rig,letter)
    bpy.context.view_layer.update()
    tris=rc.tris(col);print(letter,tris,'triangles')
    assert tris<=225000, tris
    p=rig.pose.bones
    print('TIP',p['beak_tip'].head[:])
    assert (p['beak_tip'].head-V((.058,0,.071))).length<1e-6
    for side in SIDES:
        print(side,'PERCH',p['foot'+side].head[:],p['leg_2'+side].head[:])
        assert (p['foot'+side].head-p['ik_foot'+side].head).length<.0001
save('bird' if lod else 'bird_rig_v0','stage' in args)
# Verify the saved rig's driving system in memory.
t0=time.perf_counter()
for i in range(14):
    for letter in 'AB':
        rig=bpy.data.objects['BIRD_'+letter+'_rig'];p=rig.pose.bones
        root=p['root'];u=i/13
        for side in SIDES:
            root['fold'+side]=1-u;root['flap'+side]=u*55
        for k in ('crest','beak','blink','tail_fan','breathe','fluff'):root[k]=u
        p['body'].location.z=-u*.007
        rig.update_tag()
    scene.frame_set(10+i);bpy.context.view_layer.update()
    if i==13:
        print('WING rotation',p['wing_1.L'].rotation_euler[:],'reach',p['wing_3.L'].head[:])
        print('jaw',p['beak_lower'].rotation_euler[:])
        print('IK foot after crouch',p['foot.L'].head[:])
        assert abs(p['wing_1.L'].rotation_euler.x-radians(55))<.001
        assert abs(p['beak_lower'].rotation_euler.y-radians(23))<.001
        assert (p['foot.L'].head-p['ik_foot.L'].head).length<.0001
        for o in bpy.data.objects:
            ad=o.animation_data
            if ad:assert all(fc.driver.is_valid for fc in ad.drivers)
            if o.type=='MESH' and o.data.shape_keys:
                for k in o.data.shape_keys.key_blocks[1:]:
                    if k.name!='Reach':print(o.name,k.name,round(k.value,4))
print('MEAN pair evaluation s',(time.perf_counter()-t0)/14)
