"""Whole film as a picture preview: every 8th film frame (and 2221), 960x540, 16 samples, denoised, real sky, final chunk borders. Resumable: finished pictures are kept, start it again to go on. One job of about four minutes in the line at a time.
python flight/pv9.py [plan=1] [part=0,1]     parts: 0 opening 1-150, 1 fold and eclipse 1488-2043, 2 return and slam 2044-2221, 3 the lands 151-1487
A job waits while a light copy it needs is older than its land (up to 10 min), another part goes first if it can."""
import sys, os, json, subprocess, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "world")); import detail
A = dict(x.split("=", 1) for x in sys.argv[1:]); F = json.load(open(os.path.join(R, "flight/flight.json"))); F = F if isinstance(F, list) else F["frames"]; CH = detail.chunks(F, [e["f"] for e in F]); SEE = detail.seen(F); OUT = "renders/pv9"; MAXN = 12
part = lambda f: 0 if f <= 150 else 1 if 1488 <= f <= 2043 else 2 if f > 2043 else 3
J, cur = [], None
for c in CH:
    li = detail.light(F, c); k = "+".join(x for x, v in li.items() if not v)
    for f in [x for x in c if x % 8 == 1 or x == len(F)]:
        if cur and cur["k"] == k and cur["p"] == part(f) and len(cur["f"]) < MAXN: cur["f"].append(f)
        else: cur = dict(k=k, p=part(f), f=[f], li=li); J.append(cur)
J.sort(key=lambda j: (j["p"], j["f"][0])); J = [j for j in J if str(j["p"]) in A.get("part", "0,1,2,3")]; print(len(J), "jobs,", sum(len(j["f"]) for j in J), "frames"); [print(f"  part {j['p']} {j['f'][0]}-{j['f'][-1]} ({len(j['f'])} frames) full: {j['k'] or 'none'}") for j in J]
if "plan" in A: sys.exit()
mt = lambda p: os.path.getmtime(p) if os.path.exists(p) else 0
def old(j): return [c for c, v in j["li"].items() if v and any(SEE[c][f - 1] for f in j["f"]) and mt(f"{R}/world/cache/lod/{c}.blend") < mt(f"{R}/countries/{c}/{c}.blend")]
t0 = time.time()
while J:
    i = next((i for i, j in enumerate(J) if not old(j)), None)
    if i is None:
        if time.time() - t0 < 600: time.sleep(15); continue
        print("light copies still old:", old(J[0]), "- the full lands are taken", flush=True); i = 0
    j = J.pop(i); f = j["f"]; t = time.time(); r = subprocess.run([sys.executable, "world/render.py", "--frames", ",".join(map(str, f)), "--res", "960x540", "--spp", "16", "--sky-spp", "8", "--chunk", "99", "--out", OUT], cwd=R, capture_output=True, text=True, errors="replace"); x = [q for q in r.stdout.splitlines() if q.strip()]; t0 = time.time()
    print(time.strftime("%H:%M"), "job", f"{f[0]}-{f[-1]}", f"{(time.time() - t) / 60:.1f} min with waiting |", x[-1][:200] if x else r.stderr[-300:], flush=True)
print("PREVIEW DONE", flush=True)
