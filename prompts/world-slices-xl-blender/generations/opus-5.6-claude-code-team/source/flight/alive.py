"""Still alive? Counts what really moves in a country between two scene frames 15 apart, per kind and per layer. ws.py cpu -- blender -b countries/us/us.blend --python flight/alive.py -- cc=us [f=812] [raw=1] [learn=1] [test=stop:traffic]
Copies (instances) are followed one by one, joined meshes by their points, water also by its material. Moving = more than 0.1 m. Fails when a kind that should move (flight/alive.json) has no mover."""
import bpy, sys, os, json, time, re, collections, numpy as np
t0 = time.time(); R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "flight")); sys.dont_write_bytecode = True; import memguard; memguard.start()
a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); cc = a["cc"]; sc = bpy.context.scene; H = json.load(open(os.path.join(R, f"countries/{cc}/handoff.json"), encoding="utf-8")); f0 = int(a.get("f", sum(H["near_frames"][0]) // 2)); f1 = f0 + 15; LAYERS = ("MAIN", "NEAR", "FAR", "CUT")
def show(l): l.exclude = l.hide_viewport = False; l.collection.hide_viewport = False; [show(c) for c in l.children]
show(bpy.context.view_layer.layer_collection); OF = {}
for n in LAYERS:
    c = bpy.data.collections.get(f"{cc}_{n}")
    for m in ([x.name for x in c.all_objects if x] if c else ()): OF[m] = n
for m in OF:
    o = bpy.data.objects.get(m)
    if o and not o.library: o.hide_viewport = False
geom = set()
def hook(sc_, d_): geom.update(u.id.original.name for u in d_.updates if u.is_updated_geometry and isinstance(u.id, bpy.types.Object))      # Blender tells only here what it worked out again
bpy.app.handlers.frame_change_post.append(hook)
def at(f):
    sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); P = {}
    for i in dg.object_instances:
        o = i.parent.original if i.is_instance else i.object.original
        if o.name not in OF or o.hide_render: continue
        m = i.matrix_world; t = m.translation; P[(o.name, tuple(i.persistent_id) if i.is_instance else 0)] = (t.x, t.y, t.z, i.object.original.name if i.is_instance else "", m[0][0], m[0][1], m[1][0], m[2][0], m[2][1], m[2][2])
    return P, dg
SRC = set()                                                               # objects that are only shown as copies: a walk on the spot happens in their own mesh
def points(dg):
    S = {}
    for n in SRC & geom:
        o = bpy.data.objects.get(n); me = o.evaluated_get(dg).data if o and o.type == "MESH" else None
        if me and len(me.vertices): v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); S["copy of " + n] = v.reshape(-1, 3)
    for n in geom:
        o = bpy.data.objects.get(n)
        if n not in OF or not o or o.type != "MESH" or o.hide_render: continue
        e = o.evaluated_get(dg); me = e.data; k = len(me.vertices) if me else 0
        if k: v = np.empty(k * 3, np.float32); me.vertices.foreach_get("co", v); M = np.array(e.matrix_world, np.float32); S[n] = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    return S
def mats(dg):                                                             # animated values inside materials (flowing water, foam, flicker)
    S = {}
    for m in bpy.data.materials:
        nt = m.node_tree
        if not nt or not nt.animation_data: continue
        ad = nt.animation_data; ev = m.evaluated_get(dg).node_tree; paths = {c.data_path for c in ad.drivers} | ({c.data_path for l in ad.action.layers for s in l.strips for b in s.channelbags for c in b.fcurves} if ad.action else set())
        try: S[m.name] = [float(np.sum(np.asarray(ev.path_resolve(p), float))) for p in sorted(paths)]
        except Exception: pass
    return S
