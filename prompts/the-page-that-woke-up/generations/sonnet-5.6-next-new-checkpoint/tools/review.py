"""Review the encoded film: frame-to-frame change (pops, flicker, chunk seams, the loop), flashes,
and a contact sheet of one frame every second.   python review.py [film.mp4]"""
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
film = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'the-page-that-woke-up.mp4')
out = os.path.join(root, 'tmp', 'review')
os.makedirs(out, exist_ok=True)
W, H = 480, 270

proc = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '8', '-i', film, '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                        stdout=subprocess.PIPE)
diffs, lumas, sheet_frames, prev, first, n = [], [], [], None, None, 0
while True:
    raw = proc.stdout.read(W * H * 3)
    if len(raw) < W * H * 3:
        break
    f = np.frombuffer(raw, np.uint8).reshape(H, W, 3).astype(np.int16)
    if n % 60 == 30:
        sheet_frames.append((n, f.astype(np.uint8)))
    lumas.append(float((f * np.array([0.2126, 0.7152, 0.0722])).sum(axis=2).mean()))
    if prev is not None:
        diffs.append(float(np.abs(f - prev).mean()))
    if first is None:
        first = f
    prev = f
    n += 1
proc.wait()
diffs = np.array(diffs)
seam = float(np.abs(first - prev).mean())
print('frames', n, '| loop seam mean difference (frame 3599 to frame 0, 480x270):', round(seam, 4))

# a pop: a step that stands far above the steps around it
pops = []
for i in range(len(diffs)):
    lo, hi = max(0, i - 8), min(len(diffs), i + 9)
    around = np.delete(diffs[lo:hi], i - lo)
    base = float(np.median(around))
    if diffs[i] > 1.2 and diffs[i] > base * 1.9 + 0.6:
        pops.append((i + 1, round(float(diffs[i]), 2), round(base, 2)))
print('suspect steps (frame, change, typical change nearby):', pops[:60], '... total', len(pops))
np.save(os.path.join(out, 'diffs.npy'), diffs)
small = []
for i in range(4, len(diffs) - 4):
    base = float(np.median(np.concatenate([diffs[i - 4:i], diffs[i + 1:i + 5]])))
    dev = float(diffs[i]) - base
    if abs(dev) > 0.45 and abs(dev) > 0.14 * base:
        small.append((i + 1, round((i + 1) / 60, 2), round(float(diffs[i]), 2), round(base, 2)))
print('finer irregularities (frame, second, change, nearby):', small[:90], '... total', len(small))
print('chunk seams:',[(k * 600, round(float(diffs[k * 600 - 1]), 2), round(float(diffs[k * 600 - 2]), 2), round(float(diffs[k * 600]), 2)) for k in range(1, 6)])

# flashes: swings of mean brightness over 10 % of full scale, counted per second
l = np.array(lumas) / 255
swings, last, direction, ext = [], l[0], 0, l[0]
for i, v in enumerate(l):
    if direction >= 0 and v > ext:
        ext = v
    elif direction <= 0 and v < ext:
        ext = v
    if abs(v - ext) > 0.1:
        swings.append(i)
        direction = -1 if v < ext else 1
        ext = v
worst = max((sum(1 for s in swings if a <= s < a + 60) for a in range(0, len(l), 10)), default=0)
print('brightness swings over 10%:', len(swings), 'at seconds', [round(s / 60, 2) for s in swings], '| most in any one second:', worst)

try:
    font = ImageFont.truetype('segoeui.ttf', 16)
except OSError:
    font = ImageFont.load_default()
cols = 6
rows = (len(sheet_frames) + cols - 1) // cols
for page in range(2):
    part = sheet_frames[page * 30:(page + 1) * 30]
    sheet = Image.new('RGB', (cols * (W + 4), ((len(part) + cols - 1) // cols) * (H + 4)), (255, 0, 255))
    d = ImageDraw.Draw(sheet)
    for i, (frame, a) in enumerate(part):
        x, y = (i % cols) * (W + 4), (i // cols) * (H + 4)
        sheet.paste(Image.fromarray(a), (x, y))
        d.rectangle([x, y, x + 52, y + 20], fill=(0, 0, 0))
        d.text((x + 4, y), f'{frame / 60:.1f}s', fill=(255, 230, 90), font=font)
    sheet.save(os.path.join(out, f'every_second_{page + 1}.png'))

chart = Image.new('RGB', (1840, 360), (14, 14, 24))
d = ImageDraw.Draw(chart)
top = max(8.0, float(np.percentile(diffs, 99.5)))
pts = [(20 + i * 1800 / len(diffs), 330 - min(v, top) / top * 300) for i, v in enumerate(diffs)]
d.line(pts, fill=(255, 196, 90), width=1)
for s in range(0, 61, 5):
    x = 20 + s * 30
    d.line([(x, 330), (x, 336)], fill=(160, 160, 190))
    d.text((x - 8, 338), f'{s}s', fill=(160, 160, 190), font=font)
d.text((24, 6), f'mean frame-to-frame change (levels of 255), full scale {top:.1f}', fill=(232, 232, 242), font=font)
chart.save(os.path.join(out, 'motion.png'))
