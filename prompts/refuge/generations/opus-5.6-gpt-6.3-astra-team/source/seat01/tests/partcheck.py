"""every bird / nest / tuft object: what it consists of. Run on the handoff file and on the master, then compare."""
import bpy,sys,json,numpy as np
s=bpy.context.scene; a=sys.argv[sys.argv.index("--")+1:]; FR=[int(x) for x in a[1].split(",")]; d={}
def idp(v): return v.name.split(".0")[0] if hasattr(v,"name") else (list(v) if hasattr(v,"__len__") and not isinstance(v,str) else v)
def drv(idb):
    ad=getattr(idb,"animation_data",None); return sorted([f.data_path,f.array_index,f.driver.expression,f.driver.type,f.driver.is_valid,[[t.id.name.split(".0")[0] if t.id else None,t.data_path] for v in f.driver.variables for t in v.targets]] for f in ad.drivers) if ad else []
def mod(m):
    r=[m.type,m.name,m.show_render]
    for p in m.bl_rna.properties:
        if p.type in("POINTER","FLOAT","INT","BOOLEAN","ENUM","STRING") and p.identifier not in("rna_type","is_active","execution_time","persistent_uid","show_expanded","use_pin_to_last","show_viewport","bake_directory","panels","node_warnings","bakes","properties"):
            try: v=getattr(m,p.identifier)
            except Exception: continue
            r.append([p.identifier,str(idp(v))])
    try: ks=list(m.keys())
    except TypeError: ks=[]
    for k in ks: r.append([k,str(idp(m[k]))])
    if m.type=="NODES" and m.node_group:
        for i in m.node_group.interface.items_tree:
            if getattr(i,"in_out","")=="INPUT":
                try: r.append(["input "+i.name,str(idp(getattr(m.properties.inputs,i.identifier).value))])
                except Exception: pass
    return r
P=lambda o:o.name.startswith(("BIRD_","NEST","TUFT"))
O=[o for o in bpy.data.objects if P(o)]; s.frame_set(600); bpy.context.evaluated_depsgraph_get()
for o in O:
    e=d[o.name]={"type":o.type,"mods":[mod(m) for m in o.modifiers],"mats":[x.material.name if x.material else None for x in o.material_slots],"drv":drv(o)+(drv(o.data) if o.data else [])+[x for m in o.modifiers if m.type=="NODES" and m.node_group for x in drv(m.node_group)],"attr":sorted(x.name for x in o.data.attributes) if hasattr(o.data,"attributes") else [],"psys":[p.settings.name for p in o.particle_systems] if o.type=="MESH" else [],"parent":o.parent and o.parent.name,"hide":o.hide_render,"kids":len(o.vertex_groups)}
for f in FR:
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
    for o in O:
        e=o.evaluated_get(dg); g=e.data; r=[]
        d[o.name]["hide%d"%f]=o.hide_render
        if o.type in("MESH","CURVES","CURVE","POINTCLOUD"):
            try: gs=e.evaluated_geometry()
            except TypeError: d[o.name]["f%d"%f]="not evaluated (hidden)"; continue
            for k in ("mesh","curves","pointcloud"):
                q=getattr(gs,k,None) if gs else (g if k=="mesh" and o.type=="MESH" else None)
                if q is None: continue
                pa=q.attributes.get("position"); n=len(pa.data); c=np.empty(n*3,np.float32); pa.data.foreach_get("vector",c); r.append([k,n,round(float(np.abs(c).sum()),1),len(q.materials)])
        d[o.name]["f%d"%f]=r+[round(float(x),4) for q in e.matrix_world for x in q]
for f in (485,486,487,488,555,556,557,558,720):
    s.frame_set(f)
    for o in O: d[o.name]["hide%d"%f]=o.hide_render
json.dump(d,open(a[0],"w"),default=str); print("PARTS ok",len(d))
