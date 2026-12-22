"""Collects parts/*.blend into one LIVING collection, adds the animation (seat and arm dents from core/body_events.json, curtains from core/wind.py) and writes work/LIVING/LIVING.blend.  -- --publish also copies it to publish/"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from livlib import *
import json, shutil, importlib
import layout as L, wind
sc = fresh(); sc.frame_end = L.FRAMES; top = coll("LIVING"); PART = ("rug", "cases", "chair", "sofa", "curtains")
for p in PART:
    f = os.path.join(PARTS, p + ".blend")
    if not os.path.exists(f): log("!! missing part", p); continue
    with bpy.data.libraries.load(f, link=False) as (s, d): d.collections = [c for c in s.collections if c == "LIVING_" + p]
    for c in d.collections: top.children.link(c)
def rd(n): f = os.path.join(ROOT, "core", n); return json.load(open(f)) if os.path.exists(f) else {}
ev, be = rd("events.json"), rd("body_events.json"); T = np.arange(L.FRAMES) / L.FPS; ch = be.get("chair", {}) if isinstance(be, dict) else {}; beats = ev.get("beats_s", {}) if isinstance(ev, dict) else {}
log("beats", {k: beats[k] for k in list(beats)[:12]} if isinstance(beats, dict) else type(beats)); log("chair events", json.dumps(ch)[:600])
def curve(name, default):
    """per-frame curve from BODYANIM if present, else my default"""
    c = ch.get(name)
    if isinstance(c, list) and len(c) and not isinstance(c[0], (list, dict)): c = np.array(c, float); k = np.arange(max(0, L.FRAMES - len(c))) / L.FPS; rest = .35 if name == 'seat_load' else 0.; return np.concatenate([c, rest + (c[-1] - rest) * np.exp(-k / 9.)])[:L.FRAMES]
    return default
t_off = float(ch.get("seat_off", 117)) / L.FPS; un = ss(t_off - .20, t_off + .15, T); after = np.maximum(T - t_off - .15, 0); seat_d = 1 - un * (1 - (.35 + .30 * np.exp(-after / .8) + .35 * np.exp(-after / 9.))); seat = np.maximum(curve("seat_load", seat_d), np.where(T > t_off, .35 + .30 * np.exp(-after / .8) * un + .30 * np.exp(-after / 9.) * un, 0.) * un)
def press(side, off): return curve("press_" + side, .21 + .79 * ss(3.15, 3.65, T) * 1. - (ss(off - .12, off + .10, T) * (1. - .16 * np.exp(-np.maximum(T - off - .1, 0) / 2.5))))
LG = 7.   # indoor() is a faint draught: 7x gives 1-3 cm at the hem
P = dict(L=press("L", 4.25), R=press("R", 4.15))
for k_ in P: i_ = int(np.argmax(P[k_])); P[k_] = np.where(np.arange(L.FRAMES) > i_, np.maximum(P[k_], .20 * np.exp(-np.maximum(T - i_ / L.FPS - .5, 0) / 3.)), P[k_])      # foam creeps back
def key(o, name, vals, every=1):
    k = o.data.shape_keys.key_blocks.get(name)
    if not k: return
    v = np.asarray(vals, float); fr = [i for i in range(len(v)) if i in (0, len(v) - 1) or abs(v[i] - v[i - 1]) > 1e-5 or abs(v[min(i + 1, len(v) - 1)] - v[i]) > 1e-5]; k.keyframe_insert("value", frame=1); a = o.data.shape_keys.animation_data.action; fc = next(x for lay in a.layers for st in lay.strips for cb in st.channelbags for x in cb.fcurves if x.data_path.endswith(f'["{name}"].value'))
    fc.keyframe_points.clear(); fc.keyframe_points.add(len(fr)); fc.keyframe_points.foreach_set("co", np.array([(i + 1, v[i]) for i in fr], np.float32).ravel()); [setattr(q, "interpolation", "LINEAR") for q in fc.keyframe_points]; fc.update()
for o in top.all_objects:
    if not getattr(o.data, "shape_keys", None): continue
    if "chair_seat" in o.name: key(o, "dent", seat)
    elif "chair_arm_L" in o.name: key(o, "press", P["L"])
    elif "chair_arm_R" in o.name: key(o, "press", P["R"])
    elif "curtain_" in o.name:
        far = "curtain_L" in o.name; g = np.array([wind.indoor(float(t)) for t in T]); lag = .5 if far else .15; g2 = np.array([wind.indoor(max(0., float(t) - lag)) for t in T]); amp = .55 if far else 1.; phi = 1.7 if far else 0.; w0 = 2 * np.pi * (.37 if far else .41); lean = LG * np.clip(g2, 0, 1.5) ** 1.3 * amp; live = np.convolve(np.pad(g2, 20, mode="edge"), np.ones(41) / 41, "valid") * amp * 3.
        key(o, "sway", lean * (.75 + .25 * np.sin(w0 * T + phi))); key(o, "side", lean * .5 * np.sin(w0 * .83 * T + phi + 1.)); a = 2 * np.pi * .33 * T + phi; key(o, "wave_sin", live * .9 * np.cos(a)); key(o, "wave_cos", -live * .9 * np.sin(a)); b = 2 * np.pi * .55 * T + phi; key(o, "ripple_sin", live * .8 * np.cos(b)); key(o, "ripple_cos", -live * .8 * np.sin(b))
        log(o.name, "sway mm at 1,300,420,800,1600,1790:", [round(float(100 * (lean * (.75 + .25 * np.sin(w0 * T + phi)))[f - 1]), 1) for f in (1, 300, 420, 800, 1600, 1790)])
log("seat load at frames 1,110,125,135,200,1500,1790:", [round(float(seat[f - 1]), 2) for f in (1, 110, 125, 135, 200, 1500, 1790)], "press L/R 1,100,115,125,140:", [(round(float(P["L"][f - 1]), 2), round(float(P["R"][f - 1]), 2)) for f in (1, 100, 115, 125, 140)])
for lib in (bpy.data.meshes, bpy.data.materials, bpy.data.hair_curves, bpy.data.images, bpy.data.node_groups, bpy.data.actions):
    for x in lib:
        if not x.name.startswith("LIVING"): x.name = "LIVING_" + x.name
seen = {}                                                        # one material per name
for m in list(bpy.data.materials):
    b = m.name.rsplit(".", 1)[0] if m.name[-4:-3] == "." else m.name
    if b in seen and seen[b] is not m: m.user_remap(seen[b])
    else: seen[b] = m
for m in bpy.data.materials: m.cycles.emission_sampling = "NONE"
sc.frame_set(1); bpy.ops.outliner.orphans_purge(do_recursive=True)
out = os.path.join(HERE, "LIVING.blend"); tmp = os.path.join(HERE, f"LIVING.{os.getpid()}.tmp.blend"); bpy.ops.wm.save_as_mainfile(filepath=tmp, relative_remap=True, compress=True); os.replace(tmp, out); log("built", out, f"{os.path.getsize(out) / 1e6:.0f} MB", len(top.all_objects), "objects")
if "--publish" in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "publish", "LIVING.tmp.blend"), relative_remap=True, compress=True); os.replace(os.path.join(ROOT, "publish", "LIVING.tmp.blend"), os.path.join(ROOT, "publish", "LIVING.blend")); log("published")
