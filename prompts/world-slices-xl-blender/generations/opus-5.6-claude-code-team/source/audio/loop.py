"""Is the mix exactly as long as the film, and does its end run into its beginning? python audio/loop.py [file] [frames at 30 per second] [folder] -> numbers and audio/out/check/loop.png, loop_seam.wav (last 6 s + first 6 s)"""
import sys, os, wave, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); p = sys.argv[1] if len(sys.argv) > 1 else "audio/out/mix.wav"; FR, FPS = int(sys.argv[2]) if len(sys.argv) > 2 else 2221, 30; CK = sys.argv[3] if len(sys.argv) > 3 else "audio/out/check"
w = wave.open(p); sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes(); b = np.frombuffer(w.readframes(n), np.uint8).reshape(n, ch, sw); print(f"{p}: {sr} Hz, {ch} channels, {sw * 8} bit, {n} samples = {n / sr:.4f} s; film {FR}/{FPS} = {FR / FPS:.4f} s = {FR * sr / FPS:.1f} samples ->", "SAME LENGTH" if n == FR * sr // FPS else "WRONG LENGTH")
v = np.zeros((n, ch), np.int64)
for k in range(sw): v |= b[..., k].astype(np.int64) << (8 * k)
x = np.where(v >= 1 << (8 * sw - 1), v - (1 << 8 * sw), v) / float(1 << (8 * sw - 1)); y = np.vstack([x, x]); s = n; db = lambda a: 20 * np.log10(max(np.sqrt((a ** 2).mean()), 1e-9))
d = np.abs(np.diff(y, axis=0)).max(1); near = d[s - sr // 2:s + sr // 2]; print(f"step at the seam {d[s - 1]:.5f}; steps within half a second: median {np.median(near):.5f}, 99.9 % {np.quantile(near, .999):.5f} ->", "no click" if d[s - 1] <= np.quantile(near, .999) else "CLICK")
d2 = np.abs(np.diff(y, 2, axis=0)).max(1); q = d2[s - sr // 2:s + sr // 2]; print(f"kink at the seam {d2[s - 2:s + 1].max():.5f}; 99.9 % nearby {np.quantile(q, .999):.5f} ->", "smooth" if d2[s - 2:s + 1].max() <= np.quantile(q, .999) * 1.2 else "KINK")
print("level every 0.25 s around the seam (dB):", " ".join(f"{db(y[s + int(t * sr):s + int((t + .25) * sr)]):.1f}" for t in np.arange(-2, 0, .25)), "|", " ".join(f"{db(y[s + int(t * sr):s + int((t + .25) * sr)]):.1f}" for t in np.arange(0, 2, .25)))
jumps = np.array([abs(db(y[i:i + sr // 4]) - db(y[i - sr // 4:i])) for i in range(sr // 4, n - sr // 4, sr // 8)]); j = abs(db(y[s:s + sr // 4]) - db(y[s - sr // 4:s])); print(f"level change over the seam {j:.1f} dB; elsewhere in the mix median {np.median(jumps):.1f}, 90 % {np.quantile(jumps, .9):.1f}, largest {jumps.max():.1f}")
for lo, hi in ((20, 150), (150, 1000), (1000, 5000), (5000, 16000)):
    f = np.fft.rfftfreq(sr // 2, 1 / sr); e = lambda a: 10 * np.log10((np.abs(np.fft.rfft(a.mean(1) * np.hanning(len(a))))[(f >= lo) & (f < hi)] ** 2).mean() + 1e-12); print(f"  {lo}-{hi} Hz: before {e(y[s - sr // 2:s]):.1f}, after {e(y[s:s + sr // 2]):.1f} dB")
print("clipped samples:", int((np.abs(x) >= 1 - 1e-6).sum()), " mean (offset):", np.round(x.mean(0), 6))
os.makedirs(CK, exist_ok=True); o = wave.open(CK + "/loop_seam.wav", "w"); o.setnchannels(ch); o.setsampwidth(2); o.setframerate(sr); o.writeframes((np.clip(y[s - 6 * sr:s + 6 * sr], -1, 1) * 32767).astype("<i2").tobytes()); o.close()
