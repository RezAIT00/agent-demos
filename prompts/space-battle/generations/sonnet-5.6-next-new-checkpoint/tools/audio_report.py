# Inspect battle.wav (or any WAV/MP4 audio decoded with ffmpeg): spectrogram per
# shot, level timeline, clipping, clicks, DC, silences and sync of key hits.
# usage: python tools/audio_report.py battle.wav work/audio_marks.json work/audio/r [effects_only.wav]
import json, subprocess, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

SR = 48000
src, marks_file, out = sys.argv[1], sys.argv[2], sys.argv[3]
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vn', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
mono = x.mean(axis=1)
shots = [0, 4.5, 9, 13.5, 18, 21, 24, 34, 38, 43, 47, 50, 56, 60]
names = ['sunrise', 'dreadnought', 'arrival', 'salvo', 'impact', 'launch', 'ring chase', 'bullet time', 'swarm', 'charge', 'shot', 'lightfall', 'aftermath']

def db(v):
    return 20 * np.log10(np.maximum(v, 1e-9))

fig, axes = plt.subplots(5, 3, figsize=(24, 22))
axes = axes.ravel()
for i, name in enumerate(names):
    a, b = int(shots[i] * SR), int(shots[i + 1] * SR)
    seg = mono[a:min(b, len(mono))]
    ax = axes[i]
    ax.specgram(seg + 1e-12, NFFT=2048, Fs=SR, noverlap=1792, cmap='magma', vmin=-125, vmax=-35, xextent=(shots[i], shots[i + 1]))
    ax.set_yscale('symlog', linthresh=200)
    ax.set_ylim(20, 22000)
    rms = np.sqrt(np.mean(x[a:b] ** 2))
    ax.set_title(f'{i + 1}. {name}  {shots[i]}-{shots[i + 1]} s  rms {db(rms):.1f} dBFS  peak {db(np.abs(x[a:b]).max()):.1f}')
hop = SR // 100
n = len(mono) // hop
env = np.sqrt((x[:n * hop] ** 2).reshape(n, hop, 2).mean(axis=(1, 2)))
t = np.arange(n) / 100
axes[13].plot(t, db(env), lw=0.6)
for s in shots:
    axes[13].axvline(s, color='k', lw=0.4)
axes[13].set_ylim(-70, 0)
axes[13].set_title('10 ms RMS level (dBFS)')
axes[14].plot(np.arange(len(mono))[::24] / SR, x[::24, 0], lw=0.3)
axes[14].set_title('waveform (left)')
axes[14].set_ylim(-1, 1)
plt.tight_layout()
plt.savefig(out + '_spectrograms.png', dpi=70)

print('samples', len(x), 'duration', len(x) / SR)
print('sample peak dBFS', round(db(np.abs(x).max()), 2), ' samples >= 0.999:', int((np.abs(x) >= 0.999).sum()))
print('DC offset L/R', [float(f'{v:.2e}') for v in x.mean(axis=0)])
dc1 = np.abs(x[:60 * SR].reshape(60, SR, 2).mean(axis=1)).max()
print('worst 1 s DC', f'{dc1:.2e}')
# silences: 50 ms windows below -55 dBFS
w = SR // 20
m = len(mono) // w
lv = db(np.sqrt((x[:m * w] ** 2).reshape(m, w, 2).mean(axis=(1, 2))))
quiet = np.where(lv < -55)[0]
runs = []
for q in quiet:
    if runs and q == runs[-1][1] + 1:
        runs[-1][1] = q
    else:
        runs.append([q, q])
print('quiet spans (< -55 dBFS):', [(round(a * 0.05, 2), round((b + 1) * 0.05, 2)) for a, b in runs] or 'none')
# clicks: a second difference far above its own neighbourhood
d2 = np.abs(np.diff(x[:, 0], 2))
bl = 480
k = len(d2) // bl
blk = d2[:k * bl].reshape(k, bl)
med = np.median(blk, axis=1)
mx = blk.max(axis=1)
sus = np.where((mx > 0.35) & (mx > 40 * (med + 1e-4)))[0]
print('click suspects (isolated jumps):', len(sus), [round(float(s) * bl / SR, 3) for s in sus[:20]])
# sync: strongest rise of short-term energy near each picture event
marks = json.load(open(marks_file))
step = 48  # 1 ms
win = 240  # 5 ms

def load(path):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, dtype=np.float32).reshape(-1, 2).astype(np.float64)

def measure(sig, t0, half=0.12):
    a, b = int((t0 - half) * SR), int((t0 + half) * SR)
    # a first difference favours attacks over low rumble
    d = np.diff(sig[max(0, a - 1):b + win], axis=0)
    idx = np.arange(0, b - a, step)
    le = np.array([10 * np.log10(np.mean(d[i:i + win] ** 2) + 1e-10) for i in idx])
    # the attack is where the energy grows most in absolute terms
    lin = 10 ** (le / 10)
    L = 15 if half > 0.05 else 10
    grow = np.full(len(le), -1e18)
    for i in range(L, len(le) - L):
        grow[i] = lin[i:i + L].max() - lin[i - L:i].max()
    i = int(np.argmax(grow))
    base = le[i - L:i].max()
    j = max(0, i - 8)
    while j < len(le) - 1 and le[j] < base + 2:
        j += 1
    onset = (a + idx[j] + win * 0.75) / SR
    return onset, float(le[i:i + L].max() - base)

for label, sig in [('full mix', x)] + ([('effects without score', load(sys.argv[4]))] if len(sys.argv) > 4 else []):
    print(f'\nsync on the {label} (audio onset minus event time; frame = first 60 fps frame showing it)')
    worst, count = 0.0, 0
    for mk in marks:
        t0 = mk['t']
        onset, r = measure(sig, t0)
        off = (onset - t0) * 1000
        frame = np.ceil(t0 * 60 - 1e-6) / 60
        ok = r >= 4
        flag = '' if ok else '   (masked: rise too small to measure)'
        if ok and abs(off) > 34:
            near, nr = measure(sig, t0, 0.034)
            flag = f'   (a louder neighbour; own attack {(near - t0) * 1000:+.1f} ms, {nr:.1f} dB)'
        print(f"  {mk['name']:34s} event {t0:7.3f}  onset {onset:7.3f}  offset {off:+6.1f} ms  vs frame {(onset - frame) * 1000:+6.1f} ms  rise {r:4.1f} dB{flag}")
        if ok and mk['name'] != 'explosion':
            worst, count = max(worst, abs(off)), count + 1
    named = sum(1 for m in marks if m['name'] != 'explosion')
    print(f'  named key hits measurable: {count}/{named}, worst offset {worst:.1f} ms')
gap = x[int(49.94 * SR):int(50.035 * SR)]
hit = x[int(50.04 * SR):int(50.3 * SR)]
print('\nLightfall: gap rms', round(db(np.sqrt(np.mean(gap ** 2))), 1), 'dBFS, hit rms', round(db(np.sqrt(np.mean(hit ** 2))), 1), 'dBFS')
