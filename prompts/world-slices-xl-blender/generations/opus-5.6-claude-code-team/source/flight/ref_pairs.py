"""Approved stills of a country (left) beside finished film frames (right), same scene frame: what should be there and is missing?
python flight/ref_pairs.py png=renders/frames_png[,folder2] [cc=jp,eg,...] [tol=2] [frames=265-321] [max=12] [w=880] [out=flight/work/final/ref]"""
import sys, os, re, json, glob, numpy as np, cv2
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); A = dict(x.split("=", 1) for x in sys.argv[1:]); O = A.get("out", "flight/work/final/ref"); os.makedirs(O, exist_ok=True); W = int(A.get("w", 880)); H = W * 9 // 16; TOL, MAX = float(A.get("tol", 2)), int(A.get("max", 12))
F = json.load(open("flight/flight.json")); F = F["frames"] if isinstance(F, dict) else F; SC = {e["f"]: float(e.get("scene_frame") or e["f"]) for e in F}
G = dict(jp=["cp2_f*.png", "p_f*.png", "clip/jp_*.jpg"], eg=["cp2_f*.png", "clip/eg_*.jpg"], br=["c9_0*.png", "nb_0*.png", "w_0649.png", "cp2_0*.png", "q_0735.png"], us=["cp2f/f*.jpg", "last4/f*.jpg", "last5/f*.jpg", "last_final/f*.jpg", "fix2/pub/f*.jpg", "cp2c/f772.jpg", "cp2d/f818.jpg", "last3/f888.jpg"], au=["cp2_f*.png"], ke=["cp2_film_f*.png", "new_f*.png"])
G["is"] = ["cp2_0*.png", "clip/0*.jpg"]; G["in"] = ["cp2a/f*.jpg", "cp2/f*.jpg"]
a0, a1 = map(int, A.get("frames", "1-9999").split("-")); have = {}
for d in A["png"].split(","):
    for p in glob.glob(f"{d}/film_*.png"):
        n = int(re.findall(r"(\d+)\.png$", p)[0])
        if a0 <= n <= a1: have[n] = p
def refs(cc):
    q = {}
    for i, g in enumerate(G[cc]):
        for p in (x for x in glob.glob(f"countries/{cc}/stills/{g}") if re.search(r"\d+\.\w+$", x)): q.setdefault(int(re.findall(r"(\d+)\.\w+$", p)[0]), []).append((g.startswith("clip"), -os.path.getmtime(p), p))
    return {s: min(v)[2] for s, v in q.items()}
put = lambda i, t: cv2.putText(cv2.putText(i, t, (8, 26), 0, .75, (0, 0, 0), 4), t, (8, 26), 0, .75, (255, 255, 255), 2); fit = lambda i: cv2.resize(i, (W, H), interpolation=cv2.INTER_AREA)
for cc in A.get("cc", "jp,eg,is,br,us,in,au,ke").split(","):
    r = refs(cc); P = []
    for f in sorted(have):
        if f > 1488 or not r: continue
        s = min(r, key=lambda x: abs(x - SC[f]) + (.4 if "clip" in r[x] else 0)); d = abs(s - SC[f])
        if d <= TOL: P.append((d, s, f))
    best = {}
    for d, s, f in sorted(P): best.setdefault(s, (d, f))
    L = sorted((f, s) for s, (d, f) in best.items())
    if len(L) > MAX: L = [L[i] for i in np.unique(np.linspace(0, len(L) - 1, MAX).round().astype(int))]
    for n in range(0, len(L), 3): cv2.imwrite(f"{O}/{cc}_{n // 3 + 1}.jpg", np.vstack([np.hstack([put(fit(cv2.imread(r[s])), f"still {s} {os.path.basename(r[s])}"), put(fit(cv2.imread(have[f])), f"film {f} = scene {SC[f]:.1f}")]) for f, s in L[n:n + 3]]), [1, 90])
    print(cc, len(r), "stills,", "pairs:", " ".join(f"{s}/{f}" for f, s in L))
