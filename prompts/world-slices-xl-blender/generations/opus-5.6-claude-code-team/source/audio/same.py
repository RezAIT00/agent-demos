"""Do two moments of the finished mix contain the same piece of a recording? Waveform match (1.5 s window, +-0.6 s search, 150-6000 Hz): 1 = identical, under 0.15 = nothing in common. Reads audio/out/mix.wav only."""
import os, sys, json, numpy as np, soundfile as sf; from scipy import signal; from itertools import combinations
H = os.path.dirname(os.path.abspath(__file__)); D = sys.argv[1] if len(sys.argv) > 1 else "out"; x, SR = sf.read(os.path.join(H, D + "/mix.wav")); x = signal.sosfiltfilt(signal.butter(3, (150, 6000), "bandpass", fs=SR, output="sos"), x.mean(1)); x = signal.resample_poly(x, 1, 3); SR //= 3; n = len(x); C = json.load(open(os.path.join(H, D + "/cues.json"), encoding="utf-8")); U = {}
[U.setdefault(c["clip"], []).append((c["film_s"], c["sound"])) for c in C]; g = lambda t, d: x[(np.arange(int(d * SR)) + int(t * SR)) % n]
def match(a, b, d=1.5, s=.6):
    p = g(a, d); q = g(b - s, d + 2 * s); c = signal.fftconvolve(q, p[::-1], "valid"); e = np.sqrt(np.maximum((lambda z: z[len(p):] - z[:-len(p)])(np.concatenate([[0.], np.cumsum(q ** 2)])), 0) * (p ** 2).sum()); r = np.abs(c) / np.maximum(e, 1e-9); return float(r.max()), a, b - s + int(r.argmax()) / SR
base = [match(a, b)[0] for a, b in np.random.default_rng(0).uniform(0, n / SR, (60, 2)) if abs(a - b) > 3]; print("chance level: median %.2f, highest %.2f" % (np.median(base), max(base))); out = []
for k, v in U.items():
    short = any(w in v[0][1] for w in ("kangaroo", "seams"))
    for (a, na), (b, nb) in combinations(sorted(set(v)), 2):
        if na.startswith("air") and nb.startswith("air"): continue
        out.append(max(match(a + o, b + o, *((.3, .08) if short else (1.5, .6))) for o in ((0,) if short else (-1.2, -.4, .4, 1.2, 2.4))) + (na, nb, k[:22]))
out += [match(a, b) + ("candidate of mask.py", "", "") for a, b in (() if D != "out" else ((22.9, 43.8), (10.7, 23.), (11.4, 24.9), (10.6, 28.2), (22.6, 66.8), (15.4, 43.9), (15.4, 22.8)))]
for r in sorted((q for q in out if abs(q[1] - q[2]) > .15), reverse=True)[:22]: print("%.2f  %.1f s = %.1f s  %s / %s  %s" % r)
