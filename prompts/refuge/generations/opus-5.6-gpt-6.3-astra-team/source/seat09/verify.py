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
scene=rc.reset('S9 checks')
def pull(name,coll):
    return rc.append_collection(os.path.join(OUT,name+'.blend'),coll)
rigs=[]
for l in 'AB':
    col=pull(args[0],'BIRD_'+l);rig=bpy.data.objects['BIRD_'+l+'_rig'];rigs.append(rig)
    print(l,len(col.objects),rc.tris(col))
    for obj in col.objects:
        if obj.type=='MESH':
            assert obj.parent==rig
            assert all(v.groups for v in obj.data.vertices),obj.name
            if obj.data.shape_keys:
                for f in obj.data.shape_keys.animation_data.drivers:
                    assert f.driver.variables[0].targets[0].id==rig
if 'nest' in args:
    nest=pull('nest','NEST');tuft=pull('nest','TUFT')
    for i in (289,300,316,508,575,600):
        scene.frame_set(i);bpy.context.view_layer.update()
        print(i,bpy.data.objects['CTRL']['nest_build'],bpy.data.objects['NEST_ctrl'].location[:],rc.tris(nest),rc.tris(tuft))
for step,(fold,flap,tilt,crouch) in enumerate([(1,0,0,0),(.3,35,12,.003),(0,-25,-9,.002),(.5,60,-12,.007)]):
    for rig in rigs:
        p=rig.pose.bones;root=p['root']
        p['body'].rotation_euler.y=radians(tilt);p['body'].location.z=-crouch
        p['neck'].rotation_euler.z=radians(tilt)
        for side in SIDES:
            root['fold'+side]=float(fold);root['flap'+side]=float(flap)
        rig.update_tag()
    scene.frame_set(605+step);dg=bpy.context.evaluated_depsgraph_get()
    for rig in rigs:
        p=rig.pose.bones
        for side,s in SIDES.items():
            assert (p['foot'+side].head-p['ik_foot'+side].head).length<.0001
            assert abs(p['wing_1'+side].rotation_euler.x-radians(s*flap))<.0001
            assert (p['foot'+side].matrix.to_3x3()@Y-Y).length<1e-5
        w=bpy.data.objects[rig.name[:-3]+'wing.L'].evaluated_get(dg)
        print(rig.name,'fold',fold,'extent (mm)',tuple(round(1000*d,1) for d in w.dimensions),'pose',tuple(round(1000*x,2) for x in p['beak_tip'].head))
        for ob in rig.children:
            if ob.type=='MESH':
                ev=ob.evaluated_get(dg);assert max(ev.dimensions)<.33,ob.name
                if ev.data.vertices:
                    assert all(math.isfinite(k) for k in ev.bound_box[0])
print('S9 append and motion tests OK')
