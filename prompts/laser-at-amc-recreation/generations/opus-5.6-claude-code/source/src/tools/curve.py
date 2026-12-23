"""curve.py film.mp4 : brightness, colour and motion of every frame against both recordings -> work/v/curve.png + table"""
import cv2, numpy as np, sys
p = sys.argv[1]; c = cv2.VideoCapture(p); A = []; W, H = 240, 100
def st(im, prev):
    x = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA).astype('f4') / 255; g = x @ np.array([.07, .72, .21], 'f4'); m = x.mean((0, 1)); s = (x.max(2) - x.min(2)).mean(); return [g.mean(), np.percentile(g, 99), s, *m[::-1], 0 if prev is None else np.abs(x - prev).mean()], x
def run(get, n0=0):
    o, pv = [], None
    for f in range(1056):
        im = get(f)
        if im is None: o.append([0] * 7); continue
        r, pv = st(im, pv); o.append(r)
    return np.array(o)
def nxt(f): ok, im = c.read(); return im if ok else None
M = run(nxt); a = run(lambda f: cv2.imread(f'work/ref/a/{f:05d}.jpg')); b = run(lambda f: cv2.imread(f'work/ref/b/{f+110:05d}.jpg')); np.savez('work/curve.npz', M=M, a=a, b=b)
im = np.zeros((4 * 230, 2112, 3), 'u1')
for k, (ti, i) in enumerate((('mean luma', 0), ('p99 luma', 1), ('chroma', 2), ('motion x4', 6))):
    for S, col in ((a, (60, 200, 255)), (b, (255, 90, 160)), (M, (255, 255, 255))):
        v = np.clip(S[:, i] * (4 if i == 6 else 1.25 if i != 1 else 1), 0, 1); q = np.stack([np.arange(1056) * 2, 230 * (k + 1) - 5 - v * 215], 1).astype('i4'); cv2.polylines(im, [q], False, col, 1, cv2.LINE_AA)
    cv2.putText(im, ti, (5, 230 * k + 16), 0, .5, (0, 255, 0), 1)
for f in (56, 125, 139, 190, 203, 276, 313, 343, 470, 505, 572, 635, 680, 728, 787, 850, 922, 960): cv2.line(im, (f * 2, 0), (f * 2, 919), (50, 50, 50), 1); cv2.putText(im, str(f), (f * 2 + 2, 915), 0, .35, (160, 160, 160), 1)
cv2.imwrite('work/v/curve.png', im)
for n, x, y in (('lens', 64, 125), ('xenon', 139, 185), ('burst', 205, 275), ('green', 276, 312), ('magenta', 313, 342), ('world', 343, 470), ('wave', 470, 512), ('garden', 512, 571), ('crystal', 572, 634), ('shards', 635, 679), ('storm', 680, 727), ('leaf', 728, 788), ('lens2', 789, 845), ('blow', 846, 875), ('sunrise', 876, 921), ('letters', 922, 960), ('title', 961, 1040)):
    f = lambda S: '  '.join('%.2f' % v for v in S[x:y + 1, [0, 1, 2, 3, 4, 5]].mean(0)); print(f'{n:8s} mine {f(M)} | a {f(a)} | b {f(b)}')
