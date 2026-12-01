"""Proves comparison.mp4 is in step: for every frame N, the left pane matches original frame N better
than N-1 / N+1, and the right pane matches recreation frame N. Also writes render/comparison_cuts.png
(comparison.mp4 frames N-1 and N at every cut) for a visual pass."""
import json, os, subprocess
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))

def load(path, vf, w, h):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.uint8).reshape(-1, h, w).astype(np.float32)

def main():
    small = 'scale=480:270:flags=area'
    orig = load(os.path.join(ROOT, 'source', 'whopper-original.mp4'), small, 480, 270)
    rec = load(os.path.join(ROOT, 'recreation.mp4'), small, 480, 270)
    left = load(os.path.join(ROOT, 'comparison.mp4'), 'crop=958:540:0:270,scale=479:270:flags=area', 479, 270)
    right = load(os.path.join(ROOT, 'comparison.mp4'), 'crop=958:540:962:270,scale=479:270:flags=area', 479, 270)
    out = {'frames': {'original': len(orig), 'recreation': len(rec), 'comparison': len(left)}}
    for name, pane, ref, cut in (('left=original', left, orig, slice(0, 479)), ('right=recreation', right, rec, slice(1, 480))):
        wrong, ambiguous = [], 0
        for n in range(len(pane)):
            d = {k: float(np.abs(pane[n] - ref[n + k][:, cut]).mean()) for k in (-1, 0, 1) if 0 <= n + k < len(ref)}
            best = min(d, key=d.get)
            if best != 0:
                if d[0] - d[best] < 0.15: ambiguous += 1   # neighbouring reference frames are identical (a hold)
                else: wrong.append(n)
        out[name] = {'outOfStep': wrong, 'heldFramesTies': ambiguous}
        print('%-17s frames checked %d, out of step: %d %s (ties on held frames: %d)' % (name, len(pane), len(wrong), wrong[:10], ambiguous))
    shots = json.load(open(os.path.join(HERE, 'shots.json')))
    cuts = [s['from'] for s in shots][1:]
    full = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, 'comparison.mp4'), '-vf', 'scale=480:270', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    full = np.frombuffer(full, np.uint8).reshape(-1, 270, 480, 3)
    cols = 4
    rows = (len(cuts) + 1) // 2
    sheet = Image.new('RGB', (cols * 484, rows * 274), (255, 0, 255))
    d = ImageDraw.Draw(sheet)
    for i, c in enumerate(cuts):
        x, y = (i % 2) * 968, (i // 2) * 274
        sheet.paste(Image.fromarray(full[c - 1]), (x, y)); sheet.paste(Image.fromarray(full[c]), (x + 482, y))
        d.rectangle([x, y, x + 170, y + 14], fill=(0, 0, 0)); d.text((x + 3, y + 2), 'cut %d: frames %d | %d' % (c, c - 1, c), fill=(255, 255, 0))
    sheet.save(os.path.join(ROOT, 'render', 'comparison_cuts.png'))
    json.dump(out, open(os.path.join(ROOT, 'render', 'comparison_check.json'), 'w'), indent=1)
    print('render/comparison_cuts.png', sheet.size)

main()
