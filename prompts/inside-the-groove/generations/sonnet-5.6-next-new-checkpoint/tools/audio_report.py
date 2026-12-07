"""Build audio_report/ from the film soundtrack WAV (or the MP4's decoded audio).
usage: python audio_report.py soundtrack.wav out_dir [label]
"""
import json, subprocess, sys, os
import numpy as np
from scipy import signal
from scipy.io import wavfile
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

wav, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
sr, data = wavfile.read(wav)                 # the film's WAV is 32-bit float
x = data.T.astype(np.float64) / (1.0 if data.dtype.kind == 'f' else np.iinfo(data.dtype).max)
mono = x.mean(0)
dur = x.shape[1] / sr

# ---------------------------------------------------------------- spectrogram
nfft, hop = 8192, 512
f, t, S = signal.stft(mono, sr, window='hann', nperseg=nfft, noverlap=nfft - hop, boundary=None, padded=False)
P = 20 * np.log10(np.abs(S) + 1e-9)
logf = np.geomspace(25, 22000, 700)
img = np.array([np.interp(logf, f, P[:, i]) for i in range(P.shape[1])]).T
fig, ax = plt.subplots(figsize=(18, 8), dpi=110)
m = ax.imshow(img, origin='lower', aspect='auto', cmap='magma', vmin=-110, vmax=-20,
              extent=[t[0], t[-1], 0, len(logf)])
ticks = [31, 63, 125, 250, 500, 1000, 2000, 5000, 8000, 12000, 20000]
ax.set_yticks([np.interp(np.log(v), np.log(logf), np.arange(len(logf))) for v in ticks])
ax.set_yticklabels([str(v) for v in ticks])
for v in (2000, 5000, 12000):
    ax.axhline(np.interp(np.log(v), np.log(logf), np.arange(len(logf))), color='w', lw=0.5, ls=':')
for tm, name in [(3, 'city'), (15, 'edge'), (28, 'needle'), (40, 'ramp'), (50, 'SONG (decoded groove)')]:
    ax.axvline(tm, color='cyan', lw=0.6, ls='--')
    ax.text(tm + 0.15, len(logf) - 25, name, color='cyan', fontsize=9)
ax.set_xlabel('time (s)')
ax.set_ylabel('Hz (log)')
ax.set_title('Inside the Groove - full soundtrack spectrogram (8192-point Hann, mono sum)')
fig.colorbar(m, ax=ax, label='dB', pad=0.01)
fig.tight_layout()
fig.savefig(os.path.join(out, 'spectrogram.png'))
plt.close(fig)

# -------------------------------------------------------- ffmpeg measurements
def ff(args):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', wav] + args + ['-f', 'null', '-'],
                          capture_output=True, text=True, errors='ignore').stderr

eb = ff(['-af', 'ebur128=peak=true:framelog=verbose'])
open(os.path.join(out, 'ebur128.txt'), 'w').write(eb[eb.rfind('Summary:') - 60:] if 'Summary:' in eb else eb[-3000:])
st = ff(['-af', 'astats=metadata=0:measure_perchannel=all'])
open(os.path.join(out, 'astats.txt'), 'w').write('\n'.join(l.split('] ', 1)[-1] for l in st.splitlines() if 'astats' in l))

# ------------------------------------------------------------ loudness (1770)
def kweight(v):
    b1 = [1.53512485958697, -2.69169618940638, 1.19839281085285]; a1 = [1, -1.69065929318241, 0.73248077421585]
    b2 = [1.0, -2.0, 1.0]; a2 = [1, -1.99004745483398, 0.99007225036621]
    return signal.lfilter(b2, a2, signal.lfilter(b1, a1, v))

k = np.array([kweight(c) for c in x])
def blocks(win, step):
    n, s = int(win * sr), int(step * sr)
    tt, vv = [], []
    for i in range(0, k.shape[1] - n + 1, s):
        e = np.mean(k[:, i:i + n] ** 2, axis=1).sum()
        tt.append((i + n / 2) / sr)
        vv.append(-0.691 + 10 * np.log10(e + 1e-20))
    return np.array(tt), np.array(vv)

ts, sv = blocks(3.0, 0.1)
tm_, mv = blocks(0.4, 0.1)
jumps = [(round(float(ts[i]), 1), round(float(sv[i] - sv[i - 10]), 2)) for i in range(10, len(sv))]
worst = max(jumps, key=lambda j: abs(j[1]))
fig, ax = plt.subplots(figsize=(16, 4.6), dpi=110)
ax.plot(tm_, mv, color='#d8b27a', lw=0.8, label='momentary (400 ms)')
ax.plot(ts, sv, color='#6a2c70', lw=2, label='short-term (3 s)')
ax.axhline(-14, color='gray', ls='--', lw=0.8)
for v in (3, 15, 28, 40, 50):
    ax.axvline(v, color='k', lw=0.4, ls=':')
ax.set_ylim(-30, -4); ax.set_xlim(0, dur)
ax.set_xlabel('time (s)'); ax.set_ylabel('LUFS'); ax.legend(loc='lower right')
ax.set_title(f'Short-term loudness. Largest change in short-term loudness over any 1 s: {worst[1]:+.1f} dB at {worst[0]} s')
fig.tight_layout(); fig.savefig(os.path.join(out, 'loudness_short_term.png')); plt.close(fig)

