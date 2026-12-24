"""Queue for every heavy run.  python tools/q.py gpu|cpu|run [--timeout S] [--prio] -- <blender args>
Adds blender.exe -b -Y --factory-startup itself. Example:
  venv/Scripts/python.exe tools/q.py gpu -- --python work/KABUTO/render.py -- --view front
gpu = anything that renders with Cycles. cpu = builds, sims, exports. run = heavy non-Blender command (own python sims):  tools/q.py run --timeout 900 -- venv/Scripts/python.exe work/ME/sim.py
First come, first served. core/shot.py takes the GPU slot only for the rendering itself; its scene building runs in a "scene" slot. Slots: tools/slots.json. Exit code = blender's (124 = timed out)."""
import sys, os, time, subprocess, ctypes
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import qlock
ROOT = qlock.ROOT; BL = r"{{BLENDER}}"
def main():
    a = sys.argv[1:]; kind = a.pop(0); timeout = 300; prio = False
    while a and a[0] != "--":
        o = a.pop(0)
        if o == "--timeout": timeout = float(a.pop(0))
        elif o == "--prio": prio = True
    a = a[1:]
    if kind == "run" and os.path.exists(os.path.join(ROOT, a[0])): a[0] = os.path.abspath(os.path.join(ROOT, a[0]))
    if kind == "gpu" and any(x.replace("\\", "/").endswith("core/shot.py") for x in a): kind = "scene"
    t0 = time.time(); fh = qlock.acquire(kind, prio=prio, t0=float(os.environ.get("Q_FIRST", 0)) or None)
    w = time.time() - t0; t1 = time.time(); used = 0
    p = subprocess.Popen(a if kind == "run" else [BL, "-b", "-Y", "--factory-startup"] + a, cwd=ROOT, env={"OPENBLAS_NUM_THREADS": "1", **os.environ, "Q_KIND": kind, "Q_PRIO": "1" if prio else "", "Q_T0": str(t0)}); qlock.reserve(qlock.EXPECT[kind], p.pid); qlock.reserve(0)
    if kind in ("cpu", "run"):
        try: ctypes.windll.kernel32.SetPriorityClass(int(p._handle), 0x4000)
        except Exception: pass
    top = 0
    while True:
        try: rc = p.wait(2); break
        except subprocess.TimeoutExpired:
            top = max(top, qlock.proc_gb(p.pid) or 0)
            if kind == "scene" and qlock.waiting("gpu", p.pid): continue      # waiting for the GPU does not count
            used += 2
            if used >= timeout: p.kill(); p.wait(); rc = 124; print("Q: TIMED OUT after", timeout, "s"); break
    try: open(os.path.join(ROOT, "tmp", "qlog.csv"), "a").write(f"{time.strftime('%X')},{kind},{top:.1f},{w:.0f},{time.time()-t1:.0f},{rc},{' '.join(a)[:90].replace(',', ';')}\n")
    except OSError: pass
    print(f"Q: waited {w:.0f}s, ran {time.time()-t1:.0f}s, exit {rc}")
    sys.exit(rc)
main()
