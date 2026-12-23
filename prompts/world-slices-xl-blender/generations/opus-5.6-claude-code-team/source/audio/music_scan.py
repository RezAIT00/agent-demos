"""python audio/music_scan.py  Loudness curve, tempo and the best 60 s window of each music candidate -> stills/music_curves.png, music_scan.json
Window score: builds from 5 s to 45 s, loudest in 45-54 s, strong low end there, onsets near the eight cuts."""
import os, json, glob, numpy as np, concurrent.futures as cf
from scipy import signal
from measure import load, kweight, H
def scan(p):
    x = load(p, 24000, 900); sr = 24000; y = kweight(x, 48000); n = sr // 2; k = len(y) // n     # weighting only approximate at 24 kHz, same for all
    e = -.7 + 10 * np.log10((y[:k * n].reshape(k, n, 2) ** 2).mean(1).sum(1) + 1e-9)
    f, t, S = signal.stft(x.mean(1), sr, nperseg=1024, noverlap=1024 - 240); M = np.log1p(200 * np.abs(S)); fl = np.maximum(0, np.diff(M, axis=1)).mean(0); fl = fl - signal.medfilt(fl, 101)
    fl[fl < 0] = 0; ac = np.correlate(fl, fl, "full")[len(fl) - 1:]; lag = np.arange(len(ac)) / 100.; b = (lag > .35) & (lag < 1.2); bpm = 60 / lag[b][np.argmax(ac[b] * np.exp(-.5 * (np.log2(lag[b] / .55) / .7) ** 2))]
    s = signal.convolve(e, np.ones(4) / 4, "same"); best = []
    for o in range(0, max(1, k - 116), 1):                                                   # half-second steps
        w = s[o:o + 120]
        if len(w) < 116: continue
        mid, fold, op = w[10:90], w[90:108], w[:10]; tr = np.polyfit(np.arange(80), mid, 1)[0] * 80
        best.append((fold.mean() - mid.mean() + .5 * np.clip(tr, 0, 14) + .5 * (fold.mean() - np.sort(s)[-20:].mean()) - .4 * mid.std(), o / 2))
    best.sort(reverse=True); return p, dict(dur=round(len(x) / sr, 1), bpm=round(float(bpm), 1), curve=[round(float(v), 1) for v in e], best=[(round(float(a), 2), b) for a, b in best[:200:40]])
if __name__ == "__main__":
    ps = sorted(glob.glob(os.path.join(H, "downloads", "music", "*.*"))); ps = [p for p in ps if p.endswith((".mp3", ".oga"))]
    with cf.ProcessPoolExecutor(6) as ex: R = {os.path.basename(p): d for p, d in ex.map(scan, ps)}
    json.dump(R, open(os.path.join(H, "music_scan.json"), "w"))
    import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt; os.makedirs(os.path.join(H, "stills"), exist_ok=True); fig, ax = plt.subplots(len(R), 1, figsize=(15, 2.1 * len(R)))
    for a, (n, d) in zip(ax, R.items()):
        a.plot(np.arange(len(d["curve"])) / 2, d["curve"], lw=1); a.set_ylim(-45, -5); a.set_title(f"{n}  {d['bpm']} bpm  {d['dur']} s", loc="left", fontsize=9); a.grid(alpha=.3); o = d["best"][0][1] if d["best"] else 0; a.axvspan(o, o + 60, alpha=.12); a.axvspan(o + 45, o + 54, alpha=.25, color="orange")
        print(n, d["dur"], "s", d["bpm"], "bpm best", d["best"])
    plt.tight_layout(); plt.savefig(os.path.join(H, "stills", "music_curves.png"), dpi=70)
