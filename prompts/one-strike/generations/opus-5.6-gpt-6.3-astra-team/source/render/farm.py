"""ONE STRIKE final render farm (ASM).   venv/Scripts/python.exe render/farm.py run|status|pause|resume|order S06,S01 [--now]|hold S05|release S05|procs 2|check S06

1. Owner saves the scene:   tools/q.py gpu -- --python core/shot.py -- S06 --save        -> render/scenes/S06.blend
2. ONLY THE DIRECTOR edits  render/APPROVED.json:   {"S06": {"rev": 1}}     optional: "samples": 96 (any key of render/final.json), "frames": "20-40", "only": "1,40" (tests)
   On first sight of a rev the farm locks a copy of the scene, so later --save runs cannot leak into a half-rendered shot.
   Changed scene: raise rev -> locks the new scene and renders again (old frames move to render/frames/_old). With "frames" only those are redone.
3. Frames: render/frames/S06/0001.exr  half-float multilayer (Combined, Depth, Mist), 1920x1080, 24 fps, 180 degree blur. Finished frames are never redone.
farm.json (live control): {"pause": false, "procs": 1, "order": ["S06", ...], "hold": []}. Every 8th frame comes first so a whole shot can be judged early."""
import sys, os, json, time, subprocess, shutil, glob, hashlib
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); R = os.environ.get("FARM_R", HERE)   # FARM_R = sandbox for tests
PY = os.path.join(ROOT, "venv", "Scripts", "python.exe")
J = lambda *a: os.path.join(R, *a)
sys.path.insert(0, HERE)
def table(s, a):
    d = json.load(open(os.path.join(HERE, "final.json"), encoding="utf-8")); return {**d["base"], **d.get(s, {}), **{k: v for k, v in a.items() if k not in ("rev", "frames", "only")}}
ALL = ["S01P"] + [f"S{i:02d}" for i in range(1, 11)]; HANG = 300; MAXFAIL = 3
for d in ("frames", "locked", "log", "scenes"): os.makedirs(J(d), exist_ok=True)
def load(p, d):
    for _ in range(10):
        try: return json.load(open(p, encoding="utf-8"))
        except FileNotFoundError: return d
        except Exception: time.sleep(.1)
    return d
def save(p, d): t = p + f".{os.getpid()}.tmp"; json.dump(d, open(t, "w", encoding="utf-8"), indent=1); os.replace(t, p)
def ctl(): return {"pause": False, "procs": 1, "order": [], "hold": [], **load(J("farm.json"), {})}
def setctl(**k): c = ctl(); c.update(k); save(J("farm.json"), c); return c
def say(t): t = f"[{time.strftime('%H:%M:%S')}] {t}"; print(t, flush=True); open(J("log", "farm.log"), "a", encoding="utf-8").write(t + "\n")
def nframes(s): return int(load(os.path.join(ROOT, "core", "shots.json"), {}).get(s, {}).get("frames", 0))
def approved():
    a = load(J("APPROVED.json"), {})
    if isinstance(a, list): a = {k: {} for k in a}
    return {k: ({"rev": 1, **v} if isinstance(v, dict) else {"rev": int(v) if v is not True else 1}) for k, v in a.items() if v and k in ALL}
def frames_of(spec, n):
    if not spec: return list(range(1, n + 1))
    out = []
    for p in str(spec).split(","): lo, _, hi = p.partition("-"); out += range(int(lo), int(hi or lo) + 1)
    return [f for f in out if 1 <= f <= n]
def final(s, k, d=None): return load(os.path.join(HERE, "final.json"), {}).get(s, {}).get(k, d)
def used(s): i = load(os.path.join(ROOT, "core", "shots.json"), {}).get(s, {}); a, b = i.get("used") or (1, int(i.get("frames") or final(s, "_frames", 0))); return list(range(a, b + 1))      # the cut (CAM)
def coarse_first(fr):
    out = []
    for st in (8, 4, 2, 1): out += [f for f in fr if (f - 1) % st == 0 and f not in out]
    return out
def lock_in(s, a):
    """Prepare rev a['rev'] of shot s; returns the manifest."""
    mp = J("locked", s + ".json"); m = load(mp, None)
    if m and m["rev"] == a["rev"]: return m
    src = J("scenes", s + ".blend")
    if not os.path.exists(src): return None
    dst = J("locked", f"{s}_r{a['rev']}.blend"); tmp = dst + ".tmp"; shutil.copyfile(src, tmp); os.replace(tmp, dst); h = hashlib.md5(open(dst, "rb").read()).hexdigest()[:10]
    d = J("frames", s); os.makedirs(d, exist_ok=True); n = nframes(s); redo = set(frames_of(a.get("frames"), n)); old = J("frames", "_old", f"{s}_r{m['rev'] if m else 0}_{int(time.time())}")
    for p in glob.glob(os.path.join(d, "[0-9]*.exr")):
        if int(os.path.basename(p)[:4]) in redo: os.makedirs(old, exist_ok=True); os.replace(p, os.path.join(old, os.path.basename(p)))
    m = {"rev": a["rev"], "scene": dst, "md5": h, "n": n, "settings": table(s, a), "only": a.get("only"), "fail": {}, "locked": time.strftime("%H:%M")}; save(mp, m); say(f"LOCKED {s} rev {a['rev']} scene {h}, {len(redo)} frames to do"); return m
