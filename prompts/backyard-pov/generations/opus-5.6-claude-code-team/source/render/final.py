"""The final render. ASM owns this file. Outside Blender it is the supervisor, inside Blender the worker.
  python render/final.py status                         what is done, speed, time left, disk
  python render/final.py test 420,820,1620 [name]       single test frames into render/test/<name>/ with the exact final settings (at most 4 separated ones, or one run of up to 6 neighbours for the denoiser)
  python render/final.py preview [--scale 34] [--step 3] [--range 285-390,630-720] [--name preview]  without blur, small motion preview of the FROZEN scene into render/preview/ (contract, launch step 4)
  python render/final.py dry 75,388,605 NAME            the full machinery on up to 8 separated frames of the frozen scene
  python render/final.py run [--workers 2] [--prio]     the whole film into render/frames/. REFUSES to start until MANAGER has created render/APPROVED
The film and the preview read only from the snapshot named in render/SCENE (made by render/freeze.py), never from the live publish/ folder. test uses the live files unless --frozen is given.
One file per frame, f0420.exr: written under a temporary name and renamed when complete, so a file that exists is a finished frame. Stop it any time (Ctrl+C) and run it again: it continues.
Order: 700-715 (flicker check) and 1800, then every 30th frame (a one-minute overview after 60 frames), every 10th, all odd ones, then the even ones, fastest picture motion first. After 900 frames a complete 15 fps film exists, what is missing then can be filled in by render/gapfill.py.
--until 05:15 stops the render at that time.
Work goes in chunks through tools/q.py. With --hold (the night) worker 1 keeps ONE slot of the queue until the end and starts its Blenders one after another inside it (chunks of HOLD_CHUNK frames, waits for free memory like q.py does); the other workers take a slot only when one is free, for CHUNK frames, and give it back. --workers N keeps N Blenders going: one prepares its next frame (CPU) while another traces (GPU). core/gpu_share.txt must allow N. The snapshot is fingerprinted (FROZEN.json); if a file in it changes the render stops instead of mixing two versions.
Graphics driver resets are expected: any render error ends that Blender at once and a fresh one starts in the same slot; every finished picture is checked (broken values, black, zero pixels, brightness against its neighbours) and thrown away if
Blender reported a device error meanwhile. A frame counts as bad only after failing in KEEP_TRIES fresh Blenders, the last two on its own; device errors don't count. No finished frame for STALL seconds: restart. Workers that finish nothing wait 30, 60, 120, 300 s and go on, with an ALARM in the status file. Stops by itself only below MIN_FREE_GB."""
import sys, os, re, json, math, time, subprocess, shutil, struct, threading
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); HERE = os.path.join(ROOT, "render"); FRAMES = 1800
CHUNK, HOLD_CHUNK, STALL, LOAD_STALL, MIN_FREE_GB, KEEP_TRIES = 15, 60, 180, 600, 8.0, 3
DEVICE = re.compile(r"(cuda|optix).{0,80}(error|fail|unknown|illegal|lost|invalid|memory)|(error|fail).{0,80}(cuda|optix|device|denois|gpu)|out of (gpu |video )?memory|denois\w* (failed|error)|device.{0,20}lost", re.I)

def name(f): return f"f{f:04d}.exr"
def good(p):
    """finished and readable: EXR magic, plausible size, last scan-line block offset lies inside the file"""
    try:
        n = os.path.getsize(p)
        if n < 20000: return False
        with open(p, "rb") as f: b = f.read(20000)
        if b[:4] != b"\x76\x2f\x31\x01": return False
        i = b.index(b"dataWindow\0box2i\0") + 21; _, y0, _, y1 = struct.unpack("<4i", b[i:i + 16]); c = b.index(b"compression\0compression\0") + 28; per = {0: 1, 1: 1, 2: 1, 3: 16, 4: 32, 5: 16, 6: 32, 7: 32, 8: 32, 9: 256}.get(b[c], 1)
        blocks = (y1 - y0) // per + 1; j = 8   # walk the header to its end
        while b[j] != 0: k = b.index(0, j); k2 = b.index(0, k + 1); s = struct.unpack("<i", b[k2 + 1:k2 + 5])[0]; j = k2 + 5 + s
        off = struct.unpack(f"<{blocks}Q", b[j + 1:j + 1 + 8 * blocks]); return all(0 < o < n for o in off)
    except Exception: return False
