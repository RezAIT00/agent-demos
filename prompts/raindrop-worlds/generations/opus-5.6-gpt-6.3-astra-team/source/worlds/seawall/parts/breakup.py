"""time starts again at f623: the frozen crown tears from the top down, every piece of film pulls itself together into a round drop (plain python).
Everything keeps its own flight, so nothing jumps. splash.npz -> break.npz"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from swlib import *
import cam as C
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "work"); UP = np.array([-1., 0, 0]); GV = np.array([C.G, 0, 0]); r = np.random.default_rng(623); T0, T1 = 623., 630.6
d = dict(np.load(OUT+"/splash.npz")); te = d["te"]; v = d["p0"]+d["v0"]*te[:, None]+GV/2*(te**2)[:, None]+d["off"]*np.clip(te*2.2, 0, 1)[:, None]; vel = d["v0"]+GV*te[:, None]; n = len(v)
film = np.zeros(n, bool); film[d["f"][d["mi"] == 1].ravel()] = True; R = np.linalg.norm(d["off"], axis=1)
# --- pieces of very unequal size: seeds that keep their distance
k = r.permutation(n)[:90000]; q = v[k]; sp = np.where(film[k], np.clip(1.5*np.exp(r.normal(0, .42, len(k))), .6, 3.6), np.clip(9*R[k]*np.exp(r.normal(0, .3, len(k))), .35, 2.)); tr = cKDTree(q); alive = np.ones(len(k), bool); S = []
for i in range(len(k)):
    if alive[i]: S.append(i); alive[tr.query_ball_point(q[i], sp[i])] = False
w = v+np.stack([fbm(v*.9+j*17, 3, 70+j) for j in range(3)], -1)*.42; ci = cKDTree(q[S]).query(w)[1]; m = len(S); cnt = np.maximum(np.bincount(ci, minlength=m), 1); mean = lambda a: np.stack([np.bincount(ci, a[:, j], m) for j in range(3)], -1)/cnt[:, None]
cc = mean(v); vc = mean(vel); nf = np.bincount(ci, film, m); cr = np.sqrt(np.bincount(ci, ((v-cc[ci])**2).sum(1), m)/cnt); rt = np.bincount(ci, np.where(film, 0, R), m)/np.maximum(cnt-nf, 1)
sz = np.cbrt((nf*.32**2*.0046*np.exp(r.normal(0, .6, m)))*3/(4*np.pi)+np.where(cnt-nf > 6, (1.75*rt)**3, 0)); sz = np.clip(sz, .03, .46)
# --- when: from the top down, first of all where we look through to the second whale
cp, cm = C.camera(); F = C.FR; i0 = np.nonzero(F == 626)[0][0]; b = (cc-cp[i0])@cm[i0]; L = C.LENS[i0]/36; mid = np.exp(-((L*b[:, 0]/np.maximum(-b[:, 2], 1)-.05)**2+(L*b[:, 1]/np.maximum(-b[:, 2], 1)+.05)**2)/.045)*(b[:, 2] < 0)
h = np.clip((cc@UP)/66, 0, 1); du = np.clip(1.7+.62*cr, 1.9, 3.4); tb = T0+(1-h)*4.6-1.3*mid+r.normal(0, .55, m); tb = np.clip(tb, T0, T1-du)
fc = ci[d["f"]]; sb = np.where((fc != fc[:, :1]).any(1), tb[fc].min(1), 1e6)
# --- drops: one per piece, a few small ones that tear off beside it; none may touch the lens
ns = 9000; kk = r.integers(0, n, ns); X = np.concatenate([cc, v[kk]]); VV = np.concatenate([vc, vel[kk]+r.normal(0, 2.2, (ns, 3))]); Z = np.concatenate([sz, np.clip(.034*np.exp(r.normal(0, .55, ns)), .010, .12)]); TB = np.concatenate([tb, tb[ci[kk]]+r.uniform(0, .5, ns)*du[ci[kk]]]); DU = np.concatenate([du, du[ci[kk]]*.6])
clk = C.tau_c(F)-C.TF; J = np.nonzero((F >= 614) & (F <= 664))[0]
def near(X, VV, fr=614):
    dm = np.full(len(X), 1e9)
    for a, b_ in zip(J[:-1], J[1:]):
        for t in (0, .5): s = clk[a]*(1-t)+clk[b_]*t; c = cp[a]*(1-t)+cp[b_]*t; dm = np.minimum(dm, np.linalg.norm(X+VV*s+GV/2*s*s-c, axis=1)) if F[a] >= fr else dm
    return dm
dn = near(X, VV, 622); ok = dn > 1.9+6*Z; Z = np.where(ok, Z, np.clip((dn-.9)/7, 0, .03)); K = Z > .008
fl = lambda a: (d[a+"p0"]+d[a+"v0"]*d[a+"te"][:, None]+GV/2*(d[a+"te"]**2)[:, None], d[a+"v0"]+GV*d[a+"te"][:, None]); kq = near(*fl("q")) > 2.0+d["qsz"]; kw = near(*fl("qw")) > 5.0
print("BREAK pieces", m, "size of pieces %.2f..%.2f m" % tuple(np.percentile(cr, [5, 95])), "drops", K.sum(), "radius cm p5/50/95/max", np.round(100*np.percentile(Z[K], [5, 50, 95, 100]), 1), "nearest %.1f m" % dn[K].min(), "| start %.1f..%.1f end %.1f" % (tb.min(), tb.max(), (tb+du).max()), "| old drops out", (~kq).sum(), "mist out", (~kw).sum(), "| speed p50/95 %.0f %.0f m/s" % tuple(np.percentile(np.linalg.norm(vc, axis=1), [50, 95])))
np.savez(OUT+"/break.npz", v=v, cc=cc[ci], vf=vel, vc=vc[ci], tb=tb[ci], du=du[ci], sb=sb, dx=X[K], dv=VV[K], dz=Z[K], dt=TB[K], dd=DU[K], kq=kq, kw=kw)
