"""Film render, resumable: every finished frame is a file, a restart carries on where it stopped.
  python world/render.py [--frames 1-1800]  (default: every film frame in flight.json) [--res 1920x1080] [--spp 48] [--sky-spp 12] [--out renders/frames] [--chunk 75] [--only main|sky] [--exclusive]
  python world/render.py --finish [--fps 60|30] [--mp4 renders/film.mp4]      grade what is there (6 workers), then H.264
Finished frames are graded while the render goes on (<out>_png), status/render.txt tells how far it is, the PC stays awake, it stops below 15 GB of free disk.
Chunks run through tools/ws.py so the other agents keep their turn. A chunk that crashes or stalls is tried again up to 3 times; broken EXRs are detected and rendered again."""
import os, sys, subprocess, argparse, time, glob, json, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import detail, stamp, timetable, threading, ctypes
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); BL = r"{{BLENDER}}"
A = argparse.ArgumentParser(); A.add_argument("--frames", default="all"); A.add_argument("--res", default="1920x1080"); A.add_argument("--spp", type=int, default=48); A.add_argument("--sky-spp", type=int, default=12); A.add_argument("--sky-scale", type=float, default=.6667)
A.add_argument("--out", default="renders/frames"); A.add_argument("--chunk", type=int, default=75); A.add_argument("--only"); A.add_argument("--exclusive", action="store_true"); A.add_argument("--anyway", action="store_true", help="start the whole film although world/preflight.py found something"); A.add_argument("--finish", action="store_true"); A.add_argument("--along", action="store_true", help="grade finished frames while rendering and write status/render.txt, as the whole film does by itself"); A.add_argument("--fps", type=int, default=30); A.add_argument("--mp4", default="renders/film.mp4"); A.add_argument("--workers", type=int, default=6); A.add_argument("--audio"); A.add_argument("--mem", type=float, default=56)
A.add_argument("--tex", type=int, default=2048); A.add_argument("--new-flight", action="store_true", help="take today's flight.json into a render that has already begun; frames it changes are rendered again")
a = A.parse_args(); out = os.path.join(RT, a.out); os.makedirs(out, exist_ok=True); NOW, FROZEN = os.path.join(RT, "flight", "flight.json"), os.path.join(out, "flight.json")      # the render keeps its own copy of the flight: a new one in between would mix two cameras
if a.new_flight or not os.path.exists(FROZEN): shutil.copyfile(NOW, FROZEN)
elif open(NOW, "rb").read() != open(FROZEN, "rb").read(): print("NOTE: flight/flight.json has changed since this render began. It goes on with its own copy; --new-flight takes the new one.", flush=True)
os.environ["WS_STRICT"] = "1"                                                             # no outdated light copies in the film
FL = json.load(open(FROZEN)); FL = FL["frames"] if isinstance(FL, dict) else FL
WHOLE = a.frames == "all" or a.along
if a.frames == "all":
    a.frames = f"1-{len(FL)}"
    if not a.finish:                                                                       # the whole film: check everything first (world/preflight.py)
        r = subprocess.run([sys.executable, os.path.join(RT, "tools", "ws.py"), "cpu", "--mem", "12", "--max", "1200", "--", sys.executable, os.path.join(H, "preflight.py")], cwd=RT, capture_output=True, text=True, errors="replace"); print(r.stdout[-6000:], flush=True)
        if "PREFLIGHT READY" not in r.stdout and not a.anyway: sys.exit("Not started: fix the lines marked FIX, or add --anyway")
fr = [f for p in a.frames.split(",") for s in [p.split("x")] for r in [s[0].split("-")] for f in range(int(r[0]), int(r[-1]) + 1, int(s[1]) if len(s) > 1 else 1)]


FE = {e["f"]: e for e in FL}


def good(p):
    """Complete OpenEXR file (right magic, not cut short; Blender writes the offset table last) that belongs to the flight of today."""
    q = os.path.basename(p)[:-4].split("_")
    try:
        if not stamp.fresh(os.path.dirname(p), q[0], FE[int(q[1])], STAMPS()): return False
        if os.path.getsize(p) < 20000: return False
        with open(p, "rb") as f: return f.read(4) == b"\x76\x2f\x31\x01"
    except OSError: return False


def STAMPS(C=[0, None]):
    p = os.path.join(out, "stamps.json"); t = os.path.getmtime(p) if os.path.exists(p) else 0
    if C[1] is None or t != C[0]: C[:] = [t, stamp.load(out)]
    return C[1]


