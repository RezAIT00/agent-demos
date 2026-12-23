"""Does the film run on from its last frame into its first without a jump, in picture and sound?
python flight/loop_check.py [src=renders/frames_png] [last=2221] [first=1] [wav=audio/final/world_slices_xl.wav]   -> flight/work/final/loop.jpg
The step last->first is measured like the steps round it: colour of the whole picture, movement (optical flow), and what is left after the movement is taken out."""
import sys, os, wave, cv2, numpy as np
from concurrent.futures import ThreadPoolExecutor
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); A = dict(x.split("=", 1) for x in sys.argv[1:]); src = A.get("src", "renders/frames_png"); la, fi = int(A.get("last", 2221)), int(A.get("first", 1)); K = 6
S = [la - k for k in range(K - 1, -1, -1)] + [fi + k for k in range(K)]; miss = [f for f in S if not os.path.exists(f"{src}/film_{f:04d}.png")]
if miss: sys.exit(f"not there yet: {miss}")
with ThreadPoolExecutor(6) as ex: I = list(ex.map(lambda f: cv2.resize(cv2.imread(f"{src}/film_{f:04d}.png"), (960, 540), interpolation=cv2.INTER_AREA), S))
def step(a, b):
    g, h = (cv2.cvtColor(x, cv2.COLOR_BGR2GRAY) for x in (a, b)); d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); u = d.calc(g, h, None); Y, X = np.mgrid[0:540, 0:960].astype(np.float32); w = cv2.remap(b, X + u[..., 0], Y + u[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    r = np.abs(w.astype(float) - a).mean(-1); t = r[:528, :960].reshape(33, 16, 60, 16).mean((1, 3)); m = u.reshape(-1, 2); return float(np.abs(b.reshape(-1, 3).mean(0) - a.reshape(-1, 3).mean(0)).max()), float(np.median(np.linalg.norm(m, axis=1))), np.median(m, 0), float(r.mean()), float(np.percentile(t, 99))
R = [step(a, b) for a, b in zip(I, I[1:])]; s = K - 1; N = [r for i, r in enumerate(R) if i != s]; bad = []
for i, r in enumerate(R): print(f"{S[i]:5d} -> {S[i + 1]:4d}  colour step {r[0]:5.2f}  movement {r[1]:6.2f} px {np.round(r[2], 1)}  left over {r[3]:5.2f}, worst places {r[4]:6.2f}" + ("   <== the loop" if i == s else ""))
for j, n, lim in ((0, "colour step", 2.), (3, "left over", 1.), (4, "worst places", 4.)):
    top = max(r[j] for r in N)
    if R[s][j] > top * 1.5 + lim: bad.append(f"{n} {R[s][j]:.2f}, beside it at most {top:.2f}")
pre, post = R[s - 1][2], R[s + 1][2]; mid = (pre + post) / 2; dv = float(np.linalg.norm(R[s][2] - mid)); ok = max(np.linalg.norm(pre - post), .35 * np.linalg.norm(mid), 1.5)
if dv > ok: bad.append(f"movement differs by {dv:.1f} px from its neighbours (allowed {ok:.1f})")
print("PICTURE:", "runs on without a jump" if not bad else "JUMP: " + "; ".join(bad))
p = A.get("wav", "audio/final/world_slices_xl.wav")
if p != "0":
    w = wave.open(p); n, c, b = w.getnframes(), w.getnchannels(), w.getsampwidth(); q = np.frombuffer(w.readframes(n), np.uint8).reshape(n, c, b); v = np.zeros((n, c), np.int32)
    for k in range(b): v |= q[..., k].astype(np.int32) << (8 * (4 - b + k))
    v = v / 2. ** 31; sr = w.getframerate(); m = int(.1 * sr); db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9); z = np.concatenate([v[-m:], v[:m]]); d = np.abs(np.diff(z, axis=0)).max(1); seam = float(d[m - 1]); near = float(np.percentile(np.delete(d, m - 1), 99.9)); lv = (db(v[-m:]), db(v[:m])); sb = seam > near * 1.5 + 1e-3 or abs(lv[0] - lv[1]) > 6
    print(f"SOUND: {n / sr:.3f} s, step at the seam {seam:.5f} (largest beside it {near:.5f}), level before {lv[0]:.1f} dB, after {lv[1]:.1f} dB ->", "JUMP" if sb else "runs on without a click")
t = []
for i, f in zip(I, S): x = cv2.resize(i, (640, 360), interpolation=cv2.INTER_AREA); cv2.putText(x, str(f), (8, 30), 0, 1, (0, 0, 0), 5); cv2.putText(x, str(f), (8, 30), 0, 1, (255, 255, 255), 2); t.append(x)
cv2.imwrite(A.get("out", "flight/work/final/loop.jpg"), np.vstack([np.hstack(t[i:i + 3]) for i in range(0, 12, 3)]), [1, 90])
