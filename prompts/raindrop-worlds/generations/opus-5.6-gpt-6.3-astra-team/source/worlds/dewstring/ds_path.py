"""DEWSTRING: layout and camera path. Pure numpy, no bpy. Units: 'metres' of the tiny planets (a dew bead is 68 m across).
Hub of the web (the spider) = origin. The web is a funnel that opens toward -Y. The camera flies +Y along the hero thread."""
import numpy as np
from math import sin, cos, tan, radians, pi, sqrt, exp, atan2, degrees
import os, sys
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "shared"))
A = np.array
def unit(v): v = np.asarray(v, float); return v/np.linalg.norm(v)
def ease(x): x = np.clip(x, 0, 1); return x*x*(3-2*x)
def ease5(x): x = np.clip(x, 0, 1); return x**3*(x*(x*6-15)+10)

ALPHA, PHI0 = radians(21.8), radians(-58)
D = A([-sin(ALPHA)*cos(PHI0), cos(ALPHA), -sin(ALPHA)*sin(PHI0)])           # flight direction along the hero thread, toward the hub
N = A([-cos(ALPHA)*cos(PHI0), -sin(ALPHA), -cos(ALPHA)*sin(PHI0)])          # toward the funnel's axis
B = np.cross(D, N)
R = 34.                                                                      # bead radius
S_BEAD = [750-84*i for i in range(6)]                                        # distance from the hub
def strand(s): return -D*s
C = [strand(s) for s in S_BEAD]                                              # bead centres
E = [731+30*i for i in range(6)]                                             # first frame inside each bead
IN = 27                                                                      # frames inside
XO = [e+IN for e in E]                                                       # first frame outside again
POND = -650.
PLUCK, LETGO, XEND = 925, 931, 961
R7 = 7.2; S7 = 168.; HANG = 11.
C7 = strand(S7)+A([0, 0, -HANG])                                             # the last drop
GAP = 7.5                                                                    # the lens stays this far from the thread in the gaps

# --- how each bead is flown: th = side of the planet we pass (degrees round the thread from N), roll = screen roll of 'up', d = closest distance
# th = roll of the bead's own frame round the thread (local +Z = up, +Y = flight), psi = roll of the lens. way = (frames after entry, position, look target, lens), all local.
# skim(phi, d) = a point over the ground: phi 0 = the side we come from, 90 = the top, 180 = the far side
def skim(phi, d, x=0.): p = radians(phi); return A([x, -cos(p)*sqrt(max(0, d*d-x*x)), sin(p)*sqrt(max(0, d*d-x*x))])
BEADS = [dict(name="cherry", th=0, psi=0, way=[(5, (.8, -23.5, 9.6), (0, 0, 4.2), 18), (12, (.3, -16.6, 12.2), (0, 4, 6.0), 18), (18, (0, -4.5, 16.0), (0, 30, 5.), 18), (22, (0, 9.5, 17.2), (0, 60, 3.), 19)]),
         dict(name="lagoon", th=24, psi=5, way=[(5, skim(20, 13.2), skim(62, 10.6), 18), (11, skim(52, 11.0), skim(92, 11.4), 17), (17, skim(88, 10.9), (0, 22, 9.6), 17), (22, (0, 13.5, 11.6), (0, 60, 3.), 18.5)]),
         dict(name="autumn", th=-58, psi=-5, way=[(5, skim(24, 13.0), skim(66, 11.4), 17), (11, skim(56, 11.3), skim(100, 11.6), 16.5), (17, skim(94, 11.4), (0, 22, 10.), 17), (22, (0, 13.5, 11.8), (0, 60, 3.), 18.5)]),
         dict(name="arctic", th=10, psi=0, way=[(5, skim(22, 14.6), skim(75, 15.5), 17), (11, skim(50, 12.4), skim(98, 16.5), 16), (17, skim(86, 12.6), (0, 22, 14.5), 16.5), (22, (0, 13.0, 13.4), (0, 60, 3.), 18.5)]),
         dict(name="mushroom", th=-20, psi=6, way=[(5, (0, -22.5, 6.5), (0, 0, 13.0), 17), (12, (0, -13.5, 9.8), (0, 4, 15.), 16.5), (18, (0, -1.0, 13.6), (0, 22, 13.0), 17), (22, (0, 11.5, 13.6), (0, 60, 3.), 18.5)]),
         dict(name="desert", th=0, psi=-3, way=[(5, (2.6, -26.0, 9.6), (-2.4, 0, 9.4), 28), (12, (3.0, -17.5, 11.6), (-1.6, 10, 10.), 26), (18, (3.6, -2.5, 14.0), (-.4, 30, 9.), 21), (22, (4.2, 11., 13.2), (1.5, 60, 4.), 20)])]
