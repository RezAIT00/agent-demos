"""Poly Haven downloader (CC0). python -I -X utf8 ph.py tex <out_root> <res> id1 id2 ... | python -I ph.py model <out_root> <res> id1 ...
Every asset gets its own folder. No personal data in requests."""
import sys, json, os, urllib.request, concurrent.futures as cf
UA = {"User-Agent": "blender-build/1.0"}
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
def save(u, p):
    if os.path.exists(p) and os.path.getsize(p) > 0: return p
    os.makedirs(os.path.dirname(p), exist_ok=True)
    b = get(u); open(p, "wb").write(b); return p
kind, root, res = sys.argv[1:4]
jobs = []
for a in sys.argv[4:]:
    try: f = json.loads(get(f"https://api.polyhaven.com/files/{a}"))
    except Exception as e: print("FAIL", a, e); continue
    if kind == "tex":
        want = {"Diffuse": "diff", "nor_gl": "nor", "Rough": "rough", "Displacement": "disp", "arm": "arm"}
        for k, s in want.items():
            if s == "arm": continue
            if k in f:
                e = f[k].get(res) or f[k].get("2k") or f[k]["1k"]
                j = e.get("jpg") or e.get("png")
                jobs.append((j["url"], f"{root}/{a}/{a}_{s}.{j['url'].split('.')[-1]}"))
    else:
        e = f["blend"][res]["blend"]
        jobs.append((e["url"], f"{root}/{a}/{a}.blend"))
        for n, i in e.get("include", {}).items():
            jobs.append((i["url"], f"{root}/{a}/{n}"))
with cf.ThreadPoolExecutor(8) as ex:
    for j, r in zip(jobs, ex.map(lambda j: save(*j), jobs)): pass
print("OK", len(jobs), "files")
