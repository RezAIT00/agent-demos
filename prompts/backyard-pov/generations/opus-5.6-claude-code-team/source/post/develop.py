"""Develops finished EXR frames for the film, next to the running render: CPU only, low priority, own processes. VISION owns this file. render/night.py (ASM) starts it.
  python post/develop.py --exr render/frames --out render/developed --frames 1-1800 --core render/scene_vN/core [--fill render/filled] [--jobs 2] [--parent PID]      --frames also takes a list: 75,388,605
  python post/develop.py --out render/developed --check       looks for frames that stick out from their neighbours -> OUT/check.txt
Writes OUT/fNNNN.yuv (1920x1080 yuv420p, 3110400 bytes, written under another name, then renamed), one line per frame. Exit code 0 when all wanted frames are developed, or soon after OUT/STOP appears.
1 The first run copies post/ to OUT/_post and every later run uses that copy: all 1800 frames get the same treatment, whatever happens to post/ meanwhile. (Lists of up to 8 frames take the newest code every time.)
2 It waits until every 10th frame is rendered (they come first, about an hour) and measures brightness and sun on them -> OUT/table.json. The exposure of the whole film follows from that one table, so frame N looks the same
  whoever develops it, and in any order. Only with a frame list the table is made from core/luminance.json as before. If the render is over (OUT/RENDER_ENDED or STOP) or WAIT hours have passed, it takes what is there.
3 Workers take blocks of 60 neighbouring frames, skip what is done, redo a frame whose EXR is newer. A frame is developed when its 4 neighbours on each side are rendered too: calm.py takes the crawling out of plain walls with them.
  look/ gets its small pictures (every 30th frame) before that. The supervisor restarts a worker that dies or makes no progress for 5 minutes. A frame that fails 3 times is left out and named in OUT/failed.txt.
4 OUT/RENDER_ENDED (made by night.py when no more frames will come): with --fill the missing frames are made from their neighbours (fill.py), then up to 6 workers develop everything that is left.
Files in OUT: look/ = a small JPG of every 30th frame, check.txt = frames that stick out, failed.txt. Delete STOP and RENDER_ENDED before a new night."""
import sys, os, re, time, json, glob, shutil, subprocess, ctypes, threading
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); SIZE = 1920 * 1080 * 3 // 2; STALL, WAIT = 300, 4.0; IDLE = 0x4000 | 0x08000000      # below normal like the render itself, no window. At idle priority two Blenders left it almost nothing, and it needs only ~1 % of the CPU
av = sys.argv[1:]; opt = lambda n, d=None: av[av.index("--" + n) + 1] if "--" + n in av else d
def say(*a): print(time.strftime("%H:%M:%S"), *a, flush=True)
def frames(s): return [x for p in s.split(",") for x in (range(int(p.split("-")[0]), int(p.split("-")[1]) + 1) if "-" in p else [int(p)])]
def order(fr):
    fr = sorted(fr); seen = set(); return [f for st in (30, 10, 2, 1) for f in fr if (f - 1) % st == 0 and f not in seen and not seen.add(f)]
def die_with(pid):
    """ends this process when the one that started it is gone, so nothing is left behind"""
    if not pid: return
    k = ctypes.windll.kernel32; k.OpenProcess.restype = ctypes.c_void_p; k.WaitForSingleObject.argtypes = [ctypes.c_void_p, ctypes.c_uint32]; h = k.OpenProcess(0x100000, False, int(pid))
    if not h: sys.exit("the process that started me is already gone")
    threading.Thread(target=lambda: (k.WaitForSingleObject(h, 0xFFFFFFFF), os._exit(5)), daemon=True).start()
def ready(src, dst):
    try: return os.path.getsize(dst) == SIZE and os.path.getmtime(dst) >= os.path.getmtime(src) - 1
    except OSError: return False
def source(f):
    """the rendered frame, or with --fill DIR the one post/fill.py made in its place"""
    p = os.path.join(opt("exr"), f"f{f:04d}.exr"); q = os.path.join(opt("fill") or opt("exr"), f"f{f:04d}.exr"); return p if os.path.exists(p) else q