def done(s): return {int(os.path.basename(p)[:4]) for p in glob.glob(J("frames", s, "[0-9]*.exr"))}
def todo(s, m):
    d = done(s); return coarse_first([f for f in used(s) if (not m.get("only") or f in frames_of(m["only"], 9999)) and f not in d and m["fail"].get(str(f), 0) < MAXFAIL])
def order(ap, c): o = [s for s in c["order"] if s in ap]; return [s for s in o + [s for s in ap if s not in o] if s not in c["hold"]]
def speed(s, k=20):
    try: v = [float(l.split(",")[3]) for l in open(J("log", s + ".csv"))][-k:]; return sum(v) / len(v)
    except Exception: return None
class Worker:
    def __init__(w, i): w.i, w.who, w.p, w.s, w.t0 = i, f"W{i}", None, None, 0
    def start(w, s, m, a):
        w.s, w.m, w.t0, w.n0 = s, m, time.time(), len(done(s)); fr = todo(s, m); w.log = open(J("log", f"{s}_{w.who}.txt"), "a", encoding="utf-8")
        w.p = subprocess.Popen([PY, os.path.join(ROOT, "tools", "q.py"), "gpu", "--prio", "--timeout", "14400", "--", "--log", "cycles", "--log-level", "info", m["scene"], "--python", os.path.join(HERE, "worker.py"), "--", s, J("frames", s), w.who, ",".join(map(str, fr)), J("locked", s + ".json")], cwd=ROOT, env={**os.environ, "Q_FIRST": "1"}, stdout=w.log, stderr=subprocess.STDOUT)
        say(f"{w.who} starts {s}, {len(fr)} frames left")
    def clean(w, crashed):
        d = J("frames", w.s)
        for p in glob.glob(os.path.join(d, "*.lock")):
            try: mine = open(p).read() == w.who
            except OSError: continue
            if mine:
                f = str(int(os.path.basename(p)[:4])); os.remove(p)
                if crashed: m = load(J("locked", w.s + ".json"), w.m); m["fail"][f] = m["fail"].get(f, 0) + 1; save(J("locked", w.s + ".json"), m); say(f"{w.who} FAILED {w.s} frame {f} (try {m['fail'][f]}), see render/log/{w.s}_{w.who}.txt")
        for p in glob.glob(os.path.join(d, f"_tmp_{w.who}_*")): os.remove(p)
    def poll(w):
        if not w.p: return
        rc = w.p.poll(); n = len(done(w.s))
        if n != w.n0: w.n0, w.t0 = n, time.time()
        if rc is None and time.time() - w.t0 > HANG:
            say(f"{w.who} no new frame for {HANG}s, restarting my worker"); subprocess.run(["taskkill", "/F", "/T", "/PID", str(w.p.pid)], capture_output=True); w.p.wait(); rc = 99
        if rc is not None: w.log.close(); w.clean(rc != 0); say(f"{w.who} left {w.s}, exit {rc}, {speed(w.s) or 0:.1f} s/frame"); w.p = None; time.sleep(1)
def run():
    import msvcrt
    lk = open(J("log", "farm.lock"), "a+"); lk.seek(0)
    try: msvcrt.locking(lk.fileno(), msvcrt.LK_NBLCK, 1)
    except OSError: sys.exit("another farm is already running")
    if not os.path.exists(J("farm.json")): setctl()
    for p in glob.glob(J("frames", "S*", "*.lock")) + glob.glob(J("frames", "S*", "_tmp_*")): os.remove(p)
    W = []; told = set(); say("FARM up")
    while True:
        c = ctl(); ap = approved()
        while len(W) < c["procs"]: W.append(Worker(len(W)))
        for w in W: w.poll()
        if c.get("preempt") and not any(w.p and w.s in c["preempt"] for w in W): c = setctl(preempt=[])
        if not c["pause"]:
            jobs = []
            for s in order(ap, c):
                pre = final(s, "_after")
                if pre and (len(done(pre)) < len(used(pre))): continue          # S01 reads the finished plates S01P
                busy = [w for w in W if w.p and w.s == s]; m = load(J("locked", s + ".json"), None)
                if busy and m and m["rev"] != ap[s]["rev"]:         # new rev: let workers leave first
                    if s not in c["hold"]: setctl(hold=c["hold"] + [s]); say(f"{s}: new rev, waiting for workers to leave")
                    continue
                m = lock_in(s, ap[s])
                if not m:
                    if s not in told: told.add(s); say(f"{s} approved but render/scenes/{s}.blend is missing")
                    continue
                if todo(s, m): jobs.append((s, m))
                elif (s, m["rev"]) not in told and not busy: told.add((s, m["rev"])); say(f"SHOT DONE {s} rev {m['rev']}, {len(done(s))}/{len(used(s))} frames, {speed(s) or 0:.1f} s/frame")
            for s in [s for s in c["hold"] if s in ap and not any(w.p and w.s == s for w in W)]:
                m = load(J("locked", s + ".json"), None)
                if m and m["rev"] != ap[s]["rev"]: setctl(hold=[x for x in c["hold"] if x != s])   # auto-hold ends, relock next round
            top = order(ap, c)[:1]
            for w in W[:c["procs"]]:
                if w.p is None:
                    for s, m in sorted(jobs, key=lambda j: sum(1 for x in W if x.p and x.s == j[0])):      # a second worker prefers another shot: preparation is CPU work
                        fr = [f for f in todo(s, m) if not os.path.exists(J("frames", s, f"{f:04d}.lock"))]
                        if fr: w.start(s, m, ap[s]); time.sleep(3); break
        if c.get("stop_when_done") and not c["pause"] and not any(w.p for w in W) and not jobs: say("ALL DONE"); return
        time.sleep(2)
