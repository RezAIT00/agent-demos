"""For every cue of a mix script: window in the fast and slow film, length of the recording, does it run dry or loop. python audio/slow_audit.py [mix file]"""
import sys; from engine import *
src = open(os.path.join(H, sys.argv[1] if len(sys.argv) > 1 else "mix.py"), encoding="utf-8").read(); src = src[src.index("# ---- air"):src.index("# ---- music:")]
class A(Mix):
    def bed(s, name, i, f0, f1, level, fade=(1., 1.), bus="bed", lo=60, hi=None, rate=1., gain=None): a, b = s.f.T(f0), s.f.T(f1); b += s.f.sec * (b <= a); x = s.clip(i, lo, hi, rate); s.o.append(("bed", name, i, a - fade[0] / 2, b + fade[1] / 2, len(x) / SR, 0, None, level))
    def hit(s, name, i, f, level, rate=1., pan=0., lo=30, hi=None, dur=None, at=None, bus="hit", fade=(.01, .3), pre=.4, sec=None): s.o.append(("hit", name, i, s.f.T(f) if sec is None else sec, None, 0, 0, None, level))
    def spot(s, name, i, cc, p, f0, f1, level, ref=30., roll=1., fade=(.5, .9), bus="spot", lo=60, hi=None, rate=1., near=False, doppler=0., at=None, steady=False, width=.35, p1=None):
        a, b = s.f.T(f0) - fade[0] / 2, s.f.T(f1) + fade[1] / 2; n = int((b - a) * SR); tc = np.arange(0, b - a + .01, .01) + a; W = s.f.world(cc, p, tc)
        if p1 is not None: q = ((tc - tc[0]) / (tc[-1] - tc[0]))[:, None]; W = W * (1 - q) + s.f.world(cc, p1, tc) * q
        d = np.linalg.norm(W - s.f.at(s.f.pos, tc), axis=1); x = s.clip(i, lo, hi, rate); k = d.argmin(); e = signal.fftconvolve((x ** 2).sum(1), np.ones(SR // 5) / (SR // 5), "same"); st = at * SR if at is not None else (int(e.argmax()) - (tc[k] - a) * SR if near else (0 if steady else max(0, int(e.argmax()) - .35 * n)))
        s.o.append(("steady" if steady else "spot", name, i, a, b, len(x) / SR, st / SR, (tc[k], round(float(d[k])), ref), level))
res = {}
for nm, p in (("fast", "renders/frames/flight.json"), ("slow", "slow/flight_slow.json")):
    F = Film(os.path.join(R, p)); m = A(F); m.o = []; T, bed, hit, spot = F.T, m.bed, m.hit, m.spot; tt = np.arange(F.L) / SR; m.room = lambda *a, **k: None; exec(src, globals()); res[nm] = m.o
fa, sl = res["fast"], res["slow"]; print("kind | name | clip | fast start+dur | slow start+dur | recording s | note")
for i, s in enumerate(sl):
    if s[0] == "hit": continue
    f = next((q for q in fa if q[1] == s[1] and q[0] == s[0]), None); D = s[4] - s[3]; n = []
    if s[0] in ("bed", "steady"): need = D + (1 if s[0] == "steady" else 0); n += [f"LOOPS x{need / s[5]:.1f}"] if need > s[5] else []
    else:
        if s[6] < -.05: n.append(f"SILENT first {-s[6]:.1f} s")
        if s[6] + D > s[5] + .05: n.append(f"RUNS DRY after {s[5] - s[6]:.1f} of {D:.1f} s")
    print(s[0], "|", s[1], "|", str(s[2])[:24], "|", f"{f[3]:.1f}+{f[4] - f[3]:.1f}" if f else "-", "|", f"{s[3]:.1f}+{D:.1f}", "|", f"{s[5]:.1f}", "|", (f"near {s[7][0]:.1f}s {s[7][1]}m ref{s[7][2]:.0f} " if s[7] else "") + ", ".join(n))