def verdict(a, out, f):
    """is this picture whole? a = height x width x 3 floats. Returns "" or what is wrong. A frame that comes out the same twice (fresh Blender both times) is real and accepted, unless it is black or full of holes"""
    import numpy as np
    d = os.path.join(out, "_stat"); os.makedirs(d, exist_ok=True); bad = int((~np.isfinite(a)).sum()); a = np.nan_to_num(a, nan=0, posinf=0, neginf=0); hole = float((a.max(2) <= 0).mean()); m = float(np.exp(np.log(np.maximum(a @ np.float32([.2126, .7152, .0722]), 1e-5)).mean())); why = ""
    if hole > .005: return f"{hole * 100:.1f} % of the pixels are zero"
    if m < .002: return f"black, brightness {m:.5f}"
    if bad: why = f"{bad} broken values"
    for g in (f - 1, f + 1, f - 2, f + 2):
        try: n = float(open(os.path.join(d, f"f{g:04d}.txt")).read())
        except (OSError, ValueError): continue
        if not .25 < m / n < 4: why = why or f"brightness {m:.4f}, but frame {g} has {n:.4f}"
    sus = os.path.join(d, f"sus{f:04d}.txt")
    if why:
        try: b0, m0 = open(sus).read().split(); same = abs(float(m0) / m - 1) < .03 and abs(int(b0) - bad) <= .2 * max(1, bad)
        except (OSError, ValueError): same = False
        if not same: open(sus, "w").write(f"{bad} {m}"); return why
    open(os.path.join(d, f"f{f:04d}.txt"), "w").write(f"{m:.6f}"); return ""
def order():
    out = [*range(700, 716), FRAMES]; seen = set(out)   # 700-715 first: CRITIC checks the leaves for flicker on them. Then the last frame: it has no neighbour behind it, so it can never be filled in
    for step in (30, 10, 2): out += [f for f in range(1, FRAMES + 1, step) if f not in seen and not seen.add(f)]
    return out + sorted((f for f in range(1, FRAMES + 1) if f not in seen), key=lambda f: -speed(f))   # even frames: fastest picture motion first, calm ones are the easiest to fill in
def speed(f, _c={}):
    """how fast the picture moves around frame f, degrees per frame"""
    if not _c:
        try: _c["d"] = json.load(open(os.path.join(scene(), "core", "camera.json")))["data"]
        except (Exception, SystemExit): _c["d"] = None
    d = _c["d"]
    if not d: return 0
    a, b = d[max(0, f - 2)], d[min(len(d) - 1, f)]; q = abs(sum(x * y for x, y in zip(a[3:7], b[3:7]))); return (114.6 * math.acos(min(1, q)) + 57.3 * math.dist(a[:3], b[:3]) / max(.5, b[8])) / 2

