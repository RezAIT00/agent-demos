"""World 1 timing and camera. Pure numpy, no scene needed: cam(frames) -> pos, 3x3 (columns = right, up, back), lens"""
import math, os, sys
import numpy as np
from io_geo import R, sph, unit, spline, gauss, smooth, sm5
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "shared"))
import portal
F0, X, X2 = 91, 136, 421
MESH, POP, LAND, SLAM = 301, 346, 365, 386
PHI_AV = 0.0                      # the avenue we dive into
PHI_C = 0.70                      # longitude where we leave the canal and fall to the centre
BLOB_R = 7.5
AX = sph(PHI_C, 0)[1]             # view direction when we shoot through the teeth: from longitude PHI_C through the centre
PHI_E = PHI_C+math.pi             # where the canal leaps up and becomes the exit drop
BLOB_C0 = sph(PHI_E, 0, 18.)[0]; TAN = sph(PHI_E, 0)[2]       # rest place of the drop, direction we look along the canal at the end
OPEN = dict(phi=math.pi-.35, s=38., h=48., el=math.radians(38))          # the water skin opens exactly on the great clock
def squash(f):
    """l = 2 mode of a ringing drop, along the last view direction. e = stretch along that axis"""
    if f < SLAM: return 0.
    t = (f-SLAM)/30.; return -.25*math.exp(-t*1.7)*math.cos(2*math.pi*1.75*t)*smooth((f-SLAM+1)/3.)
def heave(ang, f):
    """how far the shock wave lifts the town at this angle from the point of impact (same formula as wave_nodes in the build)"""
    age = max(0., f-SLAM); u = min(1., age/6.); return 9.*u*u*(3-2*u)*math.exp(-((ang-age*.062)/.17)**2)
_B = [(350, -3., .02, 1.), (356, -2.2, .10, 1.), (358, -1.4, .27, 1.), (360, .4, .47, 1.10), (362, 4.2, .68, 1.22), (364, 9.6, .85, 1.24), (366, 15.2, .96, 1.12), (368, 19.2, 1.02, .96), (370, 20.4, 1.015, .90), (372, 19.8, 1.0, 1.05), (374, 19.25, 1., 1.01), (376, 19.2, 1., 1.), (380, 19.2, 1., 1.)]
def birth(f):
    """exit drop before 376: height of its centre above the water, radius in shares of BLOB_R, stretch along the vertical"""
    if f >= 376: return np.array((19.2, 1., 1.))
    return spline([k[0] for k in _B], [k[1:] for k in _B], [max(f, 350)])[0]
def squeeze(p, f): e = squash(f); a = np.dot(p, TAN); return (np.asarray(p, float)-a*TAN)/math.sqrt(1+e)+a*TAN*(1+e)
def blob(f): return squeeze(BLOB_C0, f)
def rot(v, axis, a): axis = unit(axis); return v*math.cos(a)+np.cross(axis, v)*math.sin(a)+axis*np.dot(axis, v)*(1-math.cos(a))
def basis(f, u):
    f = unit(f); r = unit(np.cross(f, u)); u = np.cross(r, f); return np.stack([r, u, -f], 1)
def quat(M):
    m = M; t = np.trace(m)
    if t > 0: s = math.sqrt(t+1)*2; q = (s/4, (m[2, 1]-m[1, 2])/s, (m[0, 2]-m[2, 0])/s, (m[1, 0]-m[0, 1])/s)
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i+1) % 3, (i+2) % 3; s = math.sqrt(max(1e-12, 1+m[i, i]-m[j, j]-m[k, k]))*2; q = [0]*4; q[0] = (m[k, j]-m[j, k])/s; q[i+1] = s/4; q[j+1] = (m[j, i]+m[i, j])/s; q[k+1] = (m[k, i]+m[i, k])/s
    return np.array(q)
def qmat(q):
    w, x, y, z = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
COV = [(352, .125), (364, .165), (376, .22), (388, .32), (396, .40)]
def dist(f):
    """camera to drop: bigger than the contract at first (22 % of the width at X2-45), the contract itself from X2-20 on"""
    f = min(f, X2-1)
    if f >= X2-20: return portal.distance(f, X2, BLOB_R)
    T = [k for k, _ in COV]+[X2-20, X2-19]; V = [math.log(v) for _, v in COV]+[math.log(portal.coverage(g, X2)) for g in (X2-20, X2-19)]; c = math.exp(float(spline(T, V, [max(f, T[0])])[0, 0]))*.6; return BLOB_R*math.sqrt(1+1/(c*c))
