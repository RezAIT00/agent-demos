"""Feluccas: lofted wooden hull, short mast, long yard, patched lateen sail, rigging."""
from common import *
from stagekit import glow
def m_wood(name, a, b, rough=.55, paint=None):
    g = mat("eg_" + name); p = g.obj(); n = g.noise(p * (1., 7., 7.), 2.2, 6, .6); w = g.noise(p, 1.3, 5, .6); c = g.mix(a, b, n.ss(.35, .65))
    if paint: c = g.mix(paint, c, (w * .7 + n * .4).ss(.55, .66))
    return g.out(g.bsdf(c, rough, g.bump(n, .01, .8)))
def m_sail():
    g = mat("eg_sail"); u = g.uv(); n = g.noise(u, 1.1, 6, .6); f = g.noise(u, 60, 2); pt = g.attr("patch"); seam = 1 - ((u.x / .78).frac() - .5).abs().ln(.0, .035)
    c = g.mix((.78, .72, .60), (.60, .52, .40), n.ss(.4, .7)); c = g.mix(c, (.66, .56, .40), pt.gt(.5)); c = g.mix(c, (.42, .47, .50), pt.gt(1.5) * .9); c = g.mix(c, (.34, .27, .18), seam * .6); b = g.bump(f * .3 + n + seam * .5, .01, .8)
    return g.out(g.mixs(g.bsdf(c, .85, b), g.shader("BsdfTranslucent", Color=c), .38))
def felucca(name, rng, mats, coll):
    b = Build(); L_, Bm = 11.5, 3.3; t = np.linspace(0, 1, 40); y = (t - .5) * L_; hw = Bm / 2 * np.clip(np.sin(np.clip(t * .92 + .06, 0, 1) * np.pi), 0, 1) ** .62; hw[0] = .50; hw[-1] = .05; sheer = .78 + .55 * (2 * t - 1) ** 2 * np.where(t > .5, 1.5, .55); keel = -.42 + .75 * np.clip((t - .80) / .2, 0, 1) ** 2 + .25 * np.clip((.1 - t) / .1, 0, 1)
    s = np.linspace(0, 1, 13); prof = lambda i, a: (hw[i] * np.sin(a * np.pi / 2) ** .75, keel[i] + (sheer[i] - keel[i]) * (1 - np.cos(a * np.pi / 2)) ** .9)
    for sg in (-1, 1):
        for inset, mt, fl in ((0, 0, sg < 0), (.07, 1, sg > 0)):
            P = np.array([[(sg * max(prof(i, a)[0] - inset, 0), y[i], prof(i, a)[1] + inset * .6 * (1 - a)) for a in s] for i in range(40)]); b.grid(P, mt, flip=fl)
        g_ = np.array([(sg * (hw[i] - .02), y[i], sheer[i] + .02) for i in range(40)]); b.tube(g_, .055, 6, 2)
        [b.tube([(sg * max(prof(i, a)[0] - .06, 0), y[i], prof(i, a)[1] + .03) for a in s], .03, 5, 1) for i in range(5, 37, 4)]
    for yy, w in ((-4.2, 1.35), (-2.4, 2.4), (-.4, 2.9), (1.8, 2.7), (3.5, 1.9)): b.box((0, yy, .52), (w, .28, .05), 1, bev=.01)
    b.box((0, -4.0, .30), (1.9, 2.2, .04), 1); b.box((0, 3.9, .75), (1.5, 1.7, .04), 1)
    b.box((0, -5.95, .25), (.06, .75, 1.35), 2, bev=.02); b.tube([(0, -5.8, .95), (0, -4.7, 1.12), (0, -4.1, 1.15)], .035, 6, 2)                                    # rudder, tiller
    mh = np.array([0, 1.6, 5.4]); b.cyl((0, 1.45, -.3), mh, .11, .07, 12, 2); yb, yt = np.array([-.35, 4.9, 1.35]), np.array([.55, -3.1, 12.2]); q = np.linspace(0, 1, 16)[:, None]; yd = yb * (1 - q) + yt * q + np.array([0, -.30, .22]) * np.sin(q * np.pi); b.tube(yd, np.interp(q[:, 0], [0, .35, 1], [.05, .085, .028]), 8, 2)
    # sail: luff on the yard, clew near the stern, belly to leeward
    nu, nv = 40, 40; clew = np.array([1.25, -4.4, 1.45]); S = np.zeros((nu, nv, 3)); U = np.zeros((nu, nv, 2)); pa = np.zeros((nu, nv))
    for i, a in enumerate(np.linspace(.03, .985, nu)):
        A = np.array([np.interp(a, q[:, 0], yd[:, k]) for k in range(3)])
        foot = yb * (1 - a) + clew * a if a < 0 else clew
        for j, c in enumerate(np.linspace(0, 1, nv)):
            tack = yb + np.array([0, -.15, .1]); E = tack * (1 - a ** .8) + clew * a ** .8 if a < .62 else clew * (1 - (a - .62) / .38) + yt * ((a - .62) / .38); X = A * (1 - c) + E * c; bel = np.sin(c * np.pi) ** .8 * np.sin(a * np.pi) ** .7; S[i, j] = X + np.array([1.15, -.1, 0]) * bel + np.array([.05, 0, 0]) * math.sin(c * 21 + a * 9) * bel; U[i, j] = (X[1] * .8 + X[2] * .25, X[2])
    for _ in range(7):
        i, j, w, h = rng.integers(4, 32), rng.integers(4, 32), rng.integers(3, 7), rng.integers(3, 7); pa[i:i + w, j:j + h] = rng.integers(1, 3)
    n0 = b.n; b.grid(S, 3, U, smooth=True); rope = 4
    b.tube(np.array([clew, [.9, -4.9, 1.3], [.4, -4.6, 1.0]]), .014, 5, rope); b.tube([mh, (0, 1.2, 5.55), (0, 4.6, 1.5)], .012, 5, rope)
    for sg in (-1, 1): [b.tube([mh - [0, 0, .1], (sg * 1.5, yy, .95)], .011, 5, rope) for yy in (.6, 1.3, 2.0)]
    for k in range(5): z_ = np.linspace(0, 1, 8)[:, None]; A, B = yd[3 + 2 * k], yd[3 + 2 * k] + np.array([.0, -.5, -1.4]); b.tube(A * (1 - z_) + B * z_ + np.c_[.1 * np.sin(z_ * 9), 0 * z_, 0 * z_], .007, 4, rope)
    a = np.linspace(0, 22, 90); b.tube(np.c_[.5 + (.24 - a * .006) * np.cos(a), 3.7 + (.24 - a * .006) * np.sin(a), .80 + a * .003], .014, 5, rope)
    for k in range(4): b.box((rng.uniform(-.7, .7), rng.uniform(-3, 2), .55), (.55, .4, .32), 5, rng.random() * 3, bev=.08)
    for c, r_ in (((0, -5.2, 1.75), .10), ((.12, 1.35, 3.1), .09)): b.cyl((c[0], c[1], c[2] - .16), (c[0], c[1], c[2] + .16), r_, r_ * .8, 10, 6); b.cyl((c[0], c[1], c[2] + .16), (c[0], c[1], c[2] + .24), r_ * 1.2, .02, 10, 2)
    b.cyl((0, -5.2, .9), (0, -5.2, 1.6), .02, .02, 6, 2)
    pt = np.zeros(b.n); pt[n0:n0 + nu * nv] = pa.ravel(); return b.out(name, mats, coll, attrs=dict(patch=pt))
