"""Magenta/red strands in S-curves with blue bokeh strands crossing the lens, 13.0-14.3 s (313-342)."""
from engine import *
from s05_green import h01
T = [[(45, -10), (0, 45), (-40, 100)], [(140, -10), (60, 70), (0, 150), (-50, 225)], [(225, -10), (160, 60), (110, 130), (60, 210), (20, 280), (-20, 330)],
     [(300, -10), (215, 70), (180, 130), (168, 195), (150, 252), (95, 264), (0, 262), (-60, 256)], [(395, -10), (310, 55), (275, 100), (285, 160), (295, 200), (275, 242), (200, 262), (100, 258), (0, 246), (-60, 238)],
     [(512, -10), (420, 30), (365, 75), (372, 120), (410, 160), (423, 198), (385, 235), (300, 256), (150, 264), (0, 252), (-60, 246)], [(592, -10), (500, 30), (445, 65), (472, 100), (530, 130), (548, 168), (515, 212), (430, 240), (300, 262), (150, 272), (0, 272), (-60, 270)],
     [(662, -10), (570, 30), (524, 60), (570, 85), (640, 105), (678, 143), (645, 192), (540, 235), (400, 264), (220, 286), (0, 304), (-60, 312)], [(752, -10), (660, 30), (607, 55), (700, 50), (790, 56), (827, 88), (802, 136), (710, 192), (560, 250), (400, 298), (200, 345), (0, 385)],
     [(815, 2), (685, 45), (780, 25), (900, 20), (968, 44), (984, 92), (935, 152), (800, 232), (650, 308), (510, 378), (400, 460)]]
LOW = [[(860, 70), (835, 140), (750, 210), (600, 280), (420, 340), (200, 400), (60, 460)], [(960, 120), (880, 200), (740, 290), (600, 370), (520, 460)], [(700, 210), (520, 275), (330, 330), (170, 392), (110, 460)], [(900, 175), (760, 262), (650, 340), (580, 420), (560, 470)], [(640, 260), (480, 320), (370, 370), (320, 420), (330, 460)]]
BLUE = [[(-40, 205), (60, 145), (160, 88), (260, 40), (390, -20)], [(-40, 400), (100, 372), (260, 318), (480, 262), (640, 185), (760, 128), (890, 72), (1080, 5)], [(60, 470), (105, 400), (240, 372), (420, 345), (560, 300), (700, 245), (850, 235), (1080, 135)], [(380, 470), (470, 380), (600, 330), (760, 275), (900, 215), (1080, 130)],
        [(600, 470), (760, 410), (900, 380), (1080, 330)], [(90, 470), (120, 415), (240, 400), (420, 408), (640, 392), (840, 350), (1080, 280)]]
