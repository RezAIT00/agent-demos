"""06: measures the BUILT assets (not the layout they come from). Runs in Blender, no GPU:   python tools/bl.py assets/06/check06.py -- --quality mid [--only terrain,train,forest,perches,slide,mount,flight]
Prints one line per check, [ok] or [XX], and writes assets/06/check_<quality>.json."""
import argparse
import json
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import land06 as L
import shape06 as S
from core import assets, shots, world as W

ap = argparse.ArgumentParser()
ap.add_argument("--quality", default="mid")
ap.add_argument("--only", default="terrain,train,forest,perches,slide,mount,flight")
a = ap.parse_args()
ONLY = a.only.split(",")
UP = np.array([0, 0, 1.0])
RES = {}


def say(name, good, text):
    RES[name] = dict(ok=bool(good), text=text)
    print(f"[film] [{'ok' if good else 'XX'}] {name}: {text}")


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
ids = ["ENV_terrain", "ENV_lake", "ENV_viaduct", "ENV_forest", "ENV_mountains", "PRP_greattree"]
t0 = time.time()
assets.load_all(shots.Shot("SH010", 1, 480, "check", "", ids), sc, a.quality, {})
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
print(f"[film] loaded after {time.time() - t0:.1f} s")


# ------------------------------------------------------------------ geometry out of Blender
def tris(me):
    me.calc_loop_triangles()
    v = np.empty(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", v)
    t = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get("vertices", t)
    return v.reshape(-1, 3), t.reshape(-1, 3)


PLAIN, INST = {}, []                                 # name -> (V, F) in the world; (name of the emitter, name of the shape, 4x4)
SHAPES = {}
for i in dg.object_instances:
    o = i.object
    if o.type != "MESH":
        continue
    if i.is_instance:
        if o.data.name not in SHAPES:
            SHAPES[o.data.name] = tris(o.data)
        INST.append((i.parent.name, o.data.name, np.array(i.matrix_world)))
    else:
        v, f = tris(o.data)
        if len(f):
            m = np.array(i.matrix_world)
            PLAIN[o.name] = (v @ m[:3, :3].T + m[:3, 3], f)
IP = np.array([m[2][:3, 3] for m in INST]) if INST else np.zeros((0, 3))
INAME = np.array([m[0] for m in INST])
print(f"[film] {len(PLAIN)} objects, {len(INST)} instances, read after {time.time() - t0:.1f} s")


def bvh(names=(), inst=None, box=None):
    """A search tree over plain objects whose names start with one of `names`, plus the instances with the given indices.
    box: (low corner, high corner): only triangles that reach into it. Needed at hero quality: every needle of the tree as real geometry is 15 GB, the limit is 12."""
    Vs, Fs, n = [], [], 0

    def parts():
        for k in PLAIN:
            if names and k.startswith(tuple(names)):
                yield PLAIN[k]
        for k in (inst if inst is not None else ()):
            v, f = SHAPES[INST[k][1]]
            m = INST[k][2]
            yield v @ m[:3, :3].T + m[:3, 3], f
    for v, f in parts():
        if box is not None:
            t = v[f]
            f = f[((t.max(1) >= box[0]) & (t.min(1) <= box[1])).all(1)]
            if not len(f):
                continue
            used, f = np.unique(f, return_inverse=True)
            v, f = v[used], f.reshape(-1, 3)
        Vs.append(v)
        Fs.append(f + n)
        n += len(v)
    if not Vs:
        return None
    return BVHTree.FromPolygons(np.concatenate(Vs).tolist(), np.concatenate(Fs).tolist(), all_triangles=True)


def near(tree, X, limit=30.0):
    """Distance of each point to the nearest surface."""
    return np.array([(lambda r: r[3] if r[3] is not None else limit)(tree.find_nearest(V(p), limit)) for p in X]) if tree else np.full(len(X), limit)


# ------------------------------------------------------------------ terrain
if "terrain" in ONLY:
    T = bvh(["ENV_terrain_ground"])
    rng = np.random.default_rng(1)

    def err(x, y):
        z = np.asarray(W.ground_z(x, y), float)
        h = np.array([(lambda r: r[0].z if r[0] else np.nan)(T.ray_cast(V((p, q, 400.0)), V((0, 0, -1)))) for p, q in zip(x, y)])
        return h - z
    x, y = rng.uniform(-419, 419, 60000), rng.uniform(-619, 419, 60000)
    lowered = (np.hypot(x, y) < 23.0) | ((np.abs(x) < 5.8) & (y > -95.5) & (y < -19)) | (np.hypot(x, y + 135) < 36)
    e = err(x, y)[~lowered]
    say("terrain, whole valley", np.nanpercentile(np.abs(e), 99) < 0.15, "largest error %.2f m, 99.9 %% below %.3f, 99 %% below %.3f, median %.4f m; %d holes" % (np.nanmax(np.abs(e)), *np.nanpercentile(np.abs(e), (99.9, 99, 50)), np.isnan(e).sum()))
    x, y = rng.uniform(-64, 64, 60000), rng.uniform(-190, 60, 60000)
    lowered = (np.hypot(x, y) < 23.0) | ((np.abs(x) < 5.8) & (y > -95.5) & (y < -19)) | (np.hypot(x, y + 135) < 36)
    k = ~lowered & (y > -165)
    x, y = x[k], y[k]
    e = err(x, y)
    j = int(np.nanargmax(np.abs(e)))
    say("terrain, where people walk", np.nanmax(np.abs(e)) < 0.05, "largest error %.3f m at (%.1f, %.1f), 99 %% below %.4f m" % (abs(e[j]), x[j], y[j], np.nanpercentile(np.abs(e), 99)))
    q = rng.uniform(-1, 1, (4000, 2)) * (22, 22)
    q = q[np.hypot(*q.T) < 21.3]
    r = rng.uniform((-4.3, -93.5), (4.3, -21), (3000, 2))
    e = err(*np.concatenate([q, r]).T)
    say("terrain under 05's paving", e.max() < -0.04 and e.min() > -0.14, "lies %.3f to %.3f m below the paving" % (-e.max(), -e.min()))

# ------------------------------------------------------------------ train
if "train" in ONLY:
    n = W.rail_length()
    s = np.arange(0, n, 1.0)
    P = np.array([W.rail_at(q) for q in s])
    B = np.array([W.rail_at(q + 0.25) for q in s]) - np.array([W.rail_at(q - 0.25) for q in s])
    R = np.stack([B[:, 1], -B[:, 0], 0 * B[:, 0]], 1)
    R /= np.linalg.norm(R, axis=1, keepdims=True)
    trees = [k for k in range(len(INST)) if INST[k][0].startswith("ENV_forest") and np.hypot(P[:, 0] - IP[k, 0], P[:, 1] - IP[k, 1]).min() < 9]
    T = bvh(["ENV_terrain_ground", "ENV_viaduct", "ENV_lake", "PRP_greattree"], trees)
    bad, worst = 0, []
    gauge = [(o, h) for o in np.arange(-1.35, 1.351, 0.15) for h in np.arange(0.04, 4.26, 0.20)] + [(sg * o, 0.03) for sg in (-1, 1) for o in (1.42, 1.5, 1.58)]
    for i in range(len(s)):
        j = (i + 1) % len(s)
        for o, h in gauge:
            p, q = P[i] + R[i] * o + UP * h, P[j] + R[j] * o + UP * h
            d = q - p
            hit = T.ray_cast(V(p), V(d), float(np.linalg.norm(d)))
            if hit[0]:
                bad += 1
                worst.append((round(float(s[i])), round(float(o), 2), round(float(h), 2)))
    say("train gauge 1.35 x 4.25 m", bad == 0, f"{bad} hits on {len(s)} m of track with {len(trees)} trees beside it; first {worst[:4]}")
    top = [T.ray_cast(V(P[i] + R[i] * o + UP * 1.0), V((0, 0, -1)), 3.0)[0].z - P[i][2] for i in range(0, len(s), 5) for o in (-0.75, 0.75)]
    say("rail top on rail_at", max(map(abs, top)) < 0.02, "largest difference %.4f m" % max(map(abs, top)))

# ------------------------------------------------------------------ forest
if "forest" in ONLY:
    k = [i for i in range(len(INST)) if INST[i][0].startswith("ENV_forest_trees")]
    rad = {n: float(np.hypot(v[:, 0], v[:, 1]).max()) for n, (v, f) in SHAPES.items() if n.startswith("ENV_forest")}
    p = IP[k]
    r = np.array([rad[INST[i][1]] * np.linalg.norm(INST[i][2][:3, 0]) for i in k])
    g = L.footprint_gap(p[:, 0], p[:, 1]) - r
    say("trees and houses", g.min() > 0.3, "%d trees; closest bough to a wall or roof edge %.2f m, closest trunk %.2f m" % (len(k), g.min(), (g + r).min()))
    say("village floor free", np.hypot(p[:, 0], p[:, 1]).min() > 40 and not ((np.abs(p[:, 0]) - r < 13.5) & (p[:, 1] > -97) & (p[:, 1] < -20)).any(), "closest trunk to the Great Tree %.1f m" % np.hypot(p[:, 0], p[:, 1]).min())
    dz = p[:, 2] - L.ground_all(p[:, 0], p[:, 1])
    say("trees stand in the snow", dz.max() < 0.0 and dz.min() > -1.2, "foot %.2f to %.2f m below the surface" % (-dz.max(), -dz.min()))

# ------------------------------------------------------------------ perches
G = np.array([W.garland_point(u) for u in np.linspace(0, 1, 1200)])
if "perches" in ONLY or "slide" in ONLY:
    IT = np.array([n.startswith("PRP_greattree") for n in INAME])
if "perches" in ONLY:
    J = json.loads((HERE / "perches.json").read_text("utf-8"))
    spots = [(f"{q.n}", np.array(tuple(q.pos))) for q in W.perches()] + [("nest", np.array(tuple(W.nest())))]
    rec = S.recover()
    spots.append(("recover", np.asarray(rec, float)))
    out, good = [], True
    for n, p in spots:
        k = np.flatnonzero(IT & (np.linalg.norm(IP - p, axis=1) < 1.7))
        T = bvh(["PRP_greattree"], k, (p - (0.62, 0.62, 0.7), p + (0.62, 0.62, 1.6)))
        hit = T.ray_cast(V(p + UP * 0.45), V((0, 0, -1)), 2.0)[0]
        foot = hit.z - p[2] if hit else float("nan")
        room = near(T, [p + UP * h for h in np.arange(0.46, 0.91, 0.05)]).min()
        X = [p + np.array([0.16 * math.cos(b), 0.16 * math.sin(b), 0.45]) for b in np.arange(0, 6.2, 0.8)]                 # both feet, 16 cm from the middle
        z = [(lambda r: r[0].z - p[2] if r[0] else -9)(T.ray_cast(V(x), V((0, 0, -1)), 2.0)) for x in X]
        ok = -0.03 < foot < (0.06 if n == "10" else 0.03) and room > 0.385 and min(z) > -0.07
        good &= ok
        if not ok:                                                                          # what is in the way, and where
            c = min((T.find_nearest(V(p + UP * h)) for h in np.arange(0.46, 0.91, 0.05)), key=lambda r: r[3])[0]
            best = min(((np.linalg.norm(V2 - np.array(c), axis=1).min(), m) for m, V2 in ((INST[i][1] + "@" + INST[i][0], SHAPES[INST[i][1]][0] @ INST[i][2][:3, :3].T + INST[i][2][:3, 3]) for i in k)), default=(9, "-"))
            print(f"[film] perch {n}: nearest thing at {np.round(np.array(c) - p, 2)} from the perch; closest instance {best[1]} {best[0]:.3f} m away")
        out.append(f"{n}{'' if ok else '!'}: top {foot * 100:+.0f} cm, feet {min(z) * 100:+.0f}..{max(z) * 100:+.0f}, room {room:.2f}")
    # perch 10 carries 4 cm of loose snow above the published point: he sinks into it
    say("body 1.3 x 0.8 m on every perch", good, "; ".join(out))

# ------------------------------------------------------------------ slide
if "slide" in ONLY:
    d = np.linalg.norm(np.diff(G, axis=0), axis=1)
    s = np.r_[0, np.cumsum(d)]
    q = np.arange(0.45 * s[-1], s[-1], 0.25)
    P = np.stack([np.interp(q, s, G[:, i]) for i in range(3)], 1)
    room = []
    for i in range(0, len(P), 6):                                                  # 1.5 m of track at a time
        c = P[i:i + 6]
        lo, hi = c.min(0) - (0.75, 0.75, 0.0), c.max(0) + (0.75, 0.75, 1.65)
        k = np.flatnonzero(IT & ((IP > lo - 0.7) & (IP < hi + 0.7)).all(1))
        T = bvh(["PRP_greattree_wood", "PRP_greattree_bulbs", "PRP_greattree_bauble", "PRP_greattree_ornament", "PRP_greattree_depth", "PRP_greattree_candycane"], k, (lo, hi))
        room += [np.min([near(T, c + UP * h, 0.75) for h in (0.45, 0.70, 0.90)], 0)]
    room = np.concatenate(room)
    i = int(room.argmin())
    say("rider 1.3 x 0.8 m on the slide from u 0.45", room.min() > 0.40, "closest thing beside the garland %.2f m from his middle, at u %.2f" % (room.min(), q[i] / s[-1]))
    drop = lambda T: np.array([(lambda r: r[0].z if r[0] else np.nan)(T.ray_cast(V(p + UP * 0.8), V((0, 0, -1)), 2.0)) for p in P]) - P[:, 2]
    z, cloth = drop(bvh(["PRP_greattree_garland", "PRP_greattree_kicker_snow"])), drop(bvh(["PRP_greattree_garland"]))      # he rides on the cloth, over the last metres on the snow packed on it
    on = z[:-1] > cloth[:-1] + 0.001                                               # here snow lies on the cloth: up to 3.2 cm over the line since the landing of 22:07, the height 09 animated on (tools/_rideline.py)
    c, w = z[:-1][~on], z[:-1][on]
    say("channel lies on garland_point", not np.isnan(z[:-1]).any() and np.abs(c).max() < 0.02 and (not len(w) or (w.min() > -0.005 and w.max() < 0.035)),
        "bare cloth differs by at most %.3f m; packed snow lies %.3f to %.3f m over it" % (np.abs(c).max(), w.min() if len(w) else 0, w.max() if len(w) else 0))
    deep = (cloth[:-1] < -0.02) & ~(z[:-1] > cloth[:-1] + 0.01)                      # cloth that lies deeper must be under snow
    say("no cloth lies deep and bare", not deep.any(), "cloth at most %.3f m deep, over the last %.1f m; bare places: %d" % (-np.nanmin(cloth[:-1]), 0.25 * (np.abs(cloth[:-1]) > 0.02).sum(), deep.sum()))
    t = np.gradient(P, axis=0)
    h, inc = np.unwrap(np.arctan2(t[:, 1], t[:, 0])), np.degrees(np.arctan2(t[:, 2], np.hypot(t[:, 0], t[:, 1])))
    rad = 0.25 / np.maximum(np.abs(np.gradient(h)), 1e-6)
    say("slide is smooth", rad[4:-4].min() > 4.0 and np.abs(np.gradient(inc))[4:-4].max() < 4.5, "%.1f m; tightest turn radius %.1f m; steepest %.0f, kicker %+.0f degrees; slope changes at most %.1f degrees per 25 cm" % (q[-1] - q[0], rad[4:-4].min(), inc.min(), inc.max(), np.abs(np.gradient(inc))[4:-4].max()))

# ------------------------------------------------------------------ star mount
if "mount" in ONLY:
    X = np.concatenate([v[:, :3] for n, (v, f) in PLAIN.items() if n.startswith("PRP_greattree")] + [SHAPES[INST[k][1]][0] @ INST[k][2][:3, :3].T + INST[k][2][:3, 3] for k in np.flatnonzero(IT & (IP[:, 2] > 23.0) & (np.hypot(IP[:, 0], IP[:, 1]) < 2.0))]) if ("perches" in ONLY or "slide" in ONLY) else np.concatenate([v for n, (v, f) in PLAIN.items() if n.startswith("PRP_greattree")])
    nest = np.array(tuple(W.nest()))
    o = X[(X[:, 2] > 23.9) & (np.hypot(X[:, 0] - nest[0], X[:, 1] - nest[1]) > 0.62)]
    r = np.hypot(o[:, 0], o[:, 1])
    axis = o[r < 0.25]
    far = np.linalg.norm(o - (0, 0, 25.5), axis=1)
    say("star mount", axis[:, 2].max() < 24.36 and far.min() > 1.0, "leader ends at Z %.2f; nearest thing to the star's centre except the nest %.2f m; widest above 23.9 beside the nest's arms %.2f m" % (axis[:, 2].max(), far.min(), r.max()))

# ------------------------------------------------------------------ the flight of SH010
if "flight" in ONLY:
    from lib import flight010
    C = flight010.move().pos[96:300]
    k = [i for i in range(len(INST)) if INST[i][0].startswith("ENV_forest") and np.hypot(C[:, 0] - IP[i, 0], C[:, 1] - IP[i, 1]).min() < 16]
    T = bvh(["ENV_terrain_ground", "ENV_viaduct", "ENV_lake", "ENV_mountains"], k)
    r = near(T, C)
    i = int(r.argmin())
    w = r[:int(200 - 96)]
    say("camera of SH010, f97-300", r.min() > 0.25, "nearest surface %.2f m on f%d; f97-200 never closer than %.1f m; %d trees near its way" % (r.min(), 97 + i, w.min(), len(k)))
    y = np.arange(-168.5, -101, 0.5)
    hits = sum(1 for x in np.arange(-1.5, 2.51, 0.25) for z in np.arange(-0.48, 2.3, 0.25) if T.ray_cast(V((x, -101.0, z)), V((0, -1, 0)), 67.5)[0])
    say("path over the ice", hits == 0, f"{hits} rays blocked in x -1.5..2.5, y -169..-101, z -0.48..2.3")

f = HERE / f"check_{a.quality}.json"
f.write_text(json.dumps({**(json.loads(f.read_text("utf-8")) if f.exists() else {}), **RES}, indent=1), "utf-8")             # parts may be run on their own
print(f"[film] {sum(r['ok'] for r in RES.values())} of {len(RES)} checks passed, {time.time() - t0:.0f} s")