# --------------------------------------------------------------- octave bands
centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
def octaves(v):
    f_, p = signal.welch(v, sr, nperseg=32768)
    df = f_[1] - f_[0]
    return [10 * np.log10(p[(f_ >= c / 2 ** 0.5) & (f_ < c * 2 ** 0.5)].sum() * df + 1e-20) for c in centres]
whole = octaves(mono)
sections = {'city 0-40 s': (0, 40), 'ramp 40-50 s': (40, 50), 'song 50-60 s': (50, 60)}
sec = {n: octaves(mono[int(a * sr):int(b * sr)]) for n, (a, b) in sections.items()}
ref_level = np.mean(whole[1:6])
fig, ax = plt.subplots(figsize=(11, 5.4), dpi=110)
ax.semilogx(centres, whole, 'o-', lw=2.4, color='#222', label='whole film')
for (n, v), c in zip(sec.items(), ['#4a7bb7', '#c7623f', '#4d9a5a']):
    ax.semilogx(centres, v, 'o-', lw=1.1, color=c, label=n)
for slope, ls in [(0, ':'), (-3, '--'), (-6, '-.')]:
    ax.semilogx(centres, [ref_level + slope * (np.log2(c) - np.log2(500)) for c in centres], ls, color='gray', lw=0.8,
                label=f'{slope} dB/octave (octave-band level)')
ax.set_xticks(centres); ax.set_xticklabels([str(c) for c in centres])
ax.set_ylabel('octave-band level, dBFS'); ax.set_xlabel('octave centre, Hz'); ax.grid(alpha=0.3); ax.legend(fontsize=8)
ax.set_title('Octave-band levels (pink noise = 0 dB/octave in this view)')
fig.tight_layout(); fig.savefig(os.path.join(out, 'octave_bands.png')); plt.close(fig)

# ------------------------------------------------- mono, stereo, DC, steadiness
L, R = x
corr = float(np.corrcoef(L, R)[0, 1])
mono_loss = float(10 * np.log10(np.mean(mono ** 2) / np.mean((L ** 2 + R ** 2) / 2)))
win = sr
corr_t = [float(np.corrcoef(L[i:i + win], R[i:i + win])[0, 1]) for i in range(0, len(L) - win, win)]
# steady tones above 2 kHz: spectral peaks that stay put for more than 0.5 s
f2, t2, S2 = signal.stft(mono, sr, window='hann', nperseg=4096, noverlap=3072, boundary=None, padded=False)
A = 20 * np.log10(np.abs(S2) + 1e-9)
hi = f2 > 2000
Ah = A[hi]
floor = signal.medfilt2d(Ah, (31, 1))
mask = (Ah - floor > 15) & (Ah > -66)
frame = (t2[1] - t2[0])
longest, where = 0.0, None
longest_any = 0.0
for row in range(mask.shape[0]):
    run, start = 0, 0.0
    run_any = 0
    for col in range(mask.shape[1]):
        run_any = run_any + 1 if mask[row, col] else 0
        longest_any = max(longest_any, run_any * frame)
        # "steady" = stays prominent AND within +/-5 dB of the level it started at
        if mask[row, col] and run and abs(Ah[row, col] - start) <= 5:
            run += 1
        elif mask[row, col]:
            run, start = 1, Ah[row, col]
        else:
            run = 0
        if run * frame > longest:
            longest, where = run * frame, (float(f2[hi][row]), float(t2[col]))
summary = dict(
    file=os.path.basename(wav), seconds=round(dur, 3),
    integrated_lufs_python=None,
    true_peak_dbtp=None,
    sample_peak_dbfs=round(float(20 * np.log10(np.abs(x).max())), 2),
    dc_offset=[float(f'{v:.2e}') for v in x.mean(1)],
    clipped_samples=int((np.abs(x) >= 0.999).sum()),
    stereo_correlation=round(corr, 3),
    min_1s_correlation=round(min(corr_t), 3),
    mono_downmix_level_change_db=round(mono_loss, 2),
    largest_short_term_change_over_1s_db=worst,
    longest_steady_peak_above_2kHz_s=round(longest, 2), steady_peak_at_hz_s=where,
    longest_prominent_peak_above_2kHz_any_level_s=round(longest_any, 2),
    octave_bands_hz=centres,
    octave_levels_dbfs=[round(float(v), 1) for v in whole],
    octave_levels_by_section={n: [round(float(v), 1) for v in vv] for n, vv in sec.items()},
)
for line in eb.splitlines():
    s = line.strip()
    if s.startswith('I:') and 'LUFS' in s: summary['integrated_lufs_ffmpeg'] = float(s.split()[1])
    if s.startswith('LRA:') and 'LU' in s: summary['lra_lu'] = float(s.split()[1])
    if s.startswith('Peak:'): summary['true_peak_dbtp'] = float(s.split()[1])
summary.pop('integrated_lufs_python')
json.dump(summary, open(os.path.join(out, 'summary.json'), 'w'), indent=2)
print(json.dumps(summary, indent=1))
