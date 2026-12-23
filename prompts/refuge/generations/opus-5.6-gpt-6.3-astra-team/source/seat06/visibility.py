import os,sys
if sys.platform=="win32":
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
import bpy,json,math,numpy as np
from pathlib import Path
from mathutils import Vector, Matrix
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/"common"))
import refuge_common as rc
sc=rc.reset("Visibility")
robot=rc.append_collection(str(HERE/"out"/("robot_work.blend" if "--work" in sys.argv else "robot_next.blend" if "--stage" in sys.argv else "robot.blend")),"ROBOT")
cavity=HERE.parent/"seat02/out/cavity.blend"
if cavity.is_file():rc.append_collection(str(cavity),"CAVITY")
bpy.context.view_layer.update()
j=json.load(open(HERE.parent/"seat01/out/camera.json"))
for f in (181,230,380):
    sc.frame_set(f)
    a=j["frames"][f-1]
    mm=np.linalg.inv(np.array(a["matrix"]))
    k=j["lens"]/j["sensor_width"]
    eye=Matrix(a["matrix"]).translation
    dg=bpy.context.evaluated_depsgraph_get()
    print("Frame",f)
    if "--gap" in sys.argv:
        from mathutils.kdtree import KDTree
        def pixels(ob):
            M=mm@np.asarray(ob.matrix_world)
            xyz=np.asarray([list(v.co)+[1] for v in ob.data.vertices])@M.T
            return np.stack((960+k*xyz[:,0]/-xyz[:,2]*1920,540-k*xyz[:,1]/-xyz[:,2]*1920,np.zeros(len(xyz))),axis=1)
        head=[ob for ob in robot.all_objects if ob.name.startswith("HEAD_")]
        table=[];tree=KDTree(sum(len(o.data.vertices) for o in head))
        for ob in head:
            for p in pixels(ob):
                tree.insert(p,len(table));table.append(ob.name)
        tree.balance()
        for obj in bpy.data.objects:
            if not obj.name.startswith("S2_burst"):continue
            result=min((d,i,tuple(p)) for p in pixels(obj) for c,i,d in [tree.find(p)])
            print(obj.name,round(result[0],2),"px from",table[result[1]],"at",result[2])
        continue
    for ob in robot.all_objects:
        if "_dome" not in ob.name and not ob.name.startswith(("SHOULDER_REFUGE","SHOULDER_Mine_ID","SHOULDER_RESCUE","RIB_ID_","HEAD_Crown_spine","HEAD_Vent_louvre","HEAD_Pressed_flute","HEAD_Jaw","HEAD_Cheek","HEAD_Muzzle","ARM_Piston","NECK_Bellows","HEAD_Receiver_","HEAD_Lamp_wire")):continue
        blocked={};total=vis=0;points=[]
        m=ob.matrix_world
        ob.data.calc_loop_triangles()
        for face in ob.data.loop_triangles:
            pos=m@face.center
            v=eye-pos
            facing=(m.to_3x3()@face.normal).dot(v.normalized())
            if facing<0:continue
            weight=facing*face.area/(v.length_squared)
            total+=weight
            hit,loc,n,idx,other,mx=sc.ray_cast(dg,eye,-v.normalized(),distance=v.length+.00003)
            if hit and other.name==ob.name:
                vis+=weight
                points.extend([list(m@ob.data.vertices[i].co)+[1] for i in face.vertices])
            elif hit:
                blocked[other.name]=blocked.get(other.name,0)+weight
        cover=sorted(blocked,key=blocked.get,reverse=True)
        extents=[]
        if points:
            xyz=np.asarray(points)@mm.T
            x=(.5+k*xyz[:,0]/-xyz[:,2])*1920
            y=(.5-k*xyz[:,1]/-xyz[:,2]*1920/1080)*1080
            extents=np.round([x.min(),y.min(),x.max(),y.max()]).astype(int).tolist()
        print(f"{ob.name:24s} {vis/max(total,1e-9)*100:5.1f}",extents,"vs",cover[:2])
