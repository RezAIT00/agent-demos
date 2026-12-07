"""Measure the soundtrack and write audio_report/: spectrogram, loudness plot, octave bands,
ffmpeg ebur128 and astats logs, and a summary with automatic checks.

    python tools/audio_report.py <soundtrack.wav> [outdir=audio_report]
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt

wav = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2] if len(sys.argv) > 2 else "audio_report").resolve()
out.mkdir(parents=True, exist_ok=True)
SR = 48000


def ff(*args):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-threads", "8", *args], capture_output=True, text=True, encoding="utf-8", errors="replace")


raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True).stdout
x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
mono = x.mean(axis=1)

# ---- ffmpeg ebur128 and astats
r = ff("-i", str(wav), "-af", "ebur128=peak=true:metadata=1,ametadata=mode=print:file=short.txt", "-f", "null", "-")
(out / "ebur128.txt").write_text(r.stderr[r.stderr.rfind("Summary:") - 40:], encoding="utf-8")
summary = r.stderr[r.stderr.rfind("Summary:"):]
integrated = float(re.search(r"I:\s+(-?[\d.]+) LUFS", summary).group(1))
lra = float(re.search(r"LRA:\s+([\d.]+) LU", summary).group(1))
true_peak = float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", summary).group(1))
short_path = Path("short.txt")
t, S, M = [], [], []
cur = None
for line in short_path.read_text().splitlines():
    if line.startswith("frame:"):
        cur = float(line.split("pts_time:")[1])
    elif line.startswith("lavfi.r128.S="):
        t.append(cur)
        S.append(float(line.split("=")[1]))
    elif line.startswith("lavfi.r128.M="):
        M.append(float(line.split("=")[1]))
short_path.unlink()
t, S, M = np.array(t), np.array(S), np.array(M[: len(t)])
a = ff("-i", str(wav), "-af", "astats=metadata=0:measure_perchannel=DC_offset+Peak_level+RMS_level+Flat_factor+Peak_count+Max_difference:measure_overall=DC_offset+Peak_level+RMS_level+Flat_factor+Peak_count+Max_difference", "-f", "null", "-")
stats = "\n".join(l.split("] ", 1)[-1] for l in a.stderr.splitlines() if "Parsed_astats" in l)
(out / "astats.txt").write_text(stats, encoding="utf-8")

# ---- spectrogram
n, hop = 4096, 480
win = np.hanning(n)
frames = np.lib.stride_tricks.sliding_window_view(np.pad(mono, (n // 2, n // 2)), n)[::hop]
spec = 20 * np.log10(np.abs(np.fft.rfft(frames * win, axis=1)).T / (n / 4) + 1e-9)
freqs = np.fft.rfftfreq(n, 1 / SR)
fig, ax = plt.subplots(figsize=(18, 8), dpi=100)
flog = np.geomspace(25, 20000, 600)
img = np.stack([np.interp(flog, freqs, spec[:, i]) for i in range(spec.shape[1])], axis=1)
ax.pcolormesh(np.arange(img.shape[1]) * hop / SR, flog, img, vmin=-100, vmax=-18, cmap="magma", shading="auto")
ax.set_yscale("log")
ax.set_ylim(25, 20000)
ax.set_yticks([31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000])
ax.set_yticklabels(["31", "63", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"])
ax.axhline(2000, color="w", lw=0.4, alpha=0.4)
for k in range(19):
    ax.axvline(k * 10 / 3, color="w", lw=0.3, alpha=0.18)
ax.set_xlabel("seconds (grid: bars at 72 bpm)")
ax.set_ylabel("Hz")
ax.set_title("Inside One Token: spectrogram of the soundtrack")
fig.tight_layout()
fig.savefig(out / "spectrogram.png")
plt.close(fig)

# ---- loudness over time
fig, ax = plt.subplots(figsize=(18, 4.5), dpi=100)
ax.plot(t, M, lw=0.8, color="#b9a58a", label="momentary (400 ms)")
ax.plot(t, S, lw=2.0, color="#8a4b12", label="short-term (3 s)")
ax.axhline(integrated, color="k", ls="--", lw=0.9, label=f"integrated {integrated:.1f} LUFS")
ax.set_ylim(-40, -5)
ax.set_xlim(0, 60)
ax.grid(alpha=0.25)
ax.legend(loc="lower right")
ax.set_xlabel("seconds")
ax.set_ylabel("LUFS")
ax.set_title("Loudness over time")
fig.tight_layout()
fig.savefig(out / "loudness.png")
plt.close(fig)

# largest change of short-term loudness within one second (after the 3 s window has filled)
jumps = []
for i, ti in enumerate(t):
    if ti < 4.1 or ti > 58.0:      # the 3 s window has to fill first
        continue
    j = np.searchsorted(t, ti - 1.0)
    jumps.append((S[i] - S[j], ti))
jump_up, jump_at = max(jumps)

# ---- octave bands against a pink slope (equal energy per octave = flat)
P = np.abs(np.fft.rfft(mono)) ** 2 / len(mono) ** 2 * 2
F = np.fft.rfftfreq(len(mono), 1 / SR)
centres = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
bands = [10 * np.log10(P[(F >= c / np.sqrt(2)) & (F < c * np.sqrt(2))].sum() + 1e-20) for c in centres]
ref = np.mean(bands[2:7])
fig, ax = plt.subplots(figsize=(10, 4.5), dpi=100)
ax.bar(range(len(centres)), np.array(bands) - ref, color="#a8651f")
ax.axhline(0, color="k", lw=0.8, ls="--", label="pink noise (flat per octave)")
ax.plot(range(4, 10), [-(i) * 4.5 for i in range(6)], color="#555", lw=1, label="-4.5 dB/octave guide above 500 Hz")
ax.set_xticks(range(len(centres)))
ax.set_xticklabels(["31", "63", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"])
ax.set_ylim(-48, 12)
ax.grid(axis="y", alpha=0.25)
ax.legend()
ax.set_ylabel("dB relative to the 125 Hz - 2 kHz mean")
ax.set_title("Octave band levels")
fig.tight_layout()
fig.savefig(out / "octave_bands.png")
plt.close(fig)

# ---- steady tones above 2 kHz: any narrow peak that stays loud for more than 0.5 s
hi = (freqs > 2000) & (freqs < 12000)
H = spec[hi]
local = np.apply_along_axis(lambda c: c - np.convolve(c, np.ones(41) / 41, mode="same"), 0, H)
tonal = (local > 18) & (H > -55)
longest, longest_f, longest_end = 0, 0, 0
for bi in range(tonal.shape[0]):
    run = 0
    for fi, v in enumerate(tonal[bi]):
        run = run + 1 if v else 0
        if run > longest:
            longest, longest_f, longest_end = run, freqs[hi][bi], fi
longest_s = longest * hop / SR

# ---- mono compatibility, clicks, clipping, DC
corr = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1])
stereo_rms = np.sqrt(np.mean(x ** 2))
mono_drop = float(20 * np.log10(np.sqrt(np.mean(mono ** 2)) / stereo_rms))
max_step = float(np.abs(np.diff(x, axis=0)).max())
d2 = np.abs(np.diff(x[:, 0], 2))
block = d2[: len(d2) // 480 * 480].reshape(-1, 480)
click_ratio = float((block.max(axis=1) / (np.sqrt((block ** 2).mean(axis=1)) + 1e-5)).max())
clipped = int((np.abs(x) >= 0.999).sum())
dc = [float(v) for v in x.mean(axis=0)]

checks = {
    "integrated loudness -14 LUFS +/- 1": abs(integrated + 14) <= 1,
    "true peak <= -1 dBTP": true_peak <= -1.0,
    "no clipped samples": clipped == 0,
    "DC offset below 0.001": max(abs(v) for v in dc) < 1e-3,
    "short-term loudness never rises more than 8 LU in 1 s": jump_up <= 8,
    "no steady tone above 2 kHz longer than 0.5 s": longest_s <= 0.5,
    "mono sum within 3 dB of stereo": mono_drop > -3,
}
report = {
    "integrated_LUFS": integrated, "loudness_range_LU": lra, "true_peak_dBTP": true_peak,
    "max_short_term_rise_in_1s_LU": round(float(jump_up), 2), "at_s": round(float(jump_at), 1),
    "longest_steady_tone_above_2kHz_s": round(float(longest_s), 3), "its_frequency_Hz": round(float(longest_f)), "it_ends_at_s": round(longest_end * hop / SR, 2),
    "octave_bands_dB_rel": {str(c): round(float(b - ref), 1) for c, b in zip(centres, bands)},
    "stereo_correlation": round(corr, 3), "mono_sum_level_dB": round(mono_drop, 2),
    "max_sample_step": round(max_step, 3), "click_crest_ratio": round(click_ratio, 1),
    "clipped_samples": clipped, "dc_offset": dc, "seconds": len(x) / SR,
    "checks": {k: bool(v) for k, v in checks.items()},
}
(out / "summary.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
print(json.dumps(report, indent=1))
