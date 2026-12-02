"""Reads the finished MP4's pixels: on which frame does each on-screen strike light up?"""
import json, os, subprocess
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
hits = json.load(open(os.path.join(ROOT, 'qa', 'hit_screen_positions.json')))
W, H, R = 960, 540, 7
cand = [h for h in hits if h['onScreen'] and not h['cut'] and h['f1'] >= 2]
want = {}
for i, h in enumerate(cand):
    for off in (-2, -1, 0, 1):
        want.setdefault(h['f1'] + off, []).append((i, off))
level = np.full((len(cand), 4), np.nan)
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, 'orchestra.mp4'), '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], stdout=subprocess.PIPE)
f = 0
while True:
    buf = p.stdout.read(W * H)
    if len(buf) < W * H:
        break
    if f in want:
        img = np.frombuffer(buf, np.uint8).reshape(H, W)
        for i, off in want[f]:
            cx, cy = int(cand[i]['x'] / 2), int(cand[i]['y'] / 2)
            crop = img[max(0, cy - R):cy + R + 1, max(0, cx - R):cx + R + 1]
            level[i, off + 2] = np.sort(crop.ravel())[-12:].mean()
    f += 1
p.wait()
lit, early, unclear = [], [], []
for i, h in enumerate(cand):
    a, b, c, d = level[i]
    rise, before = c - b, b - a
    if rise >= 14 and rise > 2.0 * max(before, 0):
        lit.append(h)
    elif before >= 14 and before > 2.0 * max(rise, 0):
        early.append(h)
    else:
        unclear.append(h)
delay = [(h['f1'] / 60 - h['t']) * 1000 for h in lit]
res = {
    'framesDecoded': f, 'strikesInFrameAwayFromCuts': len(cand),
    'lightUpOnExactlyTheFirstFrameAtOrAfterTheCollision': len(lit),
    'brightenedOneFrameEarly': len(early), 'noClearStep': len(unclear),
    'frameDelayAfterCollisionMs': {'min': round(min(delay), 3), 'max': round(max(delay), 3), 'mean': round(float(np.mean(delay)), 3)},
    'early': [f"{h['key']}@{h['t']:.3f} ({h['shot']})" for h in early],
}
# audio in the soundtrack against the first lit picture frame, for strikes measurable both ways
onsets = json.load(open(os.path.join(ROOT, 'qa', 'onsets_lpc.json')))
both = []
for h in lit:
    m = [r for r in onsets if abs(r['t'] - h['t']) < 2e-4 and r['ms'] is not None]
    if m:
        both.append(((h['f1'] / 60 - h['t']) * 1000 - m[0]['ms'], h['key'], h['t']))
x = np.array([b[0] for b in both])
w = max(both, key=lambda b: abs(b[0]))
res['audioVsPicture'] = {'strikesMeasuredBothWays': len(both), 'firstLitFrameMinusAudioOnsetMs': {'min': round(float(x.min()), 3), 'max': round(float(x.max()), 3), 'mean': round(float(x.mean()), 3), 'worstAbs': round(float(np.abs(x).max()), 3), 'worstCase': f'{w[1]}@{w[2]:.3f}'}}
json.dump(res, open(os.path.join(ROOT, 'qa', 'video_sync.json'), 'w'), indent=1)
print(json.dumps(res, indent=1))
