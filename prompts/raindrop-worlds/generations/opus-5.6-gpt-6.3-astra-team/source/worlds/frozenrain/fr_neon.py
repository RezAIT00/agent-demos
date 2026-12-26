"""neon: bent glass tubes in abstract shapes (no letters), street lamps, signals, fire escapes, trails"""
import numpy as np, math, bpy
from fr_build import Mesh, D_, L_, T_
COOL = [(0., .66, 1.), (.03, .12, 1.), (1., .01, .40), (.40, .03, 1.), (.02, .95, .45), (1., .30, .015)]
HOT = [(1., .30, .02), (1., .025, .02), (1., .03, .22), (1., .52, .10), (1., .12, .02), (.1, .8, 1.)]
def sweep(pts, r, closed=False, n=7):
    P = np.asarray(pts, float); T = np.roll(P, -1, 0)-np.roll(P, 1, 0) if closed else np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]+1e-9; ref = np.array([0, 1., 0]) if abs(T[:, 1]).max() < .9 else np.array([.3, .2, .93])
    A = np.cross(T, ref); A /= np.linalg.norm(A, axis=1)[:, None]+1e-9; B = np.cross(T, A); a = np.arange(n)/n*2*np.pi; R = P[:, None]+r*(np.cos(a)[None, :, None]*A[:, None]+np.sin(a)[None, :, None]*B[:, None]); m = len(P); i = np.arange(m if closed else m-1); j = (i+1) % m; k = np.arange(n); q = (k+1) % n
    return np.stack([R[i][:, k], R[i][:, q], R[j][:, q], R[j][:, k]], 2).reshape(-1, 4, 3)
def shapes(r):
    """motifs in a unit square, polylines (closed flag, points)"""
    t = np.linspace(0, 2*np.pi, 49)[:-1]; c = lambda a, x=0, y=0: (True, np.c_[x+a*np.cos(t), y+a*np.sin(t)]); pl = lambda *p: (False, np.array(p, float)); ng = lambda k, a, ph=0: (True, np.repeat(np.array([[a*math.cos(ph+2*math.pi*i/k), a*math.sin(ph+2*math.pi*i/k)] for i in range(k)]), 1, 0))
    dens = lambda s: (s[0], np.concatenate([np.linspace(p, q, 7)[:-1] for p, q in zip(s[1], np.roll(s[1], -1, 0) if s[0] else s[1][1:])]+([] if s[0] else [s[1][-1:]])))
    drop = (True, np.c_[.30*np.sin(t)*np.sin(t/2)**1.6*1.25, .42*np.cos(t)*1.0]); x = np.linspace(-.42, .42, 40)
    sp = np.linspace(0, 5*np.pi, 90); arc = lambda a, b, R, cx=0, cy=0: (False, np.c_[cx+R*np.cos(np.linspace(a, b, 24)), cy+R*np.sin(np.linspace(a, b, 24))])
    return [[c(.42), c(.27), c(.12)], [dens(ng(3, .46, math.pi/2)), dens(ng(3, .24, math.pi/2))], [dens(pl((-.4, a), (0, a+.26), (.4, a))) for a in (-.42, -.18, .06, .30)], [(False, np.c_[x, .09*np.sin(x*16)+a]) for a in (-.3, -.1, .1, .3)], [drop, (True, drop[1]*.55-np.array([0, .06]))],
        [dens(ng(4, .46)), dens(ng(4, .30)), dens(ng(4, .14))], [(False, np.c_[sp/5/np.pi*.42*np.cos(sp), sp/5/np.pi*.42*np.sin(sp)])], [arc(-.32*np.pi, .32*np.pi, .55, -.30), arc(.68*np.pi, 1.32*np.pi, .55, .30), c(.12)], [c(.17)]+[pl((.24*math.cos(a), .24*math.sin(a)), (.44*math.cos(a), .44*math.sin(a))) for a in np.arange(12)*math.pi/6],
        [(True, np.c_[(.30+.13*np.cos(6*t))*np.cos(t), (.30+.13*np.cos(6*t))*np.sin(t)]), c(.10)], [(True, np.c_[.025*16*np.sin(t)**3, .028*(13*np.cos(t)-5*np.cos(2*t)-2*np.cos(3*t)-np.cos(4*t))+.03])], [dens(ng(6, .44)), dens(ng(6, .26, .5)), c(.1)], [(True, np.c_[(.32+.12*np.cos(5*t))*np.sin(t), (.32+.12*np.cos(5*t))*np.cos(t)])], [c(.44), (True, np.c_[.38*np.cos(t), .16*np.sin(t)]), (True, np.c_[.16*np.cos(t), .38*np.sin(t)])]]
