"""record/spectrogram_compare.png: the mix that was cut, the audio decoded from
the groove geometry, and what is left after subtracting one from the other."""
import json, os, sys
import numpy as np
from scipy import signal
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from clickscan import load

rec = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'record')
a, sr = load(os.path.join(rec, 'song_mix.wav'))
b, _ = load(os.path.join(rec, 'song_decoded_from_groove.wav'))
info = json.load(open(os.path.join(rec, 'decoded_vs_original.json')))
n = min(a.shape[1], b.shape[1])
a, b = a[:, :n], b[:, :n]

def spec(v):
    f, t, S = signal.stft(v, sr, window='hann', nperseg=4096, noverlap=3584, boundary=None, padded=False)
    P = 20 * np.log10(np.abs(S) + 1e-9)
    logf = np.geomspace(30, 22000, 520)
    return np.array([np.interp(logf, f, P[:, i]) for i in range(P.shape[1])]).T, t, logf

fig, axes = plt.subplots(3, 1, figsize=(17, 13), dpi=100, sharex=True)
titles = ['original mix (fed to the cutting lathe), left channel',
          f"decoded from the groove geometry (SNR {info['left']['all']['snr_db']} dB L, {info['right']['all']['snr_db']} dB R)",
          'difference, decoded minus original (surface roughness, tracing distortion, dust clicks)']
for ax, v, title in zip(axes, [a[0], b[0], b[0] - a[0]], titles):
    img, t, logf = spec(v)
    m = ax.imshow(img, origin='lower', aspect='auto', cmap='magma', vmin=-120, vmax=-20, extent=[t[0], t[-1], 0, len(logf)])
    ticks = [50, 100, 250, 500, 1000, 2000, 5000, 10000, 20000]
    ax.set_yticks([np.interp(np.log(v_), np.log(logf), np.arange(len(logf))) for v_ in ticks])
    ax.set_yticklabels([str(v_) for v_ in ticks])
    ax.set_title(title, fontsize=11)
    ax.set_ylabel('Hz')
    fig.colorbar(m, ax=ax, label='dB', pad=0.01)
axes[-1].set_xlabel('groove time (s): 0 = the Edge of the Song')
fig.tight_layout()
fig.savefig(os.path.join(rec, 'spectrogram_compare.png'))
print('written')
