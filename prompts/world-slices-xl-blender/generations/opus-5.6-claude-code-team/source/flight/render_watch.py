"""Watches the final render while it runs: every finished, graded stretch goes through the flicker test, every frame through a quick check. Processor only, lowest priority, one job in the line at a time.
python flight/render_watch.py [src=renders/frames] [png=renders/frames_png] [frames=1-2221] [chunks=flight/work/final/chunks.json] [once=1]
Stretches = the chunks of the render, each with the last 6 frames of the chunk before it, so every border is inside a stretch. Without chunks: 40 frames each.
-> <out>/<first>.txt / .jpg (flicker), <sheets>/final_<first>-<last>.jpg (every 8th frame), <sheets>/final_border_<first>.jpg (two frames before and after the border), and <out>/LIST.txt: what needs a look. Remembers in <out>/state.json what it has seen; a frame rendered again is looked at again."""
import sys, os, time, json, glob, subprocess, shutil, numpy as np, cv2
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); A = dict(x.split("=", 1) for x in sys.argv[1:]); S, P = A.get("src", "renders/frames"), A.get("png", "renders/frames_png"); O = A.get("out", "flight/work/render"); os.makedirs(O, exist_ok=True); F0, F1 = map(int, A.get("frames", "1-2221").split("-")); N, LAP = 40, 6; cv2.setNumThreads(2)
pic, exr = lambda f: f"{P}/film_{f:04d}.png", lambda f: f"{S}/main_{f:04d}.exr"; mt = lambda p: os.path.getmtime(p) if os.path.exists(p) else 0; SH = A.get("sheets", O); os.makedirs(SH, exist_ok=True); CH = json.load(open(A["chunks"])) if "chunks" in A else None; ST = [(max(a - LAP, F0), b) for a, b in CH if a >= F0 and b <= F1] if CH else [(a, min(a + N + LAP - 1, F1)) for a in range(F0, F1 - LAP + 1, N)] if F1 - F0 > N else [(F0, F1)]; done, frame, notes = {}, {}, {}
if os.path.exists(f"{O}/state.json"): z = json.load(open(f"{O}/state.json")); done, notes = ({int(k): v for k, v in z[q].items()} for q in ("done", "notes"))
low = lambda *c: subprocess.run([sys.executable, "tools/ws.py", "cpu", "--max", "900", "--mem", "4", "--", *c], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace", creationflags=0x40).stdout      # 0x40: idle priority, inherited by everything it starts
ready = lambda f: mt(pic(f)) > max(mt(exr(f)), 1) and time.time() - mt(pic(f)) > 5
def look(f):
    """black, magenta or broken picture"""
    k = mt(pic(f))
    if frame.get(f, (0,))[0] == k: return
    i = cv2.imread(pic(f)); bad = []
    if i is None: frame[f] = (k, 0., None, ["picture can't be read"]); return
    s = cv2.resize(i, (480, 270), interpolation=cv2.INTER_AREA); m = s.astype(int); black = m.max(-1) < 3; n, _, st, _ = cv2.connectedComponentsWithStats(black.astype(np.uint8)); big = st[1:, 4].max() / m[..., 0].size if n > 1 else 0; mag = ((m[..., 2] > 200) & (m[..., 0] > 200) & (m[..., 1] < 60)).mean()
    if big > .01: bad.append(f"black area {big * 100:.1f} %")
    if mag > .0005: bad.append(f"magenta {mag * 100:.2f} %")
    if m.std() < 2 and not 2030 <= f <= 2050: bad.append("empty picture")
    frame[f] = (k, float(m.mean()), s, bad)
def stretch(a, b):
    for f in range(a, b + 1): look(f)
    D = f"{O}/dist"; os.makedirs(D, exist_ok=True); t = low("blender", "-b", "--factory-startup", "-t", "2", "--python", "flight/exr_dist.py", "--", f"src={S}", f"out={D}", f"frames={a}-{b}", "w=640"); fl = f"{S}/flight.json" if os.path.exists(f"{S}/flight.json") else "flight/flight.json"
    r = low(sys.executable, "-X", "utf8", "flight/flicker.py", f"src={P}", f"frames={a}-{b}", f"dist={D}", f"flight={fl}", f"name=r_{a:04d}"); open(f"{O}/{a:04d}.txt", "w", encoding="utf-8").write(r)
    if os.path.exists(f"flight/work/flick/r_{a:04d}.jpg"): shutil.copyfile(f"flight/work/flick/r_{a:04d}.jpg", f"{O}/{a:04d}.jpg")
    for f in range(a, b + 1):
        if os.path.exists(f"{D}/dist_{f:04d}.npy"): os.remove(f"{D}/dist_{f:04d}.npy")            # my own scratch files
    a0 = a + LAP if CH and a > F0 else a; tag = lambda i, f: cv2.putText(cv2.putText(i, str(f), (6, 24), 0, .8, (0, 0, 0), 4), str(f), (6, 24), 0, .8, (255, 255, 255), 2); T = [tag(frame[f][2].copy(), f) for f in range(a0, b + 1, 8) if frame[f][2] is not None]
    if T: T += [np.zeros_like(T[0])] * (-len(T) % 4); cv2.imwrite(f"{SH}/final_{a0:04d}-{b:04d}.jpg", np.vstack([np.hstack(T[i:i + 4]) for i in range(0, len(T), 4)]), [1, 90])
    if a0 > a: q = [tag(cv2.resize(cv2.imread(pic(f)), (960, 540), interpolation=cv2.INTER_AREA), f) for f in range(a0 - 2, a0 + 2)]; cv2.imwrite(f"{SH}/final_border_{a0:04d}.jpg", np.vstack([np.hstack(q[:2]), np.hstack(q[2:])]), [1, 90])
    L = []
    if "CRAWL" not in r: L.append("FLICKER TEST DID NOT FINISH, not a pass: " + (r.strip().splitlines() or ["no output"])[-1][:160])
    try:
        z = np.load(f"flight/work/flick/r_{a:04d}.npz"); st, ok = z["step"], z["ok"]
        for i in range(len(st)):                                                                    # a real switch: far above the frames around it, in several tiles or very strongly in one
            near = [j for j in range(max(0, i - 5), min(len(st), i + 6)) if j != i]; base = np.median(st[near], 0); q = np.where((ok[i] > .4) & (st[i] - base > .012), st[i] / np.maximum(base, 2e-3), 0); n = int((q > 4).sum())
            if q.max() > 8 or n >= 4: y, x = np.unravel_index(q.argmax(), q.shape); L.append(f"POP {a + i}->{a + i + 1}: {n} tiles, {q.max():.0f} times its neighbours, at {x * 32 + 16},{y * 32 + 16} of 640")
        c = z["crawl"][1:-1]; c = np.where(c > 0, c, np.nan)
        if np.isfinite(c).any() and np.nanmean(c) * 255 > 1.5: L.append(f"CRAWL mean {np.nanmean(c) * 255:.2f} of 255")
    except Exception as e: L.append(f"no numbers from the flicker test: {e}")
    B = [frame[f][1] for f in range(a, b + 1)]
    for i in range(1, len(B) - 1):
        if abs(B[i] - (B[i - 1] + B[i + 1]) / 2) > 4 + .06 * B[i]: L.append(f"BRIGHTNESS {a + i}: {B[i]:.0f} between {B[i - 1]:.0f} and {B[i + 1]:.0f}")
    L += [f"FRAME {f}: {x}" for f in range(a, b + 1) for x in frame[f][3]]; notes[a] = L; return L
def write(): open(f"{O}/LIST.txt", "w", encoding="utf-8").write(f"{time.strftime('%d %b %H:%M')}: {len(done)} of {len(ST)} stretches looked at\n" + "\n".join(f"{a}-{b}: " + ("clean" if not notes[a] else "\n   " + "\n   ".join(notes[a])) for a, b in ST if a in notes) + "\n")
if __name__ == "__main__":
    while True:
        new = [(a, b) for a, b in ST if all(ready(f) for f in range(a, b + 1)) and done.get(a) != (k := max(mt(pic(f)) for f in range(a, b + 1)))]
        for a, b in new[:1]: k = max(mt(pic(f)) for f in range(a, b + 1)); L = stretch(a, b); done[a] = k; write(); json.dump(dict(done=done, notes=notes), open(f"{O}/state.json", "w")); print(time.strftime("%H:%M"), f"{a}-{b}", "clean" if not L else "LOOK: " + " | ".join(L)[:400], flush=True)
        if A.get("once") and not new: break
        if len(done) == len(ST) and not new: print("WHOLE FILM LOOKED AT", flush=True); break
        if not new: time.sleep(20)
