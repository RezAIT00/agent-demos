"""Smooths only the crumpled patches (underarms) of the simulated hoodie. No rendering.  blender -b -Y --python hoodie_fix.py -- look|fix
Input lib/hoodie_raw.blend (untouched copy of the simulation), output lib/hoodie.blend"""
import bpy,bmesh,sys,os,math,time,numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
H=os.path.dirname(os.path.abspath(__file__));L=H+"/lib/";do=sys.argv[sys.argv.index("--")+1];src=L+("hoodie_raw.blend" if os.path.exists(L+"hoodie_raw.blend") else "hoodie.blend")
bpy.ops.wm.open_mainfile(filepath=src);o=next(x for x in bpy.data.objects if x.type=="MESH");me=o.data;N=len(me.vertices);n=N//2
co=np.empty(N*3);me.vertices.foreach_get("co",co);co=co.reshape(-1,3);gap=np.linalg.norm(co[:n]-co[n:],axis=1);print("verts",N,"faces",len(me.polygons),"sheet distance",gap.min().round(5),np.median(gap).round(5),gap.max().round(5))
bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table();bmesh.ops.delete(bm,geom=[bm.verts[i] for i in range(n,N)],context="VERTS");bm.verts.ensure_lookup_table();bm.verts.index_update()
print("one sheet: verts",len(bm.verts),"faces",len(bm.faces),"open edges",sum(e.is_boundary for e in bm.edges))
def bad(lim):
    bm.normal_update();return [(e.verts[0].co+e.verts[1].co)/2 for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>math.radians(lim)]
def cuts():
    t=BVHTree.FromBMesh(bm);bm.faces.ensure_lookup_table();r=[]
    for a,b in t.overlap(t):
        if a<b and not set(bm.faces[a].verts)&set(bm.faces[b].verts):r.append(bm.faces[a].calc_center_median())
    return r
def where(P,t):
    P=np.array([tuple(p) for p in P]) if len(P) else np.zeros((0,3));print(t,len(P))
    if len(P):
        k={}
        for p in P:k.setdefault(tuple(np.floor(p/.05).astype(int)),[]).append(p)
        for c,v in sorted(k.items(),key=lambda x:-len(x[1]))[:12]:print("   ",len(v),"near",np.mean(v,0).round(3))
for a in (45,70,100):where(bad(a),f"edges sharper than {a} deg:")
where(cuts(),"faces cutting through others:")
if do=="fix":
    C=[(Vector((.115,-.075,-.435)),.075),(Vector((-.105,-.080,-.475)),.075)]                        # the two underarms, seen from the room
    P0=np.array([tuple(v.co) for v in bm.verts]);w=np.zeros(len(P0));kd=KDTree(len(P0))
    for c,r in C:
        S=[p for p in bad(40) if (p-c).length<r]
        for i,v in enumerate(bm.verts):
            if (v.co-c).length<r+.03 and S:d=min((v.co-p).length for p in S);w[i]=max(w[i],max(0,1-d/.022))
        print("centre",tuple(c),"sharp edges in reach",len(S))
    w=w*w*(3-2*w);w[[v.index for v in bm.verts if v.is_boundary]]=0;nb=[[e.other_vert(v).index for e in v.link_edges] for v in bm.verts];ix=[i for i in range(len(w)) if w[i]>0];P=P0.copy();print("vertices moved",len(ix),"of",len(P0))
    for it in range(60):
        Q=P.copy()
        for i in ix:Q[i]=P[i]+(P[nb[i]].mean(0)-P[i])*.6*w[i]
        P=Q
    for i in ix:bm.verts[i].co=P[i]
    d=np.linalg.norm(P-P0,axis=1);print("moved: most",(d.max()*1000).round(1),"mm, typical",(np.median(d[ix])*1000).round(1),"mm")
    for a in (45,70,100):where(bad(a),f"AFTER edges sharper than {a} deg:")
    print("AFTER in the two patches, sharper than 45:",[sum((p-c).length<r for p in bad(45)) for c,r in C]);where(cuts(),"AFTER faces cutting through others:")
    m2=bpy.data.meshes.new("PROPS_hoodie");bm.to_mesh(m2);m2.polygons.foreach_set("use_smooth",[True]*len(m2.polygons));old=o.data;[m2.materials.append(m) for m in old.materials];o.data=m2;bpy.data.meshes.remove(old);m2.name="PROPS_hoodie"
    s=o.modifiers.new("t","SOLIDIFY");s.thickness=.0026;s.offset=-1;s.use_rim=True;m3=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.modifiers.clear();o.data=m3;bpy.data.meshes.remove(m2);m3.name="PROPS_hoodie"
    m3.polygons.foreach_set("use_smooth",[True]*len(m3.polygons));print("OUT verts",len(m3.vertices),"faces",len(m3.polygons),"uv",[u.name for u in m3.uv_layers]);bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=L+"hoodie.blend")