def blade(seed, pal, W=2.2, nmot=4, both=True):
    """blade sign: stands off the facade toward the street (-x), readable along the avenue. origin on the facade, bottom of the sign at z=0"""
    r = np.random.default_rng(seed); g = Mesh(); H = nmot*W*.98+.5; S = shapes(r); x0, x1 = -W-.75, -.75; g.box((x0, -.16, 0), (x1, .16, H), D_); [g.box((-.75, -.05, z-.05), (.0, .05, z+.05), D_) for z in (H*.15, H*.5, H*.85)]
    nq = 0; cols = [pal[i] for i in r.permutation(len(pal))]; mot = r.permutation(len(S))[:nmot]
    for sd in ((-1, 1) if both else (-1,)):
        y = sd*.235; b = .12; fr = [(x0+b, y, b), (x1-b, y, b), (x1-b, y, H-b), (x0+b, y, H-b)]; fr = np.concatenate([np.linspace(p, q, 9)[:-1] for p, q in zip(fr, fr[1:]+fr[:1])]); tube(g, fr, .045, True, cols[0]); g.raw([[(x0+.08, sd*.166, .08), (x1-.08, sd*.166, .08), (x1-.08, sd*.166, H-.08), (x0+.08, sd*.166, H-.08)]], NEON_, np.array([[*cols[(seed+1) % 2], .15]]))      # lit panel behind the tubes
        for i, k in enumerate(mot):
            c = cols[1+i % 2]
            for cl, p in S[k]: q = np.c_[(x0+x1)/2+p[:, 0]*W*.80*(-sd), np.full(len(p), y), .25+(i+.5)*W*.98+p[:, 1]*W*.80]; tube(g, q, .048, cl, c)
    return g, H, cols[1]
NEON_ = 9
def tube(g, p, r, closed, col): Q = sweep(p, r, closed); g.raw(Q, NEON_, np.tile([*col, 1.], (len(Q), 1)))
def flat_sign(seed, pal, R=4.2):
    """big round sign lying on a facade (faces -x)"""
    r = np.random.default_rng(seed); g = Mesh(); S = shapes(r); cols = [pal[i] for i in r.permutation(len(pal))]; t = np.linspace(0, 2*np.pi, 73)[:-1]
    for a, c in ((1., 0), (.92, 1), (.62, 0)): tube(g, np.c_[np.full(72, -.5), R*a*np.cos(t), R*a*np.sin(t)], .05, True, cols[c])
    for i in range(16): a = i/16*2*np.pi; tube(g, np.linspace((-.5, R*.66*math.cos(a), R*.66*math.sin(a)), (-.5, R*.88*math.cos(a), R*.88*math.sin(a)), 4), .045, False, cols[2])
    for cl, p in S[int(r.integers(len(S)))]: tube(g, np.c_[np.full(len(p), -.5), p[:, 0]*R*1.1, p[:, 1]*R*1.1], .055, cl, cols[1])
    for a in np.arange(8)*np.pi/4: g.box((-.46, R*.95*math.cos(a)-.05, R*.95*math.sin(a)-.05), (0, R*.95*math.cos(a)+.05, R*.95*math.sin(a)+.05), D_)
    return g, cols[0]
def canopy(seed, pal, W=9.):
    """entrance canopy with chasing tubes, sticks out over the sidewalk"""
    r = np.random.default_rng(seed); g = Mesh(); c = [pal[i] for i in r.permutation(len(pal))]; g.box((-3.6, -W/2, 0), (0, W/2, .75), D_)
    for i, z in enumerate((.12, .34, .56)): tube(g, np.array([(0., -W/2-.06, z), (-1.8, -W/2-.06, z), (-3.66, -W/2-.06, z), (-3.66, -W/4, z), (-3.66, 0, z), (-3.66, W/4, z), (-3.66, W/2+.06, z), (-1.8, W/2+.06, z), (0, W/2+.06, z)]), .036, False, c[i % 2])
    for x in np.arange(-3.3, 0, .55):
        for y in np.arange(-W/2+.35, W/2, .55): g.box((x-.07, y-.07, -.03), (x+.07, y+.07, .0), L_)
    return g, c[0]
