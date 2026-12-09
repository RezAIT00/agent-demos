"""Hook measurements from the finished film: hue bins and brightness every 6th frame,
mean luminance of every frame, flash check and phone-size stills.  usage: python hook.py <mp4> <outdir>"""
import json
import pathlib
import subprocess
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

mp4 = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
W, H = 540, 675

proc = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-threads", "4", "-i", str(mp4), "-vf",
     f"scale={W}:{H}:flags=area:in_color_matrix=bt709:in_range=tv", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"],
    stdout=subprocess.PIPE)

samples, luma, f = [], [], 0
size = W * H * 3
while True:
    buf = proc.stdout.read(size)
    if len(buf) < size:
        break
    rgb = np.frombuffer(buf, np.uint8).reshape(H, W, 3).astype(np.float32) / 255.0
    luma.append(float((rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)).mean()))
    if f % 6 == 0:
        mx = rgb.max(axis=2)
        mn = rgb.min(axis=2)
        d = mx - mn
        s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        dd = np.maximum(d, 1e-6)
        h = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4)) * 60.0
        sel = (s >= 0.35) & (mx >= 0.25)
        hist = np.histogram(h[sel], bins=12, range=(0, 360))[0] / (W * H)
        samples.append({"frame": f, "t": round(f / 60, 3), "hue_bins": int((hist >= 0.03).sum()),
                        "bin_share": [round(float(v), 4) for v in hist], "mean_V": round(float(mx.mean()), 4)})
    f += 1
proc.wait()

first = [s for s in samples if s["t"] <= 5.0]
rest = [s for s in samples if s["t"] > 5.0]
low = lambda rows, key: min(rows, key=lambda s: s[key])

# flashes: a pair of opposing luminance swings of 10 % of full scale or more, counted per second
lum = np.array(luma)
swings, direction, ref = [], 0, lum[0]
for i, v in enumerate(lum):
    if v - ref >= 0.1 and direction <= 0:
        swings.append(i); direction = 1; ref = v
    elif ref - v >= 0.1 and direction >= 0:
        swings.append(i); direction = -1; ref = v
    elif (direction >= 0 and v > ref) or (direction <= 0 and v < ref):
        ref = v
worst = 0
for i in swings:
    worst = max(worst, sum(1 for j in swings if i <= j < i + 60) // 2)

result = {
    "video": str(mp4), "frames": len(luma), "sampled_every": 6,
    "rule": "30-degree hue bins holding >= 3 % of all pixels among pixels with S >= 0.35 and V >= 0.25",
    "first_5s": {"min_hue_bins": low(first, "hue_bins")["hue_bins"], "at_s": low(first, "hue_bins")["t"],
                 "min_mean_V": low(first, "mean_V")["mean_V"], "V_at_s": low(first, "mean_V")["t"], "need": {"hue_bins": 5, "mean_V": 0.32}},
    "after_5s": {"min_hue_bins": low(rest, "hue_bins")["hue_bins"], "at_s": low(rest, "hue_bins")["t"],
                 "min_mean_V": low(rest, "mean_V")["mean_V"], "V_at_s": low(rest, "mean_V")["t"], "need": {"hue_bins": 3, "mean_V": 0.28}},
    "overall": {"min_hue_bins": low(samples, "hue_bins")["hue_bins"], "min_mean_V": low(samples, "mean_V")["mean_V"]},
    "luminance": {"min": round(float(lum.min()), 4), "max": round(float(lum.max()), 4),
                  "max_frame_to_frame_change": round(float(np.abs(np.diff(lum)).max()), 4), "max_flashes_in_any_second": int(worst)},
    "samples": samples,
}
(out / "colour.json").write_text(json.dumps(result, indent=1), encoding="utf-8")

t = [s["t"] for s in samples]
fig, (a1, a2) = plt.subplots(2, 1, figsize=(12, 6.4), dpi=130, sharex=True)
a1.step(t, [s["hue_bins"] for s in samples], where="mid", color="#7b2cbf")
a1.plot([0, 5], [5, 5], color="#d1495b", ls="--")
a1.plot([5, 40], [3, 3], color="#d1495b", ls="--", label="required")
a1.set_ylabel("hue bins >= 3 %")
a1.set_ylim(0, 12)
a1.legend(loc="upper right")
a1.grid(alpha=0.25)
a2.plot(t, [s["mean_V"] for s in samples], color="#e09f3e")
a2.plot([0, 5], [0.32, 0.32], color="#d1495b", ls="--")
a2.plot([5, 40], [0.28, 0.28], color="#d1495b", ls="--")
a2.set_ylabel("mean V")
a2.set_ylim(0, 1)
a2.set_xlabel("time, s")
a2.grid(alpha=0.25)
fig.suptitle("Colour and brightness of the film, every 6th frame")
fig.tight_layout()
fig.savefig(out / "colour.png")
plt.close(fig)

plt.figure(figsize=(12, 3.6), dpi=130)
plt.plot(np.arange(len(lum)) / 60, lum, color="#264653", lw=1)
plt.ylim(0, 1)
plt.xlim(0, 40)
plt.xlabel("time, s")
plt.ylabel("mean luminance")
plt.title(f"Mean luminance, every frame   flashes in the worst second: {worst}")
plt.grid(alpha=0.25)
plt.tight_layout()
plt.savefig(out / "luma.png")
plt.close()

for sec, name in ((0, "phone_0s.png"), (2, "phone_2s.png")):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(sec), "-i", str(mp4), "-frames:v", "1", "-vf",
                    "scale=432:540:flags=lanczos:in_color_matrix=bt709:in_range=tv,format=rgb24", str(out / name)], check=True)

print(json.dumps({k: result[k] for k in ("first_5s", "after_5s", "overall", "luminance", "frames")}))