def view(f):
    """direction from the lens to the drop: from the far wall round to a view along the canal"""
    th = math.radians(76)*sm5((f-350)/49.); return AX*math.cos(th)+TAN*math.sin(th)
def look(f):
    """the gaze runs a little ahead of the path: the drop rises from below into the middle of the picture"""
    th = math.radians(76)*sm5((f-350)/49.)+math.radians(34)*sm5((f-332)/27.)*(1-sm5((f-360)/29.)); return AX*math.cos(th)+TAN*math.sin(th)
def keys():
    P, Q = [], []                  # (frame, pos), (frame, fwd, up)
    o = OPEN; p136, up, ea, no = sph(o["phi"], o["s"], o["h"]); f0 = unit(math.cos(o["el"])*no+math.sin(o["el"])*up); u0 = basis(f0, up)[:, 1]
    for f in (85, 91, 100, 110, 120, 128, 136): P.append((f, p136+f0*(f-136)*.40))
    # up the avenue to the great clock, along its dial, out between two of its spires, then low down the avenue on the other side
    W = np.array((0, 0, 75.)); E_ = np.array((-math.sin(PHI_C), math.cos(PHI_C), 0))
    P += [(139, p136+f0*1.35), (142, p136+f0*4.0), (150, W+AX*34.+E_*33.+np.array((0, 0, -32.))), (160, W+AX*22.-E_*3.+np.array((-6., 0, -10))), (166, W+AX*12.-E_*15.+np.array((0, 0, -3.5))), (172, W-E_*26.6+np.array((0, 0, 0.4)))]
    for f in (91, 116, 136, 142): Q.append((f, f0, u0))
    a = lambda s, h: sph(PHI_AV, s, h)
    P += [(178, np.array((34., -15., 78.)))]
    for f, s, h in ((185, 126, 27.), (193, 105, 17.), (202, 83.5, 11.)): P.append((f, a(s, h)[0]))
    dn = np.array((0, 0, -1.)); dg = math.radians
    def pose(fw, up, roll): fw = unit(fw); return fw, rot(basis(fw, up)[:, 1], fw, dg(roll))
    Q.append((151, *pose(-AX*30.-E_*31.+np.array((0, 0, 30.)), u0, 4))); Q.append((160, *pose(np.array((.93, .10, .20)), dn+np.array((.35, 0, 0)), 14)))
    Q.append((167, *pose(np.array((.95, -.10, .06)), dn, 48)))
    for f, pp, st, sh, ro in ((174, np.array((22.6, -19.3, 76.3)), 56, 18, 66), (181, np.array((43., -8., 79.5)), 26, 26, 32), (188, a(119, 24)[0], 26, 20, 8), (196, a(98, 14.5)[0], 32, 15, 0), (204, a(79, 10.2)[0], 30, 13, 0)): Q.append((f, *pose(a(st, sh)[0]-pp, a(st, sh)[1]*.6+dn*.4, ro)))
    for f, s, h in ((211, 63, 7.6), (218, 47.5, 6.0), (225, 32.5, 5.2), (232, 19, 5.6)): P.append((f, a(s, h)[0]))
    for f, s, k in ((212, 61, .15), (221, 40, .17)): _, up, ea, no = a(s, 0); Q.append((f, unit(-no+up*k), up))
    c = lambda u, h, s=0.: sph(PHI_AV+u/R, s, h)
    P += [(238, c(1.8, 6.8, 8.)[0]), (244, c(9, 6.0, 1.2)[0])]
    for f, u, h in ((250, 20, 4.4), (256, 31, 3.6), (262, 42, 3.9), (268, 52.5, 4.6), (275, 64, 4.7), (282, 75.0, 9.8)): P.append((f, c(u, h)[0]))
    _, up, ea, no = c(1.5, 0, 9.5); Q.append((236, unit(-no*.72+ea*.72+up*.13), unit(up*.92+ea*.42)))
    
    for f, u, k in ((250, 20, .2),): _, up, ea, no = c(u, 0); Q.append((f, unit(ea+up*k), up))
    for f, u, k, r_ in ((257, 33, .2, .24), (267, 50, .2, 1.36), (278, 69, .23, 2.8)): _, up, ea, no = c(u, 0); fw = unit(ea+up*k); Q.append((f, fw, rot(basis(fw, up)[:, 1], fw, r_)))
    _, up, ea, no = sph(PHI_C, 0); Zu = np.array((0, 0, 1.))
    rr = lambda r: -AX*r
    P += [(290, rr(111.)), (296, rr(93)), (303, rr(75)), (311, rr(63)), (322, rr(49)), (334, rr(30)), (341, rr(21)), (346, rr(13)-TAN*2.2), (350, rr(6.)-TAN*5.4), (354, -rr(1.5)-TAN*8.8), (358, -rr(11.)-TAN*11.8)]      # beside the middle, not through it: seen from the middle every trail would shrink to a dot
    fall = lambda deg: ea*math.cos(math.radians(deg))+Zu*math.sin(math.radians(deg))
    Q.append((291, unit(AX*.80+ea*.58), unit(-AX*.58+ea*.80)))
    for f, d_ in ((304, 34), (311, 60), (319, 86), (327, 109), (335, 131), (343, 152)): Q.append((f, look(f), fall(d_)))
    upE = sph(PHI_E, 0)[1]
    for f in range(353, 431, 2): v = look(f); b_ = basis(v, upE); bk = math.radians(12)*(1-sm5((f-352)/30.)); Q.append((f, v, b_[:, 1]*math.cos(bk)-b_[:, 0]*math.sin(bk)))      # still banking out of the roll
    for f in range(364, 431): P.append((f, blob(f)-view(f)*dist(f)+view(f)*max(0, f-X2+1)*.4))
    L = [(85, 24), (151, 24), (168, 17), (200, 17), (240, 18.5), (272, 18.5), (292, 20), (306, 23), (322, 21), (342, 16.5), (354, 17), (368, 21.5), (375, 24), (430, 24)]
    return P, Q, L
