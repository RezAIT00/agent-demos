import os, sys, json, glob, shutil, subprocess
R = os.path.abspath("tmp/dry"); shots = sys.argv[1:]; os.makedirs(R + "/scenes", exist_ok=True); os.makedirs(R + "/cache", exist_ok=True)
def ln(a, b):
    if os.path.exists(b): os.remove(b)
    os.link(a, b)
for s in shots:
    ln(f"render/scenes/{s}.blend", f"{R}/scenes/{s}.blend")
    for d in ("frames/" + s, "locked/" + s + ".json", "log/" + s + ".csv"):
        p = f"{R}/{d}"; shutil.rmtree(p, ignore_errors=True) if os.path.isdir(p) else os.path.exists(p) and os.remove(p)
for c in glob.glob("render/cache/*"): ln(c, f"{R}/cache/{os.path.basename(c)}")
sys.path.insert(0, "render"); import farm
ap = {}
for s in shots: u = farm.used(s); m = u[len(u) // 2]; ap[s] = {"rev": 1, "only": f"{u[1]},{m},{m+1}"}
json.dump(ap, open(R + "/APPROVED.json", "w")); json.dump({"procs": 1, "order": shots, "stop_when_done": True}, open(R + "/farm.json", "w")); print(ap)
