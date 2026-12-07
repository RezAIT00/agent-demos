"""Find popping and flicker in a video: mean frame-to-frame change, and the places where it
jumps well above its neighbourhood (a smooth camera gives a smooth curve).
    python tools/motion_check.py video.mp4 out.png"""
import subprocess, sys
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

path, out = sys.argv[1], sys.argv[2]
W, H = 240, 135
probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip()
num, den = probe.split("/")
fps = float(num) / float(den)
raw = subprocess.run(["ffmpeg", "-v", "error", "-threads", "8", "-i", path, "-vf", f"scale={W}:{H}:flags=area,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
f = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
d = np.abs(np.diff(f, axis=0)).mean(axis=(1, 2))
lum = f.mean(axis=(1, 2))
k = 9
med = np.array([np.median(d[max(0, i - k): i + k + 1]) for i in range(len(d))])
spike = d - med * 1.35 - 0.8
flick = np.abs(np.diff(lum, 2))
fig, ax = plt.subplots(3, 1, figsize=(18, 9), dpi=90, sharex=True)
t = np.arange(len(d)) / fps
ax[0].plot(t, d, lw=0.8); ax[0].plot(t, med, lw=0.8); ax[0].set_ylabel("mean |change|")
ax[1].plot(t, np.maximum(spike, 0), lw=0.8, color="crimson"); ax[1].set_ylabel("spikes")
ax[2].plot(np.arange(len(lum)) / fps, lum, lw=0.8, color="k"); ax[2].set_ylabel("mean luma")
for a in ax: a.grid(alpha=0.3); a.set_xticks(range(0, 61, 2))
fig.tight_layout(); fig.savefig(out)
order = np.argsort(-spike)
seen = []
print("frames", len(f), "fps", fps)
for i in order:
    if spike[i] <= 0 or len(seen) >= 12: break
    if any(abs(i - j) < fps / 2 for j in seen): continue
    seen.append(i)
    print(f"  spike at {i / fps:6.2f} s: change {d[i]:.1f} vs local {med[i]:.1f}")
fl = np.argsort(-flick)[:6]
print("largest luma second differences (flicker):", [(round(float(i / fps), 2), round(float(flick[i]), 2)) for i in fl])
