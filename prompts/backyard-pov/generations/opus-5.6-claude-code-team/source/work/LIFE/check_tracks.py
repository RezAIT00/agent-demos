"""numbers: speeds against real animals, where on screen, how big, ground clearance"""
import sys, time, numpy as np; sys.path.insert(0, "work/LIFE"); import tracks as K, eye, wind
def scr(T, pos, cm, name, every=6, only=True):
    o = []
    for t, p in zip(T[::every], pos[::every]):
        x, y, d, s = eye.proj(1 + 30 * t, p)
        if d > .05 and 0 < x < 1920 and 0 < y < 1080: o.append((t, x, y, d, s * cm / 100))
    if not o: print(f"   {name}: never on screen"); return
    o = np.array(o); cut = np.nonzero(np.diff(o[:, 0]) > .5)[0]
    for a, b in zip(np.r_[0, cut + 1], np.r_[cut, len(o) - 1]): q, w = o[a], o[b]; print(f"   {name}: {q[0]:.2f}-{w[0]:.2f}s  px ({q[1]:.0f},{q[2]:.0f})->({w[1]:.0f},{w[2]:.0f})  dist {q[3]:.1f}->{w[3]:.1f} m  size {q[4]:.0f}->{w[4]:.0f} px")
t0 = time.time()
for b in K.birds():
    print(b["name"])
    for s in b["segs"]:
        if isinstance(s, K.Flight): T = np.arange(s.t0, s.t1, 1 / 120); p = np.array([s.at(t)[0] for t in T]); v = np.linalg.norm(np.gradient(p, T, axis=0), axis=1); a = np.linalg.norm(np.gradient(np.gradient(p, T, axis=0), T, axis=0), axis=1); print(f"  FLIGHT {s.t0:.2f}-{s.t1:.2f}s v {v[:3].mean():.1f}..max {v.max():.1f}..{v[-3:].mean():.1f} m/s, median accel {np.median(a):.0f} m/s2, climb max {np.gradient(p[:,2],T).max():.1f} m/s"); scr(T, p, 14.5, "fly", 4)
        elif s: T = np.arange(max(0, s.t0), min(60, s.t1), 1 / 15); scr(T, np.array([s.at(t)[0] for t in T]), 14.5, "sit", 1)
for c in K.crows(): T = np.arange(20, 38, .1); p = np.array([c["fl"].at(t)[0] for t in T]); print(c["name"], "v", np.linalg.norm(np.gradient(p, T, axis=0), axis=1).mean().round(1)); scr(T, p, 93, "crow", 2)
for n, l in K.leaves().items():
    m = (l["T"] > l["t0"] + .6) & (l["T"] < (l["land"] or 60) - .1); v = np.gradient(l["pos"], l["T"], axis=0); print(n, "t0 %.2f land %.2f end %s" % (l["t0"], l["land"] or -1, np.round(l["end"], 2)), "sink %.2f m/s, horiz %.2f, max %.2f" % (-v[m, 2].mean(), np.hypot(v[m, 0], v[m, 1]).mean(), np.linalg.norm(v[m], axis=1).max())); m = (l["T"] > l["t0"] - .2) & (l["T"] < (l["land"] or 60) + .3); scr(l["T"][m], l["pos"][m], 10, "leaf", 12)
b = K.butterfly(); print("butterfly speed mean %.2f p95 %.2f" % (b["speed"].mean(), np.percentile(b["speed"], 95))); scr(b["T"], b["pos"], 4.7, "white", 24)
f = K.fly_by(); print("fly speed", f["speed"].mean().round(2)); scr(f["T"], f["pos"], .7, "fly", 4)
for n, fn in (("motes", K.motes), ("pollen", K.pollen), ("gnats", K.gnats), ("seeds", K.seeds)):
    p, s, g = fn(); v = np.linalg.norm(np.diff(p, axis=1), axis=2) * 15; print(n, p.shape, "speed median %.3f p95 %.3f m/s" % (np.median(v), np.percentile(v, 95)), "glow median %.4f p99 %.3f" % (np.median(g), np.percentile(g, 99)), "r mm %.2f" % (np.median(s) * 1000))
    if n in ("gnats", "seeds"):
        for i in range(1 if n == "gnats" else len(p)): scr((K.FR - 1) / 30, p[i], .3 if n == "gnats" else 2.2, n, 1)
print("took %.1f s" % (time.time() - t0))
