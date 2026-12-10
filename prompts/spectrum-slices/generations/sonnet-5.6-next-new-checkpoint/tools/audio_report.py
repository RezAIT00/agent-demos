"""Audio proof: spectrogram, short-term loudness, octave balance, and automatic checks.
python tools/audio_report.py audio_report/soundtrack.wav
"""
import json, subprocess, sys, struct, pathlib
import numpy as np
from scipy import signal
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "audio_report"
src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else OUT / "soundtrack.wav")
sr = 48000
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-f", "f32le", "-ac", "2", "-ar", str(sr), "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
mono = x.mean(axis=1)
dur = len(mono) / sr
report = {"file": src.name, "seconds": round(dur, 4)}

# ffmpeg's own meters
for name, filt in (("ebur128", "ebur128=peak=true"), ("astats", "astats=measure_perchannel=Peak_level+RMS_level+DC_offset+Flat_factor+Peak_count:measure_overall=Peak_level+RMS_level+DC_offset+Flat_factor+Peak_count+Dynamic_range")):
    txt = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(src), "-af", filt, "-f", "null", "-"], capture_output=True, text=True).stderr
    if name == "ebur128":
        txt = txt[txt.rfind("Summary:"):]
    else:
        txt = "\n".join(l for l in txt.splitlines() if "astats" in l)
    (OUT / f"{name}.txt").write_text(txt, encoding="utf-8")
eb = (OUT / "ebur128.txt").read_text()
report["integrated_LUFS"] = float(eb.split("I:")[1].split("LUFS")[0])
report["true_peak_dBTP"] = float(eb.split("Peak:")[1].split("dBFS")[0])
report["LRA_LU"] = float(eb.split("LRA:")[1].split("LU")[0])
report["dc_offset"] = [float(v) for v in x.mean(axis=0)]
report["clipped_samples"] = int((np.abs(x) >= 0.999).sum())

# short-term (3 s) and momentary (0.4 s) loudness, BS.1770 K-weighting
k = x.copy()
k = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], k, axis=0)
k = signal.lfilter([1.0, -2.0, 1.0], [1, -1.99004745483398, 0.99007225036621], k, axis=0)
def loud(win, hop=0.1):
    n, h = int(win * sr), int(hop * sr)
    ts, vs = [], []
    for s in range(0, len(k) - n + 1, h):
        p = (k[s:s + n] ** 2).mean(axis=0).sum()
        ts.append((s + n / 2) / sr)
        vs.append(-0.691 + 10 * np.log10(p + 1e-12))
    return np.array(ts), np.array(vs)
ts, st = loud(3.0)
tm, mo = loud(0.4)
step = int(1.0 / 0.1)
report["short_term_range_LUFS"] = [round(float(st.min()), 1), round(float(st.max()), 1)]
report["largest_short_term_change_over_1s_dB"] = round(float(np.max(np.abs(st[step:] - st[:-step]))), 1)
fig, ax = plt.subplots(figsize=(14, 4.2), dpi=110)
ax.plot(tm, mo, lw=0.8, alpha=0.55, label="momentary (0.4 s)")
ax.plot(ts, st, lw=2.2, label="short-term (3 s)")
ax.axhline(-14, color="k", ls="--", lw=0.8, label="-14 LUFS")
for t, n in [(0, "red"), (6, "orange"), (9.33, "yellow"), (12, "green"), (18.67, "blue"), (25.33, "indigo"), (29.33, "violet"), (33.33, "turn"), (37, "glass"), (38.67, "home")]:
    ax.axvline(t, color="gray", lw=0.5)
    ax.text(t + 0.1, -29, n, fontsize=8)
ax.set_xlim(0, dur); ax.set_ylim(-30, -6); ax.set_xlabel("seconds"); ax.set_ylabel("LUFS"); ax.legend(loc="upper left", fontsize=8)
fig.tight_layout(); fig.savefig(OUT / "loudness.png"); plt.close(fig)

