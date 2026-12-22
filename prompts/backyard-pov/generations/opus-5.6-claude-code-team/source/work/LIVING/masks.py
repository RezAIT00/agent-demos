"""Plain python: wear masks for the coffee table (R = rings and heat marks, G = scratches, B = dust), the TV screen smears, 1 px = 0.5 mm"""
import numpy as np, cv2, os
H = os.path.dirname(os.path.abspath(__file__)); r = np.random.default_rng(11); W, D = 1000, 2000
def fbm(h, w, s, seed): q = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); a = 1.; [None for _ in range(0)]; 
def fbm(h, w, cell, seed, oct=5):
    q = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); a = 1.; t = 0
    for i in range(oct): c = max(2, cell / 2 ** i); n = cv2.resize(q.random((int(h / c) + 3, int(w / c) + 3)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); o += a * n; t += a; a *= .55
    return np.clip(o / t, 0, 1)
S = 2; ring = np.zeros((D, W), np.float32); yy, xx = np.mgrid[0:D, 0:W].astype(np.float32)
def mark(cx, cy, R, wid, st, arc=1., fill=0.):
    d = np.hypot(xx - cx, yy - cy) + 3.5 * (fbm(D, W, 90, int(cx + cy), 2) - .5); a = (np.arctan2(yy - cy, xx - cx) + r.uniform(0, 6.28)) % (2 * np.pi); k = np.clip((arc * 2 * np.pi - a) / .5, 0, 1) if arc < 1 else 1.
    global ring; g = np.exp(-((d - R) / wid) ** 2) * k * (.45 + .8 * fbm(D, W, 24, int(cx * 3 + cy), 3)) + fill * np.clip((R - d) / 8, 0, 1) * (.4 + .6 * fbm(D, W, 60, int(cy), 3)); ring = np.maximum(ring, st * g)
for cx, cy, R, w, s, a in ((330, 420, 78, 5, .75, 1), (372, 455, 78, 4, .5, .62), (690, 520, 82, 6, .55, .8), (610, 1340, 74, 4, .8, 1), (640, 1290, 74, 5, .4, .5), (240, 1500, 66, 4, .6, .9), (520, 930, 90, 7, .45, .7), (770, 1720, 78, 5, .5, .4), (300, 960, 62, 3, .35, .55)): mark(cx, cy, R, w, s, a)
mark(480, 1610, 120, 30, .30, 1, .55); mark(720, 860, 95, 25, .22, 1, .4)     # milky heat marks
scr = np.zeros((D, W), np.uint8)
for i in range(420):
    x, y = r.uniform(0, W), r.uniform(0, D); a = r.normal(np.pi / 2, .9); l = r.gamma(1.4, 60); k = r.normal(0, .0025); p = []
    for t in np.linspace(0, l, 14): p.append((x + t * np.cos(a + k * t), y + t * np.sin(a + k * t)))
    cv2.polylines(scr, [np.int32(np.array(p) * 8)], False, int(r.uniform(50, 230)), 1 if r.random() < .93 else 2, cv2.LINE_AA, 3)
for i in range(260): cv2.circle(scr, (int(r.uniform(0, W)), int(r.uniform(0, D))), int(r.choice([1, 1, 2, 3])), int(r.uniform(60, 220)), -1, cv2.LINE_AA)
du = fbm(D, W, 260, 5, 6); du = np.clip((du - .32) * 1.6, 0, 1) * (.6 + .4 * fbm(D, W, 5, 6, 2)); clear = np.ones((D, W), np.float32)
for cx, cy, a, b, t in ((420, 480, 210, 330, .3), (560, 1300, 260, 300, -.2), (640, 760, 130, 420, .5)):       # where arms, magazines and sleeves wipe it
    c, s = np.cos(t), np.sin(t); u, v = (xx - cx) * c + (yy - cy) * s, -(xx - cx) * s + (yy - cy) * c; clear *= 1 - .85 * np.clip(1.6 - np.hypot(u / a, v / b) - .5 * fbm(D, W, 120, int(cx), 4), 0, 1)
du *= clear; edge = np.minimum(np.minimum(xx, W - xx), np.minimum(yy, D - yy)); du = np.clip(du + .25 * np.exp(-edge / 40), 0, 1)
cv2.imwrite(os.path.join(H, "table_mask.png"), np.dstack([du * 255, scr.astype(np.float32), np.clip(ring, 0, 1) * 255]).astype(np.uint8))   # BGR -> B dust, G scratches, R rings
h, w = 1040, 1800; sm = np.clip((fbm(h, w, 300, 21, 6) - .42) * 2.2, 0, 1) * .5; y2, x2 = np.mgrid[0:h, 0:w].astype(np.float32); sm += .5 * np.clip((fbm(h, w, 7, 22, 2) - .62) * 4, 0, 1); wipe = .5 + .5 * np.sin((y2 + 60 * np.sin(x2 / 420.)) / 17.); sm *= .7 + .5 * wipe * fbm(h, w, 200, 23, 3); sm += .35 * np.exp(-(h - y2) / 50.)
for i in range(11):
    cx, cy = (r.uniform(1450, 1790), r.uniform(700, 1030)) if i < 8 else (r.uniform(100, 1700), r.uniform(100, 900)); d = np.hypot((x2 - cx) / 13, (y2 - cy) / 18); sm += .55 * np.clip(1.2 - d, 0, 1) * (.5 + .5 * np.sin(d * 24))
cv2.imwrite(os.path.join(H, "screen_mask.png"), (np.clip(sm, 0, 1) * 255).astype(np.uint8)); cv2.imwrite(os.path.join(H, "thumbs", "_tm.jpg"), cv2.resize(cv2.imread(os.path.join(H, "table_mask.png")), (450, 900), interpolation=cv2.INTER_AREA)); print("masks ok")
