"""Sound proof:  python tools/audio.py soundtrack.wav|the-zipper.mp4 [outdir]"""
import sys, subprocess, os, json, re, numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from scipy.signal import spectrogram, lfilter
src = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else 'audio_report'; os.makedirs(out, exist_ok=True); ff = lambda af: subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', src, '-vn', '-af', af, '-f', 'null', '-'], capture_output=True, text=True).stderr
eb = ff('ebur128=peak=true:framelog=verbose'); open(f'{out}/ebur128.txt', 'w').write(eb[eb.find('Input #0'):]); st = ff('astats=metadata=0:measure_perchannel=all'); open(f'{out}/astats.txt', 'w').write(st[st.find('Input #0'):])
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vn', '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], capture_output=True).stdout; x = np.frombuffer(raw, np.float32).reshape(-1, 2); sr = 48000
b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]; y = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], lfilter(b1, a1, x, axis=0), axis=0); e = np.concatenate([[0], np.cumsum((y ** 2).sum(1))]); tt = np.arange(0, len(x) / sr, .1)
def loud(win):  # the film loops, so the window wraps round
    n = len(x); w = int(win * sr); o = []
    for t in tt:
        a = int(t * sr) - w // 2; b = a + w; s = e[min(b, n)] - e[max(a, 0)]; s += (e[n] - e[n + a]) if a < 0 else 0; s += e[b - n] if b > n else 0; o.append(-.691 + 10 * np.log10(s / w + 1e-12))
    return np.array(o)
S, M = loud(3), loud(.4); fig, ax = plt.subplots(figsize=(13, 4.5)); ax.plot(tt, M, color='#bbb', lw=1, label='momentary, .4 s'); ax.plot(tt, S, color='#222', lw=2, label='short-term, 3 s'); ax.axhline(-14, color='#c33', lw=1, label='target, integrated'); [ax.axvline(c, color='#39c', lw=.8, ls=':') for c in (5.602, 11.6, 16.999, 22.702, 28.19, 33.875)]; ax.set_xlim(0, 40); ax.set_ylim(-40, -5); ax.set_xlabel('seconds (dotted: the camera passes a zipper)'); ax.set_ylabel('LUFS'); ax.legend(loc='lower right'); plt.tight_layout(); plt.savefig(f'{out}/loudness.png', dpi=110); plt.close()
f, t, P = spectrogram(x.mean(1), sr, nperseg=4096, noverlap=3072); fig, ax = plt.subplots(figsize=(15, 7)); im = ax.pcolormesh(t, f[1:], 10 * np.log10(P[1:] + 1e-14), vmin=-115, vmax=-35, cmap='magma', rasterized=True); ax.set_yscale('log'); ax.set_ylim(30, 20000); ax.set_xlabel('seconds'); ax.set_ylabel('Hz'); plt.colorbar(im, label='dB/Hz'); plt.tight_layout(); plt.savefig(f'{out}/spectrogram.png', dpi=110); plt.close()
# steady tones above 2 kHz: a bin that stands 14 dB over its neighbourhood, and within 20 dB of its own peak, for longer than .5 s
dB = 10 * np.log10(P + 1e-14); lo = np.searchsorted(f, 2000); hop = t[1] - t[0]; worst = (0, 0, 0); from scipy.ndimage import median_filter; bg = median_filter(dB, size=(41, 1)); on = (dB - bg > 14) & (dB > -85)
for k in range(lo, len(f)):
    run = 0; top = -200
    for j, v in enumerate(on[k]):
        top = max(top, dB[k, j]) if v else -200; run = run + 1 if v and dB[k, j] > top - 20 else 0  # an echo that has died away by 20 dB is no steady tone
        if run * hop > worst[0]: worst = (run * hop, float(f[k]), float(t[j]))
I = re.findall(r'I:\s+(-?[\d.]+) LUFS', eb)[-1]; TP = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', eb)[-1]; LRA = re.findall(r'LRA:\s+(-?[\d.]+) LU', eb)[-1]; band = lambda a, b: 10 * np.log10((P[(f >= a) & (f < b)].sum(0).mean()) + 1e-20); ms = x.mean(1)
res = {'integrated_LUFS': float(I), 'truePeak_dBTP': float(TP), 'LRA_LU': float(LRA), 'duration_s': len(x) / sr, 'shortTerm_min': float(S.min()), 'shortTerm_max': float(S.max()), 'largest_1s_step_LU': float(np.abs(S[10:] - S[:-10]).max()), 'dc': [float(v) for v in x.mean(0)], 'clipped': int((np.abs(x) >= 1).sum()), 'join_step': float(np.abs(x[0] - x[-1]).max()), 'typical_step': float(np.abs(np.diff(x, axis=0)).mean()), 'mono_loss_dB': float(10 * np.log10((ms ** 2).mean() / ((x ** 2).sum(1).mean() / 2))), 'longest_steady_tone_above_2kHz_s': {'seconds': round(worst[0], 3), 'Hz': round(worst[1]), 'at': round(worst[2], 2)}, 'band_dB': {'20-80': band(20, 80), '80-250': band(80, 250), '250-2000': band(250, 2000), '2000-5000': band(2000, 5000), '5000-16000': band(5000, 16000)}}
J = lambda v: float(v); json.dump(res, open(f'{out}/summary.json', 'w'), indent=1, default=J); print(json.dumps(res, indent=1, default=J))
