import bpy, numpy as np, sys
def dump(objs,path,frame=None):
    dg=bpy.context.evaluated_depsgraph_get(); P=[];M=[];names=[]
    for o in objs:
        if o.type!="MESH": continue
        e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); n=len(me.loop_triangles); v=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get("co",v); v=v.reshape(-1,3)
        mw=np.array(o.matrix_world); v=v@mw[:3,:3].T+mw[:3,3]; t=np.empty(n*3,np.int32); me.loop_triangles.foreach_get("vertices",t); mi=np.empty(n,np.int32); me.loop_triangles.foreach_get("material_index",mi)
        cols=[]
        for m in o.data.materials:
            c=(.5,.5,.5)
            if m:
                k=m.name
                for a,b in (("white",(.8,.78,.7)),("yellow",(.9,.6,.1)),("rust",(.55,.25,.1)),("orange",(.85,.4,.1)),("dark",(.22,.24,.26)),("bare",(.6,.6,.62)),("chrome",(.85,.85,.9)),("rubber",(.12,.12,.13)),("hose_main",(.2,.21,.23)),("cable",(.14,.14,.15)),("amber",(1,.6,.1)),("copper",(.8,.4,.2))):
                    if a in k: c=b
            cols.append(c)
        cols=np.array(cols or [(.5,.5,.5)],np.float32); P.append(v[t].reshape(-1,3,3)); M.append(cols[np.clip(mi,0,len(cols)-1)]); e.to_mesh_clear()
    np.savez(path,p=np.concatenate(P),c=np.concatenate(M))
