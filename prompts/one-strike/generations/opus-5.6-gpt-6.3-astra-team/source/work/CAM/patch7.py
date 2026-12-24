p='work/CAM/previz.py'; s=open(p).read()
a=s.index("def freeze(co):"); b=s.index("def rainy(")
s=s[:a]+'''def fz_colour(n, who):
    l = n.lower()
    for ks, c in ((("blade", "steel", "ha_"), (.8, .85, .95)), (("gold", "brass", "crest"), (.85, .6, .2)), (("hair", "mane", "yak"), (.85, .84, .8)), (("horn",), (.10, .08, .07)), (("lace", "lacing", "odoshi", "cord"), (.16, .19, .34) if who == "A" else (.62, .60, .55)),
                  (("cloth", "hakama", "silk", "linen"), (.10, .11, .14) if who == "A" else (.20, .10, .09)), (("mask", "face", "somen", "oni"), (.24, .25, .29) if who == "A" else (.60, .08, .06)), (("iron",), (.20, .20, .22))):
        if any(k in l for k in ks): return c
    return (.15, .16, .20) if who == "A" else (.45, .10, .08)
def cache(who, pose):
    """publish/SAM -> light static copy (vertex clustering), tmp/cam/cache/*.npz, rebuilt only when the file changed"""
    import numpy as np, time as T
    src = P("publish", f"SAM_{who}_{pose}.blend"); fn = P("tmp/cam/cache", f"{who}_{pose}.npz"); os.makedirs(os.path.dirname(fn), exist_ok=True)
    if os.path.exists(fn) and os.path.getmtime(fn) >= os.path.getmtime(src): return fn
    c = coll("LIVE"); 
    for k in range(6):
        try: co = fighter(who, pose, c, None); break
        except OSError: T.sleep(2)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); buckets = {}; todo = {}
    names = {o.name for o in list(co.all_objects) + list(c.objects) if not o.hide_render}
    for i in dg.object_instances:
        o = i.object.original; root = i.parent.original if i.is_instance and i.parent else o
        if root.name in names and o.type in ('MESH', 'CURVE') and o.name in bpy.data.objects: todo.setdefault(o.name, []).append(np.array(i.matrix_world))
    for nm, mats in todo.items():
        ob = bpy.data.objects[nm]; oe = ob.evaluated_get(dg); me = oe.to_mesh(); n = len(me.vertices)
        if n and len(me.polygons):
            v = np.empty(n * 3, 'f'); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get("vertices", t); t = t.reshape(-1, 3)
            m = next((x for x in ob.data.materials if x), None); k = (m.name if m else "none") + "|" + nm
            for M in mats:
                w = v @ M[:3, :3].T + M[:3, 3]; g = .0022 if any(q in nm.upper() for q in ("MASK", "KATANA", "HANDS")) else .0045
                q = np.round(w / g).astype(np.int64); h = (q[:, 0] + 4000) * 100000000 + (q[:, 1] + 4000) * 10000 + q[:, 2] + 100; _, first, inv = np.unique(h, return_index=True, return_inverse=True)
                tt = inv.reshape(-1)[t]; tt = tt[(tt[:, 0] != tt[:, 1]) & (tt[:, 1] != tt[:, 2]) & (tt[:, 0] != tt[:, 2])]
                if len(tt): b = buckets.setdefault(fz_colour(k, who), [[], [], 0]); b[0].append(w[first].astype('f')); b[1].append(tt.astype('i') + b[2]); b[2] += len(first)
        oe.to_mesh_clear()
    d = {}
    for i, (col, (vs, ts, n)) in enumerate(buckets.items()): d[f"c{i}"] = np.array(col); d[f"v{i}"] = np.concatenate(vs); d[f"t{i}"] = np.concatenate(ts)
    np.savez(fn[:-4] + "_tmp.npz", **d); os.replace(fn[:-4] + "_tmp.npz", fn); print("CACHED", who, pose, sum(b[2] for b in buckets.values()), "verts"); return fn
def frozen(who, pose, c):
    import numpy as np
    d = np.load(P("tmp/cam/cache", f"{who}_{pose}.npz")); out = coll(f"FZ_{who}")
    for i in range(sum(k[0] == "c" for k in d.files)):
        v, t = d[f"v{i}"], d[f"t{i}"].ravel(); me = bpy.data.meshes.new("FZ"); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); me.loops.add(len(t)); me.loops.foreach_set("vertex_index", t)
        me.polygons.add(len(t) // 3); me.polygons.foreach_set("loop_start", np.arange(0, len(t), 3, dtype='i')); me.update(calc_edges=True); me.shade_smooth(); me.materials.append(mat(f"FZ{who}{i}", tuple(float(x) for x in d[f"c{i}"]))); out.objects.link(bpy.data.objects.new("FZ", me))
    return out
'''+s[b:]
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("            co = fighter(w, pose, c, sid)\n            co = freeze(co)\n","            co = frozen(w, pose, c)\n")
r("s = bpy.context.scene\nfor sid in a.shots.split(\",\"):","if a.shots.startswith('cache'):\n    for q in a.shots.split(':')[1:]: reset(); cache(*q.split('_'))\n    sys.exit()\ns = bpy.context.scene\nfor sid in a.shots.split(\",\"):")
open(p,'w').write(s)
p='work/CAM/animatic.sh'; s=open(p).read()
a=s.index("if [ -n"); b=s.index("grep -h")
s=s[:a]+'''Q="$PY tools/q.py cpu --timeout 170 -- --python work/CAM/previz.py --"
for q in A_STANCE B_STANCE A_CLASH B_CLASH A_AFTER B_AFTER; do $Q cache:$q > $D/log/$q.txt 2>&1 & done; wait
S="${*:-S01 S02 S03 S04 S05,S06,S07 S08 S09 S10}"
for g in $S; do case $g in S01|S09) $Q $g --range 1-60 --out $D >$D/log/$g.a.txt 2>&1 & $Q $g --range 61-156 --out $D >$D/log/$g.b.txt 2>&1 & ;; *) $Q $g --out $D > $D/log/$g.txt 2>&1 & ;; esac; done; wait
'''+s[b:].replace("^PREVIZ","^PREVIZ\\|^CACHED")
open(p,'w').write(s)
