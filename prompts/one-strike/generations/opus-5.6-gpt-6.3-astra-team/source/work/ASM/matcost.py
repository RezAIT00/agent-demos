"""-- S02 frame : which materials cost the time. Groups by name prefix; each group replaced by grey, min of repeats."""
import sys, os, time, json, collections; sys.path.insert(0, "core")
import shot; from common import *
a = args(); sid = a[0]; f = int(a[1]); budget = float(a[2]) if len(a) > 2 else 75
bpy.ops.wm.open_mainfile(filepath=P("render/scenes", sid + ".blend")); S = shot.Shot(sid); s = S.scene = bpy.context.scene; c = s.cycles
shot.settings(S, 32, .4, final=True); c.use_adaptive_sampling = False; c.use_denoising = False; s.frame_set(f); grey = S.mat("CLAY", (.1, .1, .1), .3)
def once(): t = time.perf_counter(); bpy.ops.render.render(); return time.perf_counter() - t
def go(n=3): once(); return min(once() for _ in range(n))
slots = collections.defaultdict(list)
for o in s.objects:
    if o.hide_render: continue
    for sl in o.material_slots:
        if sl.material and not any('VOLUME' in n.type for n in (sl.material.node_tree.nodes if sl.material.node_tree else [])): slots["_".join(sl.material.name.split("_")[:1])].append(sl)
def nodes(m): 
    n = 0; st = [m.node_tree] if m.node_tree else []
    while st: t = st.pop(); n += len(t.nodes); st += [x.node_tree for x in t.nodes if x.type == 'GROUP' and x.node_tree]
    return n
sys.path.insert(0, P("tools")); import qlock; go(1); W = time.time(); L = qlock.lease(); print(f"MATCOST exclusive after {time.time()-W:.0f}s with {len(L)} extra slots", flush=True); t0 = time.time(); base = [go()]; print(f"MATCOST {sid} f{f} base {base[0]:.2f}s", flush=True); rows = []
for k, sl in sorted(slots.items(), key=lambda x: -len(x[1])):
    if time.time() - t0 > budget: print("MATCOST budget reached before", k); break
    old = [(x, x.link, x.material) for x in sl]
    for x, l, m in old:
        try: x.material = grey
        except Exception: pass
    t = go(1)
    for x, l, m in old:
        try: x.material = m
        except Exception: pass
    b = base[0]; rows.append((base[0] - t, k, t, max(nodes(m) for _, _, m in old), max((nodes(m), m.name) for _, _, m in old)[1])); print(f"MATCOST {k:14s} grey -> {t:5.2f}s  saves {100*(base[0]-t)/base[0]:4.0f} %  (base now {b:.2f}) biggest shader {rows[-1][4]} {rows[-1][3]} nodes", flush=True)
for nm, kv in (("max_bounces 6", dict(max_bounces=6)), ("max_bounces 4", dict(max_bounces=4)), ("glossy 2", dict(glossy_bounces=2)), ("diffuse 1", dict(diffuse_bounces=1)), ("transparent 6", dict(transparent_max_bounces=6)), ("light tree off", dict(use_light_tree=False))):
    old = {k: getattr(c, k) for k in kv}; [setattr(c, k, v) for k, v in kv.items()]; t = go(1); [setattr(c, k, v) for k, v in old.items()]; print(f"MATCOST {nm:14s} {t:5.2f}s", flush=True)
print(f"MATCOST base again {go(2):.2f}s; lease {time.time()-t0:.0f}s"); qlock.unlease(L)
