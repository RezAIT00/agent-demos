"""python world/slowmo/run.py [test positions] [until]      one Blender per stretch of the film (a second stretch in the same Blender crashes), most important first; slow/exr/stop.txt stops it between two stretches"""
import sys, os, json, time, subprocess
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.abspath(os.path.join(H, "..", "..")); os.chdir(RT); sys.path.insert(0, H); import entries as E
test = sys.argv[1] if len(sys.argv) > 1 else ""; until = sys.argv[2] if len(sys.argv) > 2 else "22:28"; X = "slow/exr"; T = [float(x) for x in test.split(",") if x]
fin = lambda p: os.path.exists(f"slow/{'test' if p.is_integer() else 'real'}/film_{p:07.2f}.png") or all(os.path.exists(f"{X}/{l}_{E.ident(p):04d}.exr") for l in ("main", "sky"))
for turn in range(2):
    for c, pos in E.plan([float(p) for p in json.load(open(os.environ.get("WS_NEED", "slow/need.json")))], T):
        left = [p for p in pos if not fin(p)]
        if not left or os.path.exists(f"{X}/stop.txt") or time.strftime("%H:%M") >= until: continue
        t = time.time(); r = subprocess.run([sys.executable, "tools/ws.py", "gpu", "--world", "--mem", "56", "--", "blender", "-b", "--factory-startup", "--python", "world/slowmo/between.py", "--", "--test", test, "--until", until, "--need", os.environ.get("WS_NEED", "slow/need.json"), "--chunk", f"{c[0]}-{c[1]}"], stdout=open(f"{X}/render_{c[0]}.log", "a"), stderr=subprocess.STDOUT)
        print(time.strftime("%H:%M:%S"), c, "exit", r.returncode, f"{sum(map(fin, left))} of {len(left)} positions, {time.time() - t:.0f} s", flush=True)
open(f"{X}/done.txt", "w").write(time.strftime("%H:%M:%S")); print("RENDER DONE")
