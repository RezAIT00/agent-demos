"""Frame-to-frame differences over the whole film (decode only): finds pops, flashes and flicker.
   python tools/temporal.py [video.mp4]   (default: the 15 chunk files)"""
import os, subprocess, sys, json
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 270, 338
srcs = [sys.argv[1]] if len(sys.argv) > 1 else [os.path.join(ROOT, "work", "capture", "seg_%02d.mp4" % k) for k in range(15)]
prev = None
d, lum = [], []
for src in srcs:
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-threads", "4", "-i", src, "-vf", "scale=%d:%d:flags=area,format=gray" % (W, H), "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H)
        if len(b) < W * H: break
        a = np.frombuffer(b, np.uint8).astype(np.float32)
        lum.append(a.mean())
        if prev is not None: d.append(np.abs(a - prev).mean())
        prev = a
    p.wait()
d = np.array(d); lum = np.array(lum)
# a pop is a frame difference far above the local trend (median of the 8 neighbours), a flicker is a sign-alternating luminance
loc = np.array([np.median(np.concatenate([d[max(0, i - 4):i], d[i + 1:i + 5]])) for i in range(len(d))])
ratio = d / np.maximum(loc, 0.05)
spikes = [(int(i + 1), float(d[i]), float(loc[i]), float(ratio[i])) for i in np.argsort(-ratio)[:25]]
dl = np.diff(lum)
alt = [(int(i + 1), float(dl[i]), float(dl[i + 1])) for i in range(len(dl) - 1) if dl[i] * dl[i + 1] < 0 and min(abs(dl[i]), abs(dl[i + 1])) > 0.6]
out = {"frames": len(lum), "mean_diff": float(d.mean()), "max_diff": float(d.max()), "max_diff_frame": int(d.argmax() + 1),
       "top_spikes_vs_neighbours (frame, diff, local, ratio)": spikes, "alternating_luminance_flicker_candidates": alt[:30]}
json.dump(out, open(os.path.join(ROOT, "work", "temporal.json"), "w"), indent=1)
print(json.dumps(out, indent=1)[:3500])
