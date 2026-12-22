"""Stability of the eye over time, proven on made-up arrays (no rendered sequences). ~30 s.   python post/test_temporal.py [part]    parts: adapt local noise lids sun flicker pan"""
import sys, os, math, subprocess, time
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import eye, adapt
bad = []
def check(n, ok, v): print(("ok   " if ok else "FAIL ") + n + ": " + v); bad.append(n) if not ok else None
def scene(w=960, h=540, x=0.0, seed=1):
    """a room wall with a bright window, a dark sofa, and leafy texture outside; x shifts it by (sub)pixels like a slow turn of the head"""
    r = np.random.default_rng(seed); t = cv2.GaussianBlur(r.standard_normal((h, w + 400), np.float32), (0, 0), 2.2); t /= t.std(); a = np.full((h, w + 400, 3), .12, np.float32) * np.float32((1.1, 1, .85)); a[60:330, 420:760] = np.float32((1.8, 2.2, 2.3)); a[190:330, 420:760] = np.float32((.7, 1.0, .3)); a[380:, 200:640] = .012
    a *= np.exp2(.35 * t)[:, :, None]; return cv2.warpAffine(a, np.float32([[1, 0, -x], [0, 1, 0]]), (w, h), flags=cv2.INTER_LINEAR)
ST = dict(frame=1, hfov=78.0, ev=.6, over=0, dark=0, strain=1.5, blink=[0.0], amb=.15, facesun=0, sun=None)
def t_adapt():
    n = 900; x = np.full(n, math.log2(.1)); x[300:] = math.log2(1.6); x = adapt.remember(x); check("memory leaves the doorway alone", x[301] - math.log2(.1) > 3.2 and np.diff(x[301:]).min() > -1e-9, f"step kept to {x[301] - math.log2(.1):.2f} of {math.log2(16):.2f} stops"); f, s = adapt.follow(x); e = adapt.settled(.45 * f + .55 * s) - adapt.settled(x); d = np.diff(e[301:])
    T = lambda e0, lim: next(i for i in range(len(e0)) if abs(e0[i]) < lim) / 30
    check("stepping out: no overshoot, always settling", d.max() < 1e-6, f"blinded {e[300]:+.2f} stops, below 1 stop after {T(e[300:], 1):.2f}s, below 0.3 after {T(e[300:], .3):.2f}s"); f, s = adapt.follow(-x); e = adapt.settled(.45 * f + .55 * s) - adapt.settled(-x)
    check("coming in", np.diff(e[301:]).min() > -1e-6, f"dark {e[300]:+.2f} stops, within 1 after {T(e[300:], 1):.2f}s, within 0.3 after {T(e[300:], .3):.2f}s")
    t = np.arange(n) / 30; x = adapt.remember(.5 * np.sin(2 * math.pi * t / 3)); f, s = adapt.follow(x); ev = adapt.settled(.45 * f + .55 * s); check("looking around (+-0.5 stop) does not pump", np.ptp(ev[300:]) < .45, f"exposure moves {np.ptp(ev[300:]):.2f} stops, fastest {np.abs(np.diff(ev)).max() * 30:.2f} stops/s")
    ev = adapt.track()["ev"]; check("whole film", np.abs(np.diff(ev)).max() < .12, f"largest step between two frames {np.abs(np.diff(ev)).max():.3f} stops"); a = adapt.state(1000); adapt.track.cache_clear(); check("any order gives the same state", a["ev"] == adapt.state(1000)["ev"], "yes")
def t_local():
    g = [eye.local_adapt(scene(x=i * .5) * 1.5, 0)[0][:, :, 0] for i in range(9)]; d = [np.abs(np.log2(g[i + 1][:, 40:-40] / g[i][:, 40:-40])) for i in range(8)]; m = [abs(np.log2(b.mean() / a.mean())) for a, b in zip(g, g[1:])]
    check("local adaptation glides", max(m) < .004 and max(np.percentile(x, 95) for x in d) < .12, f"mean gain step {max(m):.4f} stops, 95% of pixels move less than {max(np.percentile(x, 95) for x in d):.3f} (that is the texture itself moving)")
    a = np.full((540, 960, 3), .1, np.float32); a[150:400, 300:650] = 6; g = np.log2(eye.local_adapt(a, 0)[0][:, :, 0]); near, far = g[270, 660:690].mean(), g[270, 900]; check("no halo beside a window 6 stops brighter", abs(near - far) < .12, f"wall next to it {near:+.3f}, wall far away {far:+.3f} stops, window {g[270, 480]:+.2f}")