at(f0); geom.clear(); A, dg = at(f1); SRC.update(p[3] for p in A.values() if p[3]); SA = points(dg); MA = mats(dg); B, dg = at(f0); SB = points(dg); MB = mats(dg); t1 = time.time()
run = {m for m in MA if m in MB and any(abs(x - y) > 1e-6 for x, y in zip(MA[m], MB[m]))}
LIVE = {n[8:] for n in SB if n[:8] == "copy of " and (len(SA.get(n, ())) != len(SB[n]) or float(np.abs(SA[n] - SB[n]).max()) > .02)}; SHIFT = {n[8:]: float(np.linalg.norm((SA[n] - SB[n]).mean(0))) for n in SB if n[:8] == "copy of " and len(SA.get(n, ())) == len(SB[n])}; SB = {n: v for n, v in SB.items() if n[:8] != "copy of "}
T = collections.defaultdict(lambda: [0, 0, 0., 0, 0, 0])                  # per object: copies, moving copies, largest step, points, moving points, copies that turn or change their pose on the spot
for k, p in B.items():
    q = A.get(k); r = T[(k[0], "")]; r[0] += 1
    if q is None: continue
    d = sum((x - y) ** 2 for x, y in zip(p[:3], q[:3])) ** .5; d = max(d, SHIFT.get(p[3], 0) if p[3] == q[3] else 0); r[1] += d > .1; r[2] = max(r[2], d); r[5] += d <= .1 and (p[3] != q[3] or p[3] in LIVE or max(abs(x - y) for x, y in zip(p[4:], q[4:])) > .02)
for n, v in SB.items():
    w = SA.get(n); r = T[(n, "")]; r[3] = len(v)
    if w is None or len(w) != len(v): r[4] = len(v); continue
    d = np.linalg.norm(w - v, axis=1); r[4] = int((d > .1).sum()); r[2] = max(r[2], float(d.max()))
W = collections.defaultdict(int)
for n, l in OF.items():
    o = bpy.data.objects[n]
    if o.type == "MESH" and any(s.material and s.material.name in run for s in o.material_slots): W[(n, l)] += 1
base = lambda n: re.sub(r"(\.\d+)+$", "", n); from kinds import kind; blend = os.path.join(R, f"countries/{cc}/{cc}.blend"); J = os.path.join(R, "flight/alive.json"); EXP = json.load(open(J, encoding="utf-8")) if os.path.exists(J) else {}
stop = a.get("test", "").replace("stop:", "").split(",") if a.get("test") else []          # self test: pretend these kinds do not move ("all" = everything)
G = collections.defaultdict(lambda: [0, 0, 0, 0., 0, 0, 0, 0, 0])            # objects, copies, moving copies, largest step, points, moving points, turning on the spot, joined meshes that move, objects with a running material
for (n, s), r in T.items():
    g = G[(OF[n], re.sub(r"\d+", "#", base(n)))]; z = 0 if stop and (stop == ["all"] or kind(n) in stop) else 1; j = r[4] * z if not (r[1] or r[5]) else 0; g[0] += 1; g[1] += r[0]; g[2] += r[1] * z; g[3] = max(g[3], r[2] * z); g[4] += r[3]; g[5] += r[4] * z; g[6] += r[5] * z; g[7] += j > 0; g[8] += ((n, OF[n]) in W) * z
if a.get("raw"):
    json.dump([[*k, *v] for k, v in G.items()], open(os.path.join(R, f"flight/work/alive_{cc}.json"), "w")); flow = collections.Counter((l, re.sub(r"\d+", "#", base(n))) for n, l in W); json.dump([[*k, v] for k, v in flow.items()], open(os.path.join(R, f"flight/work/alive_{cc}_flow.json"), "w"))
    print(f"RAW {cc} frames {f0} and {f1}: {len(B)} copies and objects, {sum(r[1] for r in T.values())} moving, {len(geom)} objects with new geometry, {len(run)} materials that run, {len(W)} objects with them | load+pose {t1 - t0:.0f} s, all {time.time() - t0:.0f} s", flush=True)
D = collections.defaultdict(lambda: [0, 0, 0, 0, 0]); moving = {}            # (layer, kind): copies, moving > 0.1 m, on the spot, joined meshes, running water
for (l, n), g in G.items():
    k = kind(n); d = D[(l, k)]; w = g[8] if k == "water" and not (g[2] or g[6] or g[7]) else 0; d[0] += g[1]; d[1] += g[2]; d[2] += g[6]; d[3] += g[7]; d[4] += w; moving[(l, n)] = g[2] + g[6] + g[7] + w
