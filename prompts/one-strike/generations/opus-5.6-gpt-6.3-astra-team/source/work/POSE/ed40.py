p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a[:70]); s=s.replace(a,b)
r("def fix_rig(c, name):",'''def trim_under(c):
    """after settle(): cut the under robe away close behind the shoulder guards, they hide it there and it must never show through them"""
    import bmesh; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); u = next((o for o in c.objects if o.name.startswith("POSE_under_robe")), None); sh = [o for o in c.objects if "_sode." in o.name and o.type == 'MESH' and not o.hide_render]
    if not u or not sh: return
    b = _bvh(sh, dg); a, _ = _wm(u, dg); cut = {i for i, q in enumerate(a) if b.find_nearest(Vector(q), .032)[0] is not None}; bm = bmesh.new(); bm.from_mesh(u.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in cut], context='VERTS'); bm.to_mesh(u.data); bm.free(); print("POSE: under robe trimmed", len(cut), "of", len(a))
def fix_rig(c, name):''')
r("settle(c, rig, pn); import skirt;","settle(c, rig, pn); trim_under(c); import skirt;")
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
