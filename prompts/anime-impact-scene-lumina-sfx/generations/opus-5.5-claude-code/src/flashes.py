"""Flash measurement (general + red flash, after ITU-R BT.1702 / WCAG 2.x style).

A flash = a pair of opposing changes in relative luminance of >= 10% of max where the darker state < 0.8,
over an area >= 25% of the screen (we measure on the full frame mean and on the worst quarter-screen tile).
Reports the max number of flashes in any 1-second window.
python flashes.py video.mp4
"""
import sys
import subprocess
import numpy as np


def srgb_to_lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def read_frames(path, w=192, h=108):
    cmd = ['ffmpeg', '-v', 'error', '-i', path, '-vf', f'scale={w}:{h}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    raw = subprocess.run(cmd, capture_output=True).stdout
    a = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3).astype(np.float32)
    return a


def count_flashes(L, thresh=0.1, dark=0.8):
    """L: per-frame relative luminance series. returns list of frame indices where a flash (pair of transitions) completes"""
    # find local extremes, then count opposing transitions with delta >= thresh where min < dark
    trans = []
    i = 0
    n = len(L)
    # collapse into monotonic runs
    ext = [0]
    for k in range(1, n - 1):
        if (L[k] - L[k - 1]) * (L[k + 1] - L[k]) < 0:
            ext.append(k)
    ext.append(n - 1)
    for a, b in zip(ext, ext[1:]):
        d = L[b] - L[a]
        if abs(d) >= thresh and min(L[a], L[b]) < dark:
            trans.append((b, np.sign(d)))
    flashes = []
    k = 0
    while k + 1 < len(trans):
        if trans[k][1] != trans[k + 1][1]:
            flashes.append(trans[k + 1][0])
            k += 2
        else:
            k += 1
    return flashes


def red_lum(fr):
    r, g, b = fr[..., 0] / 255, fr[..., 1] / 255, fr[..., 2] / 255
    sat_red = (r / np.maximum(r + g + b, 1e-6)) >= 0.8
    return sat_red, np.maximum(0, (r - g - b) * 320)


def main(path, fps=24):
    fr = read_frames(path)
    lin = srgb_to_lin(fr)
    Y = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]
    n, h, w = Y.shape
    series = {'full': Y.mean(axis=(1, 2))}
    # quarter-screen tiles (2x2 grid + centre)
    for name, (ys, xs) in {'tl': (slice(0, h // 2), slice(0, w // 2)), 'tr': (slice(0, h // 2), slice(w // 2, w)),
                           'bl': (slice(h // 2, h), slice(0, w // 2)), 'br': (slice(h // 2, h), slice(w // 2, w)),
                           'c': (slice(h // 4, 3 * h // 4), slice(w // 4, 3 * w // 4))}.items():
        series[name] = Y[:, ys, xs].mean(axis=(1, 2))
    worst = 0
    worst_at = None
    per = {}
    for name, L in series.items():
        fl = count_flashes(L)
        fl = np.array(fl)
        best = 0
        at = None
        for s in range(n):
            c = int(np.sum((fl >= s) & (fl < s + fps)))
            if c > best:
                best, at = c, s
        per[name] = (best, at, len(fl))
        if best > worst:
            worst, worst_at = best, at
    # red flash: saturated red transitions
    rs = []
    for k in range(n):
        m, v = red_lum(fr[k])
        rs.append(float((v * m).mean()))
    rs = np.array(rs)
    red_fl = np.array(count_flashes(rs / max(rs.max(), 1e-6), 0.2, 2.0))
    red_best = max([int(np.sum((red_fl >= s) & (red_fl < s + fps))) for s in range(n)] + [0])
    print('frames', n)
    for k, v in per.items():
        print(f'  {k:5s}: max flashes in any 1 s window = {v[0]} (window starting frame {v[1]}), total flashes {v[2]}')
    print(f'WORST general flashes per second: {worst} (window from frame {worst_at}, t={worst_at / fps if worst_at is not None else 0:.2f}s)')
    print(f'red-flash transitions per second (max): {red_best}')
    print('threshold guidance: more than 3 flashes in any 1 s window -> photosensitivity warning recommended')


if __name__ == '__main__':
    main(sys.argv[1])
