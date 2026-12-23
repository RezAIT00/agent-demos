"""Grades slow/exr -> slow/real/film_0703.50.png while the render goes on (whole frames of the match test -> slow/test), and keeps slow/real/status.txt. Two processes of Blender's own Python, no Blender.
python tools/ws.py cpu --mem 12 --max 9000 -- <blender python> world/slowmo/grader.py"""
import sys, os, time, json, glob, subprocess, ctypes
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.abspath(os.path.join(H, "..", "..")); os.chdir(RT); sys.path.insert(0, H); X, R, T = (os.path.join(RT, "slow", d) for d in ("exr", "real", "test")); END = os.environ.get("WS_END", "22:30")
k = ctypes.windll.kernel32; k.GetCurrentProcess.restype = ctypes.c_void_p; k.SetPriorityClass(ctypes.c_void_p(k.GetCurrentProcess()), 0x4000)
pos = lambda i: i / 100. if i > 9999 else float(i); name = lambda p: os.path.join(T if p.is_integer() else R, f"film_{p:07.2f}.png")
over = lambda: time.strftime("%H:%M") >= END or os.path.exists(os.path.join(X, "stop.txt"))


def ready():
    m = {f[5:-4] for f in os.listdir(X) if f.startswith("main_") and f.endswith(".exr")}; s = {f[4:-4] for f in os.listdir(X) if f.startswith("sky_") and f.endswith(".exr")}; return sorted(int(i) for i in m & s if not os.path.exists(name(pos(int(i)))))


def work(k, n):
    import g, numpy as np, entries as E; G = g.grade; W = E.whole(); C = G.clean_wet; wet0, blue0, lin = set(G.WET), set(C.FRAMES), dict(C.LINE); tries = {}
    while True:
        r = [i for i in ready() if hash((i // 100, i % 100 // 25)) % n == k and tries.get(i, 0) < 3]
        for i in r:
            t = time.time(); p = pos(i); tries[i] = tries.get(i, 0) + 1
            try:
                e = E.at(W, p); a, b = int(p), int(p) + 1; m, s = G.load(X, i); w = i in wet0
                if i > 9999 and (a in wet0 or b in wet0):                                      # under water or not: the water's absorption counts as kilometres in the mist pass (median over 3000 m, above water under 100 m)
                    c = np.clip(m[0][..., 3], 0, 1); d = np.clip((m[1][..., 0] - (1 - c)) / np.maximum(c, 1e-3), 0, 1) * 8000.; q = float(np.median(d[c > .5])); w = q > 300; print("WATER", p, "median", round(q), "under water" if w else "above or out of it", flush=True)
                    if w:
                        G.WET.add(i)
                        if a in blue0 or b in blue0: C.FRAMES.add(i)
                        if 1313.5 <= p < 1315.5: q = p - 1314; L = [np.array(lin[f], float) for f in (1314, 1315)]; C.LINE[i] = tuple(map(tuple, L[0] + (L[1] - L[0]) * q))      # the contrail moves on between the two measured frames
                o = name(p); q = os.path.join(os.path.dirname(o), "tmp", os.path.basename(o)); os.makedirs(os.path.dirname(q), exist_ok=True); G.write(q, G.finish(m, s, e)); os.replace(q, o); print("GRADE", p, round(time.time() - t, 1), flush=True)
            except Exception as x: print("FAILED", p, repr(x)[:300], flush=True)
        if not r:
            if over() or os.path.exists(os.path.join(X, "done.txt")): return
            time.sleep(3)


def status(C=[]):
    """What is left, counted with the measured seconds of the film frame next to each position, plus 80 s for every stretch that still has to be set up."""
    import re, entries as E
    if not C: C += [{int(f): float(t) for f, t in re.findall(r"^FRAME main (\d+) eval \S+ total (\S+)", open("renders/frames/log.txt", encoding="utf8", errors="replace").read(), re.M)}, E.chunks()]
    need = json.load(open(os.environ.get("WS_NEED", "slow/need.json"))); have = {p for p in need if os.path.exists(name(p))}; X_ = lambda l, p: os.path.exists(os.path.join(X, f"{l}_{E.ident(p):04d}.exr")); s = time.strftime
    todo = [p for p in need if p not in have and not X_("main", p)]; G = {next(c for c in C[1] if c[0] <= p < c[1] + 1) for p in todo}; left = sum(C[0].get(int(p), 15.) + (0 if X_("sky", p) else 2.3) for p in todo) + 80 * max(0, len(G) - 1) + 15
    lim = time.mktime(time.strptime(s("%Y-%m-%d ") + END, "%Y-%m-%d %H:%M")); end = time.time() + left; stop = over() or os.path.exists(os.path.join(X, "done.txt"))
    txt = f"{s('%H:%M:%S')}: {len(have)} of {len(need)} pictures done, " + ("finished" if len(have) == len(need) else "stopped" if stop else f"expected end {s('%H:%M', time.localtime(min(end, lim)))}" + (" (time limit, not all will be done)" if end > lim else "")) + f".\nMissing, most important first: {[p for p in need if p not in have]}\n"
    open(os.path.join(R, "status.tmp"), "w").write(txt); os.replace(os.path.join(R, "status.tmp"), os.path.join(R, "status.txt"))


if __name__ == "__main__":
    if len(sys.argv) > 2: work(int(sys.argv[1]), int(sys.argv[2])); sys.exit()
    if os.path.exists(os.path.join(X, "done.txt")): os.remove(os.path.join(X, "done.txt"))
    P = [subprocess.Popen([sys.executable, os.path.abspath(__file__), str(i), "2"], env=dict(os.environ, PYTHONHASHSEED="0", OMP_NUM_THREADS="2")) for i in range(2)]
    while any(p.poll() is None for p in P): status(); time.sleep(10)
    status(); print("GRADER DONE")
