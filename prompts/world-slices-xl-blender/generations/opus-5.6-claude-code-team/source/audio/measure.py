"""python audio/measure.py [dir ...]  Measures every downloaded candidate, 6 at a time -> measures.json
dur, sr, ch, LUFS, peak dB, clipped samples, noise floor (5th percentile 50 ms RMS, dB), crest, centroid, low/mid/high energy share, stereo width, hum, speech score, onset times."""
import os, sys, json, glob, subprocess, concurrent.futures as cf, numpy as np
from scipy import signal
H = os.path.dirname(os.path.abspath(__file__)); FF = r"{{FFMPEG}}"
def load(p, sr=48000, dur=120):
    r = subprocess.run([FF, "-v", "error", "-t", str(dur), "-i", p, "-f", "f32le", "-ac", "2", "-ar", str(sr), "-"], capture_output=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, 2)
def kweight(x, sr=48000):
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]
    b2, a2 = [1, -2, 1], [1, -1.99004745483398, .99007225036621]
    return signal.lfilter(b2, a2, signal.lfilter(b1, a1, x, axis=0), axis=0)
def lufs(x, sr=48000):
    y = kweight(x); n = int(.4 * sr); h = int(.1 * sr)
    if len(y) < n: y = np.pad(y, ((0, n - len(y)), (0, 0)))
    c = np.cumsum(np.vstack([[0, 0], y.astype(np.float64) ** 2]), 0); i = np.arange(0, len(y) - n + 1, h); z = ((c[i + n] - c[i]) / n).sum(1)
    l = -.691 + 10 * np.log10(z + 1e-12); g = z[l > -70]
    if not len(g): return -99.
    t = -.691 + 10 * np.log10(g.mean()) - 10; g = z[l > max(-70, t)]; return float(-.691 + 10 * np.log10(g.mean()))
def one(p):
    try:
        x = load(p); sr = 48000
        if len(x) < 2000: return p, None
        m = x.mean(1); w = 2400; k = len(m) // w; r = 20 * np.log10(np.sqrt((m[:k * w].reshape(k, w) ** 2).mean(1)) + 1e-7) if k > 1 else np.array([-99.])
        f, P = signal.welch(m, sr, nperseg=min(8192, len(m))); tot = P.sum() + 1e-20; sh = lambda a, b: float(P[(f >= a) & (f < b)].sum() / tot)
        # highest frequency with real content: lossy or upsampled sources stop early
        dB = 10 * np.log10(P / P.max() + 1e-14); top = float(f[np.nonzero(dB > -85)[0][-1]])
        # speech: 3-6 Hz syllable modulation of the 300-3000 Hz band against its other modulation
        sos = signal.butter(4, [300, 3000], "bandpass", fs=sr, output="sos"); e = np.abs(signal.sosfilt(sos, m)); q = sr // 100; e = e[:len(e) // q * q].reshape(-1, q).mean(1)
        sp = 0.
        if len(e) > 400: ff, Pm = signal.welch(e / (e.mean() + 1e-9), 100, nperseg=min(400, len(e))); sp = float(Pm[(ff > 2.5) & (ff < 7)].sum() / (Pm[(ff > .3)].sum() + 1e-12) * sh(200, 4000))
        # tonal: spectral flatness
        fl = float(np.exp(np.log(P[(f > 60) & (f < 12000)] + 1e-16).mean()) / (P[(f > 60) & (f < 12000)].mean() + 1e-16))
        s = x[:, 0] - x[:, 1]; wd = float(np.sqrt((s ** 2).mean()) / (np.sqrt((m ** 2).mean()) * 2 + 1e-9))
        fx = np.maximum(0, np.diff(r)); on = [round(float((i + 1) * .05), 2) for i in np.argsort(-fx)[:5] if fx[i] > 6]
        d = dict(dur=round(len(x) / sr, 2), lufs=round(lufs(x), 1), peak=round(float(20 * np.log10(np.abs(x).max() + 1e-9)), 1), clip=int((np.abs(x) > .999).sum()), floor=round(float(np.percentile(r, 5)), 1), loud=round(float(np.percentile(r, 95)), 1), centroid=round(float((f * P).sum() / tot)), sub=round(sh(20, 90), 3), low=round(sh(20, 250), 3), mid=round(sh(250, 4000), 3), high=round(sh(4000, 20000), 3), top=round(top), flat=round(fl, 4), speech=round(sp, 3), width=round(wd, 3), onsets=on)
        return p, d
    except Exception as e: return p, dict(err=str(e)[:120])
if __name__ == "__main__":
    J = os.path.join(H, "measures.json"); M = json.load(open(J)) if os.path.exists(J) else {}
    ps = [p for p in glob.glob(os.path.join(H, "downloads", "**", "*.*"), recursive=True) if p.lower().endswith((".mp3", ".ogg", ".oga", ".wav", ".flac"))]
    rel = lambda p: os.path.relpath(p, H).replace("\\", "/"); ps = [p for p in ps if rel(p) not in M]
    with cf.ProcessPoolExecutor(6) as ex:
        for p, d in ex.map(one, ps):
            if d: M[rel(p)] = d
    json.dump(M, open(J, "w"), indent=0); print(len(M), "measured", len(ps), "new")
