"""seawall: every path in the world (camera, whale, splash clock). Pure numpy."""
import numpy as np, math
from swlib import *
FR = np.arange(FP0, F1+1)
# sun: direction TO the sun (elevation 48 deg like the sky photo)
SUN_EL = 48.1; SUN_AZ = 145.  # deg from +X toward +Y
SUN = np.array([math.cos(math.radians(SUN_EL))*math.cos(math.radians(SUN_AZ)), math.cos(math.radians(SUN_EL))*math.sin(math.radians(SUN_AZ)), math.sin(math.radians(SUN_EL))])
CITY_X = -430.
W = np.array([0., 292., 612.])         # where the whale breaks the wall
DROP = np.array([-56., 440., 822.]); DROP_R = 9.; VD = nrm([-.01, .58, .815])    # exit drop, its radius, the straight approach line
D0 = nrm([.13, .97, .15]); P0 = np.array([-150., -452., 78.]); V0 = 2.6
SHIP_Y = -190.; SHIP_K = 2.9
def ship_s(f): return 144+(np.asarray(f, float)-479)*2.75   # distance along the bend: it climbs out of the flat sea
KP = [(376, P0-45*V0*D0), (391, P0-30*V0*D0), (406, P0-15*V0*D0), (421, P0), (434, P0+13*V0*D0), (462, (-90, -302, 200)), (479, (-62, -190, 305)), (493, (-136, -96, 369)), (511, (-164, 24, 430)), (540, (-118, 160, 502)),
      (556, (-66, 217, 549)), (574, (-74, 229, 558)), (596, (-66, 245, 567)), (612, (-52, 268, 592)), (632, (-46, 316, 652)), (646, None), (654, None), (660, None)]
import sys; sys.path.append(P+r'\shared')
SUN1 = nrm([-.46, -.50, .74])
def sun(f): w = smooth(506, 546, f)[:, None]; return nrm(SUN1*(1-w)+SUN*w)
def drop_dist(f):
    """the portal contract's camera distance (portal.py needs bpy, so plain python uses the same table)"""
    try:
        import portal; return np.array([portal.distance(int(x), 691, DROP_R) for x in f])
    except ImportError:
        t = .6*np.exp(np.interp(np.asarray(f)-691, [-60, -45, -32, -20, -12, -8, -4, -1], np.log([.06, .12, .24, .45, .8, 1.12, 1.75, 2.6]))); return DROP_R*np.sqrt(1+1/t**2)
KF = [(376, D0), (421, D0), (436, D0), (450, (.30, .87, .37)), (463, (.33, .80, .47)), (473, (.18, .80, .56)), (481, (.02, .87, .48)), (490, (-.36, .88, .30)), (498, (-.33, .91, .25)), (507, (-.10, .97, .22)), (528, (.05, .90, .40)), (545, (.30, .70, .62)), (557, (-.10, .73, .67)), (572, (-.22, .67, .70)), (584, (-.40, .56, .72)), (596, (-.46, .50, .73)),
      (612, (-.06, .56, .82)), (630, (.0, .54, .84)), (646, VD), (671, VD), (690, VD)]
def camera():
    ap = DROP-VD*drop_dist(FR)[:, None]; ks = [(k, ap[FR == k][0] if v is None else v) for k, v in KP]
    p = spline([k for k, _ in ks], [v for _, v in ks], FR); g = FR >= 646; p[g] = ap[g]; g = FR <= 434
    p[g] = P0+(FR[g]-421)[:, None]*V0*D0
    d = np.repeat(VD[None], len(FR), 0); kf = [(k, d[FR == k][0] if v is None else nrm(v)) for k, v in KF]; f = nrm(pchip([k for k, _ in kf], [v for _, v in kf], FR)); f = nrm(gauss(f, 3.))
    w = smooth(634, 646, FR)[:, None]; f = nrm(f*(1-w)+d*w); w = smooth(434, 446, FR)[:, None]; f = nrm(D0*(1-w)+f*w)
    ro = math.pi/2*pchip([376, 506, 520, 534, 546, 700], [0, 0, .42, .96, 1.0, 1.0], FR); ro = gauss(ro, 3.)+math.radians(7)*(smooth(440, 456, FR)-smooth(464, 484, FR))-math.radians(13)*(smooth(484, 499, FR)-smooth(500, 514, FR))
    up = np.cos(ro)[:, None]*np.array([0, 0, 1.])+np.sin(ro)[:, None]*np.array([-1., 0, 0]); r = nrm(np.cross(f, up)); u = np.cross(r, f)
    return p, np.stack([r, u, -f], -1)    # Nx3, Nx3x3 (columns = camera axes)