if "bpy" in sys.modules or os.path.basename(sys.executable).lower().startswith("blender"):   # ---------------- worker
    av = sys.argv[sys.argv.index("--") + 1:]; out, fr = av[0], [int(x) for x in av[1].split(",")]; o = lambda n, d: type(d)(av[av.index("--" + n) + 1]) if "--" + n in av else d
    scene = o("scene", ROOT); frozen = os.path.join(scene, "FROZEN.json"); os.makedirs(out, exist_ok=True)
    import bpy; sys.path.insert(0, os.path.join(scene, "core")); import assemble as A, settings as S, visibility as V
    if os.path.normcase(os.path.realpath(A.ROOT)) != os.path.normcase(os.path.realpath(scene)): print("STOP: wrong assembler", A.ROOT, flush=True); os._exit(3)
    sc, _ = A.build()
    if "--normal" in av: import ctypes; ctypes.windll.kernel32.SetPriorityClass(ctypes.c_void_p(-1), 0x20)      # assemble.py lowers itself; worker 1 may run at normal priority (MANAGER, 21:09)
    S.gpu(sc); S.apply(sc, o("q", "final"), o("spp", 0) or None, "--noblur" not in av); S.exr(sc, "--layers" in av); sc.render.resolution_percentage = o("scale", 100); ck = S.Clock(); import OpenImageIO as oiio
    if not [d for d in bpy.context.preferences.addons["cycles"].preferences.devices if d.use]: print("FRAMEFAIL", fr[0], "DEVICE no graphics card found", flush=True); os._exit(4)
    if scene != ROOT:
        if A.PROBLEMS and any("NOT USED" in p or "missing textures" in p for p in A.PROBLEMS): print("STOP: the scene is not complete:", A.PROBLEMS, flush=True); os._exit(3)
        old = json.load(open(frozen)); fp = A.fingerprint(); ch = sorted(k for k in set(old) | set(fp) if old.get(k) != fp.get(k))
        if ch: print("STOP: the frozen scene was changed:", ch[:12], flush=True); os._exit(3)
    for f in fr:
        t = time.time(); V.apply(sc, f); sc.frame_set(f); tmp = os.path.join(out, f"_part_{f:04d}_{os.getpid()}.exr"); sc.render.filepath = tmp
        try: bpy.ops.render.render(write_still=True)
        except RuntimeError as x: m = " ".join(str(x).split())[:300]; print("FRAMEFAIL", f, "DEVICE" if DEVICE.search(m) else "ERROR", m, flush=True); os._exit(4)      # the device in this Blender may be dead: never go on here
        ok = good(tmp); why = verdict(oiio.ImageBuf(tmp).get_pixels(oiio.FLOAT)[..., :3], out, f) if ok else "unreadable file"
        if why: print("FRAMEFAIL", f, "PICTURE", why, flush=True); os.path.exists(tmp) and os.remove(tmp); os._exit(4)
        if ok: os.replace(tmp, os.path.join(out, name(f))); c = ck.report(); print("FRAME", f, round(time.time() - t, 1), "sync", c["sync"], "trace", c["trace"], os.path.getsize(os.path.join(out, name(f))) // 1024, "KB", c["mem"], flush=True)
    sys.stdout.flush(); os._exit(0)

# -------------------------------------------------------------------------------------------------- supervisor
PACE = 1; STOP = threading.Event(); LOCK = threading.Lock(); PROCS = set(); LIVE = set()
def live(out, p, on):
    """workers that really run (the others wait for a free slot) -> OUT/workers.txt, night.py shows it"""
    LIVE.add(p) if on else LIVE.discard(p)
    try: open(os.path.join(out, "workers.txt"), "w").write(f"{len(LIVE)} {len(PROCS)}")
    except OSError: pass
def holder():
    """runs INSIDE one queue slot (started by Hold through tools/q.py): takes Blender command lines as JSON from stdin, runs them one after another. KILL stops the current one. Ends with its stdin"""
    import queue
    src = open(os.path.join(ROOT, "tools", "q.py"), encoding="utf-8").read(); assert src.rstrip().endswith("\nmain()"); Q = {"__file__": os.path.join(ROOT, "tools", "q.py"), "__name__": "q"}; exec(compile(src.rstrip()[:-6], "q.py", "exec"), Q)
    jobs = queue.Queue(); cur = [None]
    def read():
        for l in sys.stdin:
            if l.strip() == "KILL": cur[0] and cur[0].poll() is None and cur[0].kill()
            else: jobs.put(json.loads(l))
        os._exit(0)      # the supervisor is gone: q.py's job object takes Blender down too
    threading.Thread(target=read, daemon=True).start(); print("HOLD slot taken", time.strftime("%H:%M:%S"), flush=True)
    while True:
        cmd, normal = jobs.get(); t = 0
        while not Q["roomy"]("gpu"):
            if t % 60 == 0: print("HOLD waiting for memory, free RAM %.0f GB, allocatable %.0f GB" % Q["mem"](), flush=True)
            time.sleep(1); t += 1
        cur[0] = subprocess.Popen([Q["BLENDER"], *cmd, *(["--normal"] if normal else [])], cwd=ROOT, stdin=subprocess.DEVNULL, creationflags=0x20 if normal else 0x4000); rc = cur[0].wait(); rc and time.sleep(8); print("HOLDEND", rc, flush=True)
class Hold:
    """the one slot worker 1 keeps. Same interface as a Popen, for one chunk at a time"""
    p = None
    def __init__(s, seconds, normal=False): s.seconds, s.normal = seconds, normal
    def start(s):
        if s.p is None or s.p.poll() is not None:
            s.p = subprocess.Popen([sys.executable, "-u", os.path.join(ROOT, "tools", "q.py"), "gpu", "--prio", "--max", str(int(s.seconds)), "--", sys.executable, "-u", os.path.abspath(__file__), "_holder"], cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace"); PROCS.add(s.p)
        return s.p
    def wait(s, give_up):
        """True once the slot is ours, False when give_up() says there is nothing left to do. Frames are handed out only after that, so none is reserved by a worker that still waits"""
        import queue
        p = s.start()
        if getattr(p, "q", None): return True
        q = p.q = queue.Queue()
        def pump(p, q):
            for l in p.stdout: q.put(l.rstrip())
            q.put(None)
        threading.Thread(target=pump, args=(p, q), daemon=True).start()
        while True:
            try: l = q.get(timeout=5)
            except queue.Empty:
                if give_up(): s.end(); return False
                continue
            if l is None:      # q.py itself ended: queue again
                s.end(); time.sleep(10)
                if give_up(): return False
                p = s.start(); q = p.q = queue.Queue(); threading.Thread(target=pump, args=(p, q), daemon=True).start(); continue
            if l.startswith("HOLD slot"): print(l, flush=True); return True
    def send(s, x):
        try: s.p.stdin.write(x + "\n"); s.p.stdin.flush()
        except OSError: pass
    def end(s):
        if s.p and s.p.poll() is None: s.p.kill()
        PROCS.discard(s.p); s.p = None
def launch(out, frames, extra=(), prio=False, hold=None):
    """one worker through the queue. Yields its lines; returns when it ends or stalls"""
    import queue
    if hold: yield from held(out, frames, extra, hold); return
    cmd = [sys.executable, os.path.join(ROOT, "tools", "q.py"), "gpu", *(["--prio"] if prio else []), "--max", "7200", "--", "blender", "-b", "-Y", "--factory-startup", "--python", os.path.abspath(__file__), "--", out, ",".join(map(str, frames)), *extra]
    p = subprocess.Popen(cmd, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace"); PROCS.add(p); q = queue.Queue(); started = False; last = time.time()
    def pump():
        for l in p.stdout: q.put(l.rstrip())
        q.put(None)
    threading.Thread(target=pump, daemon=True).start(); log = open(os.path.join(ROOT, "logs", "final.txt"), "a", encoding="utf-8")
    try:
        while True:
            try: l = q.get(timeout=5)
            except queue.Empty:
                if started and time.time() - last > STALL: yield "STALL"; return
                if STOP.is_set(): return
                continue
            if l is None: return
            log.write(l + "\n"); log.flush()
            if "ASSEMBLED" in l or l.startswith("FRAME"): started = True; last = time.time(); live(out, p, True)
            if l.startswith(("FRAME", "STOP", "!!", "Error", "Traceback")): yield l
    finally: p.kill() if p.poll() is None else None; PROCS.discard(p); live(out, p, False); log.close()   # q.py's job object ends Blender with it; only our own worker
def held(out, frames, extra, hold):
    """one chunk inside the slot that is kept"""
    import queue
    p = hold.p; q = p.q
    hold.send(json.dumps([["-b", "-Y", "--factory-startup", "--python", os.path.abspath(__file__), "--", out, ",".join(map(str, frames)), *extra], hold.normal])); started = killed = False; last = time.time(); dirty = ""
    with open(os.path.join(ROOT, "logs", "final.txt"), "a", encoding="utf-8") as log:
        while True:
            try: l = q.get(timeout=5)
            except queue.Empty:
                if time.time() - last > (STALL if started or killed else LOAD_STALL):
                    if killed: hold.end(); live(out, p, False); return      # it did not even die: give up the whole slot and queue again
                    yield "STALL"; hold.send("KILL"); killed = True; last = time.time()
                if STOP.is_set(): return
                continue
            if l is None: hold.end(); live(out, p, False); return
            log.write(l + "\n"); log.flush(); last = last if started else time.time()
            if l.startswith("HOLDEND"): live(out, p, False); return
            if DEVICE.search(l) and not l.startswith("FRAME"): dirty = l; yield "DEVICE " + l[:250]
            if l.startswith("FRAME ") and dirty:      # the picture was made while the card complained: throw it away, fresh Blender
                n = int(l.split()[1]); os.path.exists(os.path.join(out, name(n))) and os.remove(os.path.join(out, name(n))); hold.send("KILL"); yield f"FRAMEFAIL {n} DEVICE thrown away: {dirty[:200]}"; continue
            if "ASSEMBLED" in l or l.startswith("FRAME"): started = True; last = time.time(); live(out, p, True)
            if l.startswith(("FRAME", "STOP", "!!", "Error", "Traceback", "HOLD")): yield l
def free(): return shutil.disk_usage(ROOT).free / 2**30
def scene():
    """the snapshot the film is rendered from"""
    try: s = os.path.join(HERE, open(os.path.join(HERE, "SCENE")).read().strip())
    except OSError: sys.exit("No frozen scene. python render/freeze.py v1 makes one.")
    if not os.path.isfile(os.path.join(s, "FROZEN.json")): sys.exit(s + " is not a finished snapshot.")
    return s
def status(out=None, quiet=False, frames=None):
    out = out or os.path.join(HERE, "frames"); want = frames or range(1, FRAMES + 1); fs = [f for f in want if os.path.exists(os.path.join(out, name(f)))]; sz = sum(os.path.getsize(os.path.join(out, name(f))) for f in fs)
    try: h = json.load(open(os.path.join(out, "times.json")))
    except Exception: h = []
    w = [x[1] for x in h[-60:] if h[-1][1] - x[1] < 7200]; per = (w[-1] - w[0]) / (len(w) - 1) if len(w) > 5 else (sum(x[2] for x in h[-60:]) / len(h[-60:]) if h else 0); left = len(want) - len(fs)   # wall clock, all workers together
    s = f"{len(fs)}/{len(want)} frames, {left} left, one every {per:.1f} s lately, about {left * per / 3600:.1f} h to go, {sz / 2**30:.2f} GB written, all would be {(sz / max(1, len(fs)) * len(want)) / 2**30:.1f} GB, {free():.0f} GB free on D:"
    if not quiet: print(s)
    return s
def film(out, frames, workers, extra, board, prio=False, until="", hold=False):
    """renders the missing frames with several workers side by side"""
    os.makedirs(out, exist_ok=True); tries = {}; when = {}; busy = set(); empty = [0]
    for t in os.listdir(out):
        if t.startswith("_part_"): os.remove(os.path.join(out, t))   # cut-off leftovers of an earlier run of this script
    try: times = json.load(open(os.path.join(out, "times.json")))
    except Exception: times = []
    def say(l): print(l, flush=True)
    def halt(why): say(why) if not STOP.is_set() else None; STOP.set()
    def work(i):
        keep = Hold(end - time.time() + 600 if until else 7200, i == 0) if hold else None
        try: loop(keep, i == 0)
        finally: keep and keep.end()
    def missing(f): return f not in busy and not good(os.path.join(out, name(f)))
    def none_left():   # cheap: a file with its final name is complete
        with LOCK: return STOP.is_set() or not any(tries.get(f, 0) < KEEP_TRIES and f not in busy and not os.path.exists(os.path.join(out, name(f))) for f in frames)
    def alarm(l):
        say("ALARM " + l)
        with open(os.path.join(out, "alarm.txt"), "a", encoding="utf-8") as h: h.write(time.strftime("%H:%M ") + l + "\n")
    def loop(keep, first):
        rounds = 0
        while not STOP.is_set():
            if keep and not keep.wait(none_left) and not first: return
            with LOCK:
                todo = [f for f in frames if missing(f)]
                if not todo: return
                if free() < MIN_FREE_GB: alarm(f"only {free():.1f} GB free on D:, the render stops"); STOP.set(); return
                clean = [f for f in todo if not tries.get(f, 0)]; sus = [f for f in todo if 0 < tries.get(f, 0) < KEEP_TRIES and (not clean or time.time() - when.get(f, 0) > 600)]
                chunk = sus[:1] or clean[:max(1, min(HOLD_CHUNK if keep and first else CHUNK, -(-len(clean) // workers)))]; busy.update(chunk)      # a frame that failed before goes alone
            if not chunk:      # only frames that failed three times are left
                rounds += 1
                if not first or rounds > 2: return
                STOP.wait(60); [tries.pop(f, 0) for f in todo]; [tries.__setitem__(f, 1) for f in todo]; continue
            got = 0; told = False; why = ""
            for l in launch(out, chunk, extra, prio, keep):
                w = l.split(); say(l)
                with LOCK:
                    if w[0] == "FRAME": got += 1; tries.pop(int(w[1]), 0); times.append((int(w[1]), round(time.time(), 1), float(w[2]), float(w[4]), float(w[6]))); json.dump(times[-3000:], open(os.path.join(out, "times.json"), "w")); open(board, "w").write(time.strftime("%H:%M ") + status(out, True, frames) + "\n")
                    elif w[0] == "FRAMEFAIL":
                        told = True; why = l; n = int(w[1])
                        if w[2] != "DEVICE": tries[n] = tries.get(n, 0) + 1; when[n] = time.time()
                    elif w[0] in ("DEVICE", "STALL", "Error"): why = l
                    elif w[0] == "STOP:": alarm(l); STOP.set()
            with LOCK:
                busy.difference_update(chunk)
                if got < len(chunk) and not told and not STOP.is_set():   # crashed or stalled without a word: the first frame it did not finish is the suspect
                    nxt = next((f for f in chunk if not good(os.path.join(out, name(f)))), None)
                    if nxt: tries[nxt] = tries.get(nxt, 0) + 1; when[nxt] = time.time(); why = why or f"Blender ended without finishing frame {nxt}"
                empty[0] = empty[0] + 1 if got == 0 else 0; pause = [0, 30, 60, 120, 300][min(empty[0], 4)] * PACE
                if keep and not first: keep.end()   # only worker 1 keeps its slot
            if pause and not STOP.is_set(): alarm(f"{empty[0]} starts in a row without a finished frame, next try in {pause:.0f} s. Last: {why[:200]}"); STOP.wait(pause)
    end = time.time() + 1e9
    if until: h, m = map(int, until.split(":")); n = time.localtime(); end = time.mktime((n.tm_year, n.tm_mon, n.tm_mday, h, m, 0, 0, 0, -1)); end += 86400 if end < time.time() else 0
    ts = [threading.Thread(target=work, args=(i,), daemon=True) for i in range(workers)]
    for t in ts: t.start(); time.sleep(2)
    try:
        while any(t.is_alive() for t in ts):
            time.sleep(1)
            if time.time() > end and not STOP.is_set(): halt(f"TIME: it is {until}, the render stops here"); [p.kill() for p in list(PROCS)]
    except KeyboardInterrupt:
        STOP.set(); [p.kill() for p in list(PROCS)]; print("stopped by hand, run it again to continue")
    bad = [f for f in frames if not good(os.path.join(out, name(f)))]; print("DONE." if not bad else f"{len(bad)} frames missing: {bad[:20]}"); status(out, False, frames); return bad
def main():
    a = sys.argv[1:] or ["status"]; o = lambda n, d: type(d)(a[a.index("--" + n) + 1]) if "--" + n in a else d
    if a[0] == "status": status(); return
    if a[0] == "test":
        fr = [int(x) for x in a[1].split(",")]; out = os.path.join(HERE, "test", a[2] if len(a) > 2 and not a[2].startswith("--") else "t"); run6 = len(fr) <= 6 and max(fr) - min(fr) < 6
        if not run6 and (len(fr) > 4 or any(abs(x - y) < 5 for x in fr for y in fr if x != y)): sys.exit("tests are at most 4 separated single frames, or up to 6 neighbours")
        ex = [y for n in ("scale", "q", "spp") if "--" + n in a for y in ("--" + n, a[a.index("--" + n) + 1])] + (["--layers"] if "--layers" in a else []) + (["--scene", scene()] if "--frozen" in a else [])
        for l in launch(out, fr, ex, "--prio" in a): print(l, flush=True)
        return
    if a[0] == "_holder": holder(); return
    n = o("workers", 1); prio = "--prio" in a; hold = "--hold" in a; sp = ["--spp", str(o("spp", 0))]
    if a[0] == "dry":   # the whole machinery on a few separated frames of the frozen scene: python render/final.py dry 75,388,605 NAME
        fr = [int(x) for x in a[1].split(",")]; out = os.path.join(HERE, "test", a[2])
        if len(fr) > 8 or any(abs(x - y) < 5 for x in fr for y in fr if x != y): sys.exit("a dry run is at most 8 separated frames")
        sys.exit(1 if film(out, fr, n, ["--scene", scene(), *sp], os.path.join(out, "STATUS.md"), prio, hold=hold) else 0)
    if a[0] == "preview":
        fr = [f for f in order() if (f - 1) % o("step", 3) == 0]; rg = [tuple(map(int, x.split("-"))) for x in o("range", "1-1800").split(",")]; fr = [f for f in fr if any(x <= f <= y for x, y in rg)]; sys.exit(1 if film(os.path.join(HERE, o("name", "preview")), fr, n, ["--scene", scene(), "--scale", str(o("scale", 34)), "--q", "draft", "--spp", str(o("spp", 32)), "--noblur"], os.path.join(ROOT, "board", "status", "PREVIEW.md"), prio) else 0)
    if a[0] != "run": sys.exit(__doc__)
    if not os.path.exists(os.path.join(HERE, "APPROVED")): sys.exit("Not approved. Only MANAGER creates render/APPROVED, after freeze and motion preview.")
    sys.exit(1 if film(os.path.join(HERE, "frames"), order(), n, ["--scene", scene(), *sp], os.path.join(ROOT, "board", "status", "RENDER.md"), prio, o("until", ""), hold) else 0)
main()
