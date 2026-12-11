#!/usr/bin/env python3
"""Measurements of the rendered soundtrack -> audio_report/.

    python tools/audio-report.py [audio_report/grand.wav]

Needs numpy, scipy, matplotlib, ffmpeg and node (the strike-alignment check is
tools/audio-align.mjs; it also reads scratch/audio/stem_piano.wav from
`node tools/audio-render.mjs --stems` when it is there).
"""
import json
import os
import re
import subprocess
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from scipy import signal  # noqa: E402
from scipy.io import wavfile  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "audio_report")
SR = 48000
FPS = 60
CHORD_WINDOW = (26.0, 31.0)  # the designed fortissimo, excluded from the jump rule

wav_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(OUT, "grand.wav")
rate, x = wavfile.read(wav_path)
assert rate == SR and x.ndim == 2 and x.shape[1] == 2, (rate, x.shape)
x = x.astype(np.float64)
n = len(x)
mono = x.mean(axis=1)
res = {"samples": n, "seconds": n / SR}
os.makedirs(OUT, exist_ok=True)


def db(v):
    return 20 * np.log10(np.maximum(v, 1e-12))


# ---------------------------------------------------------------- ffmpeg
def ffmpeg(filters, name):
    p = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", wav_path, "-af", filters, "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    log = p.stderr
    start = log.find("Summary:") if "ebur128" in filters else log.find("Parsed_astats")
    text = log[start:] if start >= 0 else log
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        f.write(f"ffmpeg -af {filters}\n\n{text}")
    return log, text


_, ebu = ffmpeg("ebur128=peak=true", "ebur128.txt")
res["ffmpeg_integrated_lufs"] = float(re.search(r"I:\s+(-?[\d.]+) LUFS", ebu).group(1))
res["ffmpeg_lra_lu"] = float(re.search(r"LRA:\s+(-?[\d.]+) LU", ebu).group(1))
res["ffmpeg_true_peak_dbtp"] = float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", ebu).group(1))
_, ast = ffmpeg("astats=metadata=0", "astats.txt")
overall = ast[ast.find("Overall"):]


def stat(name):
    m = re.search(re.escape(name) + r":\s+(-?[\d.einf+-]+)", overall)
    return float(m.group(1)) if m else None


res["astats"] = {
    "dc_offset": stat("DC offset"),
    "peak_level_db": stat("Peak level dB"),
    "rms_level_db": stat("RMS level dB"),
    "flat_factor": stat("Flat factor"),
    "peak_count": stat("Peak count"),
}
res["clipped_samples"] = int((np.abs(x) >= 0.999).sum())
res["dc"] = [float(v) for v in x.mean(axis=0)]


# ---------------------------------------------------------------- loudness over time
def k_weight(sig):
    s1 = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], sig, axis=0)
    return signal.lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], s1, axis=0)


loop = np.concatenate([x[-2 * SR:], x, x[:2 * SR]])
kw = k_weight(loop)[2 * SR - 2 * SR:]
power = (kw ** 2).sum(axis=1)
csum = np.concatenate([[0], np.cumsum(power)])


