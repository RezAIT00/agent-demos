"""The final render, 1440 frames at 60 fps, in the order: five unbroken seconds, the other even frames, the odd frames.
python lead/render_final.py [--stage runs|even|odd|all]     Frames: renders/final/t_SS.SSSS.exr (scene-linear). Picks up where it stopped; stops below 12 GB free disk or when lead/STOP exists."""
import argparse, glob, os, shutil, subprocess, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "renders", "final"); os.makedirs(D, exist_ok=True)
a = argparse.ArgumentParser(); a.add_argument("--stage", default="all"); a.add_argument("--chunk", type=int, default=60); o = a.parse_args()
RUNS = [(0, 60), (330, 390), (540, 600), (720, 780), (1350, 1410)]
name = lambda i: os.path.join(D, f"t_{i / 60:07.4f}.exr")
ok = lambda i: os.path.exists(name(i)) and os.path.getsize(name(i)) > 1000
smp = lambda i: 48 if i < 420 else 64
runs = [i for a_, b in RUNS for i in range(a_, b)]; inrun = set(runs)
stages = {"runs": runs, "even": [i for i in range(0, 1440, 2) if i not in inrun], "odd": [i for i in range(1, 1440, 2) if i not in inrun]}
say = lambda s: print(time.strftime("%H:%M:%S"), s, flush=True)
log = open(os.path.join(ROOT, "renders", "final.log"), "a", encoding="utf8", errors="replace")
for st in (("runs", "even", "odd") if o.stage == "all" else (o.stage,)):
    idle = 0
    while True:
        todo = [i for i in stages[st] if not ok(i)]
        if not todo: say(f"STAGE {st} COMPLETE ({len(stages[st])} frames)"); break
        free = shutil.disk_usage(ROOT).free / 1e9
        if free < 12: say(f"STOP: only {free:.1f} GB free"); sys.exit(2)
        if os.path.exists(os.path.join(ROOT, "lead", "STOP")): say("STOP file"); sys.exit(3)
        c = [todo[0]]                                                       # one Blender start: same samples, and in the first stage the same second
        for i in todo[1:]:
            if len(c) >= o.chunk or smp(i) != smp(c[0]) or (st == "runs" and i - c[-1] > 1): break
            c.append(i)
        try: busy = subprocess.run(["nvidia-smi", "--query-gpu=utilization.gpu,memory.used", "--format=csv,noheader"], capture_output=True, text=True, timeout=20).stdout.strip()
        except Exception: busy = "?"
        s = time.time()
        r = subprocess.run([sys.executable, os.path.join("shared", "run_blender.py"), "--who", "lead", "--max-min", "90", "--", "lead/shot.py", "--out", "final", "--quality", "final", "--scale", "100", "--resume",
                            "--t", ",".join(f"{i / 60:.6f}" for i in c), "--exr", "--samples", str(smp(c[0])), "--thr", "0.03"], cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
        log.flush(); k = sum(map(ok, c)); done = sum(ok(i) for i in range(1440)); e = time.time() - s
        say(f"{st} {c[0] / 60:.2f}-{c[-1] / 60:.2f} s: {k}/{len(c)} frames in {e / 60:.1f} min ({e / max(k, 1):.1f} s each), exit {r.returncode}, {done}/1440 done, card before the start: {busy}, {free:.0f} GB free")
        idle = idle + 1 if k == 0 else 0
        if idle == 2: say("STOP: two starts without a new frame, see renders/final.log"); sys.exit(4)