class Shot:
    def __init__(s, e):
        s.e = e; r = np.random.RandomState(8); N = 300; s.P, s.C, s.W, s.core, s.K = [], [], [], [], []
        for i, t in enumerate(T):
            b = spline(np.array(t, float) / 1039, N); L = len(t); q = np.linspace(0, 1, N); z = 1.06 - .24 * smooth(.45, 1., q) * (i > 2)
            p, zz = hairs(r, np.c_[b, z], 11, lambda u: .0022 + .0090 * np.sin(np.clip((u - .25) / .75, 0, 1) * 3.14) ** 2 + .011 * np.clip(u - .7, 0, 1), freq=(1.2, 3.))
            p[0] = b
            for j in range(11): s.P.append(world(p[j, :, 0], p[j, :, 1], zz[j] + (j > 0) * r.uniform(-.03, .03))); s.C.append([1., .75, .65, .5, .42, .35, .3, .25, .2, .15, .12][j]); s.W.append([.0023, .0014, .0010][j] if j < 3 else .0006); s.K.append(i)
            s.core.append(np.c_[b, z])
            for j in range(16):      # little hairs peeling off the bends
                k = r.randint(40, 190); b2 = b[k:k + 70].copy(); d = np.linspace(0, 1, 70)[:, None] ** 1.6; b2 += d * np.array([r.uniform(-.035, .02), r.uniform(.0, .045)]); idx = np.linspace(0, 69, N); b3 = np.stack([np.interp(idx, np.arange(70), b2[:, c]) for c in (0, 1)], 1); s.P.append(world(b3[:, 0], b3[:, 1], 1.05)); s.C.append(r.uniform(.2, .85)); s.W.append(.0006); s.K.append(i)
        s.P, s.C, s.W, s.K = map(np.array, (s.P, s.C, s.W, s.K)); s.low = []
        for t in LOW:
            b = spline(np.array(t, float) / 1039, N); p, zz = hairs(r, np.c_[b, np.linspace(.92, .66, N)], 6, lambda u: .003 + .014 * u); s.low += [world(p[j, :, 0], p[j, :, 1], zz[j]) for j in range(6)]
        s.low = np.array(s.low); s.lc = np.array([[.9, .01, .09] if (k // 6) % 2 == 0 else [.05, .04, .60] for k in range(len(s.low))]) * r.uniform(.3, 1, (len(s.low), 1))
        s.blue = []
        for t in BLUE:
            b = spline(np.array(t, float) / 1039, N); p, zz = hairs(r, np.c_[b, np.full(N, .36)], 3, .006); s.blue += [world(p[j, :, 0], p[j, :, 1], zz[j] + r.uniform(-.03, .03)) for j in range(3)]
        s.blue = np.array(s.blue); s.r = r
        s.bg = e.fs("""uniform float g,g2;void main(){vec2 p=vec2(uv.x,(1.-uv.y)*res.y/res.x);vec3 c=vec3(.012,.0004,.006)*exp(-length((p-vec2(.4,.18))*vec2(1.,1.2))*2.6);
 float a=exp(-pow((p.y-(.255-.09*p.x))/.085,2.))*smoothstep(1.,.35,p.x);c+=vec3(.85,.004,.115)*a*g2*.42;c+=vec3(.085,.0008,.038)*exp(-length((p-vec2(.28,.12))*vec2(1.,1.6))*5.2)*g;
 c+=vec3(.030,.002,.12)*exp(-dot(p-vec2(.17,.10),p-vec2(.17,.10))*200.)*g;o=vec4(c,1);}""")
        n = 6500; s.sp = r.rand(n); s.si = r.randint(0, len(T), n); s.so = r.randn(n, 2); s.sb = np.exp(r.normal(-.5, .8, n))
    def linear(s, f):
        e = s.e; o = e.fbo(key='s06', dt='f4'); e.opaque(); K = lambda *k: float(keys(f, *k)); V, P = e.flat(); V = V.copy(); t = f / 24.; k = (f - 318.) / 1039
        s.bg(o, g=K((313, .5), (322, 1.), (342, 1.5)), g2=K((313, .02), (322, .22), (330, .60), (338, 1.15), (342, 1.25)))
        V[0, 3] += k * .9; V[1, 3] += -k * .15; ap = .040; e.add(); u = np.linspace(0, 1, 300)
        reach = K((313, .55), (318, .78), (326, 1.05), (334, 1.4)); lit = smooth(reach + .18, reach - .12, u); hue = np.array([1., .015, .26]) * (1 - smooth(.55, .9, u))[:, None] + np.array([1., .02, .055]) * smooth(.55, .9, u)[:, None]; vi = np.exp(-((u - .28) / .10) ** 2)[:, None] * np.array([.12, .05, .9])
        c = s.C[:, None, None] * (hue[None] + vi[None] * (.25 + .75 * np.sin(s.K * 1.7)[:, None, None] ** 2) * K((313, 1.), (326, .5), (342, .2))) * (.06 + lit)[None, :, None]
        g = e.ribbon(s.P, c, s.W); g.draw(V, P, gain=K((313, 1.7), (330, 2.3), (342, 2.8)), focus=1.04, ap=ap, minpx=1.8, t=t, bead=.62, beadn=30., beadspd=1.6); g.free()
        g = e.ribbon(s.low, s.lc[:, None] * ((.25 + smooth(reach - .1, reach - .5, u)) * smooth(.0, .28, u))[None, :, None], .0013); g.draw(V, P, gain=K((313, .20), (324, .6), (342, 1.0)), focus=1.04, ap=ap * .5, t=t, bead=.6, beadn=14., beadspd=.9); g.free()
        B, C, R = [], [], []
        for i, b in enumerate(s.core):                                        # beads on the main strands
            n = 90; q = (h01(i, n) + t * .10) % 1; j = q * 298; a = j.astype(int); x = b[a] + (b[a + 1] - b[a]) * (j - a)[:, None]; br = np.exp(np.random.RandomState(i).normal(-.35, .85, n)); B.append(world(x[:, 0], x[:, 1], x[:, 2])); C.append((np.array([1.2, .42, .62]) * (1 - smooth(.5, .8, q))[:, None] + np.array([1.2, .06, .10]) * smooth(.5, .8, q)[:, None]) * (br * (np.interp(q, u, lit) + .08))[:, None]); R.append(.0013 + .0008 * np.clip(br, 0, 2))
        # frayed particles shed from the strands as the energy builds
        shed = K((318, 0), (326, .35), (334, 1.), (342, 1.4)); q = (s.sp + t * .05) % 1; bb = np.array(s.core); j = (q * 299).astype(int); x = bb[s.si, j]; dd = s.so * (.0014 + .0030 * shed) * (1 + 2.2 * (np.abs(s.so[:, :1]) > 1.5)); B.append(world(x[:, 0] + dd[:, 0], x[:, 1] + dd[:, 1], x[:, 2])); hot_ = (np.exp(-((q - .72) / .14) ** 2) * K((326, 0), (336, 1.), (342, 1.3)))[:, None]; C.append((np.array([1.2, .10, .30]) * (1 - .8 * np.clip(hot_, 0, 1)) + np.array([1.5, .80, .52]) * hot_ * 1.6) * (s.sb * shed * .8 * smooth(reach, reach - .3, q))[:, None]); R.append(np.full(len(q), .0010))
        for i in range(len(s.low)):
            n = 34; q = (h01(100 + i, n) + t * .05) % 1; j = (q * 299).astype(int); B.append(s.low[i][j]); C.append(s.lc[i][None] * (1.9 * h01(200 + i, n) ** 2 * smooth(0, .25, q) * (np.interp(q, u, smooth(reach - .1, reach - .5, u)) + .1))[:, None] * K((313, .5), (330, 1.2), (342, 1.8))); R.append(np.full(n, .0017))
        # light pooling where the strands bend and bunch
        Gq, Gc = [], []
        for i, b in enumerate(s.core):
            d1 = np.gradient(b[:, :2], axis=0); d1 /= np.linalg.norm(d1, axis=1, keepdims=True) + 1e-9; cv = np.linalg.norm(np.gradient(d1, axis=0), axis=1); cv = np.convolve(cv, np.ones(21) / 21, 'same'); j = np.arange(6, 294, 9); w_ = np.clip(cv[j] / .045, 0, 1) ** 1.4 + .10; Gq.append(world(b[j, 0], b[j, 1], b[j, 2])); Gc.append(np.array([1., .012, .24])[None] * (w_ * lit[j] * (.6 + .4 * np.sin(j * .3 + t * 2 + i)))[:, None])
        g = e.sprites(np.concatenate(Gq), .034, np.concatenate(Gc)); g.draw(V, P, gain=K((313, .055), (322, .085), (332, .11), (342, .10)), focus=1.04, ap=.0); g.free()
        g = e.sprites(np.concatenate(B), np.concatenate(R), np.concatenate(C)); g.draw(V, P, gain=1.25, focus=1.04, ap=ap, minpx=2.2); g.free()
        # foreground blue strands: big bokeh, enter from the left and lower edge
        fr = K((322, -.15), (328, .30), (333, .85), (338, 1.25)); bl = smooth(fr + .1, fr - .15, u); amp = K((322, 0), (326, .55), (334, 1.), (342, 1.1))
        if amp > 0:
            V2 = V.copy(); V2[0, 3] += k * 1.0
            g = e.ribbon(s.blue, np.array([.003, .007, .30])[None, None] * bl[None, :, None], .0042); e.over(); g.draw(V2, P, gain=.34 * amp, focus=1.04, ap=ap * .36, t=t, opac=.8, bead=.45, beadn=7., beadspd=.8, maxcoc=.02); g.free(); e.add()
            B, C = [], []
            for i in range(len(s.blue)):
                n = 30; q = (np.arange(n) / n + h01(300 + i, n) * .03 + t * .035) % 1; j = (q * 299).astype(int); B.append(s.blue[i][j]); C.append((np.array([.02, .42, .66]) * (1 - (i // 3 == 1)) + np.array([.02, .05, .80]) * (i // 3 == 1))[None] * (bl[j] * (.015 + 1.9 * h01(400 + i, n) ** 6))[:, None])
            B = np.concatenate(B); C = np.concatenate(C)
            for w in (-1, 0, 1): g = e.sprites(B + np.array([.0042, .0018, 0]) * w, .0030, C); g.draw(V2, P, gain=.42 * amp, focus=1.04, ap=ap * .34, minpx=2., maxcoc=.02); g.free()
        return o.t
    def post(s, f): return dict(bloom=.34, ca=.002, vig=.2, wide=.58, hot=.12, expo=float(keys(f, (313, .85), (326, .95), (342, .92))))
