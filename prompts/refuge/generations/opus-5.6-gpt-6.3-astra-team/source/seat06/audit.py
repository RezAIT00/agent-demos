import sys,os
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
from pathlib import Path
import bpy,bmesh,math,json
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import numpy as np
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/"common"))
import refuge_common as rc
sc=rc.reset("S6 check")
robot=rc.append_collection(str(HERE/"out"/("robot_work.blend" if "--work" in sys.argv else "robot_next.blend" if "--stage" in sys.argv else "robot.blend")),"ROBOT")
cavity=HERE.parent/"seat02/out/cavity.blend"
if cavity.is_file():
    secondary=rc.append_collection(str(cavity),"CAVITY")
else: secondary=None
bpy.context.view_layer.update()
objs=list(robot.all_objects)
trees={}; dimensions={}; seen=set()
for i,ob in enumerate(objs):
    bm=bmesh.new();bm.from_mesh(ob.data)
    bm.transform(ob.matrix_world);bm.normal_update()
    if ob.data not in seen:
        if ob.data.color_attributes.get("wear") is None: print(ob.name, "missing wear")
        bad_edges=sum(not p.is_manifold for p in bm.edges)
        bad_areas=sum(p.calc_area()<1e-11 for p in bm.faces)
        if bad_edges and "decal" not in ob.data.materials[0].name or bad_areas:
            print(ob.name,"open or bad edges",bad_edges,"zero areas",bad_areas)
        seen.add(ob.data)
    if "--self" in sys.argv and ob.data in seen:
        local=BVHTree.FromBMesh(bm,epsilon=0)
        bm.faces.ensure_lookup_table()
        crossings=[(j,k) for j,k in local.overlap(local) if j<k and not set(bm.faces[j].verts).intersection(bm.faces[k].verts)]
        if crossings: print("SELF",ob.name,len(crossings),crossings[:2])
    trees[i]=BVHTree.FromBMesh(bm,epsilon=.00035)
    v=np.asarray([list(p.co) for p in bm.verts])
    dimensions[i]=(v.min(axis=0),v.max(axis=0))
    bm.free()
lo,hi=[np.array(x) for x in zip(*dimensions.values())]
cent=(lo+hi)/2
dim=hi-lo
matches={}
for i,a in trees.items():
    mask=np.where(np.all(abs(cent-cent[i]) <= .5*(dim+dim[i])+.0009,axis=1))[0]
    matches[i]={j for j in mask if i!=j and a.overlap(trees[j])}
if secondary:
    for ob in secondary.all_objects:
        if ob.type!='MESH':continue
        bm=bmesh.new()
        bm.from_mesh(ob.data)
        bm.transform(ob.matrix_world)
        p=np.asarray([list(x.co) for x in bm.verts])
        tree=BVHTree.FromBMesh(bm)
        bm.free()
        mask=np.where(np.all((lo<=p.max(axis=0)) & (hi>=p.min(axis=0)),axis=1))[0]
        hits=[objs[j].name for j in mask if tree.overlap(trees[j])]
        if "--seams" in sys.argv:
            for j in mask:
                if objs[j].name not in hits:continue
                a=objs[j];points=[]
                for i1,i2 in tree.overlap(trees[j]):
                    point1=a.matrix_world@a.data.polygons[i2].center
                    point2=ob.matrix_world@ob.data.polygons[i1].center
                    points.append(list(point2))
                coords=np.asarray(points)*1000
                print("SEAM",ob.name,a.name,len(points),coords.min(axis=0).round(1),coords.max(axis=0).round(1))
        if hits or ob.name.startswith(("HOSE","CONNECTOR","CABLE","S2_collar","BOLT","AMBER","S2_torso")):
            print(ob.name,len(hits),hits[:18])
if "--planes" in sys.argv:
    for i in range(len(objs)):
        for j in matches[i]:
            if j<=i: continue
            a,b=objs[i],objs[j]
            cnt=0
            for ia,ib in trees[i].overlap(trees[j]):
                f1=a.data.polygons[ia]
                f2=b.data.polygons[ib]
                n1=(a.matrix_world.to_3x3()@f1.normal).normalized()
                n2=(b.matrix_world.to_3x3()@f2.normal).normalized()
                if n1.dot(n2)<.999999:continue
                p1=a.matrix_world@f1.center
                p2=b.matrix_world@f2.center
                d=abs((p1-p2).dot(n1))
                if d<.000025 and min(f1.area,f2.area)>.000008:
                    cnt+=1
            if cnt:print("PLANES",a.name,b.name,cnt)
groups=[]
while matches:
    i=next(iter(matches));g={i};work={i}
    while work:
        j=work.pop()
        for k in matches.pop(j):
            if k not in g and k in matches:g.add(k);work.add(k)
    groups.append(g)
print("TOPS",[(obj.name,round(1000*hi[i][2],1)) for i,obj in enumerate(objs) if hi[i][2]>1.84])
print("CONNECTED GROUPS")
for g in sorted(groups,key=len,reverse=True):
    print(len(g)," | ".join(objs[i].name for i in list(g)[:8]))
cam=HERE.parent/"seat01/out/camera.json"
if cam.is_file():
    j=json.load(open(cam))
    for f in [150,181,230,380]:
        a=j["frames"][f-1]
        mm=np.linalg.inv(np.asarray(a["matrix"])); k=j["lens"]/j["sensor_width"]
        print("FRAME",f)
        for p in ["HEAD_","HEAD_Eye_","HEAD_Aerial","HEAD_Crown","HEAD_Lamp_wire","SHOULDER_REFUGE","RIB_4"]:
            vertex=np.array([list(ob.matrix_world@v.co)+[1] for ob in objs if ob.name.startswith(p) for v in ob.data.vertices])
            xyz=vertex@mm.T
            u=.5+k*xyz[:,0]/-xyz[:,2]
            v=.5-k*xyz[:,1]/-xyz[:,2]*1920/1080
            print(p,np.round([u.min(),v.min(),u.max(),v.max()],3))
