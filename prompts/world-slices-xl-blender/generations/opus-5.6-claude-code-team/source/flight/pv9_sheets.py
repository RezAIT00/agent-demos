"""Grades every finished pair of layers of renders/pv9 through world/grade.py and keeps the contact sheets up to date: 30 pictures each with their film frame numbers -> flight/work/sheets/sheet_<first>-<last>.jpg. A sheet is written when its frames are there, or with what there is with now=1."""
import sys, os, re, json, time, subprocess, numpy as np, cv2
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); S, P, O = "renders/pv9", "renders/pv9_png", "flight/work/sheets"; os.makedirs(P, exist_ok=True); G = [list(range(1, 146, 8)), list(range(1489, 1722, 8)), list(range(1729, 1906, 8)), list(range(1913, 2042, 8)), sorted(set(range(2049, 2222, 8)) | {2221}), list(range(153, 802, 24)), list(range(825, 1482, 24))]; W = sorted(f for g in G for f in g)
mt = lambda p: os.path.getmtime(p) if os.path.exists(p) else 0; ex = lambda f: [f"{S}/{l}_{f:04d}.exr" for l in ("main", "sky")]; pn = lambda f: f"{P}/film_{f:04d}.png"; made = {}
ready = lambda f: all(mt(p) and time.time() - mt(p) > 8 for p in ex(f)); fresh = lambda f: mt(pn(f)) > max(map(mt, ex(f)))
def grade():
    q = [f for f in W if ready(f) and not fresh(f)][:24]
    if q: H = [subprocess.Popen([sys.executable, "tools/ws.py", "cpu", "--max", "300", "--mem", "4", "--", "blender", "-b", "--factory-startup", "--python", "world/grade.py", "--", "--src", S, "--out", P, "--frames", ",".join(map(str, q[i::2]))], stdout=open(f"flight/work/pv9_grade{i}.log", "w"), stderr=subprocess.STDOUT) for i in (0, 1) if q[i::2]]; [h.wait() for h in H]
    return len(q)
def sheets(force=False):
    for g in G:
        have = [f for f in g if ready(f) and fresh(f)]; key = (len(have), max([mt(pn(f)) for f in have] or [0]))
        if not have or made.get(g[0]) == key or (len(have) < len(g) and not force): continue
        T = []
        for f in g:
            i = cv2.resize(cv2.imread(pn(f)), (480, 270), interpolation=cv2.INTER_AREA) if f in have else np.full((270, 480, 3), 40, np.uint8); cv2.putText(i, str(f), (6, 24), 0, .8, (0, 0, 0), 4); cv2.putText(i, str(f), (6, 24), 0, .8, (255, 255, 255), 2); T.append(i)
        T += [np.zeros_like(T[0])] * (-len(T) % 5); n = f"{O}/sheet_{g[0]:04d}-{g[-1]:04d}.jpg"; cv2.imwrite(n, np.vstack([np.hstack(T[i:i + 5]) for i in range(0, len(T), 5)]), [1, 90]); made[g[0]] = key; print(time.strftime("%H:%M"), "SHEET", n, f"{len(have)} of {len(g)}", flush=True)
if __name__ == "__main__":
    if "now=1" in sys.argv: grade(); sheets(True); sys.exit()
    while True:
        n = grade(); sheets()
        if all(ready(f) and fresh(f) for f in W): print("ALL SHEETS DONE", flush=True); break
        time.sleep(1 if n else 10)
