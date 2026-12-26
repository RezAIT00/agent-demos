"""water pouring off the whale (streak lines), loose drops and spray. plain python -> work/stream.npz. 'te' = age at the frozen moment (never negative there)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from swlib import *
import cam as C, whale_pose as WP
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "work"); r = np.random.default_rng(3); G, TF = C.G, C.TF; UP = np.array([-1., 0, 0])
d = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "whale_pts.npz")); v, nn, flip, flk = d["v"], d["n"], d["flip"], d["fluke"]
cp, cm = C.camera(); path = cp[(C.FR >= 560) & (C.FR <= 690)]; ff = np.linspace(0, len(path)-1, 1600); PT = cKDTree(np.stack([np.interp(ff, np.arange(len(path)), path[:, k]) for k in range(3)], -1)); dpath = lambda x: PT.query(x)[0]
# whale surface points at every half frame while it is out of the water
fs = np.arange(546, 616.01, .5); tau = np.interp(fs, np.arange(500, 700), C.tau(np.arange(500, 700)))
def track(idx):
    W = WP.weights(v[idx]); W2 = W; X = np.stack([WP.skin(v[idx], W2, f) for f in fs]); return X          # T x n x 3
def ball(p0, v0, a): return p0+v0*a[..., None]-UP*(G/2*a**2)[..., None]
# --- strings: 900 emitters, trailing edges first
w = .12+2.6*(flip > .4)*(1)+3.2*(flk > .3)+1.0*((v[:, 2] < -.02*C.WL) & (v[:, 1] > .45*C.WL))+.6*(v[:, 1] < .1*C.WL); idx = r.choice(len(v), 60, replace=False, p=w/w.sum()); X = track(idx); vt = np.gradient(X, axis=0)/np.maximum(np.gradient(tau), 1e-3)[:, None, None]
SP, SR, S0, SV, ST, SL = [], [], [], [], [], []   # centre line points
for i in range(len(idx)):
    out = X[:, i]@UP > 1.; k = np.nonzero(out & (tau < TF-.01))[0]
    if len(k) < 8: continue
    a0 = k[0]+r.integers(0, max(len(k)//2, 1)); a1 = min(a0+r.integers(30, 110), k[-1]); m = int((a1-a0)*5)+2
    if m < 14: continue
    q = np.linspace(a0, a1, m); I = lambda A: np.stack([np.interp(q, np.arange(len(fs)), A[:, i, j]) for j in range(3)], -1); p0 = I(X); vv = I(vt); te = TF-np.interp(q, np.arange(len(fs)), tau); s = np.linspace(0, 1, m); drag = r.uniform(.30, .72)
    dr = r.normal(0, 1., 3); v0 = vv*drag+nn[idx[i]]@np.eye(3)*0+dr*2.2+np.stack([fbm(np.c_[s*9+i*3.3, 0*s+j*5, 0*s], 3, i) for j in range(3)], -1)*4.5; x = ball(p0, v0, te)
    if not np.isfinite(x).all(): continue
    R0 = float(np.clip(.17*np.exp(r.normal(0, .55)), .06, .55)); lam = r.uniform(1.3, 2.6)/R0*.10; ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(x, axis=0), axis=1))]; n_ = int(ln[-1]/max(R0*1.1, .11))
    if n_ < 10 or n_ > 6000: continue
    u = np.linspace(0, ln[-1], n_); J = lambda A: np.stack([np.interp(u, ln, A[:, j]) for j in range(3)], -1) if A.ndim == 2 else np.interp(u, ln, A); ag = J(te); am = np.clip(.12+ag*.62, 0, 1.12); rr = R0*(1+am*np.sin(u*lam*2*np.pi+2*fbm(np.c_[u*.05, 0*u+i, 0*u], 2, 7)))*np.sin(np.pi*np.clip(np.linspace(.02, .98, n_), 0, 1))**.4; xx = J(x); ok = (xx@UP > .5) & (dpath(xx) > 7.) & (rr > R0*.18)
    # split into unbroken runs -> beads and strings
    e = np.nonzero(np.diff(ok.astype(int)))[0]+1
    for run in np.split(np.arange(n_), e):
        if ok[run[0]] and len(run) > 9: SP.append(xx[run]); SR.append(rr[run]); S0.append(J(p0)[run]); SV.append(J(v0)[run]); ST.append(ag[run]); SL.append(len(run))
print("strings", len(SL), "points", sum(SL)); m8 = 8; an = np.linspace(0, 2*np.pi, m8, endpoint=False); VV, FF, A0, AV, AT = [], [], [], [], []; b = 0
for x, rr, p0, v0, te in zip(SP, SR, S0, SV, ST):
    t = nrm(np.gradient(x, axis=0)); u = nrm(np.cross(t, [.31, .9, .12])); w_ = np.cross(t, u); tp = np.sin(np.linspace(0, np.pi, len(x)))**.35; rr = rr*np.maximum(tp, .02); ring = x[:, None]+rr[:, None, None]*(np.cos(an)[None, :, None]*u[:, None]+np.sin(an)[None, :, None]*w_[:, None])
    VV.append(ring.reshape(-1, 3)); i, j = np.meshgrid(np.arange(len(x)-1), np.arange(m8), indexing="ij"); a = i*m8+j; c = i*m8+(j+1) % m8; FF.append(np.stack([a, c, c+m8, a+m8], -1).reshape(-1, 4)+b); b += len(x)*m8; [L.append(np.repeat(q, m8, 0)) for L, q in ((A0, p0), (AV, v0), (AT, te))]
VV, FF, A0, AV, AT = map(np.concatenate, (VV, FF, A0, AV, AT)); off = VV-ball(A0, AV, AT)
# --- loose drops: from the crown (ring launch) and from the whale
def crown_drops(n):
    rj, v0 = C.jets(n, r, spread=.04); a = TF-np.minimum(r.gamma(1.2, .10, n), 1.5); p0 = C.W+rj; return p0, v0, a
def whale_drops(n):
    i = r.choice(len(v), 5000, p=(w+.3)/(w+.3).sum()); X = track(i); vt = np.gradient(X, axis=0)/np.maximum(np.gradient(tau), 1e-3)[:, None, None]; j = r.integers(0, len(i), n); q = r.integers(4, len(fs)-9, n); p0 = X[q, j]; vv = vt[q, j]*r.uniform(.35, .85, n)[:, None]+r.normal(0, 4.5, (n, 3)); return p0+r.normal(0, .5, (n, 3)), vv, TF-tau[q]
def constellation(n):
    """the frozen moment: drops of very different sizes hang round our path; each one is placed by where and how big it is seen from one frame of the flight"""
    i = r.uniform(70, 114, n); k = np.clip(i.astype(int), 0, len(path)-1); c_ = np.stack([np.interp(i, np.arange(len(path)), path[:, j]) for j in range(3)], -1); m_ = cm[(C.FR >= 560) & (C.FR <= 690)][k]; dp = r.uniform(4.5, 46, n)**1.; xs, ys = r.uniform(-.80, .80, n), r.uniform(-.98, .98, n); px = np.clip(5.*np.exp(r.normal(0, .95, n)), 1.6, 62); near_mid = np.hypot(xs*1.2, ys) < .55; px = np.where(near_mid, np.minimum(px, 9), px)
    x = c_-m_[:, :, 2]*dp[:, None]+m_[:, :, 0]*(xs*dp*.69)[:, None]+m_[:, :, 1]*(ys*dp*.86)[:, None]; global CSZ; CSZ = px*dp/810.
    te = r.uniform(1.2, 1.9, n); d_ = x-C.W; hv = d_*[0, 1, 1]/te[:, None]*.6; v0 = hv+UP*((x@UP)/te+G/2*te)[:, None]; return x-(ball(np.zeros((n, 3)), v0, te)), v0, te
def lens_drops(n):
    """thrown at us by the burst: each one passes the lens at a chosen distance somewhere between f552 and f584"""
    tt = lambda f: np.interp(f, np.arange(500, 700), C.tau(np.arange(500, 700))); fh = r.uniform(551, 584, n); tl = tt(r.uniform(546.5, 549.5, n)); a = np.maximum(tt(fh)-tl, .12); c_ = np.stack([np.interp(fh, C.FR, cp[:, k]) for k in range(3)], -1); m_ = cm[np.clip(np.round(fh).astype(int)-FP0, 0, len(cm)-1)]; w_ = r.uniform(0, 2*np.pi, n); R_ = r.uniform(1.6, 24, n); X = c_+m_[:, :, 0]*(R_*np.cos(w_))[:, None]+m_[:, :, 1]*(R_*np.sin(w_))[:, None]
    b_ = r.uniform(0, 2*np.pi, n); p0 = C.W+np.stack([0*b_, np.cos(b_), np.sin(b_)], -1)*r.uniform(8, 26, n)[:, None]; return p0, (X-p0+UP*(G/2*a**2)[:, None])/a[:, None], TF-tl, np.minimum(np.clip(.070*np.exp(r.normal(0, 1.05, n)), .012, .8), .045*R_), R_
D = [constellation(520), whale_drops(2600)]; p0, v0, te = (np.concatenate([a[k] for a in D]) for k in range(3)); x = ball(p0, v0, te); sz = np.clip(.062*np.exp(r.normal(0, .9, len(x))), .018, .95); sz[:520] = CSZ; g = (x@UP > .3) & ((p0@UP > -8) | (np.arange(len(x)) < 520)); dc = dpath(x); g &= dc > sz+1.1; sz = np.where(dc < 14, np.minimum(sz, .022*dc), sz); g &= (dc > 5) | (r.random(len(sz)) < .25)
p0, v0, te, x, sz, dcg = p0[g], v0[g], te[g], x[g], sz[g], dc[g]; lp, lv, lt, ls, lr = lens_drops(1900); p0, v0, te, sz, dcg = np.concatenate([p0, lp]), np.concatenate([v0, lv]), np.concatenate([te, lt]), np.concatenate([sz, ls]), np.concatenate([dcg, lr*.6]); print("drops", len(x), "within 10 m", (dc[g] < 10).sum())
rj, bv = C.jets(6500, r, spread=.045); bt = TF-np.minimum(r.gamma(1.2, .09, 6500), .5); bp = C.W+rj; kb = ((bp+bv*(bt-.05)[:, None])[:, 0]+C.G2/2*(bt-.05)**2) > -.5; bp, bv, bt = bp[kb], bv[kb], bt[kb]; bs = np.clip(.055*np.exp(r.normal(0, 1.0, kb.sum())), .015, .7)      # clear drops of the burst: they fall back into the sea
np.savez(OUT+"/stream.npz", bp0=bp.astype(np.float32), bv0=bv.astype(np.float32), bte=bt.astype(np.float32), bsz=bs.astype(np.float32), v=VV.astype(np.float32), f=FF, p0=A0.astype(np.float32), v0=AV.astype(np.float32), te=AT.astype(np.float32), off=off.astype(np.float32), dp0=p0.astype(np.float32), dv0=v0.astype(np.float32), dte=te.astype(np.float32), dsz=sz.astype(np.float32), dnear=dcg.astype(np.float32))
