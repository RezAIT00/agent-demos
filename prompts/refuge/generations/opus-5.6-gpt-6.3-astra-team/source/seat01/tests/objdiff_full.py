"""state of everything that matters in f1-108, for comparing two masters"""
import bpy, sys, json, numpy as np
s=bpy.context.scene; out={}
def nodevals(nt,pre,d,seen):
    if not nt or nt.name in seen: return
    seen.add(nt.name)
    for n in nt.nodes:
        if n.type=="GROUP": nodevals(n.node_tree,pre+"/"+n.node_tree.name,d,seen)
        for i,x in enumerate(n.inputs):
            if hasattr(x,"default_value") and not x.is_linked:
                v=x.default_value; d["MAT %s/%s/%d"%(pre,n.name,i)]=[round(float(q),4) for q in v] if hasattr(v,"__len__") and not isinstance(v,str) else (round(v,4) if isinstance(v,float) else str(v))
        if n.type=="VALUE": d["MAT %s/%s/val"%(pre,n.name)]=round(n.outputs[0].default_value,4)
a=sys.argv[sys.argv.index("--")+1:]; FR=[int(x) for x in a[1].split(",")] if len(a)>1 else (1,24,33,45,60,72,85,100,108)
for f in FR:
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); d={}
    for o in s.objects:
        e=o.evaluated_get(dg); d["HIDE "+o.name]=e.hide_render
        if e.hide_render: continue
        d["POS "+o.name]=[round(x,4) for r in e.matrix_world for x in r]
        if o.type=="MESH" and e.data:
            n=len(e.data.vertices); c=np.empty(n*3,np.float32); e.data.vertices.foreach_get("co",c); d["MESH "+o.name]=[n,round(float(np.abs(c).sum()),2)]
        if o.type=="CAMERA": d["CAM"]=[round(e.data.lens,3),round(e.data.dof.aperture_fstop,3),round(e.data.dof.focus_distance,4)]
        if o.type=="LIGHT": d["LAMP "+o.name]=[round(e.data.energy,3)]+[round(x,3) for x in e.data.color]
    I={}
    for i in dg.object_instances:
        if i.is_instance and i.parent: t=i.matrix_world; q=I.setdefault("INST "+i.parent.name,[0,0.0]); q[0]+=1; q[1]+=sum(abs(x) for r in t for x in r)
    d.update({k:[v[0],round(v[1],1)] for k,v in I.items()})
    for o in s.objects:
        if o.light_linking and o.light_linking.receiver_collection: c=o.light_linking.receiver_collection; d["LINK "+o.name]=sorted(x.name+":"+l.light_linking.link_state for x,l in zip(c.objects,c.collection_objects))
    c=bpy.data.objects.get("CTRL")
    if c: d.update({"CTRL "+k:round(float(v),4) for k,v in c.evaluated_get(dg).items() if isinstance(v,(int,float))})
    for m in bpy.data.materials:
        if m.users and m.node_tree: nodevals(m.evaluated_get(dg).node_tree,m.name,d,set())
    # everything else that can change a picture: world, view, render, compositor, all lamp settings, visibility
    def props(o,pre):
        for p in o.bl_rna.properties:
            if p.type in ("INT","FLOAT","BOOLEAN","ENUM","STRING") and not p.identifier.startswith(("rna","name","filepath")):
                try: v=getattr(o,p.identifier)
                except Exception: continue
                if isinstance(v,(set,frozenset)): v=sorted(v)
                elif hasattr(v,"__len__") and not isinstance(v,str): v=[round(float(x),5) for x in np.array(v,dtype=float).ravel()]
                elif isinstance(v,float): v=round(v,5)
                d[pre+"."+p.identifier]=v
    props(s.view_settings,"SCN view"); props(s.render,"SCN render"); props(s.cycles,"SCN cycles"); props(s.display_settings,"SCN display")
    w=s.world.evaluated_get(dg); props(w,"WORLD "+w.name); nodevals(w.node_tree,"WORLD "+w.name,d,set())
    g=getattr(s,"compositing_node_group",None)
    if g: nodevals(g,"COMP",d,set())
    for o in s.objects:
        if o.type=="LIGHT":
            e=o.evaluated_get(dg); props(e.data,"LAMPFULL "+o.name)
            if e.data.node_tree: nodevals(e.data.node_tree,"LAMP "+o.name,d,set())
        for k in ("visible_camera","visible_diffuse","visible_glossy","visible_transmission","visible_shadow","visible_volume_scatter"): d["VIS "+o.name+"."+k]=getattr(o,k)
    for m in bpy.data.materials:
        if m.users: d["MATLINK "+m.name]=[len(m.node_tree.nodes),len(m.node_tree.links)] if m.node_tree else 0
    out[f]=d
json.dump(out,open(sys.argv[sys.argv.index("--")+1],"w")); print("OD ok",len(d))
