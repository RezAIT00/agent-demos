"""Grades slow/exact_exr -> slow/exact/pic_NNNNN.png while the render goes on (processor only) and compares every picture with its two film neighbours.
<blender python> slow/colab/grade.py LIST.json[,LIST2.json] [once]      two workers; ends when slow/exact_exr/done.txt is there. film_* (match test) go to slow/exact/test."""
import sys, os, json, time, math, ctypes, subprocess, shutil
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.abspath(os.path.join(H, "..", "..")); os.chdir(RT); sys.path.insert(0, os.path.join(RT, "world", "slowmo")); X, O = "slow/exact_exr", "slow/exact"; HALF = math.radians(22.5); CHK = O + "/check.txt"
k = ctypes.windll.kernel32; k.GetCurrentProcess.restype = ctypes.c_void_p; k.SetPriorityClass(ctypes.c_void_p(k.GetCurrentProcess()), 0x4000)
L = {q["id"]: q for p in sys.argv[1].split(",") for q in json.load(open(p))}; png = lambda i: f"{O}/{'test/' if i[0] == 'f' else ''}{i}.png"; exr = lambda i: [f"{X}/{l}_{i}.exr" for l in ("main", "sky")]
T0 = time.time(); over = lambda: "once" in sys.argv or os.path.exists(X + "/done.txt") or time.time() - T0 > 6900      # a shell here lives two hours at most: ends by itself, start it again


def inside(e):
    """Metres the camera is behind Brazil's cut face (plus = in the water)."""
    import numpy as np
    w = np.array(e["wedges"][3], float); q = w[3:7]; v = np.array(e["cam"][:3], float) - w[:3]; u = -q[1:]; c = 2 * np.cross(u, v); p = v + q[0] * c + np.cross(u, c); return float(p[0] * math.cos(HALF) + p[1] * math.sin(HALF))


def work(n, N):
    import g, numpy as np, entries as E; G = g.grade; W = E.whole(); C = G.clean_wet; wet0, blue0, lin = set(G.WET), set(C.FRAMES), dict(C.LINE); tries = {}; mem = {}
    im = lambda p: np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-threads", "1", "-i", p, "-vf", "scale=960:540:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, creationflags=0x4000).stdout, np.uint8).reshape(540, 960, 3).astype(np.float32); T = lambda x: x.reshape(9, 60, 16, 60, 3).mean((1, 3, 4)); S = lambda x: float(np.abs(np.diff(x.mean(2), axis=1)).mean()); D = lambda x, y: float(np.abs(x - y).mean())
    def film(f):
        if f not in mem: mem[f] = im(f"renders/frames_png/film_{f:04d}.png"); [mem.pop(q) for q in list(mem)[:-6]]
        return mem[f]
    while True:
        r = [q for q in L.values() if hash(int(q["pos"]) // 6) % N == n and tries.get(q["id"], 0) < 3 and not os.path.exists(png(q["id"])) and all(map(os.path.exists, exr(q["id"])))]
        for q in sorted(r, key=lambda q: os.path.getmtime(exr(q["id"])[0]))[:12]:
            i, p = q["id"], q["pos"]; t = time.time(); tries[i] = tries.get(i, 0) + 1
            try:
                e = E.at(W, p); f = e["f"]; a, b = int(p), min(int(p) + 1, len(W)); d = f"{X}/no_{n}"; os.makedirs(d, exist_ok=True)
                for l, z in zip(("main", "sky"), exr(i)):
                    y = f"{d}/{l}_{f:04d}.exr"; os.path.exists(y) and os.remove(y); os.link(z, y)               # grade.load finds its files by number
                m, s = G.load(d, f); [os.remove(f"{d}/{l}_{f:04d}.exr") for l in ("main", "sky")]; w = f in wet0; note = ""
                if not float(p).is_integer() and (a in wet0 or b in wet0):                 # under water or not: the water's absorption counts as kilometres in the mist pass (median over 3000 m, above water under 100 m)
                    c = np.clip(m[0][..., 3], 0, 1); z = np.clip((m[1][..., 0] - (1 - c)) / np.maximum(c, 1e-3), 0, 1) * 8000.; v = float(np.median(z[c > .5])); w = v > 150; note = f"distance {v:.0f}" + (f" inside {inside(e):.2f}" if a < 700 else "") + (" WET" if w else " dry")
                    if a == 672 and w != (inside(e) > 0): note += " RULES DISAGREE"; w = inside(e) > 0
                    if w:
                        G.WET.add(f)
                        if a in blue0 or b in blue0: C.FRAMES.add(f)
                        if 1313.5 <= p < 1315.5: h = p - 1314; Z = [np.array(lin[x], float) for x in (1314, 1315)]; C.LINE[f] = tuple(map(tuple, Z[0] + (Z[1] - Z[0]) * h))
                o = png(i); y = f"{O}/tmp/{i}.png"; G.write(y, G.finish(m, s, e)); A, M, B = film(a), im(y), film(b); tl = np.maximum(np.maximum(np.minimum(T(A), T(B)) - T(M), T(M) - np.maximum(T(A), T(B))), 0); br = [float(x.mean()) for x in (A, M, B)]; sh = [S(x) for x in (A, M, B)]; bad = []
                if max(min(br[0], br[2]) - br[1], br[1] - max(br[0], br[2])) > 1.2: bad.append("BRIGHT")
                if tl.max() > 14 and tl.max() > .5 * np.abs(T(A) - T(B)).max(): bad.append(f"TILE {np.unravel_index(tl.argmax(), tl.shape)[0]},{np.unravel_index(tl.argmax(), tl.shape)[1]}")
                if not .9 * min(sh[0], sh[2]) < sh[1] < 1.1 * max(sh[0], sh[2]): bad.append("SHARP")
                if max(D(A, M), D(M, B)) > 1.12 * D(A, B) and a != p: bad.append("FAR")
                os.replace(y, o); txt = f"{i} {p} bright {br[0]:.1f} {br[1]:.1f} {br[2]:.1f} sharp {sh[0]:.2f} {sh[1]:.2f} {sh[2]:.2f} tile {tl.max():.0f} diff {D(A, M):.1f} {D(M, B):.1f} of {D(A, B):.1f} {note} {'ok' if not bad else 'LOOK ' + ' '.join(bad)}"; open(CHK, "a").write(txt + "\n"); print(txt, round(time.time() - t, 1), flush=True)
            except Exception as x: print("FAILED", i, repr(x)[:300], flush=True)
        if n == 0 and shutil.disk_usage(RT).free < 12e9:                                      # room on D: finished ones go, oldest first
            for i in sorted((i for i in L if os.path.exists(png(i)) and os.path.exists(exr(i)[0])), key=lambda i: os.path.getmtime(exr(i)[0]))[:20]: [os.path.exists(z) and os.remove(z) for z in exr(i)]
        if over() and (not r or time.time() - T0 > 6900): return
        if not r:
            time.sleep(2)


if __name__ == "__main__":
    if sys.argv[-2:-1] == ["work"]: a, b = map(int, sys.argv[-1].split("/")); work(a, b); sys.exit()
    os.makedirs(O + "/tmp", exist_ok=True); os.makedirs(O + "/test", exist_ok=True)
    P = [subprocess.Popen([sys.executable, os.path.abspath(__file__), *sys.argv[1:], "work", f"{i}/2"], env=dict(os.environ, PYTHONHASHSEED="0", OMP_NUM_THREADS="2")) for i in range(2)]; [p.wait() for p in P]; print("GRADER DONE")
