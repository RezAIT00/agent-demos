"""splash, step 1 (plain python + scipy): water particles at the frozen moment, each with its ballistic launch (p0, v0, te).
local frame = world; up is -X (away from the wall)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from swlib import *
import cam as C, whale_pose as WP
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "work"); os.makedirs(OUT, exist_ok=True); r = np.random.default_rng(11); G, TF = C.G, C.TF
UP = np.array([-1., 0, 0]); cp, cm = C.camera(); path = cp[(C.FR >= 596) & (C.FR <= 660)]
def pos(p0, v0, a): return p0+v0*a[:, None]-UP*(G/2*a**2)[:, None]
def n1(th, seed, k=1., o=4): return fbm(np.c_[np.cos(th)*k, np.sin(th)*k, 0*th+seed*7.7], o, seed)
def dpath(x):
    from scipy.spatial import cKDTree
    f = np.linspace(0, len(path)-1, 900); q = np.stack([np.interp(f, np.arange(len(path)), path[:, k]) for k in range(3)], -1); return cKDTree(q).query(x)[0]
P, RAD, P0, V0, TE = [], [], [], [], []
def add(x, rad, p0, v0, te): P.append(x); RAD.append(np.broadcast_to(rad, len(x)).astype(float)); P0.append(p0); V0.append(v0); TE.append(np.broadcast_to(te, len(x)).astype(float))
def crown(seed, r0, vu, vo, flare, sp, thick, rimr, nf, top, holes, squash=1., tm=TF):
    """a torn cylindrical sheet with thick rims, fingers and beads"""
    thc = math.atan2(C.VD[2], C.VD[1]); lob = lambda th: (1+.20*n1(th, seed, 1.1)+.10*n1(th, seed+1, 3.))*(.30+.86*np.abs(np.sin(th-thc))**1.6)   # low where the lens flies in and out, tall curtains left and right
    out_ = lambda th: 1+.28*n1(th, seed+2, 1.4)+.10*n1(th, seed+3, 5.)
    fr = np.sort((np.arange(nf)+r.uniform(-.33, .33, nf))/nf*2*np.pi); fh = r.uniform(.35, 1., nf)    # fingers
    def edge(th):
        d = (th[:, None]-fr[None]+np.pi) % (2*np.pi)-np.pi; w = np.pi/nf*.62; e = (fh[None]*np.exp(-np.abs(d/w)**1.25)).max(1); return top*(.70+.12*n1(th, seed+4, 2.2)+.05*n1(th, seed+5, 9.)+.20*e)
    def launch(th, a):
        rd = np.stack([0*th, np.cos(th), np.sin(th)], -1); tg = np.stack([0*th, -np.sin(th), np.cos(th)], -1); s = a/tm
        v = UP*(vu*lob(th))[:, None]+rd*((vo+flare*s**2)*out_(th))[:, None]+tg*(2.2*n1(th, seed+6, 4.)*s*3)[:, None]+rd*(1.5*fbm(np.c_[np.cos(th)*7, np.sin(th)*7, s*4], 2, seed+8))[:, None]
        return C.W+rd*r0*np.array([1, 1, squash]), v
    L = 2*np.pi*(r0+vo*1.3); nth = int(L/sp); na = int(vu*2.1/sp); th = (np.arange(nth)[:, None]+r.uniform(-.5, .5, (nth, na)))/nth*2*np.pi; a = ((np.arange(na)[None]+r.uniform(-.5, .5, (nth, na)))/na); a = np.clip(a, 0, 1)*tm; th, a = th.ravel(), a.ravel()
    e = edge(th)*tm; ed = (e-a)*(vu*.62)                              # metres below the rim
    hx = np.c_[np.cos(th)*r0*.050, np.sin(th)*r0*.050, a*1.9]; hq = fbm(hx*np.array([1, 1, .55]), 3, seed+20)            # natural tears, more of them high up
    hol = (holes-.55*(a/e)**3-hq*1.0)*14.; q = np.minimum(ed, hol); k = q > -.6; th, a, q = th[k], a[k], q[k]
    p0, v0 = launch(th, a); x = pos(p0, v0, a); dc = dpath(x); wob = 1+.50*fbm(x*.10, 2, seed+30); R_ = 10.5*wob; qc = dc-R_; q = np.minimum(q, qc); k = q > 0; th, a, q, p0, v0, x, dc = th[k], a[k], q[k], p0[k], v0[k], x[k], dc[k]
    cor = fbm(np.c_[np.cos(th)*r0*.20, np.sin(th)*r0*.20, a*.55], 2, seed+40); rip = np.sin(a*24+3*n1(th, seed+9, 3.)+2.5*cor)*np.exp(-q/9.)
    t = thick*(1+.70*cor+.14*rip)*(1+1.6*np.exp(-a/.16)); rim = np.exp(-(q/(rimr*1.25))**2); bead = 1+.35*fbm(x*.55, 2, seed+41); t = np.maximum(t, .30*thick)*(1-rim)+rimr*bead*rim
    keep = r.random(len(t)) < np.clip((sp/np.maximum(t*.62, sp))**2, .05, 1); add(x[keep], t[keep], p0[keep], v0[keep], a[keep]); print("crown", seed, len(t), "->", keep.sum())
    # ligaments: each finger throws a string that necks into beads and lets drops go
    for i, f0 in enumerate(fr):
        if r.random() < .12: continue
        a0 = float(edge(np.array([f0]))[0]*tm); m = int(r.uniform(.5, 1.)*110); ex = r.uniform(.16, .46)*fh[i]; s = np.linspace(0, 1, m); aa = a0-.02+s*ex; tt = f0+r.normal(0, .010)*s; p0, v0 = launch(np.full(m, f0)+.0*s, np.minimum(aa, a0)); v0 = v0*(1+.05*s*r.uniform(.4, 1.4))[:, None]+r.normal(0, 1.7, 3)*s[:, None]**1.5
        x = pos(p0, v0, aa); R0 = rimr*r.uniform(.85, 1.25); lam = r.uniform(9, 16); rr = R0*(1-.72*s)*(1+(.12+.85*s)*np.sin(s*lam*2*np.pi*(.5+.5*s)+r.uniform(0, 6))); k = rr > .10; ln = np.linalg.norm(np.diff(x, axis=0), axis=1).sum()
        u = np.linspace(0, 1, max(int(ln/.16), 8)); I = lambda q_: np.stack([np.interp(u, s, q_[:, j]) for j in range(3)], -1) if q_.ndim == 2 else np.interp(u, s, q_); xi, ri, pi, vi, ai = I(x), I(rr), I(p0), I(v0), I(aa); k = (ri > .11) & (dpath(xi) > 3.2); add(xi[k], ri[k], pi[k], vi[k], ai[k])
        for j in range(r.integers(3, 9)):   # detached beads past the tip
            q_ = 1+.05+.16*j*r.uniform(.7, 1.3); ab = min(a0-.02+q_*ex, 9); xb = pos(p0[-1:], v0[-1:]*(1+.012*j)+r.normal(0, .8, 3), np.array([ab])); rb = R0*r.uniform(.22, .62)
            if dpath(xb)[0] > rb+2.2: add(xb, rb, p0[-1:], v0[-1:]*(1+.012*j), ab)
CR = {1: (1, 28., 64., 10., 11., .26, .36, .95, 26, 1.0, .74), 5: (5,), 6: (6,)}      # the outer crown (2) is out: it only hid the inner one
def nave():
    """a row of water arches round the camera path: torn rings, thick inner rim, fingers flying outwards"""
    fr = lambda f: (np.array([np.interp(f, C.FR, cp[:, k]) for k in range(3)]), nrm(np.array([np.interp(f+2, C.FR, cp[:, k])-np.interp(f-2, C.FR, cp[:, k]) for k in range(3)])))
    for j, (f, ri, wd, tilt) in enumerate(((620, 9.0, 9., .10), (629, 8.0, 10., -.16), (638, 8.4, 9., .14), (648, 7.4, 9., -.08))):
        c, d = fr(f); up = nrm(UP-d*(UP@d)); sd = np.cross(d, up); d = nrm(d+tilt*sd); sd = nrm(np.cross(d, up)); up = np.cross(sd, d); sp = .13; nt = int(2*np.pi*(ri+wd*.5)/sp); nq = int((wd+4)/sp); t = ((np.arange(nt)[:, None]+r.uniform(-.5, .5, (nt, nq)))/nt*2*np.pi).ravel(); q = ((np.arange(nq)[None]+r.uniform(-.5, .5, (nt, nq)))*sp).ravel()
        sag = lambda t: ri*(1+.16*n1(t, 60+j, 1.2)+.06*n1(t, 70+j, 4.)); nf = 27; ft = np.sort((np.arange(nf)+r.uniform(-.35, .35, nf))/nf*2*np.pi); fh = r.uniform(.25, 1., nf); w_ = np.pi/nf*.55
        top_ = lambda t: wd*(.42+.15*n1(t, 80+j, 1.6)+.52*(fh[None]*np.exp(-np.abs(((t[:, None]-ft[None]+np.pi) % (2*np.pi)-np.pi)/w_)**1.3)).max(1)); tp = top_(t); k = q < tp; t, q, tp = t[k], q[k], tp[k]
        def shape(t, rad, q): e = q/wd; bend = 3.6*np.maximum(e, 0)**1.6*(1+.5*n1(t, 90+j, 2.)); w2 = .55*fbm(np.c_[np.cos(t)*3, np.sin(t)*3, q*.25], 2, 95+j); return c+(up*np.sin(t)[:, None]*1.04+sd*np.cos(t)[:, None])*rad[:, None]+d*(bend+w2)[:, None]
        rad = sag(t)+q; x = shape(t, rad, q); ei = np.exp(-(q/.42)**2); eo = np.exp(-((tp-q)/.32)**2); cor = fbm(np.c_[np.cos(t)*2.6, np.sin(t)*2.6, q*.12], 2, 99+j); th_ = .105*(1+.8*cor+.25*np.sin(q*3.2+3*cor)*np.exp(-q/4)); th_ = np.maximum(th_, .085); th_ = th_*(1-np.maximum(ei, eo))+np.maximum(.30*ei*(1+1.5*np.maximum(n1(t, 44+j, 9.), -.45)), .20*eo*(1+1.6*np.maximum(n1(t, 54+j, 15.), -.4))); hol = fbm(np.c_[np.cos(t)*1.9, np.sin(t)*1.9, q*.13], 2, 33+j) > .20; hol &= (q > 2.2) & (q < tp-1.2); k = (~hol) & ((x@UP) > -1); x, th_ = x[k], th_[k]; put_(x, th_)
        for i in range(nf):   # fingers -> beads
            L = wd*r.uniform(.3, 1.5)*fh[i]+1.; m = int(L/.07); s_ = np.linspace(0, 1, m); q0 = top_(np.array([ft[i]]))[0]; tt = ft[i]+r.normal(0, .05)*s_**1.5+.02*np.sin(s_*5+i); qq = q0-.3+L*s_; rr = .215*r.uniform(.6, 1.25)*(1-.55*s_)*(1+(.15+.95*s_)*np.sin(L*s_*2*np.pi/1.35+i+2.2*fbm(np.c_[L*s_*.4, 0*s_+i, 0*s_], 2, 5))); y = shape(tt, sag(tt)+qq, np.minimum(qq, wd*1.1)); y += up*(-.35*(s_*L*.3)**2)[:, None]*.4; k = (rr > .07) & (y@UP > 0); put_(y[k], rr[k])
            for b in range(r.integers(4, 13)): qb = q0+L*(1.05+.10*b*r.uniform(.6, 1.5)); y = shape(np.array([tt[-1]+r.normal(0, .035)]), sag(tt[-1:])+qb, np.array([wd*1.1])); (y@UP)[0] > 0 and put_(y, np.array([.215*r.uniform(.45, 1.2)]))
def put_(x, rad):
    """any shape can be a ballistic one: pick how long each bit has flown, solve for its launch"""
    b = x-C.W; h = b@UP; hz = b-UP*h[:, None]; dist = np.linalg.norm(hz, axis=1); te = np.clip(.75+.55*np.clip(h/60, 0, 1.3)+.35*np.clip(dist/120, 0, 1.2), .5, 1.75); p0 = C.W+hz*np.clip(26/np.maximum(dist, 1), .15, .8)[:, None]-UP*2; add(x, rad, p0, (x-p0+UP*(G/2*te**2)[:, None])/te[:, None], te)
def pillars():
    '''a few thick twisted ropes and veils that the tail drags up into arches'''
    d = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "whale_pts.npz")); v, flk = d["v"], d["fluke"]; fs = np.arange(546, 612.01, .5); tau = np.interp(fs, np.arange(500, 700), C.tau(np.arange(500, 700)))
    cand = np.nonzero((v[:, 1] > .80*C.WL))[0]; tips = [cand[np.argmax(v[cand, 0])], cand[np.argmin(v[cand, 0])], cand[np.argmin(np.abs(v[cand, 0]-.09*C.WL)+np.abs(v[cand, 1]-.97*C.WL))], cand[np.argmin(np.abs(v[cand, 0]+.09*C.WL)+np.abs(v[cand, 1]-.97*C.WL))], cand[np.argmin(np.abs(v[cand, 0])+np.abs(v[cand, 1]-.95*C.WL))]]
    W_ = WP.weights(v[tips]); X = np.stack([WP.skin(v[tips], W_, f) for f in fs]); vt = np.gradient(X, axis=0)/np.maximum(np.gradient(tau), 1e-3)[:, None, None]
    for i in range(len(tips)):
        k = np.nonzero((X[:, i]@UP > -2) & (tau < TF-.02))[0]
        for rep in range(1, 2):
            m = 900; q = np.linspace(k[0], k[-1], m); I = lambda A: np.stack([np.interp(q, np.arange(len(fs)), A[:, i, j]) for j in range(3)], -1); s = np.linspace(0, 1, m); te = TF-np.interp(q, np.arange(len(fs)), tau)
            p0 = I(X); v0 = I(vt)*r.uniform(.35, .6)+r.normal(0, 1.5, 3)+np.stack([fbm(np.c_[s*5+i*3.3+rep, 0*s+j*5, 0*s], 3, i+10*rep) for j in range(3)], -1)*3.5; x = pos(p0, v0, te); R0 = (.62, .36, .24)[rep]*r.uniform(.8, 1.2)
            ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(x, axis=0), axis=1))]; u = np.arange(0, ln[-1], .22); J = lambda A: np.stack([np.interp(u, ln, A[:, j]) for j in range(3)], -1) if A.ndim == 2 else np.interp(u, ln, A); ag = J(te); rr = R0*(1-.45*np.clip(ag/TF, 0, 1))*(1+np.clip(.2+.55*ag, 0, .95)*np.sin(u*2*np.pi/(R0*9)+2.5*fbm(np.c_[u*.03, 0*u+i, 0*u], 2, 7))); xx = J(x); g = (rr > .12) & (dpath(xx) > 3.5+rr) & (xx@UP > 0); add(xx[g], rr[g], J(p0)[g], J(v0)[g], ag[g])
if len(sys.argv) > 1:
    i = int(sys.argv[1]); r = np.random.default_rng(100+i); pillars() if i == 5 else nave() if i == 6 else crown(*CR[i])
else:   # start all crowns side by side, then merge
    import subprocess; ps = [subprocess.Popen([sys.executable, os.path.abspath(__file__), str(i)]) for i in CR]; assert not any(p.wait() for p in ps)
    ds = [np.load(os.path.join(OUT, "src%d.npz" % i)) for i in CR]; [l.append(np.concatenate([d[k] for d in ds])) for l, k in ((P, "P"), (RAD, "R"), (P0, "P0"), (V0, "V0"), (TE, "TE"))]
P, RAD, P0, V0, TE = map(np.concatenate, (P, RAD, P0, V0, TE)); k = (P@UP > -6); P, RAD, P0, V0, TE = P[k], RAD[k], P0[k], V0[k], TE[k]
print("particles", len(P), "box", P.min(0).round(), P.max(0).round(), "nearest to lens %.1f" % (dpath(P)-RAD).min()); np.savez(os.path.join(OUT, "src%s.npz" % (sys.argv[1] if len(sys.argv) > 1 else "")), P=P, R=RAD, P0=P0, V0=V0, TE=TE)
