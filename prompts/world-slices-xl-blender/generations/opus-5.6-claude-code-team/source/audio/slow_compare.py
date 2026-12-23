"""Slow mix against fast mix, land by land: loudness of the whole, of the music, of everything else; brightness; empty stretches. python audio/slow_compare.py"""
from engine import *; import soundfile as sf
A, B = Film(os.path.join(R, "renders/frames/flight.json")), Film(os.path.join(R, "slow/flight_slow.json")); P = [("slice", 1, 110), ("dive+gap", 110, 165), ("Japan", 165, 298), ("Egypt", 303, 448), ("Iceland", 453, 598), ("under water", 605, 638), ("Brazil", 642, 750), ("USA", 755, 898), ("India", 905, 1050), ("Australia", 1055, 1200), ("Kenya", 1205, 1350), ("Japan 2", 1355, 1445), ("tip+fold", 1448, 1522), ("eclipse hush", 1536, 1541), ("after eclipse", 1545, 1600), ("core", 1622, 1632), ("clouds", 1632, 1745), ("slam", 1752, 1799)]
def get(F, d, wav): x, _ = sf.read(os.path.join(H, d, wav) if wav else 0); z = np.load(os.path.join(H, d, "stems.npz")); st = {k: z[k].astype(np.float32) for k in z.files if k != "times"}; return F, x, st
D = [get(A, "out", "mix.wav"), get(B, "out_slow", "mix.wav")]; rms = lambda y: float(10 * np.log10((y ** 2).mean() + 1e-12)); print("land | whole fast slow | music fast slow | rest fast slow | air fast slow | over 5 kHz fast slow (dB rms)")
HI = [filt(d[1], 5000, None, 4) for d in D]
for n, a, b in P:
    r = []
    for (F, x, st), h in zip(D, HI): i, j = F.T(a), F.T(b); c = np.s_[int(i * SR):int(j * SR)]; q = np.s_[int(i * 8000):int(j * 8000)]; r.append((rms(x[c]), rms(st["music"][q]), rms(sum(v[q] for k, v in st.items() if k != "music")), rms(st["air"][q]), rms(h[c])))
    print(f"{n:14s} {B.T(a):6.1f}-{B.T(b):5.1f} |", " | ".join(f"{r[0][k]:6.1f} {r[1][k]:6.1f}" for k in range(5)))
F, x, st = D[1]; rest = sum(v for k, v in st.items() if k != "music"); w = 4000; e = 10 * np.log10((rest[:len(rest) // w * w].reshape(-1, w, 2) ** 2).mean((1, 2)) + 1e-12); m = 10 * np.log10((st["music"][:len(rest) // w * w].reshape(-1, w, 2) ** 2).mean((1, 2)) + 1e-12)
print("rest (no music), every second:", " ".join(f"{int(k / 2)}:{int(round(v))}" for k, v in enumerate(np.maximum(e[::2], e[1::2])[:113] if 0 else e) if k % 2 == 0)); print("music, every second:", " ".join(f"{int(k / 2)}:{int(round(v))}" for k, v in enumerate(m) if k % 2 == 0))
