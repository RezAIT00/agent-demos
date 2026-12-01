"""Objective checks on the soundtrack: onset timing against the picture, clipping, and an annotated spectrogram."""
import os, sys, json, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import numpy as np
from PIL import Image, ImageDraw, ImageFont

with wave.open(os.path.join(AUDIO, "crash_mix.wav"), "rb") as w:
    sr, n, ch = w.getframerate(), w.getnframes(), w.getnchannels()
    x = np.frombuffer(w.readframes(n), np.int16).reshape(-1, ch).astype(np.float32) / 32768.0
mono = x.mean(1)
print("wav: %d Hz, %d ch, %.3f s" % (sr, ch, n / sr))
print("samples at or above -0.1 dBFS: %d   max |sample| = %.4f (%.2f dBFS)" % (int((np.abs(x) > 0.9886).sum()), float(np.abs(x).max()), 20 * np.log10(np.abs(x).max())))

hop = int(sr * 0.002)
env = np.sqrt(np.convolve(mono ** 2, np.ones(hop * 2) / (hop * 2), mode="same"))


def onset(t0, span=0.25):
    """Time of the steepest level jump near t0 (15 ms before/after comparison)."""
    a, b = int((t0 - span) * sr), int((t0 + span) * sr)
    k = int(sr * 0.015)
    idx = np.arange(a, b, hop)
    jump = [20 * np.log10((env[i:i + k].mean() + 1e-5) / (env[i - k:i].mean() + 1e-5)) for i in idx]
    j = int(np.argmax(jump))
    return idx[j] / sr, float(jump[j])


for label, t in (("sedan impact", V_SEDAN_HIT), ("truck impact", V_TRUCK_HIT)):
    ot, db = onset(t)
    print("%-14s picture %.3f s   audio onset %.3f s   offset %+.0f ms (%.1f frames at 60 fps)   jump +%.1f dB" % (label, t, ot, (ot - t) * 1000, (ot - t) * 60, db))

for label, a, b in (("idle", 0.3, 2.9), ("sedan run", 3.5, 9.8), ("sedan impact+slowmo", 10.0, 16.0), ("settle 1", 16.0, 17.0), ("truck run", 17.2, 22.8),
                    ("truck impact+slowmo", 23.0, 29.0), ("final settle/orbit", 29.0, 33.4)):
    seg = mono[int(a * sr):int(b * sr)]
    print("%-22s RMS %.1f dBFS   peak %.1f dBFS" % (label, 20 * np.log10(np.sqrt(np.mean(seg ** 2)) + 1e-9), 20 * np.log10(np.abs(seg).max() + 1e-9)))

# engine pitch follows the speed readout: dominant low frequency vs the synthesised firing rate
ev = json.load(open(os.path.join(AUDIO, "events.json")))
print("engine rpm at 1 s steps (sedan, truck):", [(r[0], r[1], r[2]) for r in ev["engine_rpm_samples"] if abs(r[0] - round(r[0])) < 1e-6][:24:2])
print("collision sounds timed from the physics bake:", len(ev["collisions"]))

# ---------------------------------------------------------------- annotated spectrogram
spec = Image.open(os.path.join(AUDIO, "spectrogram.png")).convert("RGB")
W_, H_ = spec.size
# ffmpeg's legend leaves a fixed margin around the plot
px = np.asarray(spec).astype(int).sum(2)
cols = np.nonzero((px > 60).mean(0) > 0.6)[0]
rows = np.nonzero((px > 60).mean(1) > 0.6)[0]
x0, x1 = cols.min(), cols.max()
for c in range(x0, W_):
    if (px[:, c] > 60).mean() < 0.5:
        x1 = c - 1
        break
y0, y1 = rows.min(), rows.max()
canvas = Image.new("RGB", (W_, H_ + 64), (0, 0, 0))
canvas.paste(spec, (0, 64))
d = ImageDraw.Draw(canvas)
f = ImageFont.load_default(size=15)
marks = [(0.0, "idle + revs"), (3.0, "sedan launch"), (10.0, "SEDAN HIT"), (11.0, "slow-mo orbit"), (16.0, "settle"), (17.0, "truck run"),
         (23.0, "TRUCK HIT"), (24.0, "slow-mo orbit"), (25.25, "turbo beat"), (29.0, "debris settles"), (31.5, "final orbit")]
for i, (t, label) in enumerate(marks):
    xx = x0 + (x1 - x0) * t / VIDEO_LEN
    ly = 6 + (i % 3) * 19
    d.line([(xx, ly + 16), (xx, 64 + y0)], fill=(90, 220, 255), width=1)
    for yy in range(64 + y0, 64 + y1, 9):
        d.line([(xx, yy), (xx, yy + 3)], fill=(90, 220, 255), width=1)
    d.text((xx + 3, ly), "%.2gs %s" % (t, label) if t != 25.25 else "25.25s turbo beat", font=f, fill=(150, 235, 255))
canvas.save(os.path.join(AUDIO, "spectrogram_marked.png"))
print(os.path.join(AUDIO, "spectrogram_marked.png"))
