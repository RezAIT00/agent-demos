# measurements that stand in for ears: python tools/audio_report.py [input.wav|input.mp4]
import json, os, re, subprocess, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from scipy import signal

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio_report')
os.makedirs(OUT, exist_ok=True)
src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tmp', 'soundtrack.wav')
SR = 48000

raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-map', '0:a', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
x = x[:SR * 40]
mono = x.mean(axis=1)

def ff(filt, name):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', src, '-map', '0:a', '-af', filt, '-f', 'null', '-'], capture_output=True, text=True, errors='replace')
    open(os.path.join(OUT, name), 'w', encoding='utf-8').write(p.stderr)
    return p.stderr

e = ff('ebur128=peak=true', 'ebur128.txt')
a = ff('astats', 'astats.txt')
summary = e[e.rfind('Summary:'):]
integrated = float(re.search(r'I:\s+(-?[\d.]+) LUFS', summary).group(1))
lra = float(re.search(r'LRA:\s+(-?[\d.]+) LU', summary).group(1))
truepeak = float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', summary).group(1))

# --- K-weighted loudness over time (circular, as the film loops)
b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]
b2, a2 = [1.0, -2.0, 1.0], [1, -1.99004745483398, 0.99007225036621]
k = signal.lfilter(b2, a2, signal.lfilter(b1, a1, np.vstack([x, x]), axis=0), axis=0)[len(x):]
p = (k ** 2).sum(axis=1)
def series(win, hop=0.1):
    n = int(win * SR)
    pp = np.concatenate([p[-n // 2:], p, p[:n // 2]])
    c = np.concatenate([[0], np.cumsum(pp)])
    t = np.arange(0, 40, hop)
    i = (t * SR).astype(int)
    return t, -0.691 + 10 * np.log10((c[i + n] - c[i]) / n + 1e-12)
ts, st = series(3.0)
tm, mm = series(0.4)
step1 = np.max(np.abs(st - np.roll(st, 10)))   # change in short-term loudness over 1 s, incl. the loop join
plt.figure(figsize=(14, 4.6), dpi=110)
plt.plot(tm, mm, lw=0.8, color='#8fb7ff', label='momentary (400 ms)')
plt.plot(ts, st, lw=2.0, color='#13408f', label='short-term (3 s)')
plt.axhline(integrated, color='#d9480f', ls='--', lw=1, label=f'integrated {integrated:.1f} LUFS')
plt.xlim(0, 40); plt.ylim(-36, -6); plt.xlabel('seconds'); plt.ylabel('LUFS'); plt.grid(alpha=0.3); plt.legend(loc='lower center', ncol=3)
plt.title(f'Loudness. Largest short-term change within 1 s: {step1:.1f} dB')
plt.tight_layout(); plt.savefig(os.path.join(OUT, 'loudness.png')); plt.close()

# --- spectrogram, log frequency
f, t, S = signal.spectrogram(mono, SR, window='hann', nperseg=8192, noverlap=8192 - 1024, mode='magnitude')
db = 20 * np.log10(S + 1e-9)
plt.figure(figsize=(16, 7.5), dpi=120)
plt.pcolormesh(t, f, db, shading='auto', cmap='magma', vmin=db.max() - 85, vmax=db.max())
plt.yscale('log'); plt.ylim(25, 20000); plt.xlim(0, 40)
plt.yticks([31, 63, 125, 250, 500, 1000, 2000, 5000, 12000], ['31', '63', '125', '250', '500', '1k', '2k', '5k', '12k'])
for y in (2000, 5000, 12000): plt.axhline(y, color='white', lw=0.5, alpha=0.5, ls=':')
plt.colorbar(label='dB'); plt.xlabel('seconds'); plt.ylabel('Hz'); plt.title('Whole soundtrack (dotted: 2 kHz, 5 kHz, 12 kHz)')
plt.tight_layout(); plt.savefig(os.path.join(OUT, 'spectrogram.png')); plt.close()

# --- octave bands against a pink (equal energy per octave) reference
freqs = np.fft.rfftfreq(len(mono), 1 / SR)
P = np.abs(np.fft.rfft(mono)) ** 2 * 2 / len(mono) ** 2
centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
bands = {c: 10 * np.log10(P[(freqs >= c / np.sqrt(2)) & (freqs < c * np.sqrt(2))].sum() + 1e-15) for c in centres}
sub = 10 * np.log10(P[(freqs > 5) & (freqs < 60)].sum() + 1e-15)
allp = 10 * np.log10(P.sum())
plt.figure(figsize=(9, 4.6), dpi=110)
vals = [bands[c] for c in centres]
plt.plot(range(9), vals, 'o-', color='#13408f', lw=2, label='this mix')
ref = [vals[2] - 3.0 * max(0, i - 2) for i in range(9)]
plt.plot(range(9), ref, '--', color='#d9480f', lw=1, label='pink-like guide (-3 dB/oct above 250 Hz)')
plt.xticks(range(9), ['63', '125', '250', '500', '1k', '2k', '4k', '8k', '16k']); plt.xlabel('octave band, Hz'); plt.ylabel('dBFS'); plt.grid(alpha=0.3); plt.legend()
plt.title('Octave-band levels'); plt.tight_layout(); plt.savefig(os.path.join(OUT, 'octaves.png')); plt.close()

# --- steady narrow tones above 2 kHz lasting more than half a second
f2, t2, S2 = signal.spectrogram(mono, SR, window='hann', nperseg=4096, noverlap=2048, mode='magnitude')
d2 = 20 * np.log10(S2 + 1e-9)
med = signal.medfilt2d(d2.astype(np.float32), kernel_size=(31, 1))
# a tone counts when it stands 14 dB out of its neighbourhood and is within 45 dB of the loudest bin of the mix
tonal = (d2 - med > 14) & (d2 > d2.max() - 45) & (f2[:, None] > 2000)
hop_s = 2048 / SR
longest = 0.0
runs = []
for ri, row in enumerate(tonal):
    run = 0
    for j, v in enumerate(row):
        run = run + 1 if v else 0
        longest = max(longest, run * hop_s)
        if run * hop_s > 0.5 and (j == len(row) - 1 or not row[j + 1]):
            runs.append((round(float(run * hop_s), 2), round(float(f2[ri])), round(float(t2[j] - run * hop_s), 1), round(float(d2[ri, j - run // 2] - d2.max()))))
runs.sort(reverse=True)
if os.environ.get('AUD_DEBUG'): print('tonal runs (s, Hz, start):', runs[:14])

# --- joins, DC, clipping, mono
diff = np.abs(np.diff(mono))
join = abs(mono[0] - mono[-1])
rms = lambda s: 10 * np.log10(np.mean(s ** 2) + 1e-15)
mono_k = signal.lfilter(b2, a2, signal.lfilter(b1, a1, mono))
stereo_corr = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1])
mono_drop = 10 * np.log10(2 * np.mean(mono_k[SR:] ** 2) / np.mean(p[SR:]))
report = {
    'source': os.path.basename(src), 'seconds': len(x) / SR,
    'integrated_LUFS': integrated, 'loudness_range_LU': lra, 'true_peak_dBTP': truepeak,
    'sample_peak_dBFS': float(20 * np.log10(np.abs(x).max())), 'clipped_samples': int((np.abs(x) >= 0.999).sum()),
    'dc_offset': [float(x[:, 0].mean()), float(x[:, 1].mean())],
    'octave_band_dBFS': {str(c): round(float(v), 1) for c, v in bands.items()},
    'below_60Hz_relative_to_total_dB': round(float(sub - allp), 1),
    'above_12kHz_relative_to_total_dB': round(float(10 * np.log10(P[freqs > 12000].sum() + 1e-15) - allp), 1),
    'max_short_term_change_within_1s_dB': round(float(step1), 2),
    'longest_steady_tone_above_2kHz_s': round(float(longest), 3),
    'stereo_correlation': round(stereo_corr, 3), 'mono_fold_down_loudness_change_dB': round(float(mono_drop), 2),
    'loop_join': {'sample_step_at_join': float(join), 'p99_sample_step_elsewhere': float(np.percentile(diff, 99)),
                  'rms_last_100ms_dB': round(float(rms(mono[-4800:])), 1), 'rms_first_100ms_dB': round(float(rms(mono[:4800])), 1)},
}
json.dump(report, open(os.path.join(OUT, 'report.json'), 'w'), indent=2)
print(json.dumps(report, indent=2))
