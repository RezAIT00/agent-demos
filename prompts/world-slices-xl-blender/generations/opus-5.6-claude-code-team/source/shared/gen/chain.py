"""One queue job for a whole rebuild: a clean Blender per step, one after the other (a country should hold ONE place in the queue).
python tools/ws.py cpu --max 1700 -- {{PYTHON}} shared/gen/chain.py <cc> <part> [<part> ...] [assemble] [census]"""
import sys, os, subprocess, glob, hashlib, time
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); cc = sys.argv[1]; steps = sys.argv[2:]; H = f"{R}/countries/{cc}"; os.chdir(R); sys.path.insert(0, R + "/tools")
BL = next(l.split('"')[1] for l in open(f"{R}/tools/ws.py", encoding="utf8") if l.startswith("BLENDER")); LOW = 0x4000
def run(cmd):
    t = time.time(); p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace", creationflags=LOW); print("\n".join(l for l in p.stdout.splitlines() if l.startswith((f"[{cc}]", "missing", "CENSUS", "ignored")) or "rror" in l or l.strip().startswith(("File", "line"))), f"\n  ({time.time() - t:.0f} s)", flush=True)
    if p.returncode: print("CHAIN FAILED, the step stopped with an error:", " ".join(cmd[-3:]), "| the country file is still the old one", flush=True); sys.exit(1)
src = open(f"{H}/layout.py", encoding="utf8").read(); raw = open(f"{H}/layout.py", "rb").read()
for n in ("wide", "fast"):
    if f"def {n}" in src and not os.path.exists(f"{H}/assets/cache_{n}_{hashlib.md5(raw + n.encode()).hexdigest()[:12]}.npz"): run([sys.executable, f"{H}/layout.py", "cache", n])
parts = open(f"{H}/parts.txt").read().split() if steps[:1] == ["all"] else [s for s in steps if s not in ("assemble", "census")]
for p in parts: run([BL, "-b", "--python-exit-code", "1", "--python", f"{R}/shared/gen/partbuild.py", "--", cc, "part", p])
if "assemble" in steps: run([BL, "-b", "--python-exit-code", "1", "--python", f"{R}/shared/gen/partbuild.py", "--", cc, "assemble"])
if "census" in steps: run([BL, "-b", f"{H}/{cc}.blend", "--python", f"{R}/shared/gen/census.py", "--", cc])
print("chain done", flush=True)