def build(C):
    rng = np.random.default_rng(6); rope = flat("eg_rope", (.30, .23, .14), .9); sack = flat("eg_sack", (.36, .27, .16), .95)
    MA = [m_wood("hull_white", (.24, .15, .08), (.14, .085, .045), .5, (.62, .60, .54)), m_wood("deck", (.27, .17, .09), (.16, .10, .055), .65), m_wood("spar", (.22, .13, .065), (.13, .08, .04), .5), m_sail(), rope, sack, glow("eg_boatlamp", (1., .58, .22), 1.5, 60.)]; MB = [m_wood("hull_blue", (.24, .15, .08), (.14, .085, .045), .5, (.07, .20, .30)), *MA[1:]]
    A, B_ = source("eg_felucca_a"), source("eg_felucca_b"); felucca("eg_fel_a", rng, MA, A); felucca("eg_fel_b", rng, MB, B_)
    s = L.RIVER; arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s[:, :2], axis=0), axis=1))]
    def sail(name, col, a0, off, v, heel, f0=375, scl=1., amp=45.):
        e = bpy.data.objects.new(name, None); e.instance_type = "COLLECTION"; e.instance_collection = col; e.scale = (scl,) * 3; C["MAIN"].objects.link(e); e.rotation_mode = "XYZ"; Lr = 260.
        for f in range(1, 1801, 30):
            ph = v * (f - f0) / 30; ph = amp * math.sin(ph / amp) if abs(v) > 0 else 0; a = a0 + ph; p = np.array([np.interp(a, arc, s[:, k]) for k in (0, 1)]); d = np.array([np.interp(a + 1, arc, s[:, k]) for k in (0, 1)]) - p; d /= np.linalg.norm(d); n = np.array([-d[1], d[0]]); q = p + n * off; e.location = (q[0], q[1], L.RIV_Z + .04 * math.sin(f / 19.)); e.rotation_euler = (.012 * math.sin(f / 23.), heel + .02 * math.sin(f / 31.), math.atan2(-d[0], d[1]) * 1. + (0 if v >= 0 else math.pi)); [e.keyframe_insert(k, frame=f) for k in ("location", "rotation_euler")]
        return e
    a0 = float(arc[np.argmin(np.hypot(s[:, 0] + 24, s[:, 1] - 588))]); sail("eg_felucca_hero", A, a0, 9.5, 1.4, .07); sail("eg_felucca_2", B_, a0 + 78, -13, 1.1, .06); sail("eg_felucca_3", A, a0 + 150, 12, 1.2, .05, scl=.95); sail("eg_felucca_4", B_, a0 - 19, 21, 1.1, .07); sail("eg_felucca_5", A, a0 + 215, -9, 1., .05); sail("eg_felucca_6", B_, a0 - 120, -12, 1.2, .06); import fill_nile; fill_nile.extra(C, A, B_, sail)
from plants import source
