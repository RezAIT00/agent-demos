"""Looks for flicker in a run of neighbouring frames: python lead/flicker.py renders/<folder> out.jpg [n strips]
Prints the mean brightness of each frame, and how much each pixel jumps back and forth: |a - 2b + c| / 4 on 0..255 (steady motion gives little,
noise and popping give a lot). Saves a strip of frames and a heat map (white = 12 levels)."""
import sys, glob, os, numpy as np
from PIL import Image
f = sorted(glob.glob(sys.argv[1] + "/*.png"), key=lambda p: (len(os.path.basename(p)), p)); n = int(sys.argv[3]) if len(sys.argv) > 3 else 6
A = np.stack([np.asarray(Image.open(p).convert("RGB"), np.float32) for p in f]); L = A @ np.array([.2126, .7152, .0722], np.float32)
m = L.mean((1, 2)); print(len(f), "frames", A.shape[1:3], "mean brightness", m.round(2).tolist()); d2 = np.abs(L[:-2] - 2 * L[1:-1] + L[2:]) / 4
print("worst jump of mean brightness, back and forth:", np.abs(m[:-2] - 2 * m[1:-1] + m[2:]).max().round(3) / 4)
print("per-pixel jitter: median %.2f  p95 %.2f  p99 %.2f  max of frame means %.2f" % (np.median(d2), np.percentile(d2, 95), np.percentile(d2, 99), d2.mean((1, 2)).max()))
k = np.linspace(0, len(f) - 1, n).round().astype(int) if len(f) > n else range(len(f)); heat = np.repeat(np.clip(d2.mean(0) / 12 * 255, 0, 255)[..., None], 3, -1)
S = np.concatenate([A[i] for i in k] + [heat], 1); im = Image.fromarray(S.astype(np.uint8)); im.save(sys.argv[2], quality=93); print(im.size, "frames shown", [os.path.basename(f[i]) for i in k])
