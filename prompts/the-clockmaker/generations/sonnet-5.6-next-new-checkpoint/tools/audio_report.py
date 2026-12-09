"""Proof that the soundtrack is pleasant: spectrogram, loudness, band balance and checks.

usage: python audio_report.py [input.wav] (default ../work/audio.wav)
"""
import json
import os
import subprocess
import sys
import wave

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "audio_report")
os.makedirs(OUT, exist_ok=True)
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "work", "audio.wav")

if src.lower().endswith(".wav"):
    with wave.open(src) as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float64).reshape(-1, 2) / 32768.0
else:
    sr = 48000
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-f", "f32le", "-ac", "2", "-ar", "48000", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype="<f4").astype(np.float64).reshape(-1, 2)

N = len(x)
mono = x.mean(axis=1)
dur = N / sr
report = {"file": os.path.basename(src), "duration_s": dur, "sample_rate": sr}

# ---------------------------------------------------------------- ffmpeg's own meters
for name, filt in (("ebur128", "ebur128=peak=true"), ("astats", "astats")):
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", src, "-af", filt, "-f", "null", "-"], capture_output=True, text=True)
    lines = p.stderr.splitlines()
    if name == "ebur128":
        i = max(j for j, line in enumerate(lines) if "Summary:" in line)
        text = "\n".join(lines[i:])
        for line in lines[i:]:
            t = line.strip()
            if t.startswith("I:"):
                report["integrated_lufs"] = float(t.split()[1])
            if t.startswith("Peak:"):
                report["true_peak_dbtp"] = float(t.split()[1])
            if t.startswith("LRA:"):
                report["loudness_range_lu"] = float(t.split()[1])
    else:
        text = "\n".join(line.split("] ", 1)[-1] for line in lines if "astats" in line)
    with open(os.path.join(OUT, name + ".txt"), "w") as f:
        f.write(text + "\n")


# ---------------------------------------------------------------- K weighted loudness over time (circular)
def biquad(sig, b, a):
    # zero state filtering with a pre-roll taken from the end of the loop
    pre = sig[-sr:]
    s = np.concatenate([pre, sig])
    S = np.fft.rfft(s, 2 * len(s))
    w = np.exp(-1j * np.pi * np.arange(len(S)) / (len(S) - 1))
    H = (b[0] + b[1] * w + b[2] * w * w) / (1 + a[0] * w + a[1] * w * w)
    return np.fft.irfft(S * H)[len(pre):len(s)]


def kweight(sig):
    s = biquad(sig, (1.53512485958697, -2.69169618940638, 1.19839281085285), (-1.69065929318241, 0.73248077421585))
    return biquad(s, (1.0, -2.0, 1.0), (-1.99004745483398, 0.99007225036621))


k = np.stack([kweight(x[:, 0]), kweight(x[:, 1])], axis=1)
power = (k ** 2).sum(axis=1)
cum = np.concatenate([[0], np.cumsum(np.concatenate([power, power, power]))])


def windowed(win):
    t = np.arange(0, dur, 0.1)
    out = []
    for c in t:
        a = N + int((c - win / 2) * sr)
        b = a + int(win * sr)
        out.append(-0.691 + 10 * np.log10((cum[b] - cum[a]) / (b - a) + 1e-12))
    return t, np.array(out)


t, momentary = windowed(0.4)
_, short = windowed(3.0)
jump_s = max(abs(short[(i + 5) % len(short)] - short[i]) for i in range(len(short)))
rise_m = max(momentary[(i + 4) % len(momentary)] - momentary[i] for i in range(len(momentary)))
rise_at = max(range(len(momentary)), key=lambda i: momentary[(i + 4) % len(momentary)] - momentary[i]) * 0.1
report["short_term_max_change_per_0.5s_db"] = round(float(jump_s), 2)
report["momentary_max_rise_per_0.4s_db"] = round(float(rise_m), 2)
report["momentary_max_rise_at_s"] = round(float(rise_at + 0.4), 1)
report["short_term_range_lufs"] = [round(float(short.min()), 1), round(float(short.max()), 1)]

fig, ax = plt.subplots(figsize=(14, 4.2), dpi=110)
ax.plot(t, momentary, lw=0.8, color="#c9a050", label="momentary (400 ms)")
ax.plot(t, short, lw=2.0, color="#20446a", label="short term (3 s)")
ax.axhline(-14, color="#999", lw=0.8, ls="--", label="-14 LUFS")
for x0, name in ((0, "watch"), (5, "tower"), (11, "town"), (18, "planet"), (25, "orrery"), (33, "twist")):
    ax.axvline(x0, color="#bbb", lw=0.6)
    ax.text(x0 + 0.2, -28.5, name, fontsize=9, color="#555")
ax.set_ylim(-30, -6)
ax.set_xlim(0, dur)
ax.set_xlabel("seconds")
ax.set_ylabel("LUFS")
ax.set_title("Loudness over the film (the loop is measured circularly)")
ax.legend(loc="upper right", fontsize=8)
fig.tight_layout()
fig.savefig(os.path.join(OUT, "loudness.png"))
plt.close(fig)

