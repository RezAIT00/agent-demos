"""The hook, measured on the finished video.

Every 6th frame is converted to HSV. A 30-degree hue bin "holds" colour when at least 3 % of all
pixels fall in it with saturation >= 0.35 and value >= 0.25. Required: 0-5 s at least 5 bins and
mean value >= 0.35; afterwards at least 4 bins and mean value >= 0.30.

    python tools/hook.py [spectrum-slices.mp4]   -> hook/colour.json, colour.png, luma.png, phone_*.png
"""
import json, subprocess, sys, pathlib
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "hook"
OUT.mkdir(exist_ok=True)
video = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "spectrum-slices.mp4")
W, H = 270, 338        # quarter size keeps the area fractions and reads fast

# a .txt argument is a concat list of segments, read directly
source = (["-f", "concat", "-safe", "0"] if video.suffix == ".txt" else []) + ["-i", str(video)]
cmd = ["ffmpeg", "-v", "error", "-threads", "4", *source,
       "-vf", f"scale={W}:{H}:flags=area:in_color_matrix=bt709:in_range=tv,format=rgb24",
       "-f", "rawvideo", "-"]
proc = subprocess.Popen(cmd, stdout=subprocess.PIPE)
size = W * H * 3
LINEAR = np.array([v / 255 / 12.92 if v / 255 <= 0.04045 else ((v / 255 + 0.055) / 1.055) ** 2.4 for v in range(256)], np.float32)
rows, luma, cells, full = [], [], [], []
index = 0
prev = None
while True:
    raw = proc.stdout.read(size)
    if len(raw) < size:
        break
    a = np.frombuffer(raw, np.uint8).reshape(H, W, 3).astype(np.float32) / 255
    y = a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722
    # flashing check on every frame: overall luma, and relative (linear-light) luminance on a 6 x 8 grid
    lin = LINEAR[np.frombuffer(raw, np.uint8).reshape(H, W, 3)]
    ly = lin[..., 0] * 0.2126 + lin[..., 1] * 0.7152 + lin[..., 2] * 0.0722
    cells.append(ly[:336, :264].reshape(8, 42, 6, 44).mean(axis=(1, 3)))
    full.append(float(ly.mean()))
    luma.append(float(y.mean()))
    if index % 6 == 0:
        mx, mn = a.max(-1), a.min(-1)
        d = mx - mn
        s = np.where(mx > 0, d / np.maximum(mx, 1e-9), 0)
        dd = np.maximum(d, 1e-9)
        r, g, b = a[..., 0], a[..., 1], a[..., 2]
        h = np.where(mx == r, ((g - b) / dd) % 6, np.where(mx == g, (b - r) / dd + 2, (r - g) / dd + 4)) * 60
        m = (s >= 0.35) & (mx >= 0.25)
        bins = np.bincount((h[m] // 30).astype(int) % 12, minlength=12) / (W * H)
        rows.append({"frame": index, "t": round(index / 60, 3), "bins": int((bins >= 0.03).sum()),
                     "meanV": round(float(mx.mean()), 4), "share": [round(float(v), 4) for v in bins]})
    index += 1
proc.wait()

first = [r for r in rows if r["t"] < 5.0]
later = [r for r in rows if r["t"] >= 5.0]
failures = [r for r in first if r["bins"] < 5 or r["meanV"] < 0.35] + [r for r in later if r["bins"] < 4 or r["meanV"] < 0.30]
seconds = []
for sec in range(int(np.ceil(index / 60))):
    part = [r for r in rows if sec <= r["t"] < sec + 1]
    if part:
        seconds.append({"second": sec, "min_bins": min(r["bins"] for r in part), "min_meanV": min(r["meanV"] for r in part)})
summary = {
    "video": video.name, "frames": index, "sampled_every": 6,
    "rule": "bin = 30 degrees of hue with >= 3 % of pixels at S >= 0.35 and V >= 0.25",
    "first_5s": {"fewest_bins": min(r["bins"] for r in first), "lowest_meanV": min(r["meanV"] for r in first), "required": {"bins": 5, "meanV": 0.35}},
    "whole_film": {"fewest_bins": min(r["bins"] for r in rows), "lowest_meanV": min(r["meanV"] for r in rows)},
    "after_5s": {"fewest_bins": min(r["bins"] for r in later), "lowest_meanV": min(r["meanV"] for r in later), "required": {"bins": 4, "meanV": 0.30}},
    "failing_samples": len(failures), "passes": not failures,
}

# Flashes, after WCAG 2.3.1: a swing of 0.1 or more in relative luminance whose darker state is below
# 0.8; one flash is a pair of opposing swings. The limit is three flashes in any one second. It is
# checked for the whole frame and, since only large areas matter, cell by cell on the 6 x 8 grid.
def swings(x):
    direction, ref, marks = 0, x[0], []
    for i, v in enumerate(x):
        if direction >= 0 and v < ref - 0.1 and v < 0.8:
            direction, ref = -1, v
            marks.append(i)
        elif direction <= 0 and v > ref + 0.1 and ref < 0.8:
            direction, ref = 1, v
            marks.append(i)
        else:
            ref = max(ref, v) if direction > 0 else min(ref, v) if direction < 0 else ref
    return marks
cells = np.stack(cells)
grid = [swings(list(cells[:, j, i])) for j in range(8) for i in range(6)]
over, over_at = 0, 0.0
for s0 in range(0, max(1, len(luma) - 59)):
    n = sum(1 for mk in grid if sum(1 for m in mk if s0 <= m < s0 + 60) > 6)
    if n > over:
        over, over_at = n, s0 / 60
whole_marks = swings(full)
whole = max(sum(1 for m in whole_marks if s0 <= m < s0 + 60) for s0 in range(0, max(1, len(luma) - 59))) / 2
summary["flash_check"] = {"max_full_frame_flashes_per_second": whole,
                          "largest_area_over_3_flashes_per_second": f"{over} of 48 cells ({over / 48:.0%} of the frame)",
                          "at_second": round(over_at, 2), "brightest_mean_luma": round(max(luma), 3),
                          "limit": "no large area flashing more than 3 times per second"}
(OUT / "colour.json").write_text(json.dumps({"summary": summary, "per_second": seconds, "samples": rows}, indent=1), encoding="utf-8")

t = np.array([r["t"] for r in rows])
fig, (a1, a2, a3) = plt.subplots(3, 1, figsize=(14, 8), dpi=120, sharex=True, gridspec_kw={"height_ratios": [2, 2, 3]})
a1.step(t, [r["bins"] for r in rows], where="post", color="#6a4ad8", lw=1.8)
a1.step([0, 5, 40], [5, 4, 4], where="post", color="k", ls="--", lw=0.9, label="required")
a1.set_ylabel("hue bins held"); a1.set_ylim(0, 12); a1.legend(loc="upper right", fontsize=8)
a2.plot(t, [r["meanV"] for r in rows], color="#d8641e", lw=1.8)
a2.step([0, 5, 40], [0.35, 0.30, 0.30], where="post", color="k", ls="--", lw=0.9)
a2.set_ylabel("mean value (V)"); a2.set_ylim(0, 1)
share = np.array([r["share"] for r in rows]).T
cols = [matplotlib.colors.hsv_to_rgb(((k * 30 + 15) / 360, 0.85, 0.92)) for k in range(12)]
a3.stackplot(t, share * 100, colors=cols, labels=[f"{k * 30}°" for k in range(12)])
a3.set_ylabel("saturated pixels by hue (%)"); a3.set_xlabel("seconds"); a3.set_xlim(0, 40)
a3.legend(loc="upper right", ncol=6, fontsize=7)
fig.tight_layout(); fig.savefig(OUT / "colour.png"); plt.close(fig)

fig, (a1, a2) = plt.subplots(2, 1, figsize=(14, 5.4), dpi=120, sharex=True)
tf = np.arange(len(luma)) / 60
a1.plot(tf, luma, color="k", lw=1.2); a1.set_ylim(0, 1); a1.set_ylabel("mean luma of frame")
a2.plot(tf[1:], np.abs(np.diff(luma)), color="#b02020", lw=0.9); a2.set_ylabel("change per frame"); a2.set_xlabel("seconds"); a2.set_xlim(0, 40)
a1.set_title(f"worst second: {whole:.1f} full-frame flashes (limit 3); largest area above the limit: {over} of 48 cells, at {over_at:.1f} s")
fig.tight_layout(); fig.savefig(OUT / "luma.png"); plt.close(fig)

for sec in (0, 2):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(sec), *source, "-frames:v", "1",
                    "-vf", "scale=432:540:flags=lanczos:in_color_matrix=bt709:in_range=tv,format=rgb24", str(OUT / f"phone_{sec}s.png")], check=True)
print(json.dumps(summary, indent=1))
bad = sorted({int(r["t"]) for r in failures})
if bad:
    print("seconds that fail:", bad)
    for r in failures[:60]:
        print(f'  t={r["t"]:6.2f} bins={r["bins"]} V={r["meanV"]:.2f}', {k * 30: round(v * 100, 1) for k, v in enumerate(r["share"]) if v >= 0.015})
