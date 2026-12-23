"""Light copies against the full lands, seen from the real cameras of every stretch that shows the light copy: python flight/lod_diff.py [eg,br,...] -> flight/work/lod/<cc>.txt and <cc>.jpg"""
import sys, os, json, subprocess, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R + "/world"); import detail
O = R + "/flight/work/lod"; os.makedirs(O, exist_ok=True); F = json.load(open(R + "/flight/flight.json")); F = F if isinstance(F, list) else F["frames"]; CC = detail.CODES; SEE = detail.seen(F, wide=1., pad=0, join=1); CH = detail.chunks(F, [e["f"] for e in F])
def frames(cc, near=7, spread=7):
    k = CC.index(cc); fr = [f for c in CH if detail.light(F, c).get(cc) for f in c if SEE[cc][f - 1]]; land = detail.states(F)[2][:, k]; pick = []
    for f in sorted(fr, key=lambda f: land[f - 1]):                                          # the closest ones, at least 25 frames apart
        if all(abs(f - g) >= 25 for g in pick): pick.append(f)
        if len(pick) == near: break
    pick += [fr[int(i)] for i in np.linspace(0, len(fr) - 1, spread)] if fr else []; return sorted(set(pick)), len(fr)
def run(cc, extra, tag): return [subprocess.Popen([sys.executable, "tools/ws.py", "cpu", "--max", "400", "--mem", "9", "--", "blender", "-b", s, "--python", "flight/lod_ray.py", "--", f"cc={cc}"] + [x.replace("@", k) for x in extra], cwd=R, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace") for k, s in (("full", f"countries/{cc}/{cc}.blend"), ("light", f"world/cache/lod/{cc}.blend"))]
def report(cc, total):
    import cv2; a, b = (np.load(f"{O}/{cc}_{k}.npz") for k in ("full", "light")); pic, ask = [], []; L = []
    for f, za, zb in zip(a["f"], a["z"], b["z"]):
        n = int((za > 0).sum())
        if n < 200: L.append(f"  film {f}: hardly in the picture"); continue
        A, B = np.where(za > 0, za, 9e4), np.where(zb > 0, zb, 9e4); lo, hi = cv2.erode(A, np.ones((3, 3))), cv2.dilate(A, np.ones((3, 3))); d = (B > hi * 1.01 + 3) | (B < lo * .99 - 3); hole = d & (zb == 0) & (lo == za) | d & (B > hi * 1.01 + 3); m = cv2.morphologyEx(d.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)) > 0      # further away or nearer than anything next to it in the full land, at least 2 x 2 points
        pic.append((int(m.sum()), int(f), za, zb, m)); ys, xs = np.nonzero(m); s = np.random.default_rng(1).permutation(len(xs))[:60]; ask += [(int(f), int(xs[i]), int(ys[i])) for i in s]; L.append(f"  film {f}: {m.sum() / n * 100:.2f} % of {n} points differ, {(m & hole).sum() / n * 100:.2f} % holes")
    head = f"{cc}: light copy in the picture for {total} film frames, {len(pic)} looked at, worst " + (f"{max(p[0] / (p[2] > 0).sum() for p in pic) * 100:.2f} % of the land differs" if pic else "-"); rows = []
    for _, f, za, zb, d in sorted(pic, key=lambda p: -p[0])[:3]:
        top = np.percentile(za[za > 0], 97); v = lambda z: cv2.applyColorMap(np.where(z > 0, 245 - np.clip(z / top, 0, 1) * 190, 0).astype(np.uint8), cv2.COLORMAP_BONE); c = v(za); c[d] = (0, 0, 255); r = np.hstack([v(za), v(zb), c]); cv2.putText(r, f"film {f}: full | light | different", (6, 18), 0, .55, (0, 255, 255), 1); rows.append(r)
    if rows: cv2.imwrite(f"{O}/{cc}.jpg", np.vstack(rows))
    if len(ask) > 15:
        np.savez(f"{O}/{cc}_ask.npz", p=np.array(ask)); q = run(cc, ["frames=" + ",".join(map(str, a["f"])), f"ask={O}/{cc}_ask.npz"], "ask"); L += ["  " + l[7:] for p in q for l in p.communicate()[0].splitlines() if l.startswith("LODASK")]
    open(f"{O}/{cc}.txt", "w").write("\n".join([head] + L)); print("\n".join([head] + L), flush=True)
if __name__ == "__main__":
    for cc in (sys.argv[1].split(",") if len(sys.argv) > 1 else CC):
        fr, n = frames(cc)
        if not fr: print(cc, "never shown as a light copy"); continue
        T = [p.communicate()[0] for p in run(cc, [f"out={O}/{cc}_@.npz", "frames=" + ",".join(map(str, fr))], "z")]
        if all("LODDONE" in t for t in T): print("\n".join([l for t in T for l in t.splitlines() if l.startswith("LODDONE")])); report(cc, n)
        else: print(cc, "FAILED\n", "\n".join(l for t in T for l in t.splitlines() if "rror" in l or "LIMIT" in l or "line " in l)[-900:], flush=True)