# spectrogram, linear and logarithmic frequency
f, t, S = signal.spectrogram(mono, sr, window="hann", nperseg=4096, noverlap=3584, scaling="spectrum", mode="magnitude")
db = 20 * np.log10(S * 2 + 1e-9)
fig, axes = plt.subplots(2, 1, figsize=(15, 9.5), dpi=110)
axes[0].pcolormesh(t, f / 1000, db, vmin=-100, vmax=-20, cmap="magma", shading="auto", rasterized=True)
axes[0].set_ylim(0, 20); axes[0].set_ylabel("kHz (linear)")
axes[0].axhline(2, color="w", lw=0.5, ls=":"); axes[0].axhline(5, color="w", lw=0.5, ls=":"); axes[0].axhline(12, color="c", lw=0.5, ls=":")
axes[1].pcolormesh(t, f[1:], db[1:], vmin=-100, vmax=-20, cmap="magma", shading="auto", rasterized=True)
axes[1].set_yscale("log"); axes[1].set_ylim(30, 20000); axes[1].set_ylabel("Hz (log)"); axes[1].set_xlabel("seconds")
fig.tight_layout(); fig.savefig(OUT / "spectrogram.png"); plt.close(fig)

# narrow tones above 2 kHz: peaks standing 12 dB clear of their neighbourhood and audible
# (above -62 dBFS). "Steady" means the level also stays within 6 dB over the whole run,
# which separates a held whistle from the dying overtones of a plucked string.
hi = np.where(f >= 2000)[0]
med = signal.medfilt2d(db[hi].astype(np.float64), kernel_size=(31, 1))
tone = (db[hi] - med > 12) & (db[hi] > -62)
hop_s = 512 / sr
def longest_run(steady):
    best, where, level = 0.0, None, None
    for i in range(tone.shape[0]):
        row = tone[i] | (tone[i - 1] if i > 0 else False)
        vals = np.maximum(db[hi[i]], db[hi[i - 1]] if i > 0 else -200)
        run, lo, up = 0, 0.0, 0.0
        for j, v in enumerate(row):
            if v:
                lo, up = (vals[j], vals[j]) if run == 0 else (min(lo, vals[j]), max(up, vals[j]))
                if steady and up - lo > 6:
                    run, lo, up = 0, vals[j], vals[j]
                run += 1
            else:
                run = 0
            if run * hop_s > best:
                best, where, level = run * hop_s, (float(f[hi[i]]), float(t[j])), float(up)
    return best, where, level
for key, steady in (("steady_tone", True), ("any_ringing_partial", False)):
    best, where, level = longest_run(steady)
    report[f"longest_{key}_above_2kHz"] = {"seconds": round(best, 2), "Hz": round(where[0]) if where else None,
                                          "at_s": round(where[1], 1) if where else None, "peak_dBFS": round(level) if where else None}

# clicks: sample-to-sample jumps far outside the local level
d = np.abs(np.diff(mono, 2))
env = np.sqrt(signal.fftconvolve(d ** 2, np.ones(2048) / 2048, mode="same").clip(0))
report["click_candidates"] = int(((d > 12 * env + 0.02)).sum())

# energy balance
fw, P = signal.welch(mono, sr, nperseg=16384)
total = P.sum()
report["energy_share_above_12kHz_dB"] = round(float(10 * np.log10(P[fw > 12000].sum() / total + 1e-15)), 1)
report["energy_share_below_60Hz_dB"] = round(float(10 * np.log10(P[fw < 60].sum() / total + 1e-15)), 1)
centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
levels = [10 * np.log10(P[(fw >= c / 2 ** 0.5) & (fw < c * 2 ** 0.5)].sum() + 1e-15) for c in centres]
report["octave_bands_dB"] = {str(c): round(float(v), 1) for c, v in zip(centres, levels)}
fig, ax = plt.subplots(figsize=(9, 4.5), dpi=110)
ax.bar([str(c) for c in centres], np.array(levels) - min(levels) + 3, bottom=min(levels) - 3, color="#7a6ad8", label="soundtrack")
ref = [levels[2] - 3.0 * np.log2(c / 250) for c in centres]
ax.plot([str(c) for c in centres], ref, "k--", label="-3 dB per octave from 250 Hz")
ax.set_xlabel("octave band (Hz)"); ax.set_ylabel("dB"); ax.legend(fontsize=8)
fig.tight_layout(); fig.savefig(OUT / "octaves.png"); plt.close(fig)

(OUT / "summary.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
print(json.dumps(report, indent=1))
