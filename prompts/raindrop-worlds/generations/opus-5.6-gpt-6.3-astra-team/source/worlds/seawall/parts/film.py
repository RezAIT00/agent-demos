"""the frozen water as high-speed photography shows it (plain python): torn FILMS without thickness, uneven threads along every torn edge,
fingers that neck into beads, and ballistic threads of the burst. Every vertex carries its launch (p0, v0, te), so the same data moves and freezes. -> work/splash.npz"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from swlib import *
import cam as C, whale_pose as WP, contourpy
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
HD = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HD, "work"); G, TF = C.G, C.TF; UP = np.array([-1., 0, 0]); cp, cm = C.camera(); path = cp[(C.FR >= 596) & (C.FR <= 662)]
_f = np.linspace(0, len(path)-1, 1200); PT = cKDTree(np.stack([np.interp(_f, np.arange(len(path)), path[:, k]) for k in range(3)], -1)); dpath = lambda x: PT.query(x)[0]
PTS = {}; AMX = []; G2_ = C.G2; GN = G      # the gravity of the job
def pos(p0, v0, a): return p0+v0*np.asarray(a)[:, None]-UP*(GN/2*np.asarray(a)**2)[:, None]
def n1(th, seed, k=1., o=4): return fbm(np.c_[np.cos(th)*k, np.sin(th)*k, 0*th+seed*7.7], o, seed)
V, F4, MI, A0, AV, AT, OFF = [], [], [], [], [], [], []; nb = 0; WHITE = 0; stat = {"film": 0, "thread": 0}
MILK = []; _rt = np.random.default_rng(99)
FLOW = []
def emit(x, f, p0, v0, te, mi, c=None, mk=None, fl=None):
    global nb; MILK.append(np.zeros(len(x)) if mk is None else mk); FLOW.append(np.zeros((len(x), 2)) if fl is None else fl); V.append(x); F4.append(np.asarray(f)+nb); MI.append(np.full(len(f), mi)); A0.append(p0); AV.append(v0); AT.append(te); OFF.append(0*x if c is None else x-c); nb += len(x); stat["film" if mi == 1 else "thread"] += len(x)
def tubes(x, rad, p0, v0, te, m=8, rmin=.006, own=None):
    """one line of water; wherever the radius falls to nothing the thread is torn and both ends round off"""
    ok = rad > rmin; e = np.nonzero(np.diff(ok.astype(int)))[0]+1; an = np.linspace(0, 2*np.pi, m, endpoint=False)
    for run in np.split(np.arange(len(x)), e):
        if not ok[run[0]] or len(run) < 4: continue
        X = x[run]; R = rad[run].copy(); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; en = np.minimum(s, s[-1]-s); rr = np.maximum(np.minimum(R, s[-1]*.5), 1e-4); R = np.minimum(R, s[-1]*.5)*np.sqrt(np.clip(1-(1-np.minimum(en/rr, 1))**2, 0, 1)); R = np.maximum(R, .0006)
        t = nrm(np.gradient(X, axis=0)); u = np.cross(t[0], [.31, .9, .12]); U = np.empty_like(X)
        for i in range(len(X)): u = u-t[i]*(u@t[i]); u = u/(math.sqrt(u@u)+1e-9); U[i] = u
        W_ = np.cross(t, U); ring = X[:, None]+R[:, None, None]*(np.cos(an)[None, :, None]*U[:, None]+np.sin(an)[None, :, None]*W_[:, None]); i, j = np.meshgrid(np.arange(len(X)-1), np.arange(m), indexing="ij"); a = i*m+j; b = i*m+(j+1) % m
        emit(ring.reshape(-1, 3), np.stack([a, b, b+m, a+m], -1).reshape(-1, 4), np.repeat(p0[run], m, 0), np.repeat(v0[run], m, 0), np.repeat(te[run], m), WHITE if WHITE >= 0 else (2 if _rt.random() < .68 or R.max() > .24 else 0), np.repeat(pos(p0[run], v0[run], te[run]) if own is None else own[run], m, 0))
def tubes2(x, rad, p0, v0, te): tubes(x, rad, p0, v0, te, 6, .006, x)
TR = .72     # the moment (splash clock) at which the shape of the burst is drawn
def at_ref(p0, v0, te): return pos(p0, v0, np.maximum(te-TF+TR, 0)) if GN != G else pos(p0, v0, te)
def resample(x, ds, *q):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(x, axis=0), axis=1))]; n = max(int(s[-1]/ds), 4); u = np.linspace(0, s[-1], n); I = lambda A: np.stack([np.interp(u, s, A[:, k]) for k in range(A.shape[1])], -1) if A.ndim == 2 else np.interp(u, s, A); return (u, I(x), *[I(a) for a in q])
def beads(u, R1, seed, lam=6.5, deep=.75):
    """an uneven thread: long swells, necks, now and then a tear"""
    R0 = float(np.mean(R1)); a = fbm(np.c_[u*.55/ (R0*14), 0*u+seed*.37, 0*u], 2, 3); b = fbm(np.c_[u/(R0*lam), 0*u+seed*.77, 0*u+5], 2, 4); return R1*np.exp(.75*a)*np.clip(1+deep*1.9*b, .16, 2.2)*np.where(a+.55*b < -.52, 0, 1)
def sheet(F, us, ws, launch, rim, ds, seed, minlen, milk=None, flow=None):
    """F>0 is water (metres to the torn edge). A film on the grid, its edge pulled onto the contour, and a thread along the contour"""
    nu, nw = F.shape; gu, gw = np.gradient(F); g2 = gu**2+gw**2+1e-9; ins = F > 0; nbr = np.zeros_like(ins)      # points just outside slide onto the torn edge, so the film ends exactly there
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1): nbr |= np.roll(np.roll(ins, di, 0), dj, 1)
    k = nbr & ~ins & (np.abs(F)/np.sqrt(g2) < 2.2); iu, iw = np.meshgrid(np.arange(nu, dtype=float), np.arange(nw, dtype=float), indexing="ij")
    iu[k] -= np.clip(F*gu/g2, -1.5, 1.5)[k]; iw[k] -= np.clip(F*gw/g2, -1.5, 1.5)[k]; iu = np.clip(iu, 0, nu-1); iw = np.clip(iw, 0, nw-1); core = ins.ravel().copy(); ins = ins | k; P = lambda a, b: (np.interp(a, np.arange(nu), us), np.interp(b, np.arange(nw), ws)); idx = -np.ones(nu*nw, int); sel = np.flatnonzero(ins.ravel()); idx[sel] = np.arange(len(sel)); p0, v0, te = launch(*P(iu.ravel()[sel], iw.ravel()[sel]))
    a = (np.arange(nu-1)[:, None]*nw+np.arange(nw-1)[None]).ravel(); q = np.stack([a, a+1, a+nw+1, a+nw], -1); hit = core[q].any(1); q = idx[q]; q = q[(q >= 0).all(1) & hit]; used = np.zeros(len(sel), bool); used[q.ravel()] = True; re = np.cumsum(used)-1; emit(at_ref(p0, v0, te)[used], re[q], p0[used], v0[used], te[used], 1, None, None if milk is None else np.clip(milk+.40*np.exp(-np.maximum(F, 0)/.7), 0, 1).ravel()[sel][used], None if flow is None else flow[sel][used])
    for i, l in enumerate(contourpy.contour_generator(z=F).lines(0.)):      # x = column (w), y = row (u)
        p0, v0, te = launch(*P(l[:, 1], l[:, 0])); x = at_ref(p0, v0, te); L = np.linalg.norm(np.diff(x, axis=0), axis=1).sum()
        if L < minlen: continue
        u, x, p0, v0, te = resample(x, ds or max(.6*float(np.mean(rim(x))), .03), p0, v0, te); r_ = beads(u, rim(x), seed*100+i); tubes(x, r_, p0, v0, te, 8 if GN == G else 6, .006, None if GN == G else x)
def finger(x, R0, p0, v0, te, seed, ds, own=False):
    u, x, p0, v0, te = resample(x, ds, p0, v0, te); s = u/u[-1]; r_ = R0*(1.25-.75*s)*(1+(.12+1.15*s)*np.sin(u*2*np.pi/(R0*8.5)+seed+2.4*fbm(np.c_[u/(R0*20), 0*u+seed, 0*u], 2, 5))); r_ = np.where(r_ < R0*.13, 0, r_); tubes(x, r_, p0, v0, te, 6 if own else 8, .006, x if own else None)
def crown(seed, r0, vu, vo, sp, nf, holes, ng, T0=.55):
    """the ragged curtain round the breaching whale: thrown up during the first half second, back in the sea before the freeze"""
    r = np.random.default_rng(seed); thc = math.atan2(-65., -76.); lob = lambda th: (.44+.62*np.abs(np.sin((th-thc)/2))**1.3)*(1+.34*n1(th, seed, 1.6)+.22*n1(th, seed+1, 4.)); out_ = lambda th: 1+.38*n1(th, seed+2, 1.6)+.16*n1(th, seed+3, 6.)
    fr = np.sort((np.arange(nf)+r.uniform(-.4, .4, nf))/nf*2*np.pi); fh = r.uniform(.15, 1., nf)**1.2
    def edge(th): d = (th[:, None]-fr[None]+np.pi) % (2*np.pi)-np.pi; w = np.pi/nf*.6; return .46+.16*n1(th, seed+4, 2.6)+.09*n1(th, seed+5, 11.)+.44*(fh[None]*np.exp(-np.abs(d/w)**1.1)).max(1)
    def launch(th, b):
        rd = np.stack([0*th, np.cos(th), np.sin(th)], -1); tg = np.stack([0*th, -np.sin(th), np.cos(th)], -1); v = UP*(vu*lob(th)*(.42+.58*b))[:, None]+rd*(vo*(.55+.65*b)*out_(th))[:, None]+tg*(5.*n1(th, seed+6, 4.)*b)[:, None]+rd*(3.*fbm(np.c_[np.cos(th)*7, np.sin(th)*7, b*3], 3, seed+8))[:, None]; return C.W+rd*r0*np.array([1, 1, .8]), v, TF-T0+T0*b
    nth = int(2*np.pi*(r0+vo*.6)/sp); na = int(vu*.5/sp); th = np.linspace(0, 2*np.pi, nth+1)+thc; bb = np.linspace(0, 1, na); T, B = np.meshgrid(th, bb, indexing="ij"); t_, b_ = T.ravel(), B.ravel(); e = np.repeat(edge(th), na); rel = np.clip(b_/np.maximum(e, .1), 0, 1.2); K = vu*.5
    h1 = fbm(np.c_[np.cos(t_)*r0*.075, np.sin(t_)*r0*.075, b_*1.3], 3, seed+20); h2 = fbm(np.c_[np.cos(t_)*r0*.30, np.sin(t_)*r0*.30, b_*4.2], 3, seed+21); F = np.minimum((e-b_)*K, np.minimum((holes-.70*rel**1.8-h1)*11., (.58-.62*rel**1.3-h2)*3.6)).reshape(nth+1, na)
    sheet(F, th, bb, launch, lambda x: .105, .17, seed, 2.)
    for i, f0 in enumerate(fr):
        for j in range(ng):
            f1 = f0 if j == 0 else f0+r.uniform(-.6, .6)*2*np.pi/nf; s = np.linspace(0, 1, 50); ex = r.uniform(.12, .55)*(fh[i]+.25); p0, v0, te = launch(np.full(50, f1), np.full(50, float(edge(np.array([f1]))[0])-.02)); v0 = v0*(1+ex*s)[:, None]+r.normal(0, 4., 3)*s[:, None]**1.6; finger(at_ref(p0, v0, te), float(r.uniform(.07, .19)), p0, v0, te, i+7*j, .15, True)
def solve(x):
    """any shape can be a ballistic one: pick how long each bit has flown, solve for its launch"""
    b = x-C.W; h = b@UP; hz = b-UP*h[:, None]; dist = np.linalg.norm(hz, axis=1); te = np.clip(.75+.55*np.clip(h/60, 0, 1.3)+.35*np.clip(dist/120, 0, 1.2), .5, 1.75); p0 = C.W+hz*np.clip(26/np.maximum(dist, 1), .15, .8)[:, None]-UP*2; return p0, (x-p0+UP*(G/2*te**2)[:, None])/te[:, None], te
def veil(f=610.6, R0=13.5, sp=.075):
    """one sheet, thin as paper, across the path: a bell that is just bursting. We go through the hole in its middle; outside it frays into threads and beads"""
    r = np.random.default_rng(8); P_ = lambda f: np.array([np.interp(f, C.FR, cp[:, k]) for k in range(3)]); c = P_(f); d = nrm(P_(f+1.5)-P_(f-1.5)); up = nrm(UP-d*(UP@d)); sd = np.cross(d, up); a = np.linspace(-R0*1.5, R0*1.5, int(3*R0/sp)); A, B = np.meshgrid(a, a, indexing="ij"); x_, y_ = A.ravel(), B.ravel(); nf = 34; fr = np.sort((np.arange(nf)+r.uniform(-.4, .4, nf))/nf*2*np.pi); fh = r.uniform(.05, 1., nf)
    def shape(x, y): q = np.hypot(x, y); return c+sd*x[:, None]+up*y[:, None]+d*(.021*q**2-.4+1.5*fbm(np.c_[x*.085, y*.085, 0*x], 2, 3)*smooth(2, 7, q)+.16*fbm(np.c_[x*.5, y*.5, 0*x], 2, 4))[:, None]
    q = np.hypot(x_, y_); th = np.arctan2(y_, x_); out = lambda th: R0*(.74+.20*n1(th, 11, 1.3)+.07*n1(th, 12, 6.)+.34*(fh[None]*np.exp(-np.abs(((th[:, None]-fr[None]+np.pi) % (2*np.pi)-np.pi)/(np.pi/nf*.6))**1.15)).max(1)); tab = np.linspace(-np.pi, np.pi, 4000); o_ = np.interp(th, tab, out(tab)); inn = np.interp(th, tab, 3.3*(1+.20*n1(tab, 14, 1.7)+.09*n1(tab, 15, 7.)))
    rel = np.clip((q-3)/np.maximum(o_-3, 1), 0, 1.2); h1 = fbm(np.c_[x_*.16, y_*.16, 0*x_], 3, 21); h2 = fbm(np.c_[x_*.62, y_*.62, 0*x_], 3, 22); F = np.minimum(np.minimum(o_-q, q-inn), np.minimum((.66-.60*rel**1.7-h1)*6., (.72-.52*rel**1.2-h2)*1.6)); X = shape(x_, y_); F = np.minimum(F, dpath(X)-2.5).reshape(A.shape)
    rim = lambda x: float(np.clip(.0042*np.linalg.norm(x-c, axis=1).mean(), .012, .045)); sheet(F, a, a, lambda x, y: solve(shape(x, y)), rim, .03, 8, .5)
    for i in range(nf):
        for g in range(3):
            t0 = fr[i] if g == 0 else fr[i]+r.uniform(-.5, .5)*2*np.pi/nf; q0 = float(out(np.array([t0]))[0]); s = np.linspace(0, 1, 40); L = r.uniform(.5, 3.4)*(.4+fh[i]); qq = q0-.12+L*s; tt = t0+r.normal(0, .05)*s**1.5; x = shape(qq*np.cos(tt), qq*np.sin(tt)); finger(x, float(r.uniform(.022, .060)), *solve(x), i*3+g, .03)
CRW = np.array([0., 326., 667.])      # middle of the crown: on the way to the exit drop, about 90 m in front of the lens at the freeze
def coronet(r0=25., H=70., nf=30, sp=.32):
    """the crown splash: one thin wall of water, torn and scalloped, a finger with flying beads on every tip. It freezes at f613, we fly in through a hole in its wall and out through another"""
    global PTS; r = np.random.default_rng(21); fr = np.sort((np.arange(nf)+r.uniform(-.36, .36, nf))/nf*2*np.pi); fh = r.uniform(.25, 1., nf); ht = lambda th: H*(1+.17*n1(th, 31, 1.2)+.06*n1(th, 32, 4.)); W_ = np.array([0., 1, 0])
    pk = lambda th: (fh[None]*np.exp(-np.abs(((th[:, None]-fr[None]+np.pi) % (2*np.pi)-np.pi)/(np.pi/nf*.50))**1.1)).max(1); top = lambda th: .60+.17*n1(th, 33, 2.2)+.06*n1(th, 34, 10.)+.38*pk(th)
    def shape(th, b):
        rd = np.stack([0*th, np.cos(th), np.sin(th)], -1); fl = 1+.10*b+.70*np.maximum(b, 0)**2.3*(1+.45*n1(th, 35, 1.7)+.2*n1(th, 36, 6.))+.22*np.exp(-np.maximum(b, 0)/.05)+.13*pk(th)*np.maximum(b, 0)**1.2+.05*np.sin(th*23+3*n1(th, 44, 3.))*np.maximum(b, 0)**.8; q = r0*(1+.07*n1(th, 37, 1.5))*fl+2.0*fbm(np.c_[np.cos(th)*3.2, np.sin(th)*3.2, b*1.7], 3, 38)*smooth(0, .3, b)+.45*fbm(np.c_[np.cos(th)*13, np.sin(th)*13, b*4.], 2, 39)
        return CRW+rd*q[:, None]+UP*(ht(th)*b-1.5)[:, None]+np.array([0, .10, .14])*(H*.5*b**2)[:, None]
    def solve_(x, th, b): te = .30+1.70*np.clip(b, 0, 1.4)**.75; te = np.minimum(te, 2.); rd = np.stack([0*th, np.cos(th), np.sin(th)], -1); p0 = CRW+rd*(r0*.93)-UP*2; return p0, (x-p0+UP*(G/2*te**2)[:, None])/te[:, None], te
    launch = lambda th, b: solve_(shape(th, b), th, b); nth = int(2*np.pi*r0*1.35/sp); nb_ = int(H*1.05/sp); th = np.linspace(0, 2*np.pi, nth+1); bb = np.linspace(0, 1.05, nb_); T, B = np.meshgrid(th, bb, indexing="ij"); t_, b_ = T.ravel(), B.ravel(); tp = np.repeat(top(th), nb_); hh = np.repeat(ht(th), nb_); x = shape(t_, b_); dc = dpath(x); rel = np.clip(b_/tp, 0, 1.2)
    h1 = fbm(np.c_[np.cos(t_)*2.6, np.sin(t_)*2.6, b_*2.2], 3, 41); h2 = fbm(np.c_[np.cos(t_)*9., np.sin(t_)*9., b_*8.], 3, 42); hol = np.minimum((.72-.42*rel**2.4-h1)*22, (.80-.46*rel**2-h2)*6.); F = np.minimum(np.minimum((tp-b_)*hh, hol), dc-11.*(1+.40*fbm(x*.13, 3, 43))).reshape(T.shape)
    rim = lambda x: np.clip(.0040*dpath(x), .020, .24); global WHITE; WHITE = -1
    s3 = fbm(np.c_[np.cos(t_)*2.6, np.sin(t_)*2.6, b_*1.6], 3, 53); mk = .17+.50*s3+.16*rel**2+.50*np.exp(-b_*hh/4.); sheet(F, th, bb, launch, rim, 0, 40, 2., np.clip(mk, 0, 1).reshape(T.shape), np.c_[t_*r0*1.15, b_*hh])
    Q = []; WHITE = -1
    for i, f0 in enumerate(fr):
        for j in range(3):
            f1 = f0 if j == 0 else f0+r.uniform(-.8, .8)*np.pi/nf; b1 = float(top(np.array([f1]))[0]); L = (r.uniform(.5, 1.)*fh[i]*24+3)*(1 if j == 0 else r.uniform(.15, .5)); s_ = np.linspace(0, 1, 60); a_ = np.array([f1]); e0, e1 = shape(a_, np.array([b1-.03])), shape(a_, np.array([b1])); d = nrm(e1-e0)[0]; d = nrm(d+r.normal(0, .10, 3)); x = e1[0]+d*(L*s_-.4)[:, None]+np.array([1., 0, 0])*(.006*(L*s_)**2)[:, None]+r.normal(0, 1, 3)*(s_**2*L*.05)[:, None]; tt = np.full(60, f1)
            if dpath(x).min() < 5.5: continue
            R0 = float(np.clip(.0062*dpath(x).mean()*r.uniform(.7, 1.5), .05, .46)); finger(x, R0, *solve_(x, tt, np.full(60, b1)), i*3+j, max(.55*R0, .05))
            for k in range(r.integers(3, 12)): Q.append((e1[0]+d*L*(1.02+.12*k*r.uniform(.5, 1.6))+r.normal(0, .25*(k+1)**.8, 3), R0*np.clip(np.exp(r.normal(-.35, .6)), .12, 1.9), f1, b1))
    n = 5200; f1 = r.uniform(0, 2*np.pi, n); b1 = top(f1); out = r.gamma(1.4, 5.5, n); e0, e1 = shape(f1, b1-.03), shape(f1, b1); x = e1+nrm(e1-e0)*out[:, None]+r.normal(0, 1, (n, 3))*(.5+.22*out)[:, None]; sz = np.clip(.0016*dpath(x)*np.exp(r.normal(0, .8, n)), .012, .5); QX = np.concatenate([np.array([q[0] for q in Q]), x]); QR = np.concatenate([[q[1] for q in Q], sz]); QT = np.concatenate([[q[2] for q in Q], f1]); QB = np.concatenate([[q[3] for q in Q], b1]); k = (dpath(QX) > 2.2+QR) & (QX@UP > 0); p0, v0, te = solve_(QX[k], QT[k], QB[k]); nw = 26000; low = r.random(nw) < .45; fw = r.uniform(0, 2*np.pi, nw); bw = np.where(low, r.uniform(0, .05, nw), top(fw)*r.uniform(.93, 1.0, nw)); rdw = np.stack([0*fw, np.cos(fw), np.sin(fw)], -1); o2 = np.where(low, r.gamma(1.3, 1.8, nw), r.gamma(1.1, 3.2, nw)); e0, e1 = shape(fw, bw-.03), shape(fw, bw); xw = e1+np.where(low[:, None], UP*r.gamma(1.4, 1.6, nw)[:, None]+rdw*r.normal(1., 3.2, nw)[:, None], nrm(e1-e0)*o2[:, None])+r.normal(0, 1, (nw, 3))*(.25+.16*o2)[:, None]; sw = np.clip(.00075*dpath(xw)*np.exp(r.normal(0, .55, nw)), .010, .16); kw = (dpath(xw) > 6) & (xw@UP > -1); wp, wv, wt = solve_(xw[kw], fw[kw], bw[kw]); PTS = dict(qwp0=wp, qwv0=wv, qwte=wt, qwsz=sw[kw], qp0=p0, qv0=v0, qte=te, qsz=QR[k]); print("crown drops", k.sum())
def skirts():
    """torn sheets of water that hang from the fins, the flukes and the jaw while the whale shoots up. AM = how long each bit holds before it tears"""
    d = np.load(os.path.join(HD, "whale_pts.npz")); v, flip, flk = d["v"], d["flip"], d["fluke"]; fs = np.arange(546, 612.01, .5); tau = np.interp(fs, np.arange(500, 700), C.tau(np.arange(500, 700))); r = np.random.default_rng(31); LN = []
    def line(sel, u, un, key_, lab, dr): e = np.linspace(u[sel].min()+.3, u[sel].max()-.3, un+1); ix = [np.nonzero(sel & (u >= a) & (u < b))[0] for a, b in zip(e[:-1], e[1:])]; LN.append((np.array([i[np.argmax(key_[i])] for i in ix if len(i)]), lab, dr))
    for sg in (1, -1): line((flip > .4) & (v[:, 0]*sg > 13), v[:, 0]*sg, 16, v[:, 1], "fin", .60); line((flip < .1) & (flk < .1) & (v[:, 1] > 3) & (v[:, 1] < 46) & (v[:, 0]*sg > 0), v[:, 1], 14, v[:, 0]*sg, "jaw", .70)
    for li, (idx, lab, dr) in enumerate(LN):
        W_ = WP.weights(v[idx]); X = np.stack([WP.skin(v[idx], W_, f) for f in fs]); X = np.apply_along_axis(lambda a: np.convolve(np.pad(a, 1, mode="edge"), [.25, .5, .25], "valid"), 1, X); vt = np.gradient(X, axis=0)/np.maximum(np.gradient(tau), 4e-3)[:, None, None]; sp_ = np.linalg.norm(vt, axis=2, keepdims=True); vt = vt*np.minimum(1, 120/np.maximum(sp_, 1)); vt = gauss(vt, 2.)
        LU = float(np.linalg.norm(np.diff(X[60], axis=0), axis=1).sum()); nu = max(int(LU/.30), 8); tg = np.arange(.10, 1.52, .0066); nt = len(tg); kf = np.interp(tg, tau[tau < 1.999], np.arange((tau < 1.999).sum())); uu = np.linspace(0, len(idx)-1, nu); from scipy.ndimage import map_coordinates as MC; U, K = np.meshgrid(uu, kf, indexing="ij"); I = lambda A: np.stack([MC(A[..., j], [K.ravel(), U.ravel()], order=1) for j in range(3)], -1); p0, vv = I(X), I(vt); te = np.tile(TF-tg, nu); un = np.repeat(uu/uu[-1], nt); tn = np.tile(tg, nu)
        nz = np.stack([fbm(np.c_[un*LU*.22, tn*9., 0*un+j*5+li*3.1], 3, 9) for j in range(3)], -1); v0 = vv*(dr+.10*fbm(np.c_[un*LU*.12, tn*4., 0*un+li], 2, 8))[:, None]+nz*4.2; am = .15+.24*np.clip(1+1.7*fbm(np.c_[un*LU*.16, tn*5.5, 0*un+li*7], 3, 12), 0, 2.6)*np.minimum(1, np.minimum(un, 1-un)*9+.15); hole = fbm(np.c_[un*LU*.42, tn*16., 0*un+li*2.7], 3, 15) > .38; hole |= fbm(np.c_[un*LU*.11, tn*4.2, 0*un+li*4.7], 2, 16) > .31; ok = ((p0@UP) > 1.5) & ~hole
        a = (np.arange(nu-1)[:, None]*nt+np.arange(nt-1)[None]).ravel(); q = np.stack([a, a+1, a+nt+1, a+nt], -1); q = q[ok[q].all(1)]; used = np.zeros(nu*nt, bool); used[q.ravel()] = True; re = np.cumsum(used)-1; mk = np.clip(.26+.6*fbm(np.c_[un*LU*.15, tn*4., 0*un+li], 3, 61), 0, 1); emit(p0[used], re[q], p0[used], v0[used], te[used], 1, p0[used], mk[used], np.c_[un*LU, tn*45.][used]); AMX.append(am[used])
        global WHITE
        for j in range({"fin": 20, "jaw": 13, "fluke": 24}[lab]):      # threads that trail behind the edge
            t0 = r.uniform(.12, 1.2); t1 = min(t0+r.uniform(.15, .8), 1.52); m = 90; tq = np.linspace(t0, t1, m); kq = np.interp(tq, tau[tau < 1.999], np.arange((tau < 1.999).sum())); uq = np.clip(r.uniform(0, len(idx)-1)+1.2*fbm(np.c_[tq*4+j*3, 0*tq, 0*tq], 2, 4), 0, len(idx)-1); J = lambda A: np.stack([MC(A[..., q_], [kq, uq], order=1) for q_ in range(3)], -1); P0, VV = J(X), J(vt); V0 = VV*(dr-r.uniform(.05, .3))+r.normal(0, 2., 3)+np.stack([fbm(np.c_[tq*11+j*3.3, 0*tq+q_*5, 0*tq], 3, li) for q_ in range(3)], -1)*5.
            tn_ = np.gradient(P0, axis=0)-(V0-UP*G2_*.08)*np.gradient(tq)[:, None]; own = np.cumsum(tn_, axis=0); u, own, P0, V0, Te = resample(own, .16, P0, V0, TF-tq); R0 = float(np.clip(.075*np.exp(r.normal(0, .5)), .03, .2)); WHITE = 2 if r.random() < .5 else 0; b_ = beads(u, R0, li*50+j, 8., .9)*np.where((P0@UP) > 1.5, 1, 0); n0 = nb; tubes(own, b_, P0, V0, Te, 6, .006, own); AMX.append(np.full(nb-n0, r.uniform(.14, .34)))
    WHITE = 0
def lens(p, v, t):
    """how close does this thread come to the lens while it flies?"""
    m_ = 1e9
    for f in range(550, 608, 4):
        a = float(C.tau(np.array([f]))[0])-TF+t; k = a > 0
        if k.any(): x = p[k]+v[k]*a[k][:, None]-UP*(GN/2*a[k]**2)[:, None]; up_ = (x@UP) > 0; m_ = min(m_, np.linalg.norm(x[up_]-cp[C.FR == f][0], axis=1).min()) if up_.any() else m_
    return m_ if m_ > 13 else 0.
def rays(n):
    """threads of the burst: long, thin, almost straight, torn into beads, fanned out like the jets of spray"""
    r = np.random.default_rng(5); p0, v0 = C.jets(n, r, spread=.05); te = TF-np.minimum(r.gamma(1.3, .09, n), .5)
    global WHITE
    for i in range(n):
        WHITE = 2 if r.random() < .62 else 0; s = np.linspace(0, 1, 30); k = r.uniform(.10, .45); v = v0[i]*(1+k*(s-.5))[:, None]+np.stack([fbm(np.c_[s*2+i*3.1, 0*s+j*5, 0*s], 2, 9) for j in range(3)], -1)*1.6; p = np.repeat(p0[i][None]+C.W, 30, 0); t = np.full(30, te[i]); u, x, v = resample(at_ref(p, v, t), .16, v); m = len(u); R0 = min(float(np.clip(.115*np.exp(r.normal(0, .55)), .035, .34)), .0030*lens(np.repeat(p[:1], m, 0), v, np.full(m, te[i])))
        if R0 < .022: continue
        w = np.sin(np.pi*np.clip(u/u[-1], .01, .99))**.5; tubes2(x, beads(u, R0, i, 8., .9)*w, np.repeat(p[:1], m, 0), v, np.full(m, te[i]))
JOBS = {"crown": (lambda: crown(1, 23., 82., 17., .42, 46, .60, 5), C.G2), "rays": (lambda: rays(1500), C.G2), "skirts": (skirts, C.G2), "coronet": (coronet, G)}
if len(sys.argv) > 1:
    fn, GN = JOBS[sys.argv[1]]; fn(); cat = np.concatenate; g = {k: cat(q).astype(np.float32) for k, q in (("v", V), ("p0", A0), ("v0", AV), ("te", AT), ("off", OFF))}; g["milk"] = cat(MILK).astype(np.float32); fl_ = cat(FLOW); g["flow"] = np.c_[fl_, 0*fl_[:, 0]].astype(np.float32); g["am"] = cat(AMX).astype(np.float32) if AMX else np.full(len(g["v"]), 99., np.float32); np.savez(OUT+"/film_%s.npz" % sys.argv[1], f=cat(F4), mi=cat(MI), **g, **{k: np.asarray(q, np.float32) for k, q in PTS.items()}); print("FILM", sys.argv[1], stat, "faces", sum(map(len, F4)), "nearest to lens at the freeze %.1f" % dpath(g["v"]).min())
else:
    import subprocess; ps = [subprocess.Popen([sys.executable, os.path.abspath(__file__), k]) for k in JOBS]; assert not any([p.wait() for p in ps])
    for out, ks in (("burst", ("crown", "rays", "skirts")), ("splash", ("coronet",))):
        ds = [np.load(OUT+"/film_%s.npz" % k) for k in ks]; b = np.cumsum([0]+[len(d["v"]) for d in ds]); g = {k: np.concatenate([d[k] for d in ds]) for k in ("v", "p0", "v0", "te", "off", "am", "milk", "flow")}; g.update({k: ds[-1][k] for k in ds[-1].files if k[0] == "q"}); f_ = np.concatenate([d["f"]+q for d, q in zip(ds, b)]); mi_ = np.concatenate([d["mi"] for d in ds])
        if out == "burst":      # threads that would still hang in the air when time stops are left out from the start, so nothing has to vanish in the picture
            from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as CCN; n = len(g["v"]); e = np.concatenate([f_[:, [0, 1]], f_[:, [1, 2]], f_[:, [2, 3]]]); nc, lab = CCN(coo_matrix((np.ones(len(e), np.int8), (e[:, 0], e[:, 1])), (n, n)), directed=False); ag = g["te"]-TF+float(C.tau(np.array([609]))[0]); up_ = -(g["p0"]+g["v0"]*ag[:, None])[:, 0]-C.G2/2*ag**2; up_[(ag <= 0) | (ag > g["am"])] = -9; hi = np.full(nc, -9.); np.maximum.at(hi, lab, up_); kv = (hi < .3)[lab]; re_ = np.cumsum(kv)-1; kf = kv[f_[:, 0]]; f_ = re_[f_[kf]]; mi_ = mi_[kf]; g = {k: (q[kv] if len(q) == n else q) for k, q in g.items()}; print("burst: left out", int((~kv).sum()), "of", n, "verts")
        if out == "burst":      # the torn sheets are gone by f582, their last pieces would drift past the lens like glass splinters
            fl_ = np.zeros(len(g["v"]), bool); fl_[f_[mi_ == 1].ravel()] = True; tc = C.tau(np.array([574.6, 582.])); cap = g["te"]-TF+tc[0]+(tc[1]-tc[0])*np.clip(.5+1.1*fbm(g["v"]*.16, 3, 91), 0, 1); g["am"] = np.where(fl_, np.minimum(g["am"], cap), g["am"]).astype(np.float32)
        print(out, "verts", len(g["v"])); np.savez(OUT+"/%s.npz" % out, f=f_, mi=mi_, **g)
    subprocess.run([sys.executable, os.path.join(HD, "breakup.py")], check=True)      # and how the crown breaks up again
