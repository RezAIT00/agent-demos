"""Cut and hit timing check. Decodes both videos, computes the frame-to-frame difference signal and
verifies that every cut of the reference is a local maximum on the SAME frame index in the render.
Also cross-correlates the two difference signals shot by shot to find any frame offset (drift).
usage: python cuts.py [recreation.mp4]  -> ../../render/cuts.json"""
import json, os, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'source', 'whopper-original.mp4')
REC = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, 'recreation.mp4')
W, H = 240, 135
# picture cuts and one-frame state changes (first frame of the new picture)
HARD = [24, 41, 55, 69, 83, 96, 108, 159, 162, 165, 168, 171, 191, 203, 217, 258, 272, 287, 304, 380, 411, 436, 464, 478, 491, 659]
# transition and animation hits: frames on which something starts or lands
HITS = {36: 'stripe road starts rising', 129: '8-stripe wipe starts', 135: 'wipe full frame, grill behind', 234: 'horizontal crown wipe enters',
        241: 'horizontal wipe leaves', 338: 'vertical stripes rise', 347: 'stripe whip to wrapper', 511: 'vertical stripes rise',
        521: 'stripe whip to porch', 565: 'end stripes appear', 576: 'end tray enters', 663: 'logo flash-in', 666: 'fireball'}

def load(path):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', 'scale=%d:%d:flags=area,format=rgb24' % (W, H), '-f', 'rawvideo', '-'], capture_output=True, check=True)
    a = np.frombuffer(p.stdout, np.uint8).reshape(-1, H, W, 3).astype(np.float32)
    return a

def diffs(a):
    return np.concatenate([[0], np.abs(a[1:] - a[:-1]).mean(axis=(1, 2, 3))])

def main():
    a, b = load(SRC), load(REC)
    print('frames: original %d, recreation %d' % (len(a), len(b)))
    da, db = diffs(a), diffs(b)
    bad, rows = [], []
    for c in HARD:
        lo, hi = c - 3, min(len(db) - 1, c + 3)
        pa = lo + int(np.argmax(da[lo:hi + 1])); pb = lo + int(np.argmax(db[lo:hi + 1]))
        ok = pb == pa
        rows.append({'cut': c, 'peakOriginal': pa, 'peakRecreation': pb, 'dOrig': round(float(da[c]), 1), 'dRec': round(float(db[c]), 1), 'ok': ok})
        if not ok: bad.append(c)
    print('hard cuts checked: %d, on the same frame index: %d' % (len(HARD), len(HARD) - len(bad)))
    for r in rows:
        print('  cut %3d  peak orig %3d  rec %3d   diff %5.1f / %5.1f  %s' % (r['cut'], r['peakOriginal'], r['peakRecreation'], r['dOrig'], r['dRec'], 'OK' if r['ok'] else 'MISMATCH'))
    # lag search between the motion signals around each hit
    lags = []
    for h, label in HITS.items():
        lo, hi = max(1, h - 6), min(len(da) - 2, h + 8)
        x = da[lo:hi] - da[lo:hi].mean()
        best = None
        for L in range(-3, 4):
            y = db[lo + L:hi + L] - db[lo + L:hi + L].mean()
            s = float((x * y).sum() / (np.linalg.norm(x) * np.linalg.norm(y) + 1e-9))
            if best is None or s > best[1]: best = (L, s)
        lags.append({'frame': h, 'what': label, 'bestLagFrames': best[0], 'corr': round(best[1], 3)})
        print('  hit %3d %-34s best lag %+d frames  (corr %.3f)' % (h, label, best[0], best[1]))
    x = da - da.mean(); y = db - db.mean()
    glob = max(range(-5, 6), key=lambda L: float((x[10:-10] * np.roll(y, -L)[10:-10]).sum()))
    print('whole-film motion-signal lag: %+d frames' % glob)
    json.dump({'framesOriginal': len(a), 'framesRecreation': len(b), 'cuts': rows, 'mismatched': bad, 'hits': lags, 'globalLag': int(glob)},
              open(os.path.join(ROOT, 'render', 'cuts.json'), 'w'), indent=1)

main()
