"""Hook, colour, luminance and loop analysis of the finished video.

    python tools/analyze.py [video.mp4]        (default: the-clockmaker.mp4)

Writes hook/colour.json, hook/colour.png, hook/luma.png, hook/phone_0s.png, hook/phone_2s.png, hook/loop.json.
Frames are decoded with ffmpeg (decode only), limited-range BT.709 to full-range RGB.
"""
import json, subprocess, sys, os
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIDEO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "the-clockmaker.mp4")
OUT = os.path.join(ROOT, "hook")
os.makedirs(OUT, exist_ok=True)
W, H, FPS = 1080, 1350, 60
CONV = "scale=in_range=tv:in_color_matrix=bt709:out_range=pc,format=rgb24"


def probe_frames():
    r = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
                        "stream=nb_read_frames", "-of", "csv=p=0", VIDEO], capture_output=True, text=True)
    return int(r.stdout.strip())


def frames(vf, w, h, threads=4):
    cmd = ["ffmpeg", "-v", "error", "-threads", str(threads), "-i", VIDEO, "-fps_mode", "passthrough", "-vf", vf + "," + CONV, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    n = w * h * 3
    while True:
        buf = p.stdout.read(n)
        if len(buf) < n:
            break
        yield np.frombuffer(buf, np.uint8).reshape(h, w, 3)
    p.wait()


def rgb_to_hsv(a):
    f = a.astype(np.float32) / 255.0
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    mx = f.max(-1)
    mn = f.min(-1)
    d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-9), 0)
    h = np.zeros_like(mx)
    m = d > 1e-9
    rc = np.where(m, (mx - r) / np.maximum(d, 1e-9), 0)
    gc = np.where(m, (mx - g) / np.maximum(d, 1e-9), 0)
    bc = np.where(m, (mx - b) / np.maximum(d, 1e-9), 0)
    h = np.where(mx == r, bc - gc, np.where(mx == g, 2.0 + rc - bc, 4.0 + gc - rc))
    h = (h / 6.0) % 1.0
    return h * 360.0, s, mx


n_frames = probe_frames()
print("frames", n_frames)

# ---------------------------------------------------------------- colour: every 6th frame, full resolution
rows = []
for i, fr in enumerate(frames("select='not(mod(n,6))'", W, H)):
    idx = i * 6
    hue, sat, val = rgb_to_hsv(fr)
    mask = (sat >= 0.35) & (val >= 0.25)
    total = hue.size
    bins = np.floor(hue / 30.0).astype(int) % 12
    frac = np.bincount(bins[mask], minlength=12) / total
    rows.append({"frame": idx, "t": idx / FPS, "bins": int((frac >= 0.03).sum()), "meanV": float(val.mean()),
                 "binFractions": [round(float(x), 5) for x in frac]})
    if i % 40 == 0:
        print("colour", idx, rows[-1]["bins"], round(rows[-1]["meanV"], 3), flush=True)

early = [r for r in rows if r["t"] < 5.0]
late = [r for r in rows if r["t"] >= 5.0]
summary = {
    "frames_analysed": len(rows),
    "first5s": {"min_bins": min(r["bins"] for r in early), "min_meanV": min(r["meanV"] for r in early),
                "requirement": ">=4 bins and mean V >= 0.30"},
    "after5s": {"min_bins": min(r["bins"] for r in late) if late else None, "min_meanV": min(r["meanV"] for r in late) if late else None,
                "requirement": ">=3 bins and mean V >= 0.13"},
    "overall": {"min_bins": min(r["bins"] for r in rows), "min_meanV": min(r["meanV"] for r in rows)},
}
summary["pass"] = bool(summary["first5s"]["min_bins"] >= 4 and summary["first5s"]["min_meanV"] >= 0.30 and
                       (not late or (summary["after5s"]["min_bins"] >= 3 and summary["after5s"]["min_meanV"] >= 0.13)))
worst_b = min(rows, key=lambda r: (r["bins"], r["meanV"]))
worst_v = min(rows, key=lambda r: r["meanV"])
summary["fewest_bins_at"] = {"frame": worst_b["frame"], "t": worst_b["t"], "bins": worst_b["bins"]}
summary["lowest_meanV_at"] = {"frame": worst_v["frame"], "t": worst_v["t"], "meanV": worst_v["meanV"]}
json.dump({"method": "every 6th frame, 30-degree hue bins with >=3% of pixels having S>=0.35 and V>=0.25; meanV is the mean HSV value of the frame",
           "summary": summary, "frames": rows}, open(os.path.join(OUT, "colour.json"), "w"), indent=1)

t = np.array([r["t"] for r in rows])
fig, ax = plt.subplots(2, 1, figsize=(11, 6), sharex=True)
ax[0].step(t, [r["bins"] for r in rows], where="post", color="#1f6fb4")
ax[0].hlines([4], 0, 5, color="#c0392b", ls="--", label="first 5 s: >= 4")
ax[0].hlines([3], 5, 40, color="#e08a1e", ls="--", label="after: >= 3")
ax[0].set_ylabel("hue bins (30 deg) with >= 3% pixels")
ax[0].set_ylim(0, 12.5)
ax[0].legend(loc="upper right")
ax[0].set_title("The Clockmaker: colour variety (every 6th frame)")
ax[1].plot(t, [r["meanV"] for r in rows], color="#2a8c4a")
ax[1].hlines([0.30], 0, 5, color="#c0392b", ls="--", label="first 5 s: >= 0.30")
ax[1].hlines([0.13], 5, 40, color="#e08a1e", ls="--", label="after: >= 0.13")
ax[1].set_ylabel("mean HSV value")
ax[1].set_xlabel("film time (s)")
ax[1].set_ylim(0, 0.7)
ax[1].legend(loc="upper right")
for a in ax:
    a.axvline(5, color="#888", lw=0.5)
    a.grid(alpha=0.25)
