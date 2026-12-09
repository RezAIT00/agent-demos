"""Audio report for the soundtrack: ffmpeg loudness and statistics, spectrogram, short-term
loudness and octave-band levels.  usage: python audio_report.py <audio file> <out dir>"""
import json
import pathlib
import re
import subprocess
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

src = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)


def ff(*args):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *args], capture_output=True)


raw = ff("-i", str(src), "-vn", "-f", "f32le", "-ac", "2", "-ar", "48000", "-").stdout
x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
sr = 48000
mono = x.mean(axis=1)

# ---- ffmpeg ebur128 and astats ----
eb = ff("-i", str(src), "-vn", "-filter_complex", "ebur128=peak=true:framelog=info", "-f", "null", "-").stderr.decode("utf-8", "replace")
summary = eb[eb.rfind("Summary:"):]
(out / "ebur128.txt").write_text(summary, encoding="utf-8")
st = ff("-i", str(src), "-vn", "-af", "astats=metadata=0", "-f", "null", "-").stderr.decode("utf-8", "replace")
st = "\n".join(line.split("] ", 1)[-1] for line in st.splitlines() if "astats" in line)
(out / "astats.txt").write_text(st + "\n", encoding="utf-8")

rows = re.findall(r"t:\s*([\d.]+)\s+TARGET:.*?M:\s*(-?[\d.]+)\s+S:\s*(-?[\d.]+)", eb)
t = np.array([float(r[0]) for r in rows])
M = np.array([float(r[1]) for r in rows])
S = np.array([float(r[2]) for r in rows])
I = float(re.search(r"I:\s*(-?[\d.]+) LUFS", summary).group(1))
TP = float(re.search(r"Peak:\s*(-?[\d.]+) dBFS", summary).group(1))

valid = (t >= 3.0) & (S > -70)
jump = 0.0
jump_t = 0.0
ts, Ss = t[valid], S[valid]
for i in range(len(ts)):
    j = np.searchsorted(ts, ts[i] + 1.0)
    if j < len(ts) and Ss[j] - Ss[i] > jump:
        jump, jump_t = float(Ss[j] - Ss[i]), float(ts[i])

plt.figure(figsize=(12, 4.2), dpi=130)
plt.plot(t, np.where(M < -60, np.nan, M), lw=0.8, color="#b9a6d6", label="momentary (400 ms)")
plt.plot(t, np.where(S < -60, np.nan, S), lw=2.0, color="#5b2a86", label="short-term (3 s)")
plt.axhline(I, color="#d1495b", lw=1, ls="--", label=f"integrated {I:.1f} LUFS")
plt.xlim(0, 40)
plt.ylim(-32, -6)
plt.xlabel("time, s")
plt.ylabel("LUFS")
plt.title(f"Loudness over the film   true peak {TP:.1f} dBTP   largest short-term rise within 1 s: {jump:.1f} LU")
plt.grid(alpha=0.25)
plt.legend(loc="lower right")
plt.tight_layout()
plt.savefig(out / "loudness_shortterm.png")
plt.close()

plt.figure(figsize=(12, 5.2), dpi=130)
plt.specgram(mono + 1e-9, NFFT=4096, Fs=sr, noverlap=3072, cmap="magma", vmin=-125, vmax=-30)
plt.yscale("symlog", linthresh=200)
plt.ylim(30, 20000)
plt.yticks([50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000], ["50", "100", "200", "500", "1k", "2k", "5k", "10k", "20k"])
plt.xlabel("time, s")
plt.ylabel("Hz")
plt.title("Spectrogram (mono sum)")
plt.colorbar(label="dB")
plt.tight_layout()
plt.savefig(out / "spectrogram.png")
plt.close()

# ---- octave bands against the pink slope (equal energy per octave = flat) ----
spec = np.abs(np.fft.rfft(x, axis=0)) ** 2
power = spec.sum(axis=1) * 2 / (len(x) ** 2) / 2
freq = np.fft.rfftfreq(len(x), 1 / sr)
centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
bands = [10 * np.log10(power[(freq >= c / 2 ** 0.5) & (freq < c * 2 ** 0.5)].sum() + 1e-20) for c in centres]
sub = 10 * np.log10(power[(freq > 5) & (freq < 60)].sum() + 1e-20)
ref = float(np.mean(bands[2:6]))

plt.figure(figsize=(10, 4.6), dpi=130)
pos = np.arange(len(centres))
plt.bar(pos, np.array(bands) - ref, color="#2a9d8f", label="this soundtrack")
plt.axhline(0, color="#e76f51", lw=1.4, label="pink slope (-3 dB/octave PSD)")
plt.xticks(pos, [str(c) if c < 1000 else f"{c // 1000}k" for c in centres])
plt.xlabel("octave band, Hz")
plt.ylabel("level relative to the 250 Hz - 2 kHz mean, dB")
plt.grid(axis="y", alpha=0.25)
plt.legend()
plt.tight_layout()
plt.savefig(out / "octave_bands.png")
plt.close()

mono_loss = 10 * np.log10(np.mean(mono ** 2) / (np.mean(x ** 2) + 1e-20))
corr = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1])
result = {
    "integrated_LUFS": I,
    "true_peak_dBTP": TP,
    "largest_short_term_rise_within_1s_LU": round(jump, 2),
    "at_s": round(jump_t, 2),
    "dc_offset": [float(f"{v:.2e}") for v in x.mean(axis=0)],
    "sample_peak_dBFS": round(float(20 * np.log10(np.abs(x).max())), 2),
    "stereo_correlation": round(corr, 3),
    "mono_sum_level_change_dB": round(float(mono_loss), 2),
    "octave_bands_dB_rel_pink": {str(c): round(float(b - ref), 1) for c, b in zip(centres, bands)},
    "below_60Hz_dB_rel": round(float(sub - ref), 1),
    "samples": len(x),
    "seconds": len(x) / sr,
}
(out / "summary.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
print(json.dumps(result))
