"""The rest of the picture preview (orchestrator, 07:50): return and slam every 8th frame, the lands every 24th in jobs of 14, then five stills at 1080p with 48 samples. One job in the line at a time; finished pictures are kept. python flight/pv10.py [from=0]"""
import sys, os, subprocess, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = dict(x.split("=", 1) for x in sys.argv[1:]); L = list(range(153, 1482, 24))
J = [("return", list(range(1985, 2222, 8)) + [2221], 0)] + [("lands", L[i:i + 14], 0) for i in range(0, len(L), 14)] + [("stills", [258, 311, 706], 1), ("stills", [962, 1370], 1)]
for n, f, hd in J[int(A.get("from", 0)):]:
    t = time.time(); r = subprocess.run([sys.executable, "world/render.py", "--frames", ",".join(map(str, sorted(set(f)))), "--res", "1920x1080" if hd else "960x540", "--spp", "48" if hd else "16", "--sky-spp", "24" if hd else "8", "--chunk", "99", "--out", "renders/pv10_hd" if hd else "renders/pv9"], cwd=R, capture_output=True, text=True, errors="replace"); x = [q for q in r.stdout.splitlines() if q.strip()]
    print(time.strftime("%H:%M"), "job", n, f"{f[0]}-{f[-1]}", f"{(time.time() - t) / 60:.1f} min with waiting |", x[-1][:200] if x else r.stderr[-300:], flush=True)
print("PREVIEW DONE", flush=True)
