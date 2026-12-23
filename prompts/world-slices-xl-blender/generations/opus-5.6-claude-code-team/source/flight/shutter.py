"""Exposure time of every film frame as a share of the frame (order of the orchestrator, 22 Dec): sharp lands. .22 everywhere, .26 in the fold, up to .35 only in the opening dive, the fall into the core and the slam. Smooth in between.
.14 in CLOSE (orchestrator, 22 Dec 08:47): the fast turns, the pagoda, and where the camera passes so close that .22 smears more than about 25 px (flight/smear_all.py); ramps of 10 frames. Nothing before film 146.
curve(film frame, scene frame) is used by build_film.py. `python flight/shutter.py flight.json=flight_shutter.json [flight_scene.json=...]` writes it into the named files and proves that nothing else changed."""
import json, os, re, sys, numpy as np
CLOSE = [(234, 324), (469, 484), (618, 674), (782, 798), (838, 880), (944, 980), (1018, 1046), (1138, 1181), (1254, 1275), (1299, 1326), (1358, 1366), (1454, 1464)]
H = os.path.dirname(os.path.abspath(__file__))
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def curve(f, s):
    f, s = np.asarray(f, float), np.asarray(s, float); base = .22 + .04 * ss(1424, 1442, s) * (s <= 1622.5); hump = lambda a, b, c, d: ss(a, b, f) * (1 - ss(c, d, f))
    base = base - .08 * np.maximum.reduce([hump(a - 10, a, b, b + 10) for a, b in CLOSE])
    return np.round(base + (.35 - base) * np.maximum.reduce([hump(44, 62, 88, 106), hump(2008, 2034, 2046, 2068), hump(2146, 2162, 2175, 2192)]), 4)
if __name__ == "__main__":
    A = json.load(open(os.path.join(H, "flight.json"))); B = json.load(open(os.path.join(H, "flight_scene.json"))); S = np.array([e["scene_frame"] for e in A]); N = len(A); v = curve(np.arange(1, N + 1), S)
    TO = dict(x.split("=") for x in sys.argv[1:])
    for name, L, w in (("flight.json", A, v), ("flight_scene.json", B, [v[min(range(max(0, j - 1), min(N, j + 2)), key=lambda i: abs(S[i] - f))] for f in range(1, len(B) + 1) for j in [int(np.searchsorted(S, f))]])):
        if name not in TO: continue
        raw = open(os.path.join(H, name)).read(); was = [e["shutter"] for e in L]
        for e, x in zip(L, w): e["shutter"] = float(x)
        p = os.path.join(H, TO[name]); json.dump(L, open(p + ".tmp", "w")); new = open(p + ".tmp").read(); bare = lambda t: re.sub(r'"shutter": [0-9.]+', '"shutter": X', t); assert bare(raw) == bare(new) and raw.count('"shutter"') == len(L), "something else changed"; os.replace(p + ".tmp", p); y = np.array([e["shutter"] for e in json.load(open(p))]); ch = np.flatnonzero(np.abs(y - was) > 1e-9) + 1; r = np.split(ch, np.flatnonzero(np.diff(ch) > 1) + 1) if len(ch) else []
        print(f"{TO[name]}: {len(y)} entries; text identical to {name} except for the shutter numbers; {len(ch)} frames changed, first {ch.min() if len(ch) else '-'}, last {ch.max() if len(ch) else '-'}; min {y.min()}, max {y.max()}, largest step {np.abs(np.diff(y)).max():.4f} (before {np.abs(np.diff(was)).max():.4f})")
        for q in r: flat = q[y[q - 1] <= .1401]; print(f"   {q[0]}-{q[-1]}: {y[q - 1].min()} at {flat[0]}-{flat[-1]}" if len(flat) else f"   {q[0]}-{q[-1]}: down to {y[q - 1].min()}")