pi_ = math.pi
_c = {}
def cam(frames):
    if not _c:
        P, Q, L = keys(); A = np.arange(85, 431, dtype=float); P.sort(key=lambda k: k[0]); Q.sort(key=lambda k: k[0])
        p = spline([k[0] for k in P], [k[1] for k in P], A); q = [quat(basis(k[1], k[2])) for k in Q]
        for i in range(1, len(q)): q[i] = -q[i] if np.dot(q[i], q[i-1]) < 0 else q[i]
        T = [k[0] for k in Q]; o = np.empty((len(A), 4))
        for n, f in enumerate(A):                                  # monotone hermite per component: no overshoot, no wobble
            o[n] = _herm(T, q, f)
        o = gauss(o, 2.2); o /= np.linalg.norm(o, axis=1)[:, None]; ps = gauss(p, 1.6); w = np.array([1-smooth((f-380)/6) for f in A])[:, None]; w2 = np.array([smooth((f-141)/8) for f in A])[:, None]; w = w*w2
        p = ps*w+p*(1-w); l = np.interp(A, [k[0] for k in L], [k[1] for k in L])[:, None]; l = gauss(l, 3.)[:, 0]
        l = np.where((A <= X+15) | (A >= X2-45), 24., l); _c.update(A=A, p=p, q=o, l=l)
    i = [int(f)-85 for f in frames]; return _c["p"][i], np.array([qmat(q) for q in _c["q"][i]]), _c["l"][i]
def _herm(T, q, f):
    n = len(T); i = int(np.clip(np.searchsorted(T, f, side="right")-1, 0, n-2)); h = T[i+1]-T[i]; u = min(1, max(0, (f-T[i])/h))
    def sl(k):
        if k <= 0 or k >= n-1: return np.zeros(4)
        a, b = (q[k]-q[k-1])/(T[k]-T[k-1]), (q[k+1]-q[k])/(T[k+1]-T[k]); return np.where(a*b > 0, 2*a*b/(a+b+np.where(a+b == 0, 1e-9, 0)), 0)
    return (2*u**3-3*u*u+1)*q[i]+(u**3-2*u*u+u)*h*sl(i)+(-2*u**3+3*u*u)*q[i+1]+(u**3-u*u)*h*sl(i+1)
if __name__ == "__main__":
    F = list(range(91, 421)); p, M, l = cam(F)
    for i, f in enumerate(F):
        if f % 6 == 0 or f in (91, 136, 420): v = np.linalg.norm(p[i]-p[i-1]) if i else 0; w = math.degrees(math.acos(np.clip((np.trace(M[i].T @ M[i-1])-1)/2, -1, 1))) if i else 0; print(f, np.round(p[i], 1), "alt %.1f" % (R-np.linalg.norm(p[i])), "v %.2f m/f  rot %.1f deg/f lens %.1f" % (v, w, l[i]))