fig.tight_layout()
fig.savefig(os.path.join(OUT, "colour.png"), dpi=110)
plt.close(fig)
print("colour summary", json.dumps(summary))

# ---------------------------------------------------------------- luminance of every frame (reduced size)
LW, LH = 270, 338
lum = []
white = []
for fr in frames("scale=%d:%d:flags=area" % (LW, LH), LW, LH):
    f = fr.astype(np.float32) / 255.0
    # relative luminance of the (display) RGB, treating the values as gamma-encoded
    lin = np.where(f <= 0.04045, f / 12.92, ((f + 0.055) / 1.055) ** 2.4)
    y = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]
    lum.append(float(y.mean()))
    white.append(float((f.min(-1) > 0.92).mean()))
lum = np.array(lum)
white = np.array(white)
tt = np.arange(len(lum)) / FPS
# general flash test (WCAG / ITU): a flash is a pair of opposing changes of at least 10% of the maximum luminance
# (relative luminance change >= 0.1) with the darker frame under 0.80; count those inside any one second window.
d = np.diff(lum)
big = np.abs(d) >= 0.10
flash_per_second = []
for s in range(int(len(lum) / FPS)):
    seg = d[s * FPS:(s + 1) * FPS]
    sg = np.sign(seg[np.abs(seg) >= 0.10])
    flash_per_second.append(int(np.sum(sg[1:] * sg[:-1] < 0)) if len(sg) > 1 else 0)
luma = {"mean": float(lum.mean()), "min": float(lum.min()), "max": float(lum.max()),
        "max_frame_to_frame_change": float(np.abs(d).max()),
        "max_change_per_second_window": float(max(np.abs(lum[min(i + FPS, len(lum) - 1)] - lum[i]) for i in range(len(lum)))),
        "frames_with_change_ge_0.10": int(big.sum()),
        "max_opposing_flash_pairs_in_any_second": int(max(flash_per_second)),
        "max_fraction_of_pixels_near_white": float(white.max()),
        "full_frame_white_flash": bool(white.max() > 0.5)}
json.dump(luma, open(os.path.join(OUT, "luma.json"), "w"), indent=1)
fig, ax = plt.subplots(2, 1, figsize=(11, 5.5), sharex=True, gridspec_kw={"height_ratios": [3, 1]})
ax[0].plot(tt, lum, color="#333", lw=0.9)
ax[0].set_ylabel("mean relative luminance")
ax[0].set_title("The Clockmaker: mean luminance of every frame")
ax[0].grid(alpha=0.25)
ax[0].set_ylim(0, max(0.5, lum.max() * 1.15))
ax[1].plot(tt[1:], d, color="#b03a2e", lw=0.7)
ax[1].axhline(0.10, color="#999", ls="--", lw=0.6)
ax[1].axhline(-0.10, color="#999", ls="--", lw=0.6)
ax[1].set_ylabel("frame-to-frame change")
ax[1].set_xlabel("film time (s)")
ax[1].set_ylim(-0.12, 0.12)
ax[1].grid(alpha=0.25)
fig.tight_layout()
fig.savefig(os.path.join(OUT, "luma.png"), dpi=110)
plt.close(fig)
print("luma", json.dumps(luma))

# ---------------------------------------------------------------- phone previews of the hook and the 2 s frame
for name, n in (("phone_0s.png", 0), ("phone_2s.png", 120)):
    fr = next(frames("select=eq(n\\,%d)" % n, W, H))
    Image.fromarray(fr).resize((432, 540), Image.LANCZOS).save(os.path.join(OUT, name))

# ---------------------------------------------------------------- loop: last frame against frame 0
def grab(n):
    return next(frames("select=eq(n\\,%d)" % n, W, H)).astype(np.float32)

f0, f1, fl, fl1 = grab(0), grab(1), grab(n_frames - 1), grab(n_frames - 2)
mad = lambda a, b: float(np.abs(a - b).mean())
p99 = lambda a, b: float(np.percentile(np.abs(a - b).max(-1), 99))
loop = {"frames": n_frames,
        "last_vs_first_mean_abs_diff_of_255": mad(fl, f0), "last_vs_first_p99": p99(fl, f0),
        "ordinary_adjacent_pair_first_two_frames": mad(f0, f1),
        "ordinary_adjacent_pair_last_two_frames": mad(fl1, fl),
        "note": "the last frame is one frame (1/60 s) before frame 0 in the same loop, so last-vs-first should equal an ordinary adjacent-frame difference"}
json.dump(loop, open(os.path.join(OUT, "loop.json"), "w"), indent=1)
print("loop", json.dumps(loop))
