"""Look for small, local trouble the whole-frame average would hide: one tile of the picture jumping,
or pixels that are different for exactly one frame (blinks).   python review_local.py [film.mp4]"""
import os
import subprocess
import sys

import numpy as np

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
film = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'the-page-that-woke-up.mp4')
W, H, T = 960, 540, 60
proc = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '8', '-i', film, '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
                        stdout=subprocess.PIPE)
tiles, blinks, window = [], [], []
while True:
    raw = proc.stdout.read(W * H)
    if len(raw) < W * H:
        break
    window.append(np.frombuffer(raw, np.uint8).reshape(H, W).astype(np.int16))
    if len(window) > 1:
        d = np.abs(window[-1] - window[-2])
        tiles.append(d.reshape(H // T, T, W // T, T).mean(axis=(1, 3)))
    if len(window) == 3:
        a, b, c = window
        blink = (np.abs(b - a) > 36) & (np.abs(b - c) > 36) & (np.abs(c - a) < 12)
        blinks.append(int(blink.sum()))
        window.pop(0)
proc.wait()
tiles = np.array(tiles)
hits = []
for i in range(len(tiles)):
    lo, hi = max(0, i - 6), min(len(tiles), i + 7)
    around = np.delete(tiles[lo:hi], i - lo, axis=0)
    base = np.median(around, axis=0)
    top = around.max(axis=0)
    bad = (tiles[i] > 7) & (tiles[i] > base * 2.5 + 4) & (tiles[i] > top * 1.5)
    if bad.any():
        y, x = np.unravel_index(np.argmax(np.where(bad, tiles[i], 0)), bad.shape)
        hits.append((i + 1, round((i + 1) / 60, 2), int(bad.sum()), (int(x) * T * 2, int(y) * T * 2), round(float(tiles[i][y, x]), 1), round(float(base[y, x]), 1)))
print('local jumps (frame, second, tiles, 1080p corner of worst tile, change, usual):', len(hits))
for h in hits[:60]:
    print('  ', h)
worst = sorted(range(len(blinks)), key=lambda i: -blinks[i])[:15]
print('most one-frame blink pixels of 518400 (frame, count):', [(i + 1, blinks[i]) for i in worst])
print('frames with more than 300 blink pixels:', sum(1 for v in blinks if v > 300))
