"""LAWN maps: where grass grows, how high, how dry, which species. Everything is a function of world x, y (numpy arrays). Used by scatter.py (venv python, scipy)."""
import os, sys, json, math, numpy as np
from scipy.ndimage import map_coordinates
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, R + "/core")
import layout as L, ground
_G = {}
def noise(x, y, size, seed, oct=3, gain=.5):
    """fractal value noise, about -1..1, `size` = metres per feature"""
    x = np.asarray(x, float); y = np.asarray(y, float); o = np.zeros(np.broadcast(x, y).shape); a, t = 1., 0.
    for k in range(oct):
        s = (seed * 131 + k * 17) & 0xffff
        if s not in _G: _G[s] = np.random.default_rng(s).uniform(-1, 1, (256, 256))
        an = .5 + k * .9; u = (x * math.cos(an) - y * math.sin(an)) / size * 2 ** k + 50.3 * (k + 1); v = (x * math.sin(an) + y * math.cos(an)) / size * 2 ** k + 31.7
        o += a * map_coordinates(_G[s], [u.ravel(), v.ravel()], order=3, mode="wrap").reshape(o.shape); t += a * .62; a *= gain
    return o / t
def ss(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def seg(x, y, pts):
    d = np.full(np.broadcast(x, y).shape, 1e9)
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        dx, dy = bx - ax, by - ay; k = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1); d = np.minimum(d, np.hypot(x - ax - k * dx, y - ay - k * dy))
    return d
def rect(x, y, x0, x1, y0, y1):
    """signed distance to a rectangle, negative inside"""
    cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2; qx, qy = np.abs(x - cx) - hx, np.abs(y - cy) - hy
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0)
def poly(x, y, p):
    """signed distance to a closed polygon"""
    p = [tuple(q) for q in p]; d = seg(x, y, p + p[:1]); ins = np.zeros(d.shape, bool)
    for (ax, ay), (bx, by) in zip(p, p[1:] + p[:1]):
        c = (ay > y) != (by > y); ins ^= c & (x < (bx - ax) * (y - ay) / ((by - ay) if by != ay else 1e-12) + ax)
    return np.where(ins, -d, d)
def _load(p):
    try: return json.load(open(os.path.join(R, p)))
    except Exception: return None
FOOT = _load("work/YARD/footprints.json") or []
EDGES = _load("work/PLANTS/edges.json") or {}
TR = [(L.HERO_TREE["x"], L.HERO_TREE["y"], .42), (L.TREE2["x"], L.TREE2["y"], .17)]
P, E, F, S = L.PATIO, L.HOUSE_EXT, L.FENCE, L.SHED
PATH = [(-.12, 3.6), (-.35, 4.1), (-.95, 5.6), (-1.35, 7.45), (-2.2, 8.6), (-3.4, 9.9)]
def beds(x, y):
    o = []
    if "main_bed" in EDGES: o.append(poly(x, y, EDGES["main_bed"]))
    else: o += [rect(x, y, b["x0"], b["x1"], b["y0"], b["y1"]) for b in (L.BED_LEFT, L.BED_REAR)]
    return np.minimum.reduce(o)
SOFT = ("fence", "football", "tennis", "frisbee", "hose", "sprinkler", "lawn_chair")      # lying IN the grass: blades bent under them, nothing cut
def soft(x, y):
    d = np.full(np.broadcast(x, y).shape, 1e9)
    for q in FOOT:
        if q["name"].startswith(SOFT[1:]): d = np.minimum(d, (seg(x, y, [tuple(p) for p in q["line"]]) if "line" in q else np.hypot(x - q["x"], y - q["y"])) - q["r"])
    return d
def things(x, y):
    d = np.full(np.broadcast(x, y).shape, 1e9)
    if "veg_box" in EDGES: d = np.minimum(d, poly(x, y, EDGES["veg_box"]))
    for q in FOOT:
        if q["name"].startswith(SOFT): continue
        d = np.minimum(d, poly(x, y, q["poly"]) if "poly" in q else np.hypot(x - q["x"], y - q["y"]) - q.get("r", .04))
    return d