def free(): import shutil; return shutil.disk_usage(RT).free / 2 ** 30


def awake():
    """Windows doesn't put the PC to sleep while this process lives (the screen may go dark). Ends with the process, changes no setting."""
    return os.name == "nt" and ctypes.windll.kernel32.SetThreadExecutionState(ctypes.c_uint(0x80000001)) != 0       # ES_CONTINUOUS | ES_SYSTEM_REQUIRED


class Grader(threading.Thread):
    """Grades finished frames while the render goes on: two Blenders on idle priority, through the cpu slots, into <out>_png. A frame counts as finished when both layers carry today's stamp, which is written last."""
    def __init__(g): super().__init__(daemon=True); g.end = threading.Event(); g.tries = {}; g.n = 0
    def todo(g):
        r = []
        for f in fr:
            q = [os.path.join(out, f"{x}_{f:04d}.exr") for x in ("main", "sky")]; p = os.path.join(out + "_png", f"film_{f:04d}.png")
            if all(map(os.path.exists, q)) and not (os.path.exists(p) and os.path.getmtime(p) > max(map(os.path.getmtime, q))) and g.tries.get(f, 0) < 3 and all(map(good, q)): r.append(f)
        return r
    def run(g):
        while True:
            last = g.end.is_set(); t = g.todo()[:24]
            if t:
                for f in t: g.tries[f] = g.tries.get(f, 0) + 1
                P = [subprocess.Popen([sys.executable, os.path.join(RT, "tools", "ws.py"), "cpu", "--mem", "8", "--max", "1200", "--", "blender", "-b", "--factory-startup", "-t", "2", "--python", os.path.join(H, "grade.py"), "--", "--src", a.out, "--out", a.out + "_png", "--flight", FROZEN, "--frames", ",".join(map(str, q)), "--idle"], cwd=RT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for q in (t[::2], t[1::2]) if q]; [p.wait() for p in P]; g.n += len(t)
            elif last: return
            else: g.end.wait(20)


def note(c, t0, done0):
    """status/render.txt: how far, how fast, when it will be ready (world/timetable.py: measured seconds of the frames still to come, not the average so far)"""
    todo = [f for f in fr if bad_(f, L)]; d = len(fr) - len(todo)
    try: s = timetable.left(out, todo, len(detail.chunks(FL, todo, a.chunk)) if todo else 0)
    except Exception as e: print("NOTE: no finish time:", repr(e)[:150], flush=True); s = None
    open(os.path.join(RT, "status", "render.txt"), "w", encoding="utf-8").write(f"{time.strftime('%d %b %H:%M')}: {d} of {len(fr)} frames done" + (f", last stretch {c[0]}-{c[-1]}" if c else "") + (f", ready about {time.strftime('%d %b %H:%M', time.localtime(time.time() + s))}" if s is not None else "") + f", {free():.0f} GB free. Finished pictures: {a.out}_png\n")


if not a.finish:
    w, h = map(int, a.res.split("x")); t0 = time.time(); n0 = None; print("PC stays awake:", awake(), flush=True); G = None
    sres = f"{int(w * a.sky_scale) // 2 * 2}x{int(h * a.sky_scale) // 2 * 2}"; bad_ = lambda f, L: [os.path.join(out, f"{x}_{f:04d}.exr") for x in L if not good(os.path.join(out, f"{x}_{f:04d}.exr"))]
    for layer, res, spp in ((a.only, sres if a.only == "sky" else a.res, a.sky_spp if a.only == "sky" else a.spp),) if a.only else (("both", a.res, a.spp),):       # both layers of a chunk in one turn on the card, so every turn gives finished frames
        L = ("sky", "main") if layer == "both" else (layer,); n0 = sum(not bad_(f, L) for f in fr)
        if layer == "both" and WHOLE: os.makedirs(out + "_png", exist_ok=True); G = Grader(); G.start()
        if WHOLE: note([], t0, n0)
        for rnd in range(3):
            todo = [f for f in fr if bad_(f, L)]
            if not todo: break
            for c in detail.chunks(FL, todo, a.chunk) if layer != "sky" else [todo[i:i + a.chunk] for i in range(0, len(todo), a.chunk)]:      # borders where a country's detail comes or goes: few countries in memory at once
                if free() < 15: sys.exit("STOP: less than 15 GB free on the disk")
                if os.path.exists(os.path.join(out, "stop.txt")): os.remove(os.path.join(out, "stop.txt")); print("STOPPED between two stretches, as asked (stop.txt). Start again to carry on.", flush=True); sys.exit()
                for p in [p for f in c for p in bad_(f, L)]:
                    if os.path.exists(p): os.remove(p)                                     # a broken leftover of this script
                t = time.time(); r = subprocess.run([sys.executable, os.path.join(RT, "tools", "ws.py"), "gpu", "--mem", str(a.mem if layer != "sky" else 8), "--max", str(300 + 90 * len(c))] + (["--exclusive"] if a.exclusive else []) + ["--", "blender", "-b", "--factory-startup", "--python", os.path.join(H, "assemble.py"), "--", "--layer", layer, "--frames", ",".join(map(str, c)), "--res", res, "--spp", str(spp), "--out", a.out, "--skip", "--flight", FROZEN, "--tex", str(a.tex)] + (["--sky-res", sres, "--sky-spp", str(a.sky_spp)] if layer == "both" else []), cwd=RT, capture_output=True, text=True, errors="replace")
                with open(os.path.join(out, "log.txt"), "a", encoding="utf-8") as lg: lg.write(f"== {time.strftime('%d %H:%M:%S')} {layer} {c[0]}-{c[-1]} exit {r.returncode}\n" + "".join(l[:240] + "\n" for l in (r.stdout + "\n" + (r.stderr or "")).splitlines() if l.startswith(("SETUP", "FRAME", "COUNTRIES", "LOD", "BAD", "STOP", "[ws]")) or "rror" in l or "killed" in l))      # times and memory of every frame
                big = sorted({l.split("SVM stack space")[1].strip(" ,.") for l in (r.stdout + "\n" + (r.stderr or "")).splitlines() if "SVM stack space" in l})
                if big: sys.exit("STOP: Cycles cannot render these materials, they come out black: " + "; ".join(big) + f"\nFix them, then render frames {c[0]}-{c[-1]} again (their files are on the disk and look finished).")
                ok = sum(not bad_(f, L) for f in c); print(f"{time.strftime('%H:%M:%S')} {layer} {c[0]}-{c[-1]}: {ok}/{len(c)} frames, {(time.time() - t) / max(1, ok):.1f} s each, {free():.0f} GB free", flush=True)
                if WHOLE: note(c, t0, n0)
                if ok < len(c): print("\n".join(l for l in r.stdout.splitlines() if "rror" in l or "killed" in l)[-800:], flush=True)
    if G: G.end.set(); G.join(); print("GRADED", G.n, flush=True)
    bad = [f"{l}_{f:04d}" for l in ("sky", "main") if a.only in (None, l) for f in fr if not good(os.path.join(out, f"{l}_{f:04d}.exr"))]; print("MISSING", len(bad), bad[:20]) if bad else print("ALL FRAMES DONE", round(time.time() - t0), "s")
else:
    s = ",".join(map(str, fr)); P = [subprocess.Popen([BL, "-b", "--factory-startup", "--python", os.path.join(H, "grade.py"), "--", "--src", a.out, "--out", a.out + "_png", "--flight", FROZEN, "--frames", a.frames, "--part", f"{i}/{a.workers}", "--skip"], cwd=RT, stdout=subprocess.DEVNULL, creationflags=0x4000) for i in range(a.workers)]
    [p.wait() for p in P]; png = os.path.join(RT, a.out + "_png"); have = sorted(glob.glob(os.path.join(png, "film_*.png"))); print("GRADED", len(have))
    lst = os.path.join(png, "list.txt"); open(lst, "w").write("".join(f"file '{os.path.basename(p)}'\nduration {1 / a.fps:.6f}\n" for p in have))
    cmd = ["ffmpeg", "-v", "error", "-y", "-r", str(a.fps), "-f", "concat", "-safe", "0", "-i", lst] + (["-i", os.path.join(RT, a.audio), "-c:a", "aac", "-b:a", "256k", "-shortest"] if a.audio else []) + ["-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-r", str(a.fps), "-movflags", "+faststart", os.path.join(RT, a.mp4)]
    print("FFMPEG", subprocess.run(cmd).returncode, a.mp4, os.path.getsize(os.path.join(RT, a.mp4)) >> 20, "MB")