def status():
    c = ctl(); ap = approved(); print("control", c); left = 0
    for s in order(ap, c) + [x for x in c["hold"] if x in ap]:
        m = load(J("locked", s + ".json"), None); n = len(used(s)); d = len(done(s)); v = speed(s); eta = (n - d) * (v or 6) / max(1, c["procs"]); left += eta
        print(f"{s} rev {ap[s]['rev']}  {d}/{n}  {v or 0:.1f} s/frame  left {eta/60:.1f} min  fails {m['fail'] if m else '-'}")
    print(f"total left {left/60:.0f} min; not approved: {[s for s in ALL if s not in ap]}")
def probe(p):
    import OpenEXR, numpy as np, cv2
    try:
        with OpenEXR.File(p, separate_channels=True) as e: c = {k: v.pixels for q in e.parts for k, v in q.channels.items() if "Combined" in k and k[-1] in "RGB"}
        a = np.stack([c[k] for k in sorted(c)], -1).astype(np.float32); bad = int((~np.isfinite(a)).sum()); a = np.nan_to_num(a, posinf=60); l = a.mean(-1); d = l / (l + .4)
        return dict(size=l.shape, bad=bad, low=cv2.resize(d, (96, 54), interpolation=cv2.INTER_AREA))
    except Exception as e: return dict(err=repr(e))
def check(s):
    """Missing / broken / NaN frames, pops (one frame unlike both neighbours) and blotch flicker."""
    import numpy as np; from concurrent.futures import ThreadPoolExecutor
    fr = used(s); n = len(fr); fs = sorted(done(s)); miss = [f for f in fr if f not in fs]
    with ThreadPoolExecutor(4) as ex: r = dict(zip(fs, ex.map(probe, [J("frames", s, f"{f:04d}.exr") for f in fs])))
    print(f"{s}: {len(fs)}/{n} frames, missing {miss[:20]}{'...' if len(miss) > 20 else ''}")
    for f, v in r.items():
        if "err" in v: print(f"  BROKEN {f}: {v['err']}")
        elif v["bad"]: print(f"  NaN/inf {f}: {v['bad']} values")
    if len({v.get("size") for v in r.values()}) > 1: print("  MIXED SIZES", {v.get("size") for v in r.values()})
    pop = {f: float(np.abs(r[f]["low"] - .5 * (r[f - 1]["low"] + r[f + 1]["low"])).mean()) * 1000 for f in fs if all(g in r and "low" in r[g] for g in (f - 1, f, f + 1))}
    if pop: med = sorted(pop.values())[len(pop) // 2]; print(f"  frame-to-frame unrest median {med:.2f}, max {max(pop.values()):.2f}; look at: {[(f, round(v, 1)) for f, v in sorted(pop.items(), key=lambda x: -x[1])[:6] if v > max(2.5 * med, 1)]}")
def main():
    a = sys.argv[1:] or ["status"]; k = a[0]; v = a[1].split(",") if len(a) > 1 else []
    if k == "run": run()
    elif k == "status": status()
    elif k in ("pause", "resume"): print(setctl(pause=k == "pause"))
    elif k == "order": print(setctl(order=v, preempt=[s for s in ALL if s not in v] if "--now" in a else []))
    elif k == "hold": print(setctl(hold=sorted(set(ctl()["hold"] + v))))
    elif k == "release": print(setctl(hold=[s for s in ctl()["hold"] if s not in v]))
    elif k == "check": [check(s) for s in v or approved()]
    elif k == "procs": print(setctl(procs=int(v[0])))
if __name__ == "__main__": main()
