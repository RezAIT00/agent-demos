"""Colour-grade match. For each photographic shot, match the per-channel quantiles of my render to
the reference and store a gentle monotone tone curve (9 knots per R, G, B = 27 numbers per shot).
Nothing spatial is carried over: it is a global grade, like a colourist matching a plate.
usage: python fit_grade.py <render_dir>  -> project/src/data/grade.json
IMPORTANT: <render_dir> must have been rendered with project/src/data/grade.json set to [] (ungraded),
otherwise the new curve only describes what is left over after the old one."""
import json, sys, numpy as np
from PIL import Image
rd = sys.argv[1]
# (frame range the curve applies to, sample frames used for the fit: wipe frames are left out)
SHOTS = [
    (0, 23, range(0, 20, 2)), (24, 40, range(24, 36, 2)), (135, 158, range(143, 159, 2)), (159, 161, [159, 160, 161]),
    (162, 164, [162, 163, 164]), (165, 167, [165, 166, 167]), (168, 170, [168, 169, 170]), (171, 190, range(171, 191, 3)),
    (191, 202, range(192, 203, 2)), (203, 216, range(203, 217, 2)), (217, 232, range(217, 233, 2)), (240, 257, range(247, 258, 2)),
    (258, 271, range(258, 272, 2)), (272, 286, range(272, 287, 2)), (287, 303, range(287, 304, 2)), (349, 379, range(373, 380)),
    (380, 410, range(381, 411, 3)), (411, 435, range(411, 436, 3)), (436, 463, range(437, 464, 3)), (464, 477, range(464, 478, 2)),
    (478, 490, range(478, 491, 2)), (491, 510, range(491, 509, 2)), (523, 571, range(550, 565, 2)),
]
Q = [0.02, 0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 0.95, 0.99]
KN = np.linspace(0, 1, 9)
DAMP = 0.78

def px(path):
    return np.asarray(Image.open(path).convert('RGB').resize((320, 180), Image.BILINEAR), np.float32) / 255.0

out = []
for a, b, samples in SHOTS:
    mine = np.concatenate([px('%s/f%04d.png' % (rd, f)).reshape(-1, 3) for f in samples])
    ref = np.concatenate([px('frames/f%04d.png' % (f + 1)).reshape(-1, 3) for f in samples])
    lut = []
    for c in range(3):
        qm = np.quantile(mine[:, c], Q); qr = np.quantile(ref[:, c], Q)
        xs = [0.0]; ys = [0.0]
        for x, y in zip(qm, qr):
            if x > xs[-1] + 0.012:
                xs.append(float(x)); ys.append(float(max(y, ys[-1])))
        if xs[-1] < 0.988:
            xs.append(1.0); ys.append(max(1.0, ys[-1]))
        v = np.interp(KN, xs, ys)
        v = KN + DAMP * (v - KN)
        # keep local contrast sane
        for i in range(1, 9):
            v[i] = min(max(v[i], v[i-1] + 0.125 * 0.45), v[i-1] + 0.125 * 1.9)
        lut += [round(float(np.clip(t, 0, 1)), 4) for t in v]
    out.append({'from': a, 'to': b, 'lut': lut})
    print(a, b, 'mean shift', np.round((ref.mean(0) - mine.mean(0)) * 255, 1))
json.dump(out, open('../project/src/data/grade.json', 'w'), separators=(',', ':'))
print('wrote', len(out), 'curves')
