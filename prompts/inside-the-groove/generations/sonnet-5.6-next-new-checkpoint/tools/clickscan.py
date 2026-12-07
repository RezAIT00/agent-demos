import sys, wave
import numpy as np
from scipy import signal

def load(path):
    w = wave.open(path, 'rb')
    sr, n, ch, bw = w.getframerate(), w.getnframes(), w.getnchannels(), w.getsampwidth()
    raw = np.frombuffer(w.readframes(n), dtype=np.uint8)
    if bw == 3:
        a = raw.reshape(-1, 3).astype(np.int32)
        v = (a[:, 0] | (a[:, 1] << 8) | (a[:, 2] << 16))
        v = np.where(v & 0x800000, v - 0x1000000, v).astype(np.float64) / 8388607.0
    else:
        v = np.frombuffer(raw.tobytes(), dtype=np.int16).astype(np.float64) / 32767.0
    return v.reshape(-1, ch).T, sr

if __name__ == '__main__':
    x, sr = load(sys.argv[1])
    sos = signal.butter(8, 9000, 'hp', fs=sr, output='sos')
    h = signal.sosfilt(sos, x.mean(0))
    # 2 ms energy of the >9 kHz band, compared with its local median
    win = int(0.002 * sr)
    e = np.array([np.sqrt(np.mean(h[i:i + win] ** 2) + 1e-20) for i in range(0, len(h) - win, win)])
    db = 20 * np.log10(e)
    med = np.array([np.median(db[max(0, i - 100):i + 100]) for i in range(len(db))])
    spikes = [(i * win / sr, db[i], db[i] - med[i]) for i in range(len(db)) if db[i] - med[i] > 10 and db[i] > -75]
    out, last = [], -1
    for t, level, rise in spikes:
        if t - last > 0.05:
            out.append((round(t, 3), round(level, 1), round(rise, 1)))
        last = t
    print('HF (>9 kHz) transients: (time s, level dBFS, rise dB)')
    print(out)
    print('max >9 kHz 2 ms rms dBFS:', round(db.max(), 1), ' median:', round(float(np.median(db)), 1))
    f, p = signal.welch(x.mean(0), sr, nperseg=16384)
    band = (f > 700) & (f < 1500)
    fb, pb = f[band], 10 * np.log10(p[band])
    print('700-1500 Hz PSD (Hz:dB) every ~40 Hz:', ' '.join(f'{int(a)}:{b:.0f}' for a, b in zip(fb[::14], pb[::14])))
