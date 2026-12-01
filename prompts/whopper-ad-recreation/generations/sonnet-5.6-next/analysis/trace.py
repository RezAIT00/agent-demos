"""Trace flat-coloured lettering/shapes from a reference frame into smooth vector paths.
Output is plain SVG path data (numbers), stored in project/src/text/traced.json.
No pixels are copied: the mask is thresholded, contoured and refit as Bezier curves.
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'project', 'src', 'text', 'traced.json')

def load(f):
    return np.asarray(Image.open(os.path.join(HERE, 'frames', 'f%04d.png' % (f + 1))).convert('RGB')).astype(np.float32)

def hexc(h):
    h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32)

def mask_between(img, fg, bgs):
    """soft alpha: 1 where pixel is closer to any fg colour than to every bg colour"""
    fgs = [hexc(c) for c in fg]; bgs = [hexc(c) for c in bgs]
    df = np.min([np.linalg.norm(img - c, axis=2) for c in fgs], axis=0)
    db = np.min([np.linalg.norm(img - c, axis=2) for c in bgs], axis=0)
    return db / (df + db + 1e-6)

def mask_lum(img, thr, invert=False, soft=18.0):
    L = img @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    a = np.clip((L - thr) / soft + 0.5, 0, 1)
    return 1 - a if invert else a

def smooth_path(pts, corner_deg=38.0):
    n = len(pts)
    if n < 3: return ''
    P = np.array(pts, float)
    corner = []
    for i in range(n):
        a = P[i] - P[i-1]; b = P[(i+1) % n] - P[i]
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        if la < 1e-6 or lb < 1e-6: corner.append(False); continue
        ang = np.degrees(np.arccos(np.clip(a @ b / (la * lb), -1, 1)))
        corner.append(ang > corner_deg)
    def tangent(i):
        return (P[(i+1) % n] - P[i-1]) * 0.5
    d = 'M%.1f %.1f' % tuple(P[0])
    for i in range(n):
        p0 = P[i]; p1 = P[(i+1) % n]; seg = p1 - p0; L = np.linalg.norm(seg)
        if corner[i]: c1 = p0 + seg / 3
        else:
            t = tangent(i); tl = np.linalg.norm(t) + 1e-9; c1 = p0 + t / tl * L / 3
        j = (i+1) % n
        if corner[j]: c2 = p1 - seg / 3
        else:
            t = tangent(j); tl = np.linalg.norm(t) + 1e-9; c2 = p1 - t / tl * L / 3
        if corner[i] and corner[j]: d += 'L%.1f %.1f' % tuple(p1)
        else: d += 'C%.1f %.1f %.1f %.1f %.1f %.1f' % (*c1, *c2, *p1)
    return d + 'Z'

def trace(alpha, roi, up=4, blur=1.2, eps=1.6, min_area=12, corner_deg=38.0, close=0):
    x, y, w, h = roi
    a = alpha[y:y+h, x:x+w].astype(np.float32)
    big = cv2.resize(a, (w*up, h*up), interpolation=cv2.INTER_CUBIC)
    big = cv2.GaussianBlur(big, (0, 0), blur * up / 4 * 2)
    m = (big > 0.5).astype(np.uint8)
    if close: m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((close, close), np.uint8))
    cs, hier = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    paths, boxes = [], []
    for c in cs:
        if cv2.contourArea(c) < min_area * up * up: continue
        ap = cv2.approxPolyDP(c, eps, True)[:, 0, :].astype(float)
        ap = (ap + 0.5) / up + np.array([x, y])
        paths.append(smooth_path(ap, corner_deg))
        boxes.append((ap[:, 0].min(), ap[:, 1].min(), ap[:, 0].max(), ap[:, 1].max()))
    if not boxes: return {'d': '', 'box': [0, 0, 0, 0], 'n': 0}
    b = np.array(boxes)
    return {'d': ''.join(paths), 'box': [round(float(v), 1) for v in (b[:, 0].min(), b[:, 1].min(), b[:, 2].max(), b[:, 3].max())], 'n': len(paths)}

def save(name, data, frame):
    db = json.load(open(OUT)) if os.path.exists(OUT) else {}
    data['frame'] = frame
    db[name] = data
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(db, open(OUT, 'w'), separators=(',', ':'))
    print(name, data['n'], 'contours, box', data['box'], len(data['d']), 'chars')

def preview(names, out, bg=(40, 40, 40)):
    """rasterise traced paths with cv2 (flattened) to verify them"""
    import re
    db = json.load(open(OUT))
    im = np.zeros((1080, 1920, 3), np.uint8); im[:] = bg
    for n in names:
        d = db[n]['d']
        polys = []
        cur = None; pos = None
        for cmd, args in re.findall(r'([MLCZ])([^MLCZ]*)', d):
            v = [float(s) for s in args.split()]
            if cmd == 'M': cur = [(v[0], v[1])]; pos = cur[0]
            elif cmd == 'L': pos = (v[0], v[1]); cur.append(pos)
            elif cmd == 'C':
                p0 = np.array(pos); c1 = np.array(v[0:2]); c2 = np.array(v[2:4]); p1 = np.array(v[4:6])
                for t in np.linspace(0, 1, 9)[1:]:
                    q = (1-t)**3*p0 + 3*(1-t)**2*t*c1 + 3*(1-t)*t*t*c2 + t**3*p1; cur.append(tuple(q))
                pos = tuple(p1)
            elif cmd == 'Z': polys.append(np.array(cur, float))
        mask = np.zeros((1080*4, 1920*4), np.uint8)
        for p in polys:
            one = np.zeros_like(mask); cv2.fillPoly(one, [np.round(p*4).astype(np.int32)], 255); mask ^= one
        mask = cv2.resize(mask, (1920, 1080), interpolation=cv2.INTER_AREA)
        im[mask > 127] = (255, 255, 255)
    Image.fromarray(im).save(out)

if __name__ == '__main__':
    # ---- headline lettering ----
    save('whopper', trace(mask_between(load(63), ['#4f2317'], ['#f4ecda']), (40, 100, 1780, 310)), 63)
    save('junior', trace(mask_between(load(92), ['#fdaa02'], ['#efe5d5']), (380, 120, 1160, 280)), 92)
    save('double', trace(mask_between(load(103), ['#fe8730'], ['#efe5d5']), (280, 60, 1360, 280)), 103)
    preview(['whopper'], os.path.join(HERE, 'crops', 'tr_whopper.png'))
    preview(['junior'], os.path.join(HERE, 'crops', 'tr_junior.png'))
    preview(['double'], os.path.join(HERE, 'crops', 'tr_double.png'))
