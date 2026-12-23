"""Loop point 2221 -> 1: the lands' own clock starts over there, so the falls at the rim change shape once and the US trains jump. The last 14 frames dissolve into the falls of frame 1, only in the water; the trains change in the last
three frames. Frame 1 and everything else stay bit for bit. Camera and world are known, so frame 1 is laid exactly over the last ones; a small rest is measured on the rock round the water. Never writes into renders/frames_png.
<python> flight/loop_falls.py [n=14] [out=flight/work/loop2]"""
import os, sys, json, numpy as np, cv2; from scipy.spatial.transform import Rotation as Q
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); a = dict(x.split("=", 1) for x in sys.argv[1:] if "=" in x); N = int(a.get("n", 14)); S = os.path.join(R, a.get("src", "renders/frames_png")); O = os.path.join(R, a.get("out", "flight/work/loop2")); os.makedirs(O, exist_ok=True); assert os.path.realpath(O) != os.path.realpath(S)
F = {e["f"]: e for e in json.load(open(os.path.join(R, "renders/frames/flight.json")))}; W, H, L, RAD, TOP = 1920, 1080, 2221, float(a.get("rad", 1200)), 8.; rot = lambda v: Q.from_quat([v[1], v[2], v[3], v[0]]).as_matrix(); cv2.setNumThreads(4); YY, XX = np.mgrid[0:H, 0:W].astype(np.float64); C = {}
def im(f):
    if f not in C: C[f] = cv2.imread(f"{S}/film_{f:04d}.png")
    return C[f]
def ground(f):                                                                    # what each pixel of f sees of the closed world: its flat top, else the wall under the rim
    c = F[f]["cam"]; fo = c[7] / 36 * W; d = np.stack([(XX - W / 2 + .5) / fo, -(YY - H / 2 + .5) / fo, -np.ones_like(XX)], -1) @ rot(c[3:7]).T; o = np.array(c[:3]); t = (TOP - o[2]) / np.where(np.abs(d[..., 2]) < 1e-9, -1e-9, d[..., 2]); P = o + d * t[..., None]; top = (t > 0) & (np.hypot(P[..., 0], P[..., 1]) < RAD)
    A = (d[..., :2] ** 2).sum(-1); B = (d[..., :2] * o[:2]).sum(-1); q = B * B - A * ((o[:2] ** 2).sum() - RAD ** 2); s = (-B - np.sqrt(np.maximum(q, 0))) / A; G = o + d * s[..., None]; wall = ~top & (q > 0) & (G[..., 2] < TOP) & (G[..., 2] > -520); return np.where(top[..., None], P, G), top | wall
