"""Measure the 2D camera motion (zoom + pan) of a reference shot, frame by frame.
For each frame f we estimate the similarity transform  screen_f = s * screen_ref + t
by chaining ORB/LK feature tracks between neighbouring frames (RANSAC).
Only numbers are written out (project/src/data/motion.json)."""
import json, os, sys
import numpy as np, cv2

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'project', 'src', 'data', 'motion.json')

def gray(f):
    return cv2.imread(os.path.join(HERE, 'frames', 'f%04d.png' % (f + 1)), cv2.IMREAD_GRAYSCALE)

def step(a, b, mask):
    p = cv2.goodFeaturesToTrack(a, 600, 0.008, 9, mask=mask)
    if p is None or len(p) < 8: return None
    q, st, _ = cv2.calcOpticalFlowPyrLK(a, b, p, None, winSize=(31, 31), maxLevel=4)
    back, st2, _ = cv2.calcOpticalFlowPyrLK(b, a, q, None, winSize=(31, 31), maxLevel=4)
    ok = (st[:, 0] == 1) & (st2[:, 0] == 1) & (np.linalg.norm(back - p, axis=2)[:, 0] < 1.0)
    if ok.sum() < 8: return None
    M, inl = cv2.estimateAffinePartial2D(p[ok], q[ok], method=cv2.RANSAC, ransacReprojThreshold=1.5)
    return M

def mat3(M):
    return np.vstack([M, [0, 0, 1]])

def run(name, a, b, ref, roi=None, verbose=True):
    mask = np.zeros((1080, 1920), np.uint8)
    if roi is None: mask[:] = 255
    else:
        for x0, y0, x1, y1 in roi: mask[y0:y1, x0:x1] = 255
    T = {ref: np.eye(3)}
    for rng_ in (range(ref + 1, b + 1), range(ref - 1, a - 1, -1)):
        prev = ref
        for f in rng_:
            M = step(gray(prev), gray(f), mask)
            if M is None: M = np.eye(3)[:2]
            T[f] = mat3(M) @ T[prev]
            prev = f
    res = {}
    for f in range(a, b + 1):
        M = T[f]
        s = float(np.hypot(M[0, 0], M[1, 0]))
        rot = float(np.arctan2(M[1, 0], M[0, 0]))
        res[str(f)] = [round(s, 5), round(float(M[0, 2]), 2), round(float(M[1, 2]), 2), round(rot, 5)]
    db = json.load(open(OUT)) if os.path.exists(OUT) else {}
    db[name] = {'ref': ref, 'frames': res}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(db, open(OUT, 'w'))
    if verbose:
        for f in range(a, b + 1, max(1, (b - a) // 8)): print(name, f, res[str(f)])
        print(name, b, res[str(b)])

if __name__ == '__main__':
    for spec in sys.argv[1:]:
        name, a, b, ref, *roi = spec.split(':')
        r = [tuple(map(int, s.split(','))) for s in roi] if roi else None
        run(name, int(a), int(b), int(ref), r)
