"""Green fibre-optic bundle with a rainbow ribbon behind it, 11.5-13.0 s (276-312)."""
from engine import *
def fan(s):   # one strand of the bundle, s 0..1 (reference px at 1039 wide)
    top = np.array([515 + 640 * s ** .92, -12.])
    a = [top, top + [-8 - 62 * s, 45 - 4 * s], [471 + 395 * s, 92 + 40 * s], [402 + 338 * s, 138 + 62 * s], [300 + 318 * s, 172 + 88 * s], [150 + 335 * s, 207 + 125 * s], [0 + 345 * s, 238 + 172 * s], [-90 + 330 * s, 262 + 215 * s], [-190 + 330 * s, 285 + 262 * s]]
    return np.array(a, float) / 1039
class Shot:
    def __init__(s, e):
        s.e = e; r = np.random.RandomState(3); P, Z, C, W, U0 = [], [], [], [], []; s.beads = []
        S = np.array([0, .075, .145, .235, .30, .385, .47, .53, .64, .73, .86, .99])
        for i, q in enumerate(S):
            b = spline(fan(q + r.uniform(-.014, .014)) + np.linspace(0, 1, 9)[:, None] ** 1.5 * r.normal(0, .012, 2), 260); z = 1 + .10 * (q - .5); b = np.c_[b, np.full(260, z)]
            n = 7; p, zz = hairs(r, b, n, lambda u: .0010 + .021 * np.clip(u - .52, 0, 1) ** 1.5 + .0015 * np.sin(u * 3.1)); zz = zz - .22 * np.clip(np.linspace(0, 1, 260) - .55, 0, 1) ** 1.3 * r.rand(n, 1)
            g = r.uniform(.05, .45, n); g[0] = r.uniform(.75, 1.15); g[1] = r.uniform(.3, .7); p[0] = b[:, :2]
            for j in range(n): P.append(world(p[j, :, 0], p[j, :, 1], zz[j])); C.append(g[j]); W.append([.00125, .0010, .0007, .0006, .0005, .0005, .0004][j])
            s.beads.append((P[-n], r.rand(110), np.exp(r.normal(-.55, .75, 110)), r.uniform(.5, 1.2)))
        for k in range(34):         # stray hairs that leave the bundle
            q = r.rand(); b = spline(fan(q) + r.normal(0, .006, 2) + np.linspace(0, 1, 9)[:, None] ** 2 * r.normal(0, .05, 2), 260); P.append(world(b[:, 0], b[:, 1], 1 + r.uniform(-.2, .15))); C.append(r.uniform(.05, .28)); W.append(.00045)
        P = np.array(P); C = np.array(C); u = np.linspace(0, 1, 260)[None, :, None]; s.P = P; s.C = C
        s.near = []                 # soft thick bundle passing the lens, lower left
        for k in range(7):
            q = .15 + .03 * k; b = spline(np.array([[430, 178], [300, 218], [190, 246], [110, 280], [50, 330], [0, 395], [-60, 470]]) / 1039. + r.normal(0, .0035, 2), 160); s.near.append(world(b[:, 0], b[:, 1], np.linspace(1., .58, 160) + r.uniform(-.03, .03)))
        s.near = np.array(s.near)
        s.rib = []; ctr = np.array([[1065, 66], [960, 78], [830, 96], [690, 112], [560, 122], [430, 118], [300, 96], [170, 58], [60, 14], [-40, -34]]) / 1039.; hw = np.array([48, 46, 40, 34, 32, 38, 52, 74, 98, 124]) / 1039.
        for k in range(8):
            w = (k / 7. - .5) * 2 + r.normal(0, .05); b = spline(np.c_[ctr[:, 0] + w * .004 * r.randn(10), ctr[:, 1] + hw * w * .85 + r.normal(0, .0012, 10) + np.linspace(0, 1, 10) ** 3 * r.normal(0, .012)], 300); s.rib.append(world(b[:, 0], b[:, 1], 1.75 + .05 * r.randn()))
        s.rib = np.array(s.rib); s.ribx = np.linspace(1.02, -.04, 300)
        s.ring = []
        for k in range(9):
            t = np.linspace(-.35, 5.2, 260); w = r.uniform(-1, 1); rx, ry = 150 + 26 * w, 62 + 22 * w; ang = -.38; x = np.cos(t) * rx; y = -np.sin(t) * ry; b = np.stack([905 + x * math.cos(ang) - y * math.sin(ang), 352 + x * math.sin(ang) + y * math.cos(ang)], 1)
            b[t > 3.6] += np.outer((t[t > 3.6] - 3.6) ** 1.6, [-120, 40]); s.ring.append(world(b[:, 0] / 1039, b[:, 1] / 1039, .42 + .03 * r.randn()))
        s.ring = np.array(s.ring)
        n = 60; s.dust = np.stack([r.rand(n), r.rand(n) * .42, r.uniform(.5, 1.6, n)], 1); s.dv = r.normal(0, .0004, (n, 2)); s.dc = np.where((r.rand(n) < .4)[:, None], [1., .35, .25], [.5, 1., .85]) * r.uniform(.2, 1, (n, 1))
        s.bg = e.fs("uniform float g;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x);float d=abs(p.y-(.33-.33*p.x));o=vec4((vec3(.000,.0065,.0050)*exp(-d*9.)+vec3(.0,.0016,.0020)*exp(-length(p-vec2(.75,.3))*3.))*g,1);}")
    def linear(s, f):
        e = s.e; o = e.fbo(key='s05', dt='f4'); e.opaque(); K = lambda *k: float(keys(f, *k)); s.bg(o, g=K((276, .1), (292, 1.), (312, 1.2))); V, P = e.flat(); u = np.linspace(0, 1, 260); t = f / 24.
        V = V.copy(); V[0, 3] += -.004 * (f - 294) / 18.; V[1, 3] += .0025 * (f - 294) / 18.; ap = .030
        e.add(); front = K((276, .15), (282, .62), (292, 1.35)); lit = smooth(front + .22, front - .22, u); base = .16 * K((275.5, 0), (280, .55), (292, 1.)) + lit * 1.0 * K((276, .10), (284, .5), (294, 1.))
        hue = np.array([.03, .86, .46])[None] * (1 - u[:, None] ** 2.2) + np.array([.02, .56, .70])[None] * u[:, None] ** 2.2
        g = e.ribbon(s.P, (s.C[:, None, None] * hue[None] * base[None, :, None]), np.where(s.C >= .74, .00135, np.where(s.C >= .46, .0009, .00055))); g.draw(V, P, gain=1.20, focus=1., ap=ap, minpx=1.8, t=t, bead=.62, beadn=30., beadspd=2.2); g.free()
        g = e.ribbon(s.near, np.array([.03, .55, .85]) * .9 * base[:160].mean(), .0030); g.draw(V, P, gain=.42 * K((284, .2), (300, 1.)), focus=1., ap=ap, t=t, bead=.7, beadn=30., beadspd=2.); g.free()
        B, R, C = [], [], []
        for (p, b0, br, sp) in s.beads:
            q = (b0 + t * .11 * sp) % 1.; i = q * 259; a = i.astype(int).clip(0, 258); fr = (i - a)[:, None]; B.append(p[a] * (1 - fr) + p[a + 1] * fr); l = np.interp(q, u, lit) * K((276, .5), (294, 1.)) + .12; c = np.array([.42, 1.0, .72])[None] * (1 - q[:, None] ** 2) + np.array([.2, .75, 1.])[None] * q[:, None] ** 2; C.append(c * (br * l)[:, None]); R.append(.0011 + .0007 * np.clip(br, 0, 2))
        for i in range(len(s.near)):
            q = (np.arange(26) / 26. + i * .13 + t * .12) % 1.; B.append(s.near[i][(q * 159).astype(int)]); C.append(np.tile([.25, .85, .85], (26, 1)) * .55 * K((284, .2), (300, 1.)) * (.3 + h01(i, 26))[:, None]); R.append(np.full(26, .0016))
        g = e.sprites(np.concatenate(B), np.concatenate(R), np.concatenate(C)); g.draw(V, P, gain=1.5, focus=1., ap=ap, minpx=2.2); g.free()
        # rainbow ribbon grows from the right edge
        reach = K((285, 0.), (290, .16), (296, .44), (302, .72), (308, .97), (312, 1.1)); vis = smooth(reach, reach - .10, 1 - s.ribx) ; x = s.ribx
        cm = np.array([keys(x, (-.05, v0), (.24, v1), (.33, v2), (.44, v3), (.62, v4), (.70, v5), (.77, v6), (.86, v7), (.95, v8), (1.03, v9)) for v0, v1, v2, v3, v4, v5, v6, v7, v8, v9 in
              ([.02, .05, .85, 1.2, 1.15, .55, .03, .05, .65, .95], [.75, .80, .70, .20, .16, .85, .42, .10, .02, .01], [.10, .03, .0, .0, .0, .10, .85, .95, .75, .45])]).T
        g = e.ribbon(s.rib, cm[None] * vis[None, :, None], .0016); g.draw(V, P, gain=.34, focus=1., ap=ap * .34, t=t, bead=.3, beadn=14., beadspd=.8); g.free()
        n = 62; B, C = [], []
        for i in range(8):
            q = (np.arange(n) / n + .37 * i + t * .035) % 1.; j = (q * 299).astype(int); B.append(s.rib[i][j]); C.append(cm[j] * (vis[j] * (.25 + 1.3 * h01(40 + i, n) ** 2))[:, None])
        B = np.concatenate(B); C = np.concatenate(C); d = np.array([.0052, .0006, 0]) * 1.75          # short dashes
        for w in (-1, -.33, .33, 1): g = e.sprites(B + d * w, .0019, C); g.draw(V, P, gain=3.6, focus=1., ap=ap * .30, minpx=2.); g.free()
        rg = K((303, 0), (308, .06), (312, .17))
        if rg > 0:
            g = e.ribbon(s.ring, np.array([.012, .012, .62]), .0050); g.draw(V, P, gain=.95 * rg, focus=1., ap=ap * .85, t=t, bead=.35, beadn=9., beadspd=.6); g.free()
            q = np.linspace(0, 1, 60); B = np.concatenate([s.ring[i][((q + i * .11 + t * .02) % 1 * 259).astype(int)] for i in range(4)]); g = e.sprites(B, .0022, np.array([.03, .05, 1.]) * (.1 + h01(9, 240) ** 3)[:, None] * 1.6); g.draw(V, P, gain=rg, focus=1., ap=ap * .8); g.free()
        d = s.dust.copy(); d[:, :2] += s.dv * (f - 276) * 4; g = e.sprites(world(d[:, 0], d[:, 1], d[:, 2]), .0011, s.dc); g.draw(V, P, gain=.30 * K((276, .5), (290, 1)), focus=1., ap=ap, minpx=2.); g.free()
        return o.t
    def post(s, f): return dict(bloom=.20, ca=.002, vig=.2, wide=.60, streak=.04, stint=(.2, .9, .8))
def h01(seed, n): return np.random.RandomState(seed + 991).rand(n)
