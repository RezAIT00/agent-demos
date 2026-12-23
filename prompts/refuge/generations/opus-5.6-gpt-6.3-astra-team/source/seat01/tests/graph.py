"""canonical hash of every shader graph (materials, world, lamps, compositor). A vector SCALE driven by a dusk VALUE node is skipped, and its raw values are listed."""
import bpy,sys,json,hashlib
s=bpy.context.scene; out={}; dusk=set()
SK={"name","label","location","location_absolute","width","height","dimensions","select","show_options","show_preview","show_texture","hide","color","use_custom_color","parent","rna_type","warning_propagation","color_tag","internal_links","inputs","outputs","type","bl_idname","bl_label","bl_description","bl_icon","bl_static_type","bl_width_default","bl_width_min","bl_width_max","bl_height_default","bl_height_min","bl_height_max","is_active_output"}
def val(v):
    if hasattr(v,"__len__") and not isinstance(v,str): return [round(float(x),7) for x in v]
    return round(v,7) if isinstance(v,float) else (v.name if hasattr(v,"name") else str(v))
def props(n):
    r=[]
    for p in n.bl_rna.properties:
        if p.identifier in SK or p.type=="COLLECTION": continue
        try: v=getattr(n,p.identifier)
        except Exception: continue
        if p.type=="POINTER":
            if p.identifier=="color_ramp": r.append(("ramp",[(round(e.position,6),val(e.color)) for e in v.elements],v.interpolation))
            elif p.identifier=="mapping" and v: r.append(("curve",[[tuple(round(x,6) for x in q.location) for q in c.points] for c in v.curves]))
            elif hasattr(v,"name") and p.identifier!="node_tree": r.append((p.identifier,v.name))
        else: r.append((p.identifier,val(v)))
    return r
H=lambda x: hashlib.md5(repr(x).encode()).hexdigest()
def canon(nt,seen):
    memo={}
    def sock(i):
        if i.links: l=[x for x in i.links if not x.is_muted]; return sorted(outp(x.from_node,x.from_socket) for x in l) if l else "none"
        return val(i.default_value) if hasattr(i,"default_value") and i.default_value is not None else "none"
    def outp(n,o):
        k=(n.name,o.identifier)
        if k in memo: return memo[k]
        memo[k]="loop"
        if n.type=="REROUTE": r=sock(n.inputs[0]); r=r[0] if isinstance(r,list) and len(r)==1 else H(r)
        elif n.type=="VECT_MATH" and n.operation=="SCALE" and n.inputs["Scale"].links and n.inputs["Scale"].links[0].from_node.type=="VALUE" and n.inputs["Scale"].links[0].from_node.name in DUSK.get(nt.name.split(".")[0],()):
            dusk.add((nt.name,n.inputs["Scale"].links[0].from_node.name)); r=sock(n.inputs[0]); r=r[0] if isinstance(r,list) else H(r)
        else:
            t=[n.type,o.identifier if n.type in("GROUP","GROUP_INPUT") else o.name,props(n)]
            if n.type=="VALUE": t.append(val(n.outputs[0].default_value))
            if n.type=="RGB": t.append(val(n.outputs[0].default_value))
            if n.type=="GROUP": t.append(canon(n.node_tree,seen))
            t.append([(i.name,sock(i)) for i in n.inputs if i.enabled]); r=H(t)
        memo[k]=r; return r
    return H([(n.type,[(i.name,sock(i)) for i in n.inputs if i.enabled]) for n in sorted(nt.nodes,key=lambda n:n.type) if n.type in("OUTPUT_MATERIAL","OUTPUT_WORLD","OUTPUT_LIGHT","GROUP_OUTPUT","COMPOSITE")])
a=sys.argv[sys.argv.index("--")+1:]; DUSK=json.loads(a[1].replace("'",'"')) if len(a)>1 else {}
s.frame_set(600)
dg=bpy.context.evaluated_depsgraph_get()
for m in bpy.data.materials:
    if m.users and m.node_tree: out["MAT "+m.name]=canon(m.evaluated_get(dg).node_tree,set())
out["WORLD"]=canon(s.world.evaluated_get(dg).node_tree,set())
for o in s.objects:
    if o.type=="LIGHT" and o.data.node_tree: out["LAMP "+o.name]=canon(o.evaluated_get(dg).data.node_tree,set())
g=getattr(s,"compositing_node_group",None)
if g: out["COMP"]=canon(g,set())
raw={}
if DUSK:
    for f in range(539,695):
        s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); w=s.world.evaluated_get(dg).node_tree
        for n in w.nodes:
            if n.type=="VALUE" and n.name in DUSK.get("Shader Nodetree",[])+DUSK.get("World Nodetree",[]): raw.setdefault("W "+n.name,set()).add(n.outputs[0].default_value)
        g=bpy.data.node_groups["S5_fogcol"].evaluated_get(dg); raw.setdefault("fogcol",set()).add(g.nodes["Value.001"].outputs[0].default_value)
json.dump(out,open(a[0],"w")); print("GRAPH",len(out),"dusk skipped at",sorted(dusk),"raw f539-694",{k:sorted(v) for k,v in raw.items()},"world tree",s.world.node_tree.name)
