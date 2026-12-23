"""Loop point 2221 -> 1: what the lands move by themselves (waterfalls, trains, plumes, cars) starts over there. A dissolve over the seam, N frames on each side and half and half at the seam itself, only where something jumps.
Camera and world are known, so the first picture is laid exactly over the last ones and the other way round; a small rest is measured and taken out. Never writes into renders/frames_png.
<python> flight/loop_fix.py [n=14] [out=flight/work/loop] [src=renders/frames_png] [mask=1: only the mask picture]"""
import os, sys, json, numpy as np, cv2; from scipy.spatial.transform import Rotation as Q
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); a = dict(x.split("=", 1) for x in sys.argv[1:] if "=" in x); N = int(a.get("n", 14)); S = os.path.join(R, a.get("src", "renders/frames_png")); O = os.path.join(R, a.get("out", "flight/work/loop")); os.makedirs(O, exist_ok=True); assert os.path.realpath(O) != os.path.realpath(S)
F = {e["f"]: e for e in json.load(open(os.path.join(R, "renders/frames/flight.json")))}; W, H, L, RAD, TOP = 1920, 1080, 2221, float(a.get("rad", 1200)), 8.; rot = lambda v: Q.from_quat([v[1], v[2], v[3], v[0]]).as_matrix(); cv2.setNumThreads(4); YY, XX = np.mgrid[0:H, 0:W].astype(np.float64); C = {}
def im(f):
    if f not in C: C[f] = cv2.imread(f"{S}/film_{f:04d}.png")
    return C[f]
def ground(f):                                                                    # what each pixel of f sees of the closed world: its flat top, else the wall under the rim
    c = F[f]["cam"]; fo = c[7] / 36 * W; d = np.stack([(XX - W / 2 + .5) / fo, -(YY - H / 2 + .5) / fo, -np.ones_like(XX)], -1) @ rot(c[3:7]).T; o = np.array(c[:3]); t = (TOP - o[2]) / np.where(np.abs(d[..., 2]) < 1e-9, -1e-9, d[..., 2]); P = o + d * t[..., None]; top = (t > 0) & (np.hypot(P[..., 0], P[..., 1]) < RAD)
    A = (d[..., :2] ** 2).sum(-1); B = (d[..., :2] * o[:2]).sum(-1); q = B * B - A * ((o[:2] ** 2).sum() - RAD ** 2); s = (-B - np.sqrt(np.maximum(q, 0))) / A; G = o + d * s[..., None]; wall = ~top & (q > 0) & (G[..., 2] < TOP) & (G[..., 2] > -520); return np.where(top[..., None], P, G), top | wall
def see(f, P): c = F[f]["cam"]; fo = c[7] / 36 * W; v = (P - np.array(c[:3])) @ rot(c[3:7]); return (v[..., 0] / -v[..., 2] * fo + W / 2 - .5).astype(np.float32), (-v[..., 1] / -v[..., 2] * fo + H / 2 - .5).astype(np.float32)
g = lambda i: cv2.cvtColor(np.clip(i, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY); dis = cv2.DISOpticalFlow_create(1); lay = lambda i, x, y, m=cv2.INTER_LANCZOS4: cv2.remap(i, x, y, m, borderMode=cv2.BORDER_REPLICATE)
def onto(f, j, fine=True):                                                        # picture j as the camera of f sees it, and how large the measured rest was
    P, ok = ground(f); x, y = see(j, P); b = lay(im(j), x, y); r = 0
    if fine:                                                                      # only what has structure (rock, houses) says how to shift; the soft clouds behind an edge would pull it along
        q = g(im(f)).astype(np.float32); ed = cv2.blur(np.hypot(cv2.Sobel(q, 5, 1, 0), cv2.Sobel(q, 5, 0, 1)), (7, 7)); ed = np.clip((ed - 14) / 40, 0, 1); U = np.zeros((H, W, 2), np.float32)
        for sg in (16, 8, 5):
            fl = dis.calc(g(im(f)), g(b), None); fl = np.clip(fl, -9, 9); e = np.abs(lay(b, (XX + fl[..., 0]).astype(np.float32), (YY + fl[..., 1]).astype(np.float32), 1).astype(np.float32) - im(f)).mean(2); w = (np.exp(-(cv2.blur(e, (9, 9)) / 6.) ** 2) * ed * ok + 1e-5).astype(np.float32); z = cv2.GaussianBlur(w, (0, 0), sg); U += np.stack([cv2.GaussianBlur(fl[..., k] * w, (0, 0), sg) / z for k in (0, 1)], -1) * np.clip(z / .02, 0, 1)[..., None]; b = lay(im(j), x + U[..., 0], y + U[..., 1])
        r = float(np.abs(U)[ok].mean())
    return b, ok, r
def mask():                                                                       # places that jump at the seam and nowhere else, seen from frame 1
    st = {}
    for p, q in ((2219, 2220), (2220, 2221), (2221, 1), (1, 2), (2, 3)): b, ok, r = onto(p, q); st[p] = cv2.blur(np.abs(b.astype(np.float32) - im(p)).mean(2), (9, 9))
    d = st[2221] - np.max([v for k, v in st.items() if k != 2221], 0); d = np.where(ground(2221)[1], d, 0); k, lab, z, _ = cv2.connectedComponentsWithStats((d > 2.2).astype(np.uint8)); big = np.zeros(k, bool)
    for i in range(1, k): x, y, w, h, ar = z[i]; big[i] = ar > 25 and d[y:y + h, x:x + w][lab[y:y + h, x:x + w] == i].max() > 4.5
    KEEP = ((1512, 706, 34), (1613, 658, 22), (242, 688, 24), (1360, 935, 95))                      # balloons and an islet: they run through the seam and are not at the depth of the world
    m = cv2.dilate(big[lab].astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))); [cv2.circle(m, (x, y), r, 0, -1) for x, y, r in KEEP]; return cv2.GaussianBlur(m.astype(np.float32), (0, 0), 5), d     # in the view of 2221
if __name__ == "__main__":
    M, d = mask(); v = im(2221).astype(np.float32); v = v * (.45 + .55 * M[..., None]) + np.array([0, 0, 60.]) * (1 - M[..., None]); cv2.imwrite(f"{R}/flight/work/final/loop_mask.jpg", v, [1, 92]); print("mask", round(float((M > .02).mean() * 100), 2), "% of the picture", flush=True)
    if "mask" in a: sys.exit()
    P0 = 0
    for f in list(range(L - N + 1, L + 1)) + list(range(1, N + 1)):
        late = f > N; j = 1 if late else L; k = (L - f) if late else (f - 1); b, ok, r = onto(f, j); w = .5 * (1 - k / N); w = float(w * w * (3 - 2 * w) * 1.) if False else w      # half at the seam, nothing after N frames
        P, _ = ground(f); x, y = see(2221, P); m = lay(M, x, y, 1) * ok; A, B = (im(f) / 255.) ** 2.2, (b / 255.) ** 2.2; t = (m * w)[..., None]; z = im(f).astype(np.float32); z = np.where(t > 0, (A * (1 - t) + B * t) ** (1 / 2.2) * 255, z); cv2.imwrite(f"{O}/film_{f:04d}.png", np.clip(np.round(z), 0, 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 3]); print(f, "share of the other side", round(w, 3), "| rest taken out", round(r, 3), "px", flush=True)
