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
sc=rc.reset("Sunlight")
robot=rc.append_collection(str(HERE/"out"/("robot_work.blend" if "--work" in sys.argv else "robot_next.blend" if "--stage" in sys.argv else "robot.blend")),"ROBOT")
bpy.context.view_layer.update()
j=json.load(open(HERE.parent/"seat01/out/camera.json"))
az,el=math.radians(112),math.radians(40)
hold=Vector((math.sin(az)*math.cos(el),math.cos(az)*math.cos(el),math.sin(el)))
for f in [181]:
    sc.frame_set(f)
    eye=Matrix(j["frames"][f-1]["matrix"]).translation
    dg=bpy.context.evaluated_depsgraph_get()
    print("Frame",f,"sun",hold)
    for ob in robot.all_objects:
        if "_dome" not in ob.name:continue
        m=ob.matrix_world
        tip=m@Vector((0,0,max(v.co.z for v in ob.data.vertices)))
        print("Dome apex",ob.name,tuple(round(x,6) for x in tip))
        best=[];count=vis=0
        for v in ob.data.vertices:
            p=m@v.co
            normal=m.to_3x3()@v.normal
            vec=(eye-p).normalized()
            if normal.dot(vec)<0 or normal.dot(hold)<0:continue
            V=(hold+vec).normalized()
            a=math.degrees(V.angle(normal))
            hit,loc,n,idx,other,mx=sc.ray_cast(dg,p+hold*.00005,hold)
            best.append((round(a,2),other.name if hit else "ok",tuple(round(k,4) for k in p)))
            count+=1;vis+=not hit
        if "Eye_3" in ob.name:
            p=Vector(sorted(best)[0][2])
            for direction in [Vector((0,-1,0)),(m.to_3x3()@Vector((0,0,1))).normalized()]:
                for offset in range(1,32):
                    trial=p+direction*offset*.001
                    hit,loc,n,idx,other,mx=sc.ray_cast(dg,trial,hold)
                    if not hit:
                        print("Min shift",direction,offset)
                        break
        print(ob.name,vis,"out of",count,sorted(best)[:4], "best lit",next((el for el in sorted(best) if el[1]=="ok"),None))
