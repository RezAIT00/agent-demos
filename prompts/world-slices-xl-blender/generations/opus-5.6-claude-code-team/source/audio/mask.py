"""Is the music ever masked, and does any effect repeat audibly? Measures the finished mix, changes nothing in audio/out.
python tools/ws.py cpu -- <python> audio/mask.py      (about a minute) -> audio/out/check/mask.txt
Builds the mix again in memory from audio/mix.py (same cues, same levels, own folder audio/out/check) to get music and everything else apart at full bandwidth."""
import os, sys, json, time, numpy as np; t0 = time.time()
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); CH = os.path.join(H, "out", "check"); os.makedirs(CH, exist_ok=True)
S = open(os.path.join(H, "mix.py"), encoding="utf-8").read(); assert S.count('OUT = os.path.join(H, "out")') == 1; S = S.replace('OUT = os.path.join(H, "out")', 'OUT = os.path.join(H, "out", "check")'); sys.argv = [sys.argv[0], sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(H), "flight", "work", "flight_0250.json")]      # the flight the finished mix was made with
G = {"__file__": os.path.join(H, "mix.py"), "__name__": "mixcheck"}; exec(compile(S, "mix.py", "exec"), G)
import soundfile as sf
from scipy import signal
from scipy.ndimage import uniform_filter1d
g = lambda k: G[k]; SR, m, SIL, GA, keep, F, T, db = map(g, ("SR", "m", "SIL", "GA", "keep", "F", "T", "db")); k0, ring, wet = g("k0"), g("ring"), g("wet"); out = []
def say(*a): s = " ".join(str(x) for x in a); out.append(s); print(s, flush=True)
a, b = sf.read(os.path.join(H, "out", "mix.wav")), sf.read(os.path.join(CH, "mix.wav")); say("same as the finished mix: largest difference", round(float(20 * np.log10(np.abs(a[0] - b[0]).max() + 1e-9)), 1), "dBFS")
mu = m.b("music").astype(np.float64) * db(GA["music"]) * SIL[:, None]; mu[k0:k0 + len(ring)] += ring; mu -= m.b("music") * SIL[:, None] * (1 - wet)[:, None] * .6; B = {n: m.b(n).astype(np.float64) * db(GA[n]) * (1 if n in keep else SIL[:, None]) for n in GA if n in m.bus and n != "music"}; fx = sum(B.values())
# ---- 1. masking: 24 bands of hearing (Bark), the effects spread into neighbouring bands, music counts as heard in a band when it is no more than 4 dB below that
N, HOP = 4096, 2400; fr = np.fft.rfftfreq(N, 1 / SR); bark = 13 * np.arctan(.00076 * fr) + 3.5 * np.arctan((fr / 7500) ** 2); bi = np.clip(bark.astype(int), 0, 23); f_ = np.maximum(fr, 10); A = (12194 ** 2 * f_ ** 4 / ((f_ ** 2 + 20.6 ** 2) * np.sqrt((f_ ** 2 + 107.7 ** 2) * (f_ ** 2 + 737.9 ** 2)) * (f_ ** 2 + 12194 ** 2))) ** 2 * 1.585; win = np.hanning(N)
def bands(x):
    x = np.vstack([x, x[:N]]); n = (len(x) - N) // HOP; E = np.zeros((n, 24), np.float64)
    for c in (0, 1):
        for i in range(0, n, 200): j = np.arange(i, min(n, i + 200)); P = np.abs(np.fft.rfft(x[j[:, None] * HOP + np.arange(N), c] * win, axis=1)) ** 2 * A; E[j] += np.stack([P[:, bi == q].sum(1) for q in range(24)], 1)
    return uniform_filter1d(E, 7, axis=0)
dz = np.arange(24)[None] - np.arange(24)[:, None]; SP = 10 ** (-np.where(dz >= 0, 10. * dz, -25. * dz) / 10)            # [from, to]: 10 dB per band upwards, 25 downwards
Em, Ex = bands(mu), bands(fx); heard = Em > (Ex @ SP) * 10 ** -.4; w = Em ** .3; share = (w * heard).sum(1) / np.maximum(w.sum(1), 1e-12); t = np.arange(len(share)) * HOP / SR + N / SR / 2; lead = 10 * np.log10(np.maximum(Em.sum(1), 1e-9) / np.maximum(Ex.sum(1), 1e-9)); quiet = np.interp(t, np.arange(F.L) / SR, SIL) < db(-9)
FA, FB, SL = T(1366), T(1622), T(1752)
def runs(mask):
    i = np.where(np.diff(np.r_[0, mask.astype(int), 0]))[0].reshape(-1, 2); return [(round(float(t[p]), 1), round(float(t[min(q, len(t)) - 1]), 1)) for p, q in i if (q - p) * HOP / SR >= .4]