def window_loudness(seconds, hop=0.1):
    w = int(seconds * SR)
    ts = np.arange(0, n / SR, hop)
    out = []
    for t in ts:
        c = int(t * SR) + 2 * SR
        a = max(0, c - w // 2)
        b = min(len(power), c + w // 2)
        out.append(-0.691 + 10 * np.log10((csum[b] - csum[a]) / (b - a) + 1e-12))
    return ts, np.array(out)


ts, st = window_loudness(3.0)
_, mom = window_loudness(0.4)
step = 10  # 1 s
rise = np.array([st[(i + step) % len(st)] - st[i] for i in range(len(st))])
mask = np.array([not (CHORD_WINDOW[0] - 1.0 <= t <= CHORD_WINDOW[1]) for t in ts])
res["short_term"] = {
    "min": float(st.min()), "max": float(st.max()), "max_at_s": float(ts[st.argmax()]),
    "largest_rise_in_1s_outside_chord_db": float(rise[mask].max()),
    "largest_rise_at_s": float(ts[mask][rise[mask].argmax()]),
    "largest_fall_in_1s_outside_chord_db": float(-rise[mask].min()),
    "largest_fall_at_s": float(ts[mask][rise[mask].argmin()]),
}
res["momentary_max"] = float(mom.max())

fig, ax = plt.subplots(2, 1, figsize=(15, 7), sharex=True)
tt = np.arange(n) / SR
dec = 48
ax[0].plot(tt[::dec], np.abs(x[: n // dec * dec, 0]).reshape(-1, dec).max(axis=1), lw=0.5)
ax[0].plot(tt[::dec], -np.abs(x[: n // dec * dec, 1]).reshape(-1, dec).max(axis=1), lw=0.5)
ax[0].set_ylabel("peak L / -R")
ax[1].plot(ts, st, label="short-term (3 s)")
ax[1].plot(ts, mom, lw=0.6, alpha=0.6, label="momentary (0.4 s)")
ax[1].axhline(-14, color="k", ls=":", lw=0.8)
ax[1].set_ylim(-45, -4)
ax[1].set_ylabel("LUFS")
ax[1].set_xlabel("film time (s)")
ax[1].legend()
for a in ax:
    a.grid(alpha=0.3)
    a.set_xticks(range(0, 51, 2))
plt.tight_layout()
plt.savefig(os.path.join(OUT, "loudness.png"), dpi=110)
plt.close()

# ---------------------------------------------------------------- spectrogram
f, t, Z = signal.stft(mono, SR, window="hann", nperseg=4096, noverlap=4096 - 960, boundary=None)
S = db(np.abs(Z))
fig, ax = plt.subplots(2, 1, figsize=(16, 11), sharex=True)
for a, top in ((ax[0], 20000),):
    m = f <= top
    a.pcolormesh(t, f[m] / 1000, S[m], vmin=-125, vmax=-30, cmap="magma", shading="auto")
    for line in (2, 5, 12):
        a.axhline(line, color="w", lw=0.5, ls=":", alpha=0.7)
    a.set_ylabel("kHz (linear)")
fb = np.geomspace(25, 20000, 520)
Sl = np.empty((len(fb), len(t)))
mag = np.abs(Z)
for j in range(len(t)):
    Sl[:, j] = db(np.interp(fb, f, mag[:, j]))
ax[1].pcolormesh(t, fb, Sl, vmin=-120, vmax=-25, cmap="magma", shading="auto")
ax[1].set_yscale("log")
ax[1].set_ylabel("Hz (log)")
ax[1].set_xlabel("film time (s)")
ax[1].set_xticks(range(0, 51, 2))
plt.tight_layout()
plt.savefig(os.path.join(OUT, "spectrogram.png"), dpi=110)
plt.close()

# ---------------------------------------------------------------- octave bands
fw, P = signal.welch(x, SR, nperseg=16384, axis=0)
P = P.sum(axis=1) / 2
centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
bands = []
for c in centres:
    m = (fw >= c / np.sqrt(2)) & (fw < c * np.sqrt(2))
    bands.append(10 * np.log10(P[m].sum() * (fw[1] - fw[0]) + 1e-20))
res["octave_db"] = {str(c): round(float(v), 1) for c, v in zip(centres, bands)}
sub = (fw < 60)
res["energy_below_60hz_db_rel_total"] = float(10 * np.log10(P[sub].sum() / P.sum()))
res["energy_above_12k_db_rel_total"] = float(10 * np.log10(P[fw > 12000].sum() / P.sum() + 1e-20))
fig, ax = plt.subplots(figsize=(9, 4.5))
ax.semilogx(centres, bands, "o-", label="soundtrack, per octave")
ref = bands[3]
for slope, style in ((0, ":"), (-3, "--"), (-6, "-.")):
    ax.semilogx(centres, [ref + slope * np.log2(c / 500) for c in centres], style, color="gray", lw=0.8, label=f"{slope} dB/octave")
ax.set_xticks(centres, [str(c) for c in centres])
ax.set_ylabel("dB")
ax.grid(alpha=0.3)
ax.legend()
plt.tight_layout()
plt.savefig(os.path.join(OUT, "octave_bands.png"), dpi=110)
plt.close()

# ---------------------------------------------------------------- resonant peaks, 2-5 kHz
third = np.geomspace(500, 10000, 53)  # 1/12 octave
lev = []
for a, b in zip(third[:-1], third[1:]):
    m = (fw >= a) & (fw < b)
    lev.append(10 * np.log10(P[m].mean() + 1e-20) if m.any() else -200)
lev = np.array(lev)
mid = np.sqrt(third[:-1] * third[1:])
trend = np.array([np.median(lev[max(0, i - 6): i + 7]) for i in range(len(lev))])
sel = (mid >= 2000) & (mid <= 5000)
excess = lev[sel] - trend[sel]
res["peak_2_5k_over_trend_db"] = float(excess.max())
res["peak_2_5k_at_hz"] = float(mid[sel][excess.argmax()])

# ---------------------------------------------------------------- steady tones above 2 kHz
NS, HOP = 4096, 1024
f2, t2, Z2 = signal.stft(mono, SR, window="hann", nperseg=NS, noverlap=NS - HOP, boundary=None)
M2 = db(np.abs(Z2))
lo = np.searchsorted(f2, 2000)
med = signal.medfilt2d(M2.astype(np.float32), kernel_size=(41, 1))
peak = (M2 > med + 14) & (M2 > -78)
peak[:lo] = False
peak[1:-1] &= (M2[1:-1] >= M2[:-2]) & (M2[1:-1] >= M2[2:])
active = {}
runs = []
for j in range(M2.shape[1]):
    bins = np.nonzero(peak[:, j])[0]
    new = {}
    for b in bins:
        prev = None
        for d in (0, -1, 1):
            if b + d in active:
                prev = active.pop(b + d)
                break
        start, lvl = prev if prev else (j, -200)
        new[b] = (start, max(lvl, M2[b, j]))
    for b, (start, lvl) in active.items():
        runs.append((start, j, b, lvl))
    active = new
for b, (start, lvl) in active.items():
    runs.append((start, M2.shape[1], b, lvl))
# "Steady" means holding level: a piano partial that rings for a second but keeps decaying is
# not a tone. Flag any stretch of over half a second where a peak stays within 6 dB.
W = int(round(0.5 * SR / HOP)) + 2
ringing, long = 0, []
for a, b, k, v in runs:
    if (b - a - 1) * HOP / SR <= 0.5:
        continue
    ringing += 1
    track = M2[max(0, k - 1): k + 2, a:b].max(axis=0)
    for i in range(0, len(track) - W + 1):
        seg = track[i: i + W]
        if seg.max() - seg.min() < 6:
            long.append({"from_s": round(float(t2[a + i]), 2), "hz": round(float(f2[k])), "db": round(float(seg.mean()), 1)})
            break
long.sort(key=lambda r: -r["db"])
res["partials_over_2k_ringing_more_than_half_s"] = ringing
res["steady_tones_over_2k_longer_than_half_s"] = len(long)
res["steady_tones"] = long[:25]

# ---------------------------------------------------------------- clicks
strikes_file = os.path.join(ROOT, "piano", "strikes.json")
strikes = json.load(open(strikes_file))["strikes"] if os.path.exists(strikes_file) else []
sos = signal.butter(4, 7000, "hp", fs=SR, output="sos")
hf = signal.sosfilt(sos, np.concatenate([x[-SR:], x]), axis=0)[SR:]
blk = 48  # 1 ms
e = np.sqrt((hf[: n // blk * blk] ** 2).reshape(-1, blk, 2).mean(axis=1)).max(axis=1)
bg = signal.medfilt(e, 81)
spikes = np.nonzero((e > bg * 6) & (e > 10 ** (-52 / 20)))[0]
clusters = []
for s in spikes:
    if not clusters or s - clusters[-1][-1] > 30:
        clusters.append([s])
    else:
        clusters[-1].append(s)
strike_t = np.array([s["filmTime"] for s in strikes] or [-9])
found = []
for c in clusters:
    tm = c[0] * blk / SR
    near = float(np.min(np.abs(strike_t - tm)))
    found.append({"s": round(tm, 3), "db": round(float(db(e[c].max())), 1), "ms_from_strike": round(near * 1000)})
res["hf_transients"] = len(found)
res["hf_transients_away_from_any_strike"] = [c for c in found if c["ms_from_strike"] > 40][:30]
d2 = np.abs(np.diff(x, 2, axis=0)).max(axis=1)
res["largest_second_difference"] = float(d2.max())

# ---------------------------------------------------------------- loop seam
seam = np.concatenate([x[-480:], x[:480]])
d1 = np.abs(np.diff(seam, axis=0)).max(axis=1)
res["loop"] = {
    "jump_at_seam": float(d1[479]),
    "typical_step_nearby_p99": float(np.percentile(d1, 99)),
    "rms_last_100ms_db": float(db(np.sqrt((x[-4800:] ** 2).mean()))),
    "rms_first_100ms_db": float(db(np.sqrt((x[:4800] ** 2).mean()))),
}


# ---------------------------------------------------------------- mono
def integrated(sig):
    y = k_weight(sig)
    p = (y ** 2).sum(axis=1) if y.ndim == 2 else 2 * y ** 2
    w, h = int(0.4 * SR), int(0.1 * SR)
    c = np.concatenate([[0], np.cumsum(p)])
    b = np.array([(c[i + w] - c[i]) / w for i in range(0, len(p) - w, h)])
    l = -0.691 + 10 * np.log10(b + 1e-12)
    b = b[l > -70]
    rel = -0.691 + 10 * np.log10(b.mean()) - 10
    b = b[-0.691 + 10 * np.log10(b + 1e-12) > rel]
    return -0.691 + 10 * np.log10(b.mean())


res["mono_loss_lu"] = float(integrated(x) - integrated(np.stack([mono, mono], axis=1)))
corr = []
for i in range(0, n - SR // 2, SR // 2):
    a, b = x[i:i + SR // 2, 0], x[i:i + SR // 2, 1]
    corr.append(float((a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-20)))
res["stereo_correlation"] = {"median": float(np.median(corr)), "min": float(np.min(corr)), "min_at_s": corr.index(min(corr)) * 0.5}
bal = []
for i in range(0, n - SR, SR):
    seg = x[i:i + SR]
    bal.append(float(db(np.sqrt((seg[:, 0] ** 2).mean())) - db(np.sqrt((seg[:, 1] ** 2).mean()))))
res["largest_left_right_imbalance_db"] = float(max(bal, key=abs))

# ---------------------------------------------------------------- strikes against the picture
p = subprocess.run(["node", os.path.join(ROOT, "tools", "audio-align.mjs"), wav_path], capture_output=True, text=True)
if p.returncode == 0:
    with open(os.path.join(OUT, "alignment.json")) as fh:
        al = json.load(fh)
    res["alignment"] = {k: v for k, v in al.items() if k != "strikes"}
else:
    res["alignment"] = {"error": p.stderr[-800:]}

with open(os.path.join(OUT, "measurements.json"), "w") as fh:
    json.dump(res, fh, indent=1)
print(json.dumps(res, indent=1))