def fire_escape(nf, fh, w=5.4, d=1.25):
    g = Mesh(); bx = lambda a, b: g.box(a, b, D_)
    for f in range(nf):
        z = f*fh; bx((-d, -w/2, z-.10), (-d+.06, w/2, z)); bx((-.08, -w/2, z-.10), (0, w/2, z)); [bx((-d, y, z-.05), (0, y+.045, z-.012)) for y in np.arange(-w/2, w/2, .13) if not (1.2 < y < 2.2 and False)]
        for y in np.linspace(-w/2, w/2, 5): bx((-d-.02, y-.02, z-.75), (-d+.02, y+.02, z+1.05))
        for h in (.36, .70, 1.05): bx((-d-.02, -w/2, z+h-.018), (-d+.018, w/2, z+h+.018)); bx((-d, -w/2-.018, z+h-.018), (0, -w/2+.018, z+h+.018)); bx((-d, w/2-.018, z+h-.018), (0, w/2+.018, z+h+.018))
        for y in np.linspace(-w/2, w/2, 34): bx((-d-.008, y-.008, z), (-d+.008, y+.008, z+1.05))
        if f < nf-1:
            s = 1 if f % 2 else -1; n = 11
            for i in range(n+1): t = i/n; y = s*(-w/2+.7+t*(w-1.6)); bx((-d+.12, y-.12, z+t*fh-.02), (-d+.72, y+.12, z+t*fh+.015))
            for x in (-d+.12, -d+.72):
                a, b = s*(-w/2+.7), s*(-w/2+.7+w-1.6); 
                for dz, h in ((-.10, .16), (.85, .035)): g.raw([[(x-.02, a, z+dz), (x-.02, b, z+fh+dz), (x-.02, b, z+fh+dz+h), (x-.02, a, z+dz+h)], [(x+.02, a, z+dz+h), (x+.02, b, z+fh+dz+h), (x+.02, b, z+fh+dz), (x+.02, a, z+dz)], [(x-.02, a, z+dz+h), (x-.02, b, z+fh+dz+h), (x+.02, b, z+fh+dz+h), (x+.02, a, z+dz+h)], [(x+.02, a, z+dz), (x+.02, b, z+fh+dz), (x-.02, b, z+fh+dz), (x-.02, a, z+dz)]], D_)
    return g
def lamp_post(H=9.5, arm=3.2):
    """arm reaches toward -x (the road when placed on the right sidewalk)"""
    g = Mesh(); g.cyl((0, 0), .20, .16, 0, .9, D_, 14); g.cyl((0, 0), .105, .075, .9, H, D_, 12); t = np.linspace(0, 1, 9); p = np.c_[-arm*t, t*0, H-.25+.65*np.sin(t*np.pi/2)]; g.raw(sweep(p, .055, False, 8), D_); g.box((-arm-.75, -.17, H+.34), (-arm+.10, .17, H+.46), D_); g.box((-arm-.70, -.13, H+.325), (-arm-.05, .13, H+.342), L_); return g
def signal(arm=9.):
    """mast arm with three signal heads that face -y (toward us)"""
    g = Mesh(); g.cyl((0, 0), .17, .12, 0, 7.2, D_, 12); g.raw(sweep(np.c_[np.linspace(0, -arm, 8), np.zeros(8), 6.4+.5*np.sin(np.linspace(0, 1, 8)*1.4)], .07, False, 8), D_); heads = [-arm+.3, -arm*.55, -.55]
    for x in heads:
        z = 5.55 if x < -1 else 3.3; g.box((x-.20, -.14, z), (x+.20, .14, z+1.12), D_)
        for i in range(3): g.cyl((x, -.0), .0, .0, 0, 0.001, D_, 3, False); h = z+.18+i*.37; g.raw([[(x-.17, -.14, h+.17), (x+.17, -.14, h+.17), (x+.17, -.36, h+.14), (x-.17, -.36, h+.14)]], D_)
    return g, heads
def disc(c, R, n=20):
    a = np.arange(n+1)/n*2*np.pi; return [[c, (c[0]+R*math.cos(a[i]), c[1], c[2]+R*math.sin(a[i])), (c[0]+R*math.cos(a[i+1]), c[1], c[2]+R*math.sin(a[i+1])), c] for i in range(n)]
