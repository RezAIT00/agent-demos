"""publishes shared/animals.blend: walking and standing animals, full and light, and standing herds joined into one mesh.
blender -b --python lite.py        collections: an_<sp>_walk_lite (12 poses), an_<sp>_run_lite, an_<sp>_stand_lite, HERD_<SP>_A..C"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
bpy.ops.wm.read_factory_settings(use_empty=True); root = bpy.context.scene.collection; g = np.random.default_rng(3)
SP = dict(wildebeest=(520, ("walk", "gallop", "stand"), 40, 2.3), zebra=(560, ("walk", "gallop", "stand"), 24, 2.4), cattle=(560, ("walk", "stand"), 24, 2.6), gazelle=(380, ("walk", "gallop", "stand"), 26, 2.2), giraffe=(620, ("walk", "stand"), 6, 9.0), elephant=(760, ("walk",), 9, 5.0), horse=(560, ("walk", "gallop", "stand"), 18, 3.0), kangaroo=(480, ("hop", "stand"), 14, 4.0))
MARCH = dict(wildebeest=(4, 15, 9.0, 12.0, 330), zebra=(2, 10, 8.0, 10.0, 360), cattle=(2, 12, 9.0, 9.0, 380), elephant=(2, 6, 9.0, 17.0, 620), gazelle=(1, 12, 9.0, 8.0, 260), horse=(1, 9, 9.0, 10.0, 380))
SP["lion"] = (900, ("stand",), 0, 1); SP.pop("kangaroo")
only = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else list(SP)
def lite(o, n):
    me = o.data; t = tris(me); q = bpy.data.objects.new("t", me); root.objects.link(q)
    if t > n*1.1:
        r = n/t
        for _ in range(3):
            w = q.modifiers.new("w", "WELD"); w.merge_threshold = .0008; m = q.modifiers.new("d", "DECIMATE"); m.ratio = r; dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(q.evaluated_get(dg)); q.modifiers.clear(); k = tris(me2)
            if k <= n*1.25: break
            if _ < 2: r *= n/k; bpy.data.meshes.remove(me2)
    else: me2 = me.copy()
    bpy.data.objects.remove(q); me2.shade_smooth() if hasattr(me2, "shade_smooth") else None; return me2
for sp in only:
    n, gaits, hn, gap = SP[sp]; path = f"countries/ke/assets/an_{sp}.blend"
    if not os.path.exists(P(path)): print("no", sp); continue
    C, _ = append(path, [f"pose_{sp}_{q}" for q in gaits] + ["pose_lion"]*(sp == "lion")); st = None
    if sp == "lion": C["pose_lion_stand"] = C.pop("pose_lion")
    for q in gaits:
        c = C.get(f"pose_{sp}_{q}")
        if c is None: print("missing", sp, q); continue
        obs = sorted(c.objects, key=lambda o: o.name); k = len(obs); pick = obs if q == "stand" else [obs[int(round(i*k/12)) % k] for i in range(12)]; nm = dict(gallop="run", hop="run").get(q, q); lc = coll(f"an_{sp}_{nm}_lite", root); lc.use_fake_user = True
        for i, o in enumerate(pick): me = lite(o, n); me.name = f"l_{sp}_{nm}_{i:02d}"; lc.objects.link(bpy.data.objects.new(me.name, me))
        print("LITE", sp, nm, len(pick), [tris(o.data) for o in list(lc.objects)[:4]], flush=True)
        if q == "stand" or (st is None and q == gaits[-1]): st = [o for o in lc.objects]
    # joined herds, loose oval groups that mostly face one way
    for v in "ABC" if hn else "":
        obs = []; pts = []
        while len(pts) < hn:
            p = g.normal(0, 1, 2)*[gap*math.sqrt(hn)*.42, gap*math.sqrt(hn)*.30]
            if all(np.hypot(*(p-q)) > gap*.62 for q in pts): pts.append(p)
        hd = g.uniform(0, 6.28); tmp = coll("tmp", root)
        for p in pts: o = st[g.integers(len(st))]; q = bpy.data.objects.new("h", o.data.copy()); s = g.uniform(.86, 1.05)*(1 if g.random() > .16 else .62); q.data.transform(Matrix.Translation((*p, 0)) @ Matrix.Rotation(hd + g.normal(0, .8), 4, "Z") @ Matrix.Scale(s, 4)); tmp.objects.link(q); obs.append(q)
        with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs, selected_editable_objects=obs): bpy.ops.object.join()
        o = obs[0]; o.name = o.data.name = f"HERD_{sp.upper()}_{v}"; h = coll(f"HERD_{sp.upper()}_{v}", root); h.use_fake_user = True; h.objects.link(o); tmp.objects.unlink(o); print("HERD", o.name, tris(o.data), "size", [round(d, 1) for d in o.dimensions], flush=True)
    # marching groups: 12 poses of a joined group in step with itself, one instance per group. every animal has its own beat
    if sp in MARCH:
        nv, na, wx, wy, tn = MARCH[sp]; W = sorted(bpy.data.collections[f"an_{sp}_walk_lite"].objects, key=lambda o: o.name); W = [lite(o, tn) for o in W]
        for v in "ABCD"[:nv]:
            pts = []; tr = 0; k_ = wx*wy/na
            while len(pts) < na:
                p = g.uniform(-.5, .5, 2)*[wx, wy]; tr += 1
                if all(np.hypot((p-q)[0]*1.5, (p-q)[1]) > math.sqrt(k_)*(1.05 if tr < 4000 else .8) for q in pts): pts.append(p)
            ph = g.integers(0, 12, na); hd = g.normal(0, .13, na); sc = np.where(g.random(na) < .14, .60, g.uniform(.88, 1.05, na)); c = coll(f"MARCH_{sp.upper()}_{v}", root); c.use_fake_user = True
            for k in range(12):
                obs = []; tmp = coll("tmp", root)
                for i, p in enumerate(pts): q = bpy.data.objects.new("h", W[(k + ph[i]) % 12].copy()); q.data.transform(Matrix.Translation((*p, 0)) @ Matrix.Rotation(hd[i], 4, "Z") @ Matrix.Scale(sc[i], 4)); tmp.objects.link(q); obs.append(q)
                with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs, selected_editable_objects=obs): bpy.ops.object.join()
                o = obs[0]; o.name = o.data.name = f"march_{sp}_{v}_{k:02d}"; c.objects.link(o); tmp.objects.unlink(o)
            print("MARCH", c.name, len(c.objects), tris(o.data), flush=True)
    for c in C.values():
        for o in list(c.objects): m = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(m) if m.users == 0 else None
        bpy.data.collections.remove(c)
for im in bpy.data.images: shrink(im, 512)
for c in list(root.children): 
    if c.name == "tmp": bpy.data.collections.remove(c)
print("PURGED", bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True), len(bpy.data.meshes)); ws.save("shared/animals.blend"); print("SAVED", [round(i.size[0]*i.size[1]*4/1e6, 1) for i in bpy.data.images])