for n, p, q in (("fold", FA, FB), ("whole film", 0, F.sec)):
    k = (t >= p) & (t <= q) & ~quiet; say(f"{n} {p:.1f}-{q:.1f} s: music leads the effects by {np.median(lead[k]):+.1f} dB (median), at worst {lead[k].min():+.1f} dB at {t[k][lead[k].argmin()]:.1f} s | heard share of the music: median {np.median(share[k]) * 100:.0f} %, lowest {share[k].min() * 100:.0f} % at {t[k][share[k].argmin()]:.1f} s | under 50 % for 0.4 s or more: {runs((share < .5) & k)} | under 25 %: {runs((share < .25) & k)}")
say("planned quiet (not counted):", runs(quiet)); say("fold, second by second (music minus effects dB / heard share %):", " ".join(f"{s}:{np.median(lead[(t >= s) & (t < s + 1)]):+.0f}/{np.median(share[(t >= s) & (t < s + 1)]) * 100:.0f}" for s in range(int(FA), int(FB) + 1)))
lo = [(s, max(B, key=lambda n: (B[n][int(s * SR):int((s + .5) * SR)] ** 2).sum())) for s in np.arange(int(FA), FB, .5) if share[(t >= s) & (t < s + .5)].mean() < .6 and not quiet[(t >= s) & (t < s + .5)].any()]; say("fold, half seconds under 60 % and the loudest group there:", lo)
# ---- 2. repeats: 1 s fingerprints (40 mel bands, 20 steps) of every group and of the whole effect sum, compared with every other moment
mel = lambda f: 2595 * np.log10(1 + f / 700); e = np.linspace(mel(80), mel(14000), 42); W = np.maximum(0, np.minimum((mel(fr)[:, None] - e[:-2]) / (e[1:-1] - e[:-2]), (e[2:] - mel(fr)[:, None]) / (e[2:] - e[1:-1])))
def finger(x):
    x = x.mean(1); x = np.r_[x, x[:SR * 2]]; j = np.arange(0, F.L, HOP); P = np.concatenate([np.abs(np.fft.rfft(x[i[:, None] + np.arange(N)] * win, axis=1)) ** 2 @ W for i in np.array_split(j, 8)]); lev = 10 * np.log10(P.sum(1) + 1e-9); L = 10 * np.log10(P + P.max() * 1e-7); q = np.stack([np.roll(L, -k, 0) for k in range(20)], 1); q = q - q.mean(1, keepdims=True); q = q - q.mean(2, keepdims=True); q = q.reshape(len(j), -1); s = np.linalg.norm(q, axis=1); return (q / np.maximum(s, 1e-9)[:, None]).astype(np.float32), lev, s / np.sqrt(800)
Lm = finger(mu)[1]; total = finger(fx + mu); res = {}
for n, x in [*B.items(), ("all effects", fx), ("finished mix", fx + mu)]:
    q, lev, act = finger(x); C = q @ q.T; ii, jj = np.where(np.triu(C, 8) > .6); ok = [(float(C[i, j]), i, j) for i, j in zip(ii, jj) if min(lev[i], lev[j]) > max(lev.max() - 45, min(Lm[i], Lm[j]) - 14) and min(act[i], act[j]) > 1.2]; ok.sort(reverse=True); pick = []
    for c, i, j in ok:
        if all(abs(i - p) > 20 or abs(j - r) > 20 for _, p, r in pick): pick.append((c, i, j))
    res[n] = pick; say(f"repeats in {n}: {len(pick)}", "; ".join(f"{i * HOP / SR:.1f} s = {j * HOP / SR:.1f} s ({c:.2f}, in the finished mix {float(total[0][i] @ total[0][j]):.2f})" for c, i, j in pick[:10])); aud = sorted((float(total[0][i] @ total[0][j]), i, j) for c, i, j in pick)[::-1]; say("   still alike in the finished mix (over 0.5):", "; ".join(f"{i * HOP / SR:.1f} = {j * HOP / SR:.1f} s ({v:.2f})" for v, i, j in aud if v > .5) or "none")
U = {}; [U.setdefault(c["clip"], []).append((c["film_s"], c["sound"])) for c in m.log]
say("recordings used more than once:", len([1 for v in U.values() if len(v) > 1])); [say("  ", k[:40], "|", "; ".join(f"{s:.1f} {n}" for s, n in sorted(v))) for k, v in U.items() if len(v) > 1]
open(os.path.join(CH, "mask.txt"), "w", encoding="utf-8").write("\n".join(out)); np.savez(os.path.join(CH, "mask.npz"), t=t, share=share, lead=lead, quiet=quiet); print("done", round(time.time() - t0, 1), "s")
