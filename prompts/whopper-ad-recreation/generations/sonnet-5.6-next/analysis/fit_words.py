"""Per-frame placement of traced words: for each frame find scale/offset of the traced shape that
best overlaps the dark lettering (IoU). Output: target boxes -> project/src/data/endtext.json"""
import json, re, numpy as np, cv2
from PIL import Image
db = json.load(open('../project/src/text/traced.json'))
def polys(d):
    out = []; cur = None; pos = None
    for cmd, args in re.findall(r'([MLCZ])([^MLCZ]*)', d):
        v = [float(s) for s in args.split()]
        if cmd == 'M': cur = [(v[0], v[1])]; pos = cur[0]
        elif cmd == 'L': pos = (v[0], v[1]); cur.append(pos)
        elif cmd == 'C':
            p0 = np.array(pos); c1 = np.array(v[0:2]); c2 = np.array(v[2:4]); p1 = np.array(v[4:6])
            for t in np.linspace(0, 1, 6)[1:]:
                cur.append(tuple((1-t)**3*p0 + 3*(1-t)**2*t*c1 + 3*(1-t)*t*t*c2 + t**3*p1))
            pos = tuple(p1)
        elif cmd == 'Z': out.append(np.array(cur))
    return out
SC = 0.5
def load_mask(f):
    im = np.asarray(Image.open('frames/f%04d.png' % (f+1)).convert('RGB')).astype(np.float32)
    d = np.linalg.norm(im - np.array([79, 35, 23], np.float32), axis=2)
    m = np.clip((95 - d) / 40, 0, 1)
    return cv2.resize(m, (960, 540), interpolation=cv2.INTER_AREA)
def raster(ps, box, tbox):
    sx = (tbox[2]-tbox[0])/(box[2]-box[0]); sy = (tbox[3]-tbox[1])/(box[3]-box[1])
    m = np.zeros((540, 960), np.uint8)
    for p in ps:
        one = np.zeros_like(m)
        q = ((p - [box[0], box[1]])*[sx, sy] + [tbox[0], tbox[1]])*SC
        cv2.fillPoly(one, [np.round(q*16).astype(np.int32)], 1, cv2.LINE_8, 4); m ^= one
    return m
from scipy.optimize import minimize
WORDS = {'end_home': 607, 'end_ofthe': 611, 'end_whopper': 622}
LABELS = ['lab_whopper', 'lab_double', 'lab_jr', 'lab_bacon']
# split OF and THE as separate shapes
def contours(d): return [c + 'Z' for c in d.split('Z') if c.strip()]
def cbox(c):
    v = [float(x) for x in re.findall(r'-?\d+\.?\d*', c)]; xs = v[0::2]; ys = v[1::2]; return min(xs), min(ys), max(xs), max(ys)
for name, lo, hi in [('end_of', 0, 385), ('end_the', 385, 2000)]:
    cs = [c for c in contours(db['end_ofthe']['d']) if lo <= (cbox(c)[0]+cbox(c)[2])/2 < hi]
    bx = [cbox(c) for c in cs]
    db[name] = {'d': ''.join(cs), 'box': [min(b[0] for b in bx), min(b[1] for b in bx), max(b[2] for b in bx), max(b[3] for b in bx)], 'n': len(cs), 'frame': 640}
json.dump(db, open('../project/src/text/traced.json', 'w'), separators=(',', ':'))

def fit(name, mask, prior, ysearch=(0,), scales=(1.0,)):
    ps = polys(db[name]['d']); box = db[name]['box']
    w0, h0 = box[2]-box[0], box[3]-box[1]
    def tb(p):
        cx, cy, sx, sy = p
        return [cx - w0*sx/2, cy - h0*sy/2, cx + w0*sx/2, cy + h0*sy/2]
    def loss(p):
        t = tb(p)
        m = raster(ps, box, t).astype(np.float32)
        x0 = max(0, int(t[0]*SC) - 8); x1 = min(960, int(t[2]*SC) + 8); y0 = max(0, int(t[1]*SC) - 6); y1 = min(540, int(t[3]*SC) + 6)
        if x1 <= x0 or y1 <= y0: return 1.0
        a = m[y0:y1, x0:x1]; b = mask[y0:y1, x0:x1]
        inter = np.minimum(a, b).sum(); full = m.sum()
        union = np.maximum(a, b).sum() + (full - a.sum())
        return 1 - inter / max(union, 1)
    # coarse search over vertical position / scale, then Nelder-Mead
    cands = []
    for dy in ysearch:
        for s in scales:
            p = [prior[0], prior[1]+dy, prior[2]*s, prior[3]*s]
            cands.append((loss(p), p))
    cands.sort(key=lambda c: c[0])
    best = None
    for _, p in cands[:3]:
        r = minimize(loss, p, method='Nelder-Mead', options={'maxiter': 500, 'xatol': 0.002, 'fatol': 1e-5,
            'initial_simplex': [p, [p[0]+8, p[1], p[2], p[3]], [p[0], p[1]+8, p[2], p[3]], [p[0], p[1], p[2]*1.06, p[3]], [p[0], p[1], p[2], p[3]*1.1]]})
        if best is None or r.fun < best.fun: best = r
    return best.x, 1 - best.fun, tb(best.x)

res = {}
first = {'end_home': 608, 'end_of': 611, 'end_the': 613, 'end_whopper': 622, 'lab_whopper': 618, 'lab_double': 617, 'lab_jr': 619, 'lab_bacon': 616}
prior = {}
for n in first:
    b = db[n]['box']; prior[n] = [(b[0]+b[2])/2, (b[1]+b[3])/2, 1.0, 1.0]
for n in first:
    res[n] = {}
    p = prior[n]
    for f in range(658, first[n] - 1, -1):     # track backwards from the settled end card
        mask = load_mask(f)
        wide = f < 628
        if n == 'end_whopper' and f == 622:
            p2 = [p[0], p[1], p[2], 0.2]
            q, iou, t = fit(n, mask, p2, ysearch=range(-40, 41, 8), scales=(1.0,))
        else:
            q, iou, t = fit(n, mask, p, ysearch=range(-48, 49, 8) if wide else (0,), scales=(0.92, 1.0, 1.08) if wide else (1.0,))
        res[n][str(f)] = [round(float(v), 1) for v in t] + [round(float(iou), 3)]
        p = list(q)
    print(n, {f: res[n][f] for f in [str(first[n]), str(first[n]+2), str(first[n]+5), '640', '658'] if f in res[n]})
json.dump(res, open('../project/src/data/endtext.json', 'w'), separators=(',', ':'))
