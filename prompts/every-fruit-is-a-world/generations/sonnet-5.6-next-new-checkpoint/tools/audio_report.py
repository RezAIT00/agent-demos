"""Prove the soundtrack is easy on the ear.  python -I tools/audio_report.py <audio or video file> <outdir>

spectrogram.png, short_term_loudness.png, octave_bands.png, ebur128.txt, astats.txt, report.json
"""
import sys, os, re, json, subprocess
import numpy as np
from scipy import signal
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
SR = 48000
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vn', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], stdout=subprocess.PIPE, check=True).stdout
x = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
mono = x.mean(axis=1)
name = os.path.basename(src)


def ff(filt):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', src, '-vn', '-af', filt, '-f', 'null', '-'], stderr=subprocess.PIPE, check=True)
    return p.stderr.decode('utf-8', 'replace')


eb = ff('ebur128=peak=true:framelog=verbose')
ebv = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-v', 'verbose', '-i', src, '-vn', '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'], stderr=subprocess.PIPE, check=True).stderr.decode('utf-8', 'replace')
open(os.path.join(out, 'ebur128.txt'), 'w').write(f'ffmpeg -i {name} -af ebur128=peak=true\n\n' + eb[eb.index('Summary:'):])
ast = ff('astats')
open(os.path.join(out, 'astats.txt'), 'w').write(f'ffmpeg -i {name} -af astats\n\n' + '\n'.join(l.split('] ', 1)[1] for l in ast.splitlines() if 'Parsed_astats' in l and '] ' in l))
summ = eb[eb.index('Summary:'):]
I = float(re.search(r'I:\s+(-?[\d.]+) LUFS', summ).group(1))
TP = float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', summ).group(1))
LRA = float(re.search(r'LRA:\s+(-?[\d.]+) LU', summ).group(1))
st = [(float(a), float(m), float(s)) for a, m, s in re.findall(r't:\s*([\d.]+)\s+TARGET:.*?M:\s*(-?[\d.]+)\s+S:\s*(-?[\d.]+)', ebv)]

# spectrogram, 0-20 kHz, 80 dB
f, t, S = signal.spectrogram(mono, SR, window='hann', nperseg=4096, noverlap=4096 - 480, mode='magnitude')
db = 20 * np.log10(S + 1e-9)
db -= db.max()
fig, ax = plt.subplots(2, 1, figsize=(16, 10), sharex=True)
for a, top, scale in ((ax[0], 20000, 'linear'), (ax[1], 6000, 'linear')):
    m = f <= top
    a.pcolormesh(t, f[m] / 1000, db[m], vmin=-85, vmax=0, cmap='magma', shading='auto')
    a.set_ylabel('kHz')
    for c in (0, 10, 15, 20, 25, 37.5):
        a.axvline(c, color='#3cf', lw=0.6, alpha=0.6)
ax[0].set_title(f'{name}: spectrogram (blue lines = cuts and the drop)')
ax[1].set_title('0-6 kHz detail')
ax[1].set_xlabel('s')
plt.tight_layout()
plt.savefig(os.path.join(out, 'spectrogram.png'), dpi=110)
plt.close()

# short-term loudness
fig, ax = plt.subplots(figsize=(16, 4))
ax.plot([a for a, _, _ in st], [s if s > -80 else np.nan for _, _, s in st], label='short-term (3 s)', color='#222')
ax.plot([a for a, _, _ in st], [m if m > -80 else np.nan for _, m, _ in st], label='momentary (400 ms)', color='#c80', lw=0.8)
ax.axhline(I, color='#c33', ls='--', label=f'integrated {I} LUFS')
for c in (0, 10, 15, 20, 25, 37.5):
    ax.axvline(c, color='#3cf', lw=0.6)
ax.set_ylim(-34, -6)
ax.set_xlabel('s')
ax.set_ylabel('LUFS')
ax.legend(loc='lower left')
plt.tight_layout()
plt.savefig(os.path.join(out, 'short_term_loudness.png'), dpi=110)
plt.close()

# octave bands against a pink-like (-3 dB per octave in power density = flat per octave) reference
fp, P = signal.welch(mono, SR, nperseg=16384)
centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
levels = []
for c in centres:
    m = (fp >= c / 2 ** 0.5) & (fp < min(c * 2 ** 0.5, SR / 2))
    levels.append(10 * np.log10(P[m].sum() * (fp[1] - fp[0]) + 1e-20))
fig, ax = plt.subplots(figsize=(10, 4.5))
ax.bar(range(len(centres)), np.array(levels) - min(levels) + 3, bottom=min(levels) - 3, color='#48a')
ref = [levels[3] - 3.0 * (i - 3) for i in range(len(centres))]
ax.plot(range(len(centres)), ref, 'o--', color='#c33', label='-3 dB per octave guide (through 500 Hz)')
ax.plot(range(len(centres)), [levels[3]] * len(centres), ':', color='#555', label='flat (pink noise measured per octave)')
ax.set_xticks(range(len(centres)), [str(c) if c < 1000 else f'{c // 1000}k' for c in centres])
ax.set_ylabel('band level, dBFS')
ax.legend()
ax.set_title('Octave band levels')
plt.tight_layout()
plt.savefig(os.path.join(out, 'octave_bands.png'), dpi=110)
plt.close()

# steady tones above 2 kHz: a narrow peak 15 dB over its neighbourhood that stays put for more than 0.5 s
f2, t2, S2 = signal.spectrogram(mono, SR, window='hann', nperseg=4096, noverlap=3072, mode='magnitude')
D = 20 * np.log10(S2 + 1e-9)
from scipy.ndimage import median_filter
med = median_filter(D, size=(41, 1))
tonal = ((D - med) > 15) & (D > D.max() - 45)
hi = f2 > 2000
longest, where = 0.0, None
for fi, row in zip(f2[hi], tonal[hi]):
    run = 0
    for k, v in enumerate(row):
        run = run + 1 if v else 0
        if run * (t2[1] - t2[0]) > longest:
            longest, where = run * (t2[1] - t2[0]), (round(float(fi)), round(float(t2[k]), 2))
# share of energy per region
tot = P.sum()
share = {k: round(float(P[(fp >= a) & (fp < b)].sum() / tot * 100), 2) for k, a, b in (('<60Hz', 0, 60), ('2-5kHz', 2000, 5000), ('>12kHz', 12000, 24000))}
# click check: largest sample-to-sample jump
jump = float(np.abs(np.diff(x, axis=0)).max())
corr = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1])
mono_loss = float(10 * np.log10(np.mean(mono ** 2) / np.mean(x ** 2)))
steps = [st[i][2] - st[i - 10][2] for i in range(10, len(st)) if st[i - 10][2] > -60 and st[i][0] > 3.5]
rep = dict(integrated_lufs=I, true_peak_dbtp=TP, loudness_range_lu=LRA,
           max_short_term_rise_per_second_lu=round(max(steps), 2) if steps else None,
           octave_bands_dbfs={str(c): round(float(v), 1) for c, v in zip(centres, levels)},
           energy_share_percent=share, longest_steady_tone_above_2kHz_s=round(float(longest), 3), longest_tone_hz_and_end_s=where,
           largest_sample_step=round(jump, 3), dc_offset=[float(f'{v:.2e}') for v in x.mean(axis=0)],
           stereo_correlation=round(corr, 3), mono_downmix_level_change_db=round(mono_loss, 2))
json.dump(rep, open(os.path.join(out, 'report.json'), 'w'), indent=1)
print(json.dumps(rep))