def maps(x, y):
    """dict of maps. dist* are metres to the nearest edge (negative = not lawn)."""
    m = {}; w = .012 * noise(x, y, .12, 3, 2)
    patio = rect(x, y, P["x0"], P["x1"], P["y0"], P["y1"]); house = rect(x, y, E["x0"], E["x1"], -12, 0); shed = rect(x, y, S["x"] - S["w"] / 2, S["x"] + S["w"] / 2, S["y"] - S["d"] / 2, S["y"] + S["d"] / 2)
    fence = np.minimum(np.minimum(x - F["left_x"], F["right_x"] - x), F["rear_y"] - y); bed = beds(x, y); tree = np.minimum.reduce([np.hypot(x - a, y - b) - r for a, b, r in TR]); thing = things(x, y)
    m["patio"], m["bed"], m["fence"], m["shed"], m["tree"], m["house"], m["thing"] = patio, bed, fence, shed, tree, house, thing
    m["free"] = np.minimum.reduce([patio, house, shed - .01, fence - .015, bed - .035, tree, thing]) + w          # >0 : grass may root here
    # --- wear: thin ground on the walking line, at the slab, round the trunk, by the shed door, in the side passages
    n1, n2 = noise(x, y, .55, 11), noise(x, y, .16, 12, 2); pd = seg(x, y, PATH)
    line = np.exp(-(pd / (.24 + .10 * n1)) ** 2) * (.62 + .45 * n1)
    slab = np.exp(-(np.hypot((x + .15) / .62, (y - 3.62) / .34)) ** 2) * (.85 + .4 * n2)
    trunk = np.exp(-(np.maximum(tree, 0) / (.75 + .3 * n1)) ** 2) * .75
    door = np.exp(-(np.hypot((x - 5.0) / .5, (y - 14.6) / .8)) ** 2) * .8
    side = ss(.3, -.8, y) * .55 + ss(3.4, 2.2, y) * (x < 0) * .12
    patch = ss(.62, .95, noise(x, y, .8, 13)) * .5
    m["wear"] = np.clip(np.maximum.reduce([line, slab, trunk, door, side, patch]) + .16 * n2 - .05, 0, 1)
    # --- shade (tree crown, fence foot, house side) and moss
    hx, hy = L.HERO_TREE["x"], L.HERO_TREE["y"]
    crown = np.exp(-(np.hypot(x - hx - 1.2, y - hy + 1.6) / 2.6) ** 2); m["shade"] = np.clip(crown + ss(.7, 0, fence) * .5 + ss(-1, -3, y) * .7, 0, 1)
    m["moss"] = np.clip(m["shade"] * 1.0 + .55 * noise(x, y, .5, 21) - .55, 0, 1) * ss(0, .1, tree + .15)
    # --- dryness: sun-baked middle and right, slab edge, noise at two scales
    sun = np.exp(-(np.hypot((x - 2.2) / 3.6, (y - 8.2) / 4.0)) ** 2)
    m["dry"] = np.clip(.18 + .28 * noise(x, y, 1.9, 31) + .20 * noise(x, y, .42, 32) + .17 * sun - .28 * m["shade"] + .25 * np.exp(-(np.maximum(patio, 0) / .13) ** 2) + .22 * m["wear"], 0, 1)
    m["lush"] = np.clip(.5 + .75 * noise(x, y, 1.1, 41), 0, 1)
    # --- height of the leaf tips relative to a 6.5 cm lawn
    fr = lambda d, k, a: a * np.exp(-(np.maximum(d, 0) / k) ** 2)
    ed = 1 + .8 * noise(x, y, .22, 51, 2)
    m["fringe"] = np.maximum.reduce([fr(patio, .055, .75), fr(fence, .13, 1.5), fr(shed, .10, 1.2), fr(tree, .12, .75), fr(thing, .06, .8), fr(bed - .03, .06, .55), fr(house, .12, .9) * (y < 0)]) * np.clip(ed, 0, 2)
    m["hgt"] = np.clip(.98 + .20 * noise(x, y, .7, 52) + .13 * noise(x, y, .18, 53, 2) + .16 * (m["lush"] - .5) - .42 * m["wear"] - .10 * (m["dry"] - .3), .38, 1.5) + m["fringe"]
    m["soft"] = 1 - .62 * ss(.035, -.005, soft(x, y)); m["hgt"] = m["hgt"] * m["soft"]; m["fringe"] = m["fringe"] * m["soft"]
    m["den"] = np.clip(1 - .93 * ss(.20, 1.12, m["wear"]), .09, 1) * np.clip(1 - .5 * m["moss"], .3, 1) * (.90 + .10 * noise(x, y, .3, 54))
    # --- species fields
    m["clover"] = np.clip(1.9 * (noise(x, y, 1.15, 61, 3) - .30) + .35 * noise(x, y, .25, 62, 2), 0, 1) * (1 - m["wear"]) * (1 - .7 * m["shade"])
    for cx, cy, r in ((.30, 5.30, .42), (-2.05, 5.05, .46), (-.1, 7.9, .50), (2.3, 6.9, .8)):   # patches placed where he looks down / around
        q = np.hypot(x - cx, y - cy) / (r * (1 + .45 * noise(x, y, .4, 63))); m["clover"] = np.maximum(m["clover"], np.exp(-q ** 4) * .9)
    m["fine"] = np.clip(.15 + m["shade"] * .7 + .45 * noise(x, y, .9, 64), 0, 1)
    m["crab"] = np.clip(np.exp(-(np.maximum(patio, 0) / .35) ** 2) * .55 + 1.2 * (noise(x, y, .8, 65) - .45), 0, .8) * (1 - m["shade"])
    m["annua"] = np.clip(.8 * (noise(x, y, .7, 66) - .1) + .25 * m["wear"], 0, .8)
    # --- mower stripes: 0.53 m passes, slightly diagonal, wandering, driven alternately up and down
    a = math.radians(7); u = (x * math.cos(a) + y * math.sin(a) + .05 * noise(x, y, 2.5, 71, 1)) / .53; m["stripe"] = np.sin(u * math.pi) / (np.abs(np.sin(u * math.pi)) + .25) * ss(.25, .7, np.minimum(fence, np.minimum(shed, np.minimum(tree, bed)))) * (y > 3.6); m["mow_yaw"] = math.pi / 2 - a
    return m
if __name__ == "__main__":
    from PIL import Image
    X, Y = np.meshgrid(np.arange(-8.2, 8.2, .02), np.arange(17.2, -4, -.02)); m = maps(X, Y); out = []
    for k in "free wear dry hgt den moss clover fine crab annua stripe fringe".split():
        v = m[k]; v = (v > 0) * 1. if k == "free" else (v - v.min()) / (np.ptp(v) + 1e-9); v = v * (.25 + .75 * (m["free"] > 0)); out.append(np.uint8(v[::3, ::3] * 255)); print(k, m[k].min().round(2), m[k].max().round(2), "mean on lawn", m[k][m["free"] > 0].mean().round(3))
    Image.fromarray(np.vstack([np.hstack(out[i:i + 6]) for i in (0, 6)])).save(R + "/work/LAWN/maps.png")