tot = {q: d[1] + d[3] if q[0] == "FAR" else sum(d[1:]) for q, d in D.items()}; KINDS = ("traffic", "trains", "boats", "walkers", "animals", "birds", "water", "air"); E = EXP.get(cc, {}); bad = []
print(f"ALIVE {cc} blend {time.strftime('%H:%M', time.localtime(os.path.getmtime(blend)))}, scene frames {f0} and {f1}, {time.time() - t0:.0f} s{', SELF TEST: ' + ','.join(stop) + ' stopped' if stop else ''} | moving = more than 0.1 m; in place = turns or walks on the spot; joined = many in one mesh")
print(f"ALIVE {cc} {'layer':5} {'kind':8} {'all':>6} {'moving':>7} {'in place':>8} {'joined':>6} {'running':>7} {'must':>5}")
for l in LAYERS:
    for k in KINDS:
        must = E.get("must", {}).get(l, {}).get(k, 0); d = D.get((l, k), [0] * 5); v = d[1] + d[3] if l == "FAR" else sum(d[1:])                  # far twins share the living meshes of the near ones, that alone does not count
        if not (must or v or d[0]): continue
        both = lambda q: tot.get(("MAIN", q), 0) + tot.get(("NEAR", q), 0); need = sum(E.get("must", {}).get(x, {}).get(k, 0) for x in ("MAIN", "NEAR"))
        if must and v < must and l in ("MAIN", "NEAR") and k in ("walkers", "animals", "birds", "air") and both(k) >= need:   # an owner may move these from MAIN to NEAR (still from far away), traffic, trains, boats and water may not
            print(f"ALIVE {cc} {l:5} {k:8} {d[0]:6} {d[1]:7} {d[2]:8} {d[3]:6} {d[4]:7} {must:5} ok, moves in {'NEAR' if l == 'MAIN' else 'MAIN'} now ({both(k)} of at least {need})"); continue
        r = "" if not must else "ok" if v >= must else "FAIL: NOTHING MOVES" if not v else "FAIL: TOO FEW"; bad += [f"{l} {k} {v} of at least {must}"] if r[:4] == "FAIL" else []; print(f"ALIVE {cc} {l:5} {k:8} {d[0]:6} {d[1]:7} {d[2]:8} {d[3]:6} {d[4]:7} {must or '-':>5} {r}")
old = [f"{l} {n} ({c})" for l, n, c in E.get("groups", []) if (l, n) in moving and not moving[(l, n)]]; gone = [f"{l} {n} ({c})" for l, n, c in E.get("groups", []) if (l, n) not in moving]
pose = [f"{l} {n} ({G[(l, n)][1]})" for (l, n), v in moving.items() if not v and l in ("MAIN", "NEAR") and re.search(r"_(walk|run|jog|march)(_L[#\d]+)?$", n)]
spot = [f"{l} {n} ({g[6]} of {g[1]})" for (l, n), g in G.items() if g[6] and not g[2] and l in ("MAIN", "NEAR") and re.search(r"_(walk|run|jog|march)(_L[#\d]+)?(_live)?$", n)]
if spot: print(f"ALIVE {cc} LOOK, legs walk but the person stays on the spot: " + ", ".join(spot))
if old: print(f"ALIVE {cc} LOOK, moved in the last good file and stands still now: " + ", ".join(old))
if gone: print(f"ALIVE {cc} not in this file any more (moved in the last good one): {len(gone)}: " + ", ".join(gone[:12]))
if pose: print(f"ALIVE {cc} LOOK, walking pose but standing still: " + ", ".join(pose))
if not E.get("must"): bad.append("no expectations in flight/alive.json")
print(f"ALIVE {cc} " + ("NOT A PASS: " + "; ".join(bad) if bad else "PASS"), flush=True)
if a.get("learn"):                                                        # after a look at the counts: write them down as the new standard. Must = 60 % of what moves now.
    EXP = json.load(open(J, encoding="utf-8")) if os.path.exists(J) else {}; EXP[cc] = {"file": time.strftime("%d %b %H:%M", time.localtime(os.path.getmtime(blend))), "must": {l: {k: max(1, int(tot[(l, k)] * .6)) for k in KINDS if tot.get((l, k), 0) and l != "CUT"} for l in LAYERS if any(tot.get((l, k), 0) for k in KINDS) and l != "CUT"}, "groups": sorted([l, n, v] for (l, n), v in moving.items() if v and kind(n) not in ("other", "scenery"))}
    json.dump(EXP, open(J, "w", encoding="utf-8"), indent=0); print(f"ALIVE {cc} written to flight/alive.json: {EXP[cc]['must']}")