def see(f, P): c = F[f]["cam"]; fo = c[7] / 36 * W; v = (P - np.array(c[:3])) @ rot(c[3:7]); return (v[..., 0] / -v[..., 2] * fo + W / 2 - .5).astype(np.float32), (-v[..., 1] / -v[..., 2] * fo + H / 2 - .5).astype(np.float32)
g = lambda i: cv2.cvtColor(np.clip(i, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY); dis = cv2.DISOpticalFlow_create(1); lay = lambda i, x, y, m=cv2.INTER_LANCZOS4: cv2.remap(i, x, y, m, borderMode=cv2.BORDER_REPLICATE)
FALLS = [[(1454, 721), (1481, 721), (1481, 775), (1479, 835), (1474, 886), (1436, 893), (1440, 850), (1445, 800), (1454, 745)], [(1537, 704), (1578, 689), (1581, 692), (1581, 765), (1573, 800), (1562, 814), (1530, 838), (1511, 848), (1511, 830), (1522, 792), (1520, 770), (1533, 730)],
         [(1612, 684), (1635, 684), (1634, 720), (1627, 755), (1622, 800), (1598, 832), (1583, 826), (1592, 780), (1598, 755), (1605, 715)], [(405, 830), (437, 832), (441, 870), (454, 935), (454, 952), (446, 968), (426, 962), (411, 938), (403, 890)]]
TRAINS = [[(762, 725), (782, 733), (815, 748), (836, 757), (864, 768)], [(864, 766), (884, 769), (900, 765), (922, 758)]]; KEEP = ((1512, 706, 24), (1613, 658, 20), (1582, 786, 8), (1590, 780, 8))
def poly(P, gr): m = np.zeros((H, W), np.uint8); [cv2.fillPoly(m, [np.array(p, np.int32)], 1) for p in P]; return cv2.dilate(m, np.ones((gr, gr))) if gr else m
def onto(f, j, ex):                                                               # picture j as the camera of f sees it; ex = where things move by themselves and must not steer the fit
    P, ok = ground(f); x, y = see(j, P); b = lay(im(j), x, y); q = g(im(f)).astype(np.float32); ed = np.clip((cv2.blur(np.hypot(cv2.Sobel(q, 5, 1, 0), cv2.Sobel(q, 5, 0, 1)), (5, 5)) - 14) / 40, 0, 1) * (ex < .02); U = np.zeros((H, W, 2), np.float32)
    for sg in (18, 12, 9):
        fl = np.clip(dis.calc(g(im(f)), g(b), None), -9, 9); e = np.abs(lay(b, (XX + fl[..., 0]).astype(np.float32), (YY + fl[..., 1]).astype(np.float32), 1).astype(np.float32) - im(f)).mean(2); w = (np.exp(-(cv2.blur(e, (5, 5)) / 6.) ** 2) * ed * ok + 1e-6).astype(np.float32); z = cv2.GaussianBlur(w, (0, 0), sg); U += np.stack([cv2.GaussianBlur(fl[..., k] * w, (0, 0), sg) / z for k in (0, 1)], -1) * np.clip(z / .004, 0, 1)[..., None]; b = lay(im(j), x + U[..., 0], y + U[..., 1])
    return b, ok
if __name__ == "__main__":
    pf, pt = poly(FALLS, 3), np.zeros((H, W), np.uint8); [cv2.polylines(pt, [np.array(t, np.int32)], False, 1, 9) for t in TRAINS]; EX = cv2.dilate(pf | pt, np.ones((7, 7))).astype(np.float32); b, _ = onto(L, 1, EX); ch = cv2.blur(np.abs(b.astype(np.float32) - im(L)).mean(2), (3, 3)); mk = lambda p, thr, gr: cv2.GaussianBlur((cv2.dilate(((ch > thr) & (p > 0)).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (gr, gr))) * p).astype(np.float32), (0, 0), 1.6)
    MF, MT = mk(pf, 5, 7), mk(pt, 4, 9)
    for x, y, r in KEEP: k = np.clip((np.hypot(XX - x, YY - y) - r) / 5, 0, 1); MF = (MF * k).astype(np.float32)
    cv2.imwrite(f"{R}/flight/work/final/loop2_mask.jpg", np.clip(im(L) * .6 + 110 * np.dstack([MF * 0, MF, MT]), 0, 255).astype(np.uint8), [1, 92]); print("mask falls", int((MF > .01).sum()), "px, trains", int((MT > .01).sum()), "px of", W * H, flush=True)
    for f in range(L - N + 1, L + 1):
        P, _ = ground(f); x, y = see(L, P); at = lambda m: lay(m, x, y, 1); k = L - f; b, ok = onto(f, 1, at(EX)); w = 1 - (k + 1) / (N + 1); wt = max(0., 1 - k / 3)
        t = np.clip(at(MF) * w + at(MT) * wt, 0, 1); t[t < .004] = 0; t = t[..., None]; z = np.where(t > 0, (((im(f) / 255.) ** 2.2) * (1 - t) + ((b / 255.) ** 2.2) * t) ** (1 / 2.2) * 255, im(f)); z = np.clip(np.round(z), 0, 255).astype(np.uint8); cv2.imwrite(f"{O}/film_{f:04d}.png", z, [cv2.IMWRITE_PNG_COMPRESSION, 3]); print(f, "falls", round(w, 3), "trains", round(wt, 2), "| pixels changed", int((z != im(f)).any(2).sum()), flush=True)