LENS = pchip([376, 436, 470, 545, 600, 640, 646, 690], [24, 24, 22, 22, 21, 23.5, 24, 24], FR)
# whale: path of the head, metres along it per frame
WL = 110.; CITY_X = -430.
WP = W+np.array([(170, 34, 44), (82, 14, 18), (0, 0, 0), (-92, -14, -16), (-168, -56, -60), (-206, -134, -138), (-218, -232, -236), (-222, -334, -344), (-226, -444, -458), (-228, -556, -572)], float)
def whale_curve():
    t = np.linspace(0, len(WP)-1, 4000); c = spline(np.arange(len(WP)), WP, t); a = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]); a -= a[np.argmin(np.abs(c[:, 0]))]; return a, c
def whale_u(f): return pchip([500, 532, 546, 550, 554, 558, 566, 576, 596, 612, 640, 690], [-130, -60, 0, 36, 76, 104, 126, 145, 184, 226, 300, 420], f)
def tau(f):
    """splash clock in seconds, stands still from about f612"""
    x = pchip([540, 546, 550, 556, 566, 596, 606, 613, 700], [0, 0, .33, .76, 1.03, 1.75, 1.97, 2.0, 2.0], f); return x
def tau_c(f): return pchip([540, 592, 597, 602, 607, 611, 613, 622, 627, 632, 700], [0, 0, .62, 1.22, 1.70, 1.94, 2.0, 2.0, 2.09, 2.25, 4.52], f)      # clock of the crown splash: up behind the flukes, frozen 613-622, then time runs again and it bursts into drops
G = 26.; TF = 2.0; G2 = 100.     # G2: the water of the burst falls back into the sea before the freeze, so the frozen moment is clean
def jets(n, r, k=64, spread=.022, seed=77):
    """the burst: water leaves the hole in separate jets that fan out like rays, each one stretched from slow to fast. -> start points, speeds (at the hole)"""
    q = np.random.default_rng(seed); th = np.sort(q.uniform(0, 2*np.pi, k)); tl = np.clip(q.gamma(2.0, .15, k), .04, 1.1); vm = q.uniform(46, 108, k)*(1-.30*np.minimum(tl, 1)); wt = q.gamma(1.1, 1., k); R0 = q.uniform(13, 30, k); j = r.choice(k, n, p=wt/wt.sum()); a = th[j]+r.normal(0, .022, n); rd = np.stack([0*a, np.cos(a), np.sin(a)], -1)
    d = nrm(np.array([-1., 0, 0])+rd*tl[j][:, None]); f = r.beta(1.9, 1.1, n); v = d*(vm[j]*f)[:, None]; return rd*(R0[j]*r.uniform(.9, 1.1, n))[:, None], v+r.normal(0, 1, (n, 3))*(spread*vm[j]*(.35+f))[:, None]
W2 = np.array([0., 451., 962.]); W2_ROT = 110.; W2_K = 1.25   # second whale: where, turned by, size
def w2s(f): return pchip([560, 610, 621, 634, 646, 656, 666, 676, 690], [484.5, 534.5, 545.5, 559, 569, 575.5, 581, 586, 592], f)      # its own clock: which frame of the first leap it shows. Fast out of the water, then slower and slower, so that it hangs in the picture beside the ball
_i = 582-FP0; _m = camera()[1][_i]; WHALE_KEY = nrm(.86*_m[:, 0]+.42*_m[:, 2]+.28*_m[:, 1])   # raking light across the throat pleats
NEAR_DOME = (64., 398., 1.62)     # y, z, scale of the giant dome that sweeps past the lens at 484-500
def curl(y, z):
    """far along the coast the wall leans over like the end of a barrel wave: how far it moves towards the city"""
    return 330.*np.minimum(np.maximum(np.asarray(y, float)-1000., 0)/2500., 1.2)**2*np.maximum(np.asarray(z, float)/1200., 0)**1.8
# waterfalls out of the hanging city: y, z, half width, half depth, spout height above the city ground, near one?, drift y, drift z
FALLS = [(-18, 408, 9., 4.2, 34, 1, 10, 5), (168, 296, 11., 4., 40, 1, -9, 6), (196, 640, 10., 4., 40, 1, 12, -5), (812, 968, 17., 6., 44, 0, 12, 4), (470, 1190, 17., 6., 40, 0, -8, 8)]
if __name__ == "__main__":
    p, m = camera(); v = np.linalg.norm(np.diff(p, axis=0), axis=1); a, c = whale_curve()
    for i in range(0, len(FR), 9):
        f = FR[i]; h = np.array([np.interp(whale_u(np.array([f]))[0]-b, a, c[:, k]) for b in (0, 48) for k in range(3)]).reshape(2, 3); cc = (h[1]-p[i])@m[i]; s = p[i]+SUN*np.dot(h[1]-p[i], SUN)
        print(f, np.round(p[i]).astype(int), "v%.1f" % v[min(i, len(v)-1)], "fwd", np.round(-m[i][:, 2], 2), "whale mid cam xy %.2f %.2f d%.0f" % (cc[0]/-cc[2], cc[1]/-cc[2], -cc[2]), "off sun line %.0f" % np.linalg.norm(s-h[1]))
