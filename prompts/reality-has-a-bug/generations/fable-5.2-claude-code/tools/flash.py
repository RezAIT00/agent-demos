"""Flashes and brightness pops, measured on the delivered file. python tools/flash.py film.mp4
General flash (WCAG 2.3.1): a pair of opposing relative-luminance changes of >= 0.10, darker state < 0.80, over >= 25 % of any 10-degree field (341x256 of 1024x768). At most 3 in any second."""
import subprocess, sys, json, numpy as np
f = sys.argv[1]; W, H = 96, 54
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-vf', f'scale={W}:{H}:flags=area,format=rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE).stdout
v = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).astype(np.float32) / 255; n = len(v); lin = np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4); L = lin @ np.array([.2126, .7152, .0722], np.float32)
L = L.reshape(n, 9, H // 9, 16, W // 16).mean((2, 4)); W, H = 16, 9  # 120 px patches: what is left is brightness, not detail moving past
ext = L[0].copy(); dr = np.zeros((H, W), int); ev = np.zeros((n, H, W), np.int8); lo = L[0].copy(); hi = L[0].copy()
for i in range(1, n):
    x = L[i]; hi = np.maximum(hi, x); lo = np.minimum(lo, x); up = (x - lo >= .10) & (lo < .80) & (dr <= 0); dn = (hi - x >= .10) & (x < .80) & (dr >= 0); ev[i][up] = 1; ev[i][dn & ~up] = -1
    hi = np.where(up | dn, x, hi); lo = np.where(up | dn, x, lo); dr = np.where(up, 1, np.where(dn & ~up, -1, dr)); hi = np.where(dr > 0, np.maximum(hi, x), hi); lo = np.where(dr < 0, np.minimum(lo, x), lo)
fw, fh = 5, 4; need = .25
def area(m): c = np.cumsum(np.cumsum(np.pad(m.astype(np.float32), ((1, 0), (1, 0))), 0), 1); return ((c[fh:, fw:] - c[:-fh, fw:] - c[fh:, :-fw] + c[:-fh, :-fw]) / (fw * fh)).max()
# WCAG's flash: at least a quarter of some field brightens together (within 6 frames) and then those same patches darken together, or the reverse. Follow every such chain through every one-second window.
from functools import lru_cache
R = {q: np.stack([(ev[max(0, i - 5):i + 1] == q).any(0) for i in range(n)]) for q in (1, -1)}; best = {}
for y in range(H - fh + 1):
    for x in range(W - fw + 1):
        M = {q: R[q][:, y:y + fh, x:x + fw].reshape(n, -1) for q in R}; big = {q: np.flatnonzero(M[q].mean(1) >= need) for q in R}
        for q0 in (1, -1):
            for i0 in big[q0][np.diff(big[q0], prepend=-9) > 1]:  # each moment a quarter of the field starts to move together
                cur, q, i, c = M[q0][i0], q0, i0, 1
                E = ev[:, y:y + fh, x:x + fw].reshape(n, -1)
                while True:  # the next swing must be made of events that happen after this one
                    for j in range(i + 1, min(i0 + 60, n)):
                        m = (E[max(i + 1, j - 5):j + 1] == -q).any(0) & cur
                        if m.mean() >= need: break
                    else: break
                    i = j; q = -q; cur = m; c += 1
                best[i0] = max(best.get(i0, 0), c)
score = sorted(((c / 2, i / 60) for i, c in best.items()), reverse=True)
print('worst one-second windows (flashes, start):', ' '.join('%.1f@%.2f' % x for x in score[:12])); print('windows above 3 flashes:', ['%.2f' % t for k, t in sorted(score, key=lambda x: x[1]) if k > 3])
m = v @ np.array([.2126, .7152, .0722], np.float32); ml = m.mean((1, 2)); d = np.abs(np.diff(ml)); k = np.argsort(-d)[:14]; print('largest frame-to-frame change of mean brightness (0-1):', ' '.join('%.3fs:%.3f' % ((i + 1) / 60, ml[i + 1] - ml[i]) for i in sorted(k)))
pops = [i for i in range(2, n - 2) if abs(ml[i] - (ml[i - 1] + ml[i + 1]) / 2) > .012 and (ml[i] - ml[i - 1]) * (ml[i + 1] - ml[i]) < 0]; print('single-frame pops (out and back):', ['%.3f' % (i / 60) for i in pops]); print('mean brightness by second:', ' '.join('%.2f' % ml[i * 60:(i + 1) * 60].mean() for i in range(n // 60)))