def U(i): t = radians(BEADS[i]["th"]); return N*cos(t)+B*sin(t)
def local_frame(i): u = U(i); return np.stack([np.cross(D, u), D, u], 1)

def drop_pos(f):
    """the last drop: hangs, rings when the thread is plucked, lets go, falls"""
    t = max(0, f-LETGO); return C7+A([0, 0, -.30*t*t])

def spline(xs, ys, x):
    """natural C2 cubic through the points (vector valued)"""
    xs = np.asarray(xs, float); ys = np.asarray(ys, float); n = len(xs); h = np.diff(xs); M = np.zeros((n, n)); r = np.zeros_like(ys)
    M[0, 0] = M[-1, -1] = 1
    for i in range(1, n-1):
        M[i, i-1], M[i, i], M[i, i+1] = h[i-1], 2*(h[i-1]+h[i]), h[i]; r[i] = 6*((ys[i+1]-ys[i])/h[i]-(ys[i]-ys[i-1])/h[i-1])
    m = np.linalg.solve(M, r); x = np.atleast_1d(np.asarray(x, float)); k = np.clip(np.searchsorted(xs, x, side="right")-1, 0, n-2); H = h[k][:, None]; a = (xs[k+1]-x)[:, None]/H; b = 1-a
    return a*ys[k]+b*ys[k+1]+((a**3-a)*m[k]+(b**3-b)*m[k+1])*H*H/6

def waypoints():
    """frame, position, look target, lens"""
    import portal_dist as pd
    W = []
    P706 = C[0]-D*205+N*64+B*30; aim = strand(330)+N*26                       # opening: straight glide 646..706 along V; hub upper middle, bead 1 lower middle
    V = unit(aim-P706); v0 = 7.2
    for f in range(646, 707, 6): p = P706+V*v0*(f-706); W.append((f, p, p+V*300, 24))
    W.append((720, C[0]-D*(R+66)+N*27+B*8, C[0]+D*20+N*4, 22.5))
    for i in range(6):
        c, e = C[i], E[i]; L = local_frame(i); w = BEADS[i]["way"]
        if i == 0: W.append((e-4, c-D*54+N*10, c+N*2, 20.5))
        W.append((e, c-D*sqrt(R*R-GAP*GAP)+N*GAP, c+N*3, (w[0][3]+20)/2))
        for t, p, q, l in w: W.append((e+t, c+L @ A(p, float), c+L @ A(q, float), l))
        W.append((XO[i], c+D*sqrt(R*R-GAP*GAP)+N*GAP, c+D*84+N*3 if i < 5 else C7+A([0, 0, 5]), 21))
    f0 = 915
    for f in list(range(f0, 961, 3))+[961]:
        dp = drop_pos(f); W.append((f, dp+back_dir(f)*pd.distance(f, XEND, R7), dp, 24))
    return W, V

def back_dir(f):
    """from the last drop to the lens: first behind it on the thread, then swinging up above it while it falls"""
    a = radians(8+56*ease((f-929)/25.)); h = unit(A([-D[0], -D[1], 0])); h0 = unit(-D+N*.12); e0 = np.arcsin(h0[2]); hh = unit(A([h0[0], h0[1], 0]))
    k = ease((f-929)/25.); el = e0*(1-k)+radians(50)*k
    return hh*cos(el)+A([0, 0, 1.])*sin(el)

def rotvec(R):
    a = np.arccos(np.clip((np.trace(R)-1)/2, -1, 1)); w = A([R[2, 1]-R[1, 2], R[0, 2]-R[2, 0], R[1, 0]-R[0, 1]]); n = np.linalg.norm(w); return w/n*a if n > 1e-9 else w*0.