# ---------------------------------------------------------------- spectrogram
W, H = 4096, 480
win = np.hanning(W)
pad = np.concatenate([mono[-W // 2:], mono, mono[:W // 2]])
frames = (len(pad) - W) // H + 1
S = np.empty((frames, W // 2 + 1))
for i in range(frames):
    S[i] = np.abs(np.fft.rfft(pad[i * H:i * H + W] * win))
db = 20 * np.log10(S / (win.sum() / 2) + 1e-9)
freqs = np.fft.rfftfreq(W, 1 / sr)
times = np.arange(frames) * H / sr

fig, axes = plt.subplots(2, 1, figsize=(15, 10), dpi=110)
axes[0].imshow(db.T, origin="lower", aspect="auto", extent=[0, dur, 0, sr / 2], vmin=-100, vmax=-20, cmap="magma")
axes[0].set_title("Spectrogram, linear frequency (0 to 24 kHz)")
axes[0].set_ylabel("Hz")
axes[0].axhline(12000, color="#6cf", lw=0.6, ls=":")
logf = np.geomspace(30, 16000, 420)
img = np.empty((frames, len(logf)))
for i in range(frames):
    img[i] = np.interp(logf, freqs, db[i])
axes[1].imshow(img.T, origin="lower", aspect="auto", extent=[0, dur, 0, len(logf)], vmin=-95, vmax=-15, cmap="magma")
ticks = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
axes[1].set_yticks([np.interp(np.log(f), np.log(logf), np.arange(len(logf))) for f in ticks], [str(int(f)) for f in ticks])
axes[1].set_title("Spectrogram, logarithmic frequency")
axes[1].set_xlabel("seconds")
axes[1].set_ylabel("Hz")
fig.tight_layout()
fig.savefig(os.path.join(OUT, "spectrogram.png"))
plt.close(fig)

# ---------------------------------------------------------------- octave band balance against pink
centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
spec = np.abs(np.fft.rfft(x[:, 0])) ** 2 + np.abs(np.fft.rfft(x[:, 1])) ** 2
f_all = np.fft.rfftfreq(N, 1 / sr)
total = spec.sum()
bands = []
for c in centres:
    sel = (f_all >= c / np.sqrt(2)) & (f_all < c * np.sqrt(2))
    bands.append(10 * np.log10(spec[sel].sum() / total + 1e-15))
bands = np.array(bands)
ref = bands[2:5].mean()
rel = bands - ref
report["octave_bands_db_re_250_1k"] = {str(c): round(float(v), 1) for c, v in zip(centres, rel)}
report["energy_below_60hz_pct"] = round(float(spec[f_all < 60].sum() / total * 100), 2)
report["energy_above_12khz_pct"] = round(float(spec[f_all > 12000].sum() / total * 100), 4)
fig, ax = plt.subplots(figsize=(10, 4.5), dpi=110)
ax.bar([str(c) for c in centres], rel, color="#20446a")
ax.axhline(0, color="#c9a050", lw=1.5, label="pink noise (equal energy per octave)")
ax.set_ylabel("dB relative to the 250 Hz - 1 kHz mean")
ax.set_xlabel("octave band centre, Hz")
ax.set_title("Octave band energy against the pink slope")
ax.legend()
fig.tight_layout()
fig.savefig(os.path.join(OUT, "octave_bands.png"))
plt.close(fig)

# ---------------------------------------------------------------- steady high tones (> 2 kHz for > 0.5 s)
hi = np.where(freqs > 2000)[0]
level = db[:, hi]
runs = np.zeros(len(hi))
longest, where = 0.0, None
for i in range(frames):
    row = level[i]
    local = np.array([np.median(row[max(0, j - 20):j + 21]) for j in range(0, len(row), 4)])
    local = np.repeat(local, 4)[:len(row)]
    peak = (row > -36) & (row > local + 15)
    spread = peak | np.roll(peak, 1) | np.roll(peak, -1)
    runs = np.where(spread, runs + H / sr, 0)
    m = runs.max()
    if m > longest:
        longest, where = float(m), (float(times[i]), float(freqs[hi[int(runs.argmax())]]))
# a run seen through a 4096 sample window is longer than the sound that made it
report["longest_tone_above_2khz_over_-36dBFS_s"] = round(max(0.0, longest - W / sr), 3)
report["longest_tone_where_(s,Hz)"] = [round(where[0], 2), round(where[1])] if where else None

# ---------------------------------------------------------------- clicks, seam, stereo
d2 = np.abs(np.diff(mono, 2))
blk = 480
ratios = []
for i in range(0, len(d2) - blk, blk):
    local = np.sqrt(np.mean(d2[max(0, i - 4 * blk):i + 5 * blk] ** 2)) + 1e-9
    ratios.append(d2[i:i + blk].max() / local)
report["largest_second_difference_over_local_rms"] = round(float(max(ratios)), 1)
seam = np.abs(x[0] - x[-1]).max()
step = np.percentile(np.abs(np.diff(x, axis=0)), 99.9)
report["loop_seam_step"] = round(float(seam), 5)
report["ordinary_step_99.9pct"] = round(float(step), 5)
L, R = x[:, 0], x[:, 1]
report["stereo_correlation"] = round(float(np.dot(L, R) / np.sqrt(np.dot(L, L) * np.dot(R, R))), 3)
report["mono_sum_level_change_db"] = round(float(10 * np.log10(np.mean(mono ** 2) / np.mean((L ** 2 + R ** 2) / 2))), 2)
report["dc_offset"] = [float(f"{L.mean():.2e}"), float(f"{R.mean():.2e}")]
report["samples_at_full_scale"] = int((np.abs(x) >= 0.999).sum())

with open(os.path.join(OUT, "checks.json"), "w") as f:
    json.dump(report, f, indent=2)
print(json.dumps(report, indent=1))
