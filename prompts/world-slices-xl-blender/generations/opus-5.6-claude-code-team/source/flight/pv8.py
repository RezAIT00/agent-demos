"""Real picture preview through the final pipeline (world/render.py), one job in the line at a time, resumable. Start only with agent 1's go.
python flight/pv8.py [runs|eighth|all] [plan=1]     runs = four stretches of 30 frames in a row (flicker, popping, noise), eighth = every 8th film frame. plan=1 only prints the jobs.
Same chunk borders as the film: they decide where a light copy gives way to the full land. Neighbouring chunks go together when they load the same full lands."""
import sys, os, json, subprocess, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "world")); import detail
if 'eighth' in sys.argv or 'all' in sys.argv: sys.exit('every 8th frame is flight/pv9.py now')
W = [x for x in sys.argv[1:] if "=" not in x] or ["all"]; F = json.load(open(os.path.join(R, "flight/flight.json"))); F = F if isinstance(F, list) else F["frames"]; CH = detail.chunks(F, [e["f"] for e in F]); full = lambda c: "+".join(x for x, v in detail.light(F, c).items() if not v)
SPAN = ((1232, 1261), (1640, 1669), (2160, 2189), (1478, 1507)); J = []; MAXN = 16
if W[0] in ("runs", "all"):
    for a, b in SPAN: J += [("run", [f for f in c if a <= f <= b], full(c)) for c in CH if c[0] <= b and c[-1] >= a]
if W[0] in ("eighth", "all"):
    cur = None
    for c in CH:
        f = [x for x in c if x % 8 == 1]; k = full(c)
        if cur and cur[2] == k and len(cur[1]) + len(f) <= MAXN: cur[1].extend(f)
        elif f: cur = ("8th", f, k); J.append(cur)
print(len(J), "jobs,", len({f for j in J for f in j[1]}), "frames"); [print(f"  {k} {f[0]}-{f[-1]} ({len(f)} frames) full: {l or 'none'}") for k, f, l in J]
if "plan=1" in sys.argv: sys.exit()
for k, f, l in J:
    t = time.time(); r = subprocess.run([sys.executable, "world/render.py", "--frames", ",".join(map(str, f)), "--res", "640x360", "--spp", "16", "--sky-spp", "8", "--chunk", "99", "--out", "renders/pv8"], cwd=R, capture_output=True, text=True, errors="replace"); x = [q for q in r.stdout.splitlines() if q.strip()]; print(time.strftime("%H:%M"), k, f"{f[0]}-{f[-1]}", f"{(time.time() - t) / 60:.1f} min with waiting |", x[-1][:200] if x else r.stderr[-300:], flush=True)
