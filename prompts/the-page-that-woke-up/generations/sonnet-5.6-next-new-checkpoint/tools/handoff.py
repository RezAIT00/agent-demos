"""Compare the handoff pairs and the loop's ends, at film size (1920x1080). Writes ledger/*.png and ledger/diffs.json.
python handoff.py [--video film.mp4]   (with --video the loop is measured on the decoded frames of the finished file)"""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
src = os.path.join(root, 'tmp', 'handoff')
led = os.path.join(root, 'ledger')
os.makedirs(led, exist_ok=True)
try:
    font = ImageFont.truetype('segoeui.ttf', 20)
except OSError:
    font = ImageFont.load_default()


def load(name):
    return Image.open(os.path.join(src, name + '.png')).convert('RGB').resize((1920, 1080), Image.LANCZOS)


def measure(a, b):
    x, y = np.asarray(a, np.int16), np.asarray(b, np.int16)
    d = np.abs(x - y)
    worst = d.max(axis=2)
    return {
        'mean_abs_diff_per_channel': [round(float(v), 4) for v in d.reshape(-1, 3).mean(axis=0)],
        'max_diff': int(d.max()),
        'pixels_over_2_levels_percent': round(float((worst > 2).mean() * 100), 4),
        'pixels_over_8_levels_percent': round(float((worst > 8).mean() * 100), 4),
        'pixels_over_24_levels_percent': round(float((worst > 24).mean() * 100), 4),
    }, Image.fromarray(np.clip(worst * 12, 0, 255).astype(np.uint8)).convert('RGB')


def panel(rows, path, title):
    W, H = 640, 360
    sheet = Image.new('RGB', (W * 3 + 8, 44 + len(rows) * (H + 40)), (14, 14, 24))
    d = ImageDraw.Draw(sheet)
    d.text((10, 10), title, fill=(235, 235, 245), font=font)
    for i, (labels, a, b, diff, stats) in enumerate(rows):
        y = 44 + i * (H + 40)
        for k, (img, label) in enumerate(zip((a, b, diff), labels)):
            sheet.paste(img.resize((W, H), Image.LANCZOS), (k * (W + 4), y))
            d.text((k * (W + 4) + 6, y + H + 8), label, fill=(200, 200, 215), font=font)
    sheet.save(path)


results = {}
rows = []
for key, a_name, b_name, la, lb in [
    ('leave', 'leave_dom', 'leave_gl', 'real page (DOM), t = 4.000', 'WebGL copy, t = 4.000'),
    ('return', 'return_gl', 'return_dom', 'WebGL copy, t = 58.000', 'real page (DOM), t = 58.000'),
]:
    a, b = load(a_name), load(b_name)
    stats, diff = measure(a, b)
    results['handoff_' + key] = stats
    rows.append(((la, lb, f"difference x12: {stats['pixels_over_8_levels_percent']} % of pixels differ by more than 8/255"), a, b, diff, stats))
panel(rows, os.path.join(led, 'handoff_diff.png'), 'The swaps between the real page and its WebGL copy, same instant drawn both ways (1920x1080)')

video = None
if '--video' in sys.argv:
    video = sys.argv[sys.argv.index('--video') + 1]


def frame(n):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '8', '-i', video, '-vf', f'select=eq(n\\,{n})', '-frames:v', '1',
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    return Image.frombytes('RGB', (1920, 1080), raw)


if video:
    a, b = frame(0), frame(3599)
    names = ('frame 0 of the MP4', 'frame 3599 of the MP4')
else:
    a, b = load('loop_first'), load('loop_last')
    names = ('render at t = 0', 'render at t = 59.983')
stats, diff = measure(a, b)
results['loop_video' if video else 'loop_render'] = stats
panel([((names[0], names[1], f"difference x12: mean {max(stats['mean_abs_diff_per_channel'])}/255, max {stats['max_diff']}"), a, b, diff, stats)],
      os.path.join(led, 'loop_diff.png'), 'The two ends of the loop')

if not video:
    pa, pb = load('loop_first'), load('loop_last')
    results['loop_render'] = measure(pa, pb)[0]
path = os.path.join(led, 'diffs.json')
old = json.load(open(path)) if os.path.exists(path) else {}
old.update(results)
json.dump(old, open(path, 'w'), indent=1)
print(json.dumps(results, indent=1))
