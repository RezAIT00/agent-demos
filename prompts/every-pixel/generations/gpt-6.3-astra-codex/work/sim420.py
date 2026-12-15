"""Approximate what BT.709 limited-range 4:2:0 delivery does to the hue metric, without encoding."""
import sys, glob, os
import numpy as np, cv2
sys.path.insert(0, '.')
from probe import metrics


def sim420(bgr):
    rgb = bgr[:, :, ::-1].astype(np.float64) / 255
    y = rgb @ np.array([.2126, .7152, .0722])
    cb = (rgb[:, :, 2] - y) / 1.8556
    cr = (rgb[:, :, 0] - y) / 1.5748
    Y = np.round(16 + 219 * y)
    h, w = y.shape

    def sub(c):
        c = np.round(128 + 224 * c)
        small = cv2.resize(c, (w // 2, h // 2), interpolation=cv2.INTER_AREA)
        small = np.round(small)
        return cv2.resize(small, (w, h), interpolation=cv2.INTER_LINEAR)

    CB, CR = sub(cb), sub(cr)
    y = (Y - 16) / 219
    cb = (CB - 128) / 224
    cr = (CR - 128) / 224
    r = y + 1.5748 * cr
    b = y + 1.8556 * cb
    g = (y - .2126 * r - .0722 * b) / .7152
    out = np.clip(np.stack([b, g, r], -1), 0, 1)
    return np.round(out * 255).astype(np.uint8)


if __name__ == '__main__':
    for folder in sys.argv[1:]:
        rows = []
        for f in sorted(glob.glob(folder + '/*.png'), key=lambda a: float(os.path.basename(a)[:-4])):
            a = cv2.imread(f)
            n0, v0, b0 = metrics(a)
            n, v, b = metrics(sim420(a))
            rows.append((os.path.basename(f)[:-4], int(n0), int(n), round(float(b[2]) * 100, 2), round(float(b[6]) * 100, 2), round(float(v), 3)))
        print(folder, 'min bins after 4:2:0', min(r[2] for r in rows))
        for r in rows:
            print('  t=%s raw %d sim %d  yellow %.2f%%  cyan %.2f%%  V %.3f' % r)
