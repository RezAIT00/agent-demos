import os, sys, time, collections, subprocess, msvcrt; sys.path.insert(0, "tools"); import qlock
now = time.time(); w = collections.defaultdict(list)
for n in os.listdir(qlock.LOCKS):
    if n.startswith("wait-"):
        try:
            if now - os.path.getmtime(os.path.join(qlock.LOCKS, n)) < 15: w[n.split("-")[1]].append(now - float(n.split("_")[1]))
        except OSError: pass
h = {}
for k in ("gpu", "scene", "cpu", "run"):
    c = 0
    for i in range(qlock.slots(k)):
        f = open(os.path.join(qlock.LOCKS, f"{k}{i}.lock"), "a+"); f.seek(0)
        try: msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1); msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1)
        except OSError: c += 1
        f.close()
    h[k] = c
g = subprocess.run(["nvidia-smi", "--query-gpu=utilization.gpu,memory.used,power.draw", "--format=csv,noheader"], capture_output=True, text=True).stdout.strip()
print(time.strftime("%X"), "free", round(qlock.free_gb(), 1), "GB | GPU", g, "|", " ".join(f"{k} {h[k]}/{qlock.slots(k)} wait {len(w[k])} oldest {max(w[k], default=0):.0f}s;" for k in h))