def rotmat(w):
    a = np.linalg.norm(w)
    if a < 1e-9: return np.eye(3)
    x, y, z = w/a; K = A([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def path():
    """dict of arrays for frames 646..961"""
    import portal_dist as pd
    W, V = waypoints(); fr = np.arange(646, 962); wf = [w[0] for w in W]
    pos = spline(wf, [w[1] for w in W], fr); tgt = spline(wf, [w[2] for w in W], fr); lens = np.interp(fr, wf, [w[3] for w in W])
    # the lens' up: world z in the opening and the finale, 'psi' round the thread in between
    ups = [(646, A([0, 0, 1.])), (706, A([0, 0, 1.]))]
    for i in range(6):
        for df in (4, 20): t = radians(BEADS[i]["psi"]); ups.append((E[i]+df, N*cos(t)+B*sin(t)))
    ups += [(916, A([0, 0, 1.])), (961, A([0, 0, 1.]))]
    up = np.stack([np.interp(fr, [a for a, _ in ups], [b[k] for _, b in ups]) for k in range(3)], 1)
    up = np.stack([np.convolve(np.pad(up[:, k], 4, mode="edge"), np.ones(9)/9, "valid") for k in range(3)], 1)
    for k, f in enumerate(fr):
        if f >= 916: dp = drop_pos(f); pos[k] = dp+back_dir(f)*pd.distance(f, XEND, R7); tgt[k] = dp
        if f <= 706: tgt[k] = pos[k]+V*300; up[k] = (0, 0, 1); lens[k] = 24
        if f >= 916: up[k] = (0, 0, 1)
    # frames: right, up, back
    M = np.zeros((len(fr), 3, 3))
    for k in range(len(fr)):
        z = unit(pos[k]-tgt[k]); x = unit(np.cross(up[k], z)); M[k] = np.stack([x, np.cross(z, x), z], 1)
    # soften orientation a little inside the bead run (never in the contract windows)
    M2 = M.copy()
    for k, f in enumerate(fr):
        if 709 <= f <= 914:
            r_ = int(min(7, f-707, 915-f)); j_ = np.arange(-r_, r_+1); w = np.exp(-(j_/2.7)**2) if r_ else np.ones(1); Q = sum(a*M[k+j] for a, j in zip(w, j_)); z = unit(Q[:, 2]); x = Q[:, 0]-z*(Q[:, 0]@z); x = unit(x); M2[k] = np.stack([x, np.cross(z, x), z], 1)
    lens = np.convolve(np.pad(lens, 3, mode="edge"), np.ones(7)/7, "valid"); lens[(fr <= 706) | (fr >= 916)] = 24
    # no hitch where the locked frames (<= 706, >= 916) meet the free ones: one smooth curve in between, same value and same speed at both ends
    I = lambda f: int(f-fr[0])
    def ease(X, a, b, va, vb):
        n = b-a; t = (np.arange(n+1)/n).reshape((-1,)+(1,)*np.ndim(va)); return (2*t**3-3*t**2+1)*X[I(a)]+(t**3-2*t**2+t)*n*va+(-2*t**3+3*t**2)*X[I(b)]+(t**3-t**2)*n*vb
    for a, b, base in ((706, 722, 722), (905, 916, 916)):
        w = np.array([rotvec(M2[I(base)].T @ M2[I(f)]) for f in range(a-1, b+2)]); W = np.zeros((len(fr), 3)); W[I(a-1):I(b+1)+1] = w; q = ease(W, a, b, W[I(a)]-W[I(a-1)], W[I(b+1)]-W[I(b)])
        for k, f in enumerate(range(a, b+1)):
            if a < f < b: M2[I(f)] = M2[I(base)] @ rotmat(q[k])
        l_ = ease(lens, a, b, lens[I(a)]-lens[I(a-1)], lens[I(b+1)]-lens[I(b)]); lens[I(a)+1:I(b)] = l_[1:-1]
    p_ = ease(pos, 909, 916, pos[I(909)]-pos[I(908)], pos[I(917)]-pos[I(916)]); pos[I(910):I(916)] = p_[1:-1]
    return dict(f=fr, pos=pos, rot=M2, lens=lens)

if __name__ == "__main__":
    p = path(); f, P = p["f"], p["pos"]; v = np.linalg.norm(np.diff(P, axis=0), axis=1); ang = [degrees(np.arccos(np.clip((np.trace(p["rot"][k].T@p["rot"][k+1])-1)/2, -1, 1))) for k in range(len(f)-1)]
    for k in range(44, len(f)-1, int(os.environ.get("STEP", 1))):
        i = max([j for j in range(6) if E[j]-2 <= f[k]] or [0]); d = np.linalg.norm(P[k]-C[i]); s = -(P[k]@D); off = np.linalg.norm(P[k]+D*s)
        print(f[k], "bead", i+1, "in " if any(E[j] <= f[k] < XO[j] for j in range(6)) else "OUT", "d %.1f v %.2f a %.2f rot %.2f lens %.1f s %.0f thread %.1f" % (d, v[k], v[k]-v[k-1], ang[k], p["lens"][k], s, off))