def t_noise():
    y = np.full((540, 960), .3, np.float32); a, b, c = (eye.noise(960, 540, f, y, 1.0) for f in (5, 6, 5)); check("noise", np.array_equal(a, c) and abs(np.corrcoef(a.ravel(), b.ravel())[0, 1]) < .01 and abs(a.mean()) < 2e-4, f"same frame identical, neighbours unrelated (r={np.corrcoef(a.ravel(), b.ravel())[0, 1]:.4f}), level {a.std() * 255:.2f}/{b.std() * 255:.2f} of 255, mean {a.mean() * 255:+.3f}")
    v = [eye.noise(960, 540, 5, np.full((540, 960), q, np.float32), g).std() * 255 for q, g in ((.15, 2), (.4, 1), (.5, 0), (.9, 0))]; check("less in the light", all(a > b for a, b in zip(v, v[1:])), "dark room %.2f, room %.2f, lawn %.2f, sky %.2f of 255" % tuple(v))
def t_lids():
    bs = np.linspace(0, 1, 41); T = np.stack([eye.lids(480, 270, 78.0, b, 0) for b in bs]); m = T.mean((1, 2)); check("lids close steadily", np.diff(m).max() < 1e-4 and T[-1].max() < .01, f"open {m[0]:.4f} (darkest corner {T[0].min():.3f}), half {m[20]:.2f}, shut {T[-1].max():.4f}"); L = eye.lids(480, 270, 78.0, .02, 0); check("no pop when the lids start to move", L.min() > .97, f"darkest pixel at blink 0.02 = {L.min():.3f}")
def t_sun():
    out = []
    for i in range(13):
        a = np.full((540, 960, 3), 1.6, np.float32); x = 905 + i * 9.0; f = eye.focal(960, 78); v = np.array([(x - 480) / f, .25, 1]); v /= np.linalg.norm(v); th = eye.angle(960, 540, 78.0, v); a += ((1 - eye.ss(.24, .29, th)) * 30000)[:, :, None]; s = dict(ST, ev=-2.7, strain=0, sun=dict(view=v, irradiance=[53, 48, 40], vis=1.0)); q = eye.P["noise"]; eye.P["noise"] = 0; y = eye.finish(a, s); eye.P["noise"] = q; out.append(float(y[:, :700].mean()))
    d = np.diff(out); check("sun leaving the frame", np.abs(d).max() < .006, f"rest of the picture changes at most {np.abs(d).max() * 255:.2f} of 255 per frame")
def t_flicker():
    r = np.random.default_rng(3); vs = np.clip(.45 + .5 * r.standard_normal(12), 0, 1); f = eye.focal(960, 78); v = np.array([.05, .08, 1]); v /= np.linalg.norm(v); th = eye.angle(960, 540, 78.0, v); X = eye.grid(960, 540, 78.0)[0]; out = []; q = eye.P["noise"]; eye.P["noise"] = 0
    for u in vs: a = np.full((540, 960, 3), 1.2, np.float32); a += ((th < .2665) * (np.degrees(np.arcsin(X)) - math.degrees(math.asin(v[0])) < .2665 * (2 * u - 1)) * 30000)[:, :, None]; out.append(eye.finish(a, dict(ST, ev=-2.7, strain=0, sun=dict(view=v, irradiance=[53, 48, 40], vis=.45, timed=True))))
    eye.P["noise"] = q; far, near = np.array([y[th > 10].mean() for y in out]) * 255, np.array([y[(th > .8) & (th < 2)].mean() for y in out]) * 255; check("sun flickering through leaves does not strobe the picture", np.abs(np.diff(far)).max() < 6 and np.ptp(near) > 8, f"worst case, sun hidden and bared from one frame to the next: far picture steps {np.abs(np.diff(far)).max():.1f} of 255, glow beside the sun moves {np.ptp(near):.0f}")
def t_pan():
    q = eye.P["noise"]; eye.P["noise"] = 0; y = [eye.finish(scene(x=i * 1.0), dict(ST, frame=i + 1)) for i in range(10)]; eye.P["noise"] = q; m = np.array([v[:, 60:-60].mean() for v in y]) * 255; r = [np.percentile(np.abs(b[:, 100:-101] - a[:, 101:-100]), 99) * 255 for a, b in zip(y, y[1:])]
    check("whole pipeline on a slow turn", np.abs(np.diff(m, 2)).max() < .06 and max(r) < 6, f"brightness jitter {np.abs(np.diff(m, 2)).max():.4f} of 255, after shifting back 99% of pixels differ less than {max(r):.2f}")
if __name__ == "__main__":
    P = ["adapt", "local", "noise", "lids", "sun", "flicker", "pan"]
    if len(sys.argv) > 1: [globals()["t_" + p]() for p in sys.argv[1:]]; sys.exit(len(bad))
    t = time.time(); ps = [subprocess.Popen([sys.executable, __file__, p], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for p in P]; o = [p.communicate()[0] for p in ps]; print("".join(o) + f"{'ALL GOOD' if not any(p.returncode for p in ps) else 'PROBLEMS'}  {time.time() - t:.0f}s")
