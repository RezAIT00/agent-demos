"""Pictures of the whole world in one turn on the card: sky and main layer together. Frames 1 and 60 become status/whole_<HHMM>.png, every frame is copied to world/stills.
python world/whole.py [--frames 1,60] [--res 1920x1080] [--spp 64] [--stop 400]        (goes through the queue; frames after --stop seconds wait for the next turn, use --skip then)"""
import os, sys, subprocess, argparse, time, shutil
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); BL = r"{{BLENDER}}"
A = argparse.ArgumentParser(); A.add_argument("--frames", default="1,60"); A.add_argument("--res", default="1920x1080"); A.add_argument("--spp", type=int, default=64); A.add_argument("--stop", type=float, default=400); A.add_argument("--out", default="renders/cp1"); A.add_argument("--skip", action="store_true"); A.add_argument("--tex", type=int, default=2048); A.add_argument("--mem", default="46"); a = A.parse_args()
w, h = map(int, a.res.split("x")); fr = []; os.makedirs(os.path.join(RT, a.out), exist_ok=True); os.makedirs(os.path.join(H, "stills"), exist_ok=True); t0 = time.time()
r = subprocess.Popen([sys.executable, "tools/ws.py", "gpu", "--mem", a.mem, "--max", "560", "--", "blender", "-b", "--log", "cycles", "--log-level", "debug", "--factory-startup", "--python", "world/assemble.py", "--", "--layer", "both", "--frames", a.frames, "--res", a.res, "--spp", str(a.spp), "--sky-res", f"{w * 2 // 3 // 2 * 2}x{h * 2 // 3 // 2 * 2}", "--sky-spp", "32", "--stop", str(a.stop), "--tex", str(a.tex), "--out", a.out] + (["--skip"] if a.skip else []), cwd=RT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace")
ML = open(os.path.join(H, "tests", "mem.log"), "w")                  # what Cycles puts on the card, array by array
for l in r.stdout:
    if "memory" in l or "Texture" in l or l.startswith("FRAME"): ML.write(l)
    if "cycles  " not in l and (l.startswith(("FRAME", "EMPTY", "COUNTRIES", "OBJECTS", "SETUP", "BAD", "STOP", "[ws]")) or ("rror" in l and "EXR_ERR" not in l) or "  File" in l): print(l.rstrip()[:260], flush=True)
r.wait(); fr = [int(f) for f in (open(os.path.join(RT, a.frames[1:])).read().strip() if a.frames[0] == "@" else a.frames).replace("/", ",").split(",")]; new = [f for f in fr if all(os.path.exists(p := os.path.join(RT, a.out, f"{x}_{f:04d}.exr")) and (a.skip or os.path.getmtime(p) > t0) for x in ("sky", "main"))]; print("RENDERED", new, flush=True)
if new:
    subprocess.run([BL, "-b", "--factory-startup", "--python", "world/grade.py", "--", "--src", a.out, "--frames", ",".join(map(str, new))], cwd=RT, stdout=subprocess.DEVNULL); P = {f: q for f in new if os.path.exists(q := os.path.join(RT, a.out, f"film_{f:04d}.png")) and os.path.getmtime(q) > t0}; print("GRADED", list(P), flush=True)
    for f, p in P.items(): shutil.copy(p, os.path.join(H, "stills", f"cp1_{f:04d}.png"))
    if 1 in P and 60 in P: o = os.path.join(RT, "status", f"whole_{time.strftime('%H%M')}.png"); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", P[1], "-i", P[60], "-filter_complex", "[0][1]vstack", o]); print("WHOLE", o, flush=True)