def free_gb():
    class M(ctypes.Structure): _fields_ = [("n", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [(c, ctypes.c_ulonglong) for c in ("tp", "ap", "tf", "af", "tv", "av", "x")]
    m = M(); m.n = ctypes.sizeof(M); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)); return min(m.ap / 2 ** 30, m.af / 2 ** 30 + max(0, shutil.disk_usage("C:/").free / 2 ** 30 - 18))      # Windows can still grow its page file, tools/q.py counts the same way

def worker():
    """every n-th block of neighbouring frames. A frame waits until the CALM frames before and after it are rendered (calm.py needs them); with --final nothing is waited for"""
    die_with(opt("parent")); import numpy as np, cv2; cv2.setNumThreads(1); import encode as E, exrio, eye, adapt, calm
    i, n = map(int, opt("worker").split("/")); out = opt("out"); final = "--final" in av; fr = sorted(frames(opt("frames"))); wanted = set(fr); B = 60 if len(fr) > 200 else max(1, -(-len(fr) // n)); mine = [f for j, f in enumerate(fr) if j // B % n == i]; bad = {}; beat = os.path.join(out, f"_beat_{i}")
    flag = lambda x: os.path.exists(os.path.join(out, x)); yuv = lambda f: os.path.join(out, f"f{f:04d}.yuv"); jpg = lambda f: os.path.join(out, "look", f"f{f:04d}.jpg"); pulse = lambda: open(beat, "w").close()
    def read(f, must=False):
        try: a = exrio.read(source(f))[0]
        except Exception:
            if must: raise
            return None      # a neighbour that can't be read is simply not used
        return np.nan_to_num(a, nan=0, posinf=65504, neginf=0)
    K = calm.Calm(lambda f: read(f) if f in wanted and os.path.exists(source(f)) else None, adapt.load("camera.json")["data"])
    def look(f, y): cv2.imwrite(jpg(f), np.rint(cv2.resize(y, (960, 540), interpolation=cv2.INTER_AREA)[..., ::-1] * 255).astype(np.uint8), [1, 92])
    def one(f):
        t = time.time(); rgb, _ = exrio.read(source(f)); nan = int((~np.isfinite(rgb)).sum()); rgb = np.nan_to_num(rgb, nan=0, posinf=65504, neginf=0); h, w = rgb.shape[:2]; assert (w, h) == (1920, 1080), f"frame is {w}x{h}"
        y = eye.finish(K(f, rgb), adapt.state(f)); b = np.rint(y * 65280).astype("<u2").tobytes()
        q = subprocess.run([E.FF, "-v", "error", *E.raw_in(w, h), "-vf", E.VF, "-f", "rawvideo", "-"], input=b, capture_output=True, check=True, timeout=120, creationflags=IDLE).stdout; assert len(q) == SIZE, f"{len(q)} bytes"
        open(yuv(f) + ".t", "wb").write(q); os.replace(yuv(f) + ".t", yuv(f))
        s = cv2.resize(y, (16, 9), interpolation=cv2.INTER_AREA) @ np.float32([.2126, .7152, .0722]); open(os.path.join(out, "_stat", f"f{f:04d}.json"), "w").write(json.dumps(dict(nan=nan, grid=[round(float(v), 4) for v in s.ravel()])))
        if (f - 1) % 30 == 0: look(f, y)
        say("DEVELOPED", f, f"{time.time() - t:.1f}s" + (f"  {nan} broken values" if nan else ""))
    while True:
        pulse(); there = {f for f in fr if os.path.exists(source(f))}; open_ = [f for f in mine if bad.get(f, 0) < 3 and not (f in there and ready(source(f), yuv(f)))]
        if not open_ or flag("STOP") or (flag("RENDER_ENDED") and not final): break
        todo = [f for f in open_ if f in there and (final or all(g in there for g in range(f - calm.R, f + calm.R + 1) if g in wanted))]
        if final and not todo: break
        for f in [f for f in mine if (f - 1) % 30 == 0 and f in there and not os.path.exists(jpg(f))]:      # an early look at the film, without the calming
            try: look(f, eye.finish(read(f, True), adapt.state(f))); say("LOOK", f); pulse()
            except Exception as x: say("no look at", f, repr(x)[:200]); open(jpg(f), "w").close()
            if flag("STOP") or (flag("RENDER_ENDED") and not final): break
        for f in todo:
            if flag("STOP"): break
            for _ in range(15):      # the render needs the memory more, but never wait longer than 5 minutes for one frame
                if free_gb() > 2: break
                pulse(); time.sleep(20)
            try: one(f)
            except Exception as x: bad[f] = bad.get(f, 0) + 1; say("FAILED", f, f"try {bad[f]}", repr(x)[:300], (getattr(x, "stderr", b"") or b"")[-200:]); time.sleep(3)
            pulse()
            if flag("STOP") or (flag("RENDER_ENDED") and not final): break
        if not todo: time.sleep(5)
    open(os.path.join(out, f"_failed_{i}"), "w").write(" ".join(str(f) for f in mine if bad.get(f, 0) >= 3))

def table():
    """OUT/table.json from every 10th frame. Written once, never changed"""
    exr, out = opt("exr"), opt("out"); T = os.path.join(out, "table.json"); fr = frames(opt("frames")); want = [f for f in fr if (f - 1) % 10 == 0]
    if len(fr) < 200: return None
    t0 = time.time(); told = 0; core = os.environ.get("BACKYARD_CORE", "")
    if os.path.exists(T) and json.load(open(T)).get("core") != core: os.remove(T); say("the table belongs to another frozen scene: measuring again")
    while not os.path.exists(T):
        src = {f: os.path.join(exr, f"f{f:04d}.exr") for f in want}; there = {f: p for f, p in src.items() if os.path.exists(p)}; over = any(os.path.exists(os.path.join(out, n)) for n in ("STOP", "RENDER_ENDED"))
        later = sum(os.path.exists(os.path.join(exr, f"f{f:04d}.exr")) for f in fr if (f - 1) % 10) if len(there) > .95 * len(want) else 0      # the render has moved on: whatever is missing now was set aside
        if len(there) == len(want) or later > 60 or ((over or time.time() - t0 > WAIT * 3600) and len(there) >= 30):
            import adapt; lo = {}
            for f in sorted(there):      # one unreadable frame must not stop the film
                try: adapt.make_table({f: there[f]}, T + ".one"); lo[f] = json.load(open(T + ".one"))
                except Exception as x: say("not measured", f, repr(x)[:200])
            os.path.exists(T + ".one") and os.remove(T + ".one"); assert len(lo) >= 30, "too few frames measured"
            j = {k: [lo[f][k][0] for f in sorted(lo)] for k in ("frame", "logavg", "sunvis")}; j["core"] = core; open(T + ".t", "w").write(json.dumps(j)); os.replace(T + ".t", T); say("exposure table measured on", len(lo), "frames"); break
        if over: sys.exit("the render is over and fewer than 30 frames are there")
        if time.time() - told > 900: told = time.time(); say(f"waiting for every 10th frame before the first one is developed: {len(there)} of {len(want)}")
        time.sleep(10)
    return T

def check(out):
    """frames whose picture jumps away from BOTH neighbours: broken renders, lights that flash, missing textures"""
    import numpy as np; S = {}
    for p in glob.glob(os.path.join(out, "_stat", "f????.json")):
        try: S[int(os.path.basename(p)[1:5])] = json.load(open(p))
        except Exception: pass
    L = ["frames that stick out from both neighbours (change against them, in 1/255 on a 16x9 grid)"]; R = []
    for f in sorted(S):
        if f - 1 in S and f + 1 in S:
            a, b, c = (np.array(S[g]["grid"]) * 255 for g in (f - 1, f, f + 1)); d = np.abs(b - (a + c) / 2); m = np.abs(c - a) / 2; R.append((float(np.max(d - 1.5 * m)), f))
    L += [f"f{f:04d}  {v:.1f}" for v, f in sorted(R, reverse=True)[:40] if v > 6]; L += [f"f{f:04d}  {S[f]['nan']} broken values" for f in sorted(S) if S[f]["nan"]]; open(os.path.join(out, "check.txt"), "w").write("\n".join(L) + "\n"); say(len(S), "frames compared,", len(L) - 1, "stick out ->", os.path.join(out, "check.txt")); return L

def crew(n, ls, dirs, pin, out, env):
    """n workers until each has ended by itself"""
    P = [None] * n; born = [0.] * n; done = [False] * n; deaths = 0
    while not all(done):
        for i in range(n):
            if done[i]: continue
            if P[i] is not None and P[i].poll() == 0: done[i] = True; continue
            beat = os.path.join(out, f"_beat_{i}"); stall = P[i] is not None and P[i].poll() is None and time.time() - max(born[i], os.path.getmtime(beat) if os.path.exists(beat) else 0) > STALL
            if stall: say("worker", i, "hangs, restarting it"); P[i].kill(); P[i].wait()
            if P[i] is None or P[i].poll() is not None:
                if P[i] is not None: deaths += 1; say("worker", i, "ended with", P[i].returncode); time.sleep(min(60, 2 * deaths))
                P[i] = subprocess.Popen([sys.executable, "-u", os.path.join(pin, "develop.py"), *dirs, "--worker", f"{i}/{n}", "--frames", ls, "--parent", str(os.getpid())], env=env, stdout=sys.stdout, stderr=sys.stderr, creationflags=IDLE); born[i] = time.time()
        time.sleep(1)
def main():
    out = os.path.abspath(opt("out"));
    if "--check" in av: check(out); return 0
    fr = frames(opt("frames", "1-1800"))
    if len(fr) > 8 and not os.path.exists(os.path.join(ROOT, "render", "APPROVED")): sys.exit("Not approved: only up to 8 separate frames. MANAGER creates render/APPROVED")
    for d in ("", "look", "_stat"): os.makedirs(os.path.join(out, d), exist_ok=True)
    pin = os.path.join(out, "_post")
    if len(fr) <= 8 or not os.path.exists(os.path.join(pin, "PINNED")):
        shutil.rmtree(pin, ignore_errors=True); os.makedirs(pin)
        for p in glob.glob(os.path.join(ROOT, "post", "*.py")) + [q for q in [os.path.join(ROOT, "post", "lum_fix.json")] if os.path.exists(q)]: shutil.copy2(p, pin)
        open(os.path.join(pin, "PINNED"), "w").write(time.strftime("%Y-%m-%d %H:%M"))
    env = dict(os.environ, PYTHONIOENCODING="utf-8"); sys.path.insert(0, pin); import encode as E; core = E.frozen_core(opt("core") or os.path.join(ROOT, "render", open(os.path.join(ROOT, "render", "SCENE")).read().strip(), "core")); os.environ["BACKYARD_CORE"] = env["BACKYARD_CORE"] = core
    die_with(opt("parent")); T = table();
    if T: env["BACKYARD_TABLE"] = T
    n = min(int(opt("jobs", 2)), len(fr)); ls = ",".join(map(str, fr)) if len(fr) < 200 else opt("frames", "1-1800"); say(f"{len(fr)} frames, {n} workers, light from {core}" + (f" and {T}" if T else ""))
    dirs = ["--exr", os.path.abspath(opt("exr")), "--out", out] + (["--fill", os.path.abspath(opt("fill"))] if opt("fill") else []); crew(n, ls, dirs, pin, out, env); left = [f for f in fr if not ready(source(f), os.path.join(out, f"f{f:04d}.yuv"))]
    if left and not os.path.exists(os.path.join(out, "STOP")):      # the render is over: more hands, and nothing is waited for any more
        n = max(n, min(int(opt("late", 6)), len(left))); gaps = [f for f in fr if not os.path.exists(source(f))]; say("the render is over,", len(left), "frames left to develop,", len(gaps), "of them were not rendered; now", n, "workers")
        if gaps and opt("fill"):
            r = subprocess.run([sys.executable, "-u", os.path.join(pin, "fill.py"), "--exr", os.path.abspath(opt("exr")), "--out", os.path.abspath(opt("fill")), "--core", core, "--frames", ls, "--jobs", str(min(n, len(gaps))), "--parent", str(os.getpid())], env=env, stdout=sys.stdout, stderr=sys.stderr, creationflags=0x4000 | 0x08000000)
            if r.returncode: say("fill.py ended with", r.returncode)
        crew(n, ls, dirs + ["--final"], pin, out, env)
    bad = sorted(int(x) for i in range(n) for x in open(os.path.join(out, f"_failed_{i}")).read().split()); open(os.path.join(out, "failed.txt"), "w").write("\n".join(map(str, bad))); have = sum(ready(source(f), os.path.join(out, f"f{f:04d}.yuv")) for f in fr)
    if len(fr) > 8: check(out)
    say("END", have, "of", len(fr), "frames developed" + (f", failed: {bad}" if bad else "")); return 0
if __name__ == "__main__": worker() if "--worker" in av else sys.exit(main())
