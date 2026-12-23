"""Butterfly wing art drawn in code: returns forewing and hindwing maps (coverage, veins, scale patches, edge band), hinge at the origin.
Wing space: x outwards 0..1, y -.65..+.65 (up = towards the head).  Used by the light world (hologram) and the garden (colour)."""
import numpy as np, cv2, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from scipy.interpolate import CubicSpline
def loop(p, n=700):
    p = np.r_[np.asarray(p, float), [p[0]]]; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) ** .5)]; return CubicSpline(d, p, axis=0, bc_type='periodic')(np.linspace(0, d[-1], n))
FORE = loop([(.0, .02), (.12, .15), (.34, .34), (.62, .515), (.82, .590), (.925, .590), (.965, .535), (.925, .425), (.870, .29), (.815, .16), (.735, .035), (.60, -.05), (.36, -.07), (.12, -.04)])
HIND = loop([(.0, .0), (.16, .03), (.40, .02), (.60, -.03), (.725, -.14), (.74, -.26), (.685, -.38), (.60, -.47), (.50, -.545), (.395, -.60), (.29, -.585), (.20, -.50), (.11, -.32), (.04, -.13)])
S = 1500; OX, OY = 40, 1000        # pixel = (OX + x*S*.96, OY - y*S*.96)
def px(p): p = np.asarray(p, float); return np.stack([OX + p[..., 0] * S * .96, OY - p[..., 1] * S * .96], -1)
def curve(p, n=60): p = np.asarray(p, float); t = np.linspace(0, 1, len(p)); return CubicSpline(t, p, axis=0)(np.linspace(0, 1, n))
def make():
    H, W = 2000, 1560; out = {}; rng = np.random.RandomState(4)
    for name, L in (('fore', FORE), ('hind', HIND)):
        q = L.copy(); k = np.arange(len(q)); q += .0016 * np.stack([np.sin(k * .21) + np.sin(k * .083 + 1), np.cos(k * .19) + np.sin(k * .061)], 1) * (q[:, :1] > .5)      # scalloped rim
        cov = np.zeros((H, W), 'u1'); cv2.fillPoly(cov, [np.int32(px(q) * 16)], 255, cv2.LINE_AA, 4); dist = cv2.distanceTransform((cov > 127).astype('u1'), cv2.DIST_L2, 5) / S; cov = cov / 255.
        v = np.zeros((H, W), 'f4')
        def line(p, w0, w1):
            c = px(curve(p)); 
            for i in range(len(c) - 1):
                w = w0 + (w1 - w0) * i / len(c); t = np.zeros(1); cv2.line(v, tuple(np.int32(c[i] * 16)), tuple(np.int32(c[i + 1] * 16)), 1., max(1, int(round(w * S))), cv2.LINE_AA, 4)
        if name == 'fore':
            cell = [(.0, .02), (.16, .13), (.36, .25), (.52, .32), (.555, .24), (.50, .16), (.30, .06), (.0, .0)]; line(cell[:4], .013, .007); line(cell[3:6], .006, .006); line(cell[5:], .006, .011)
            for a, m, b in (((.40, .275), (.62, .43), (.85, .59)), ((.47, .30), (.70, .43), (.93, .565)), ((.52, .32), (.74, .41), (.975, .50)), ((.55, .27), (.75, .32), (.95, .39)), ((.545, .22), (.73, .23), (.91, .27)), ((.51, .17), (.68, .14), (.87, .145)), ((.42, .115), (.60, .055), (.78, .035)), ((.30, .06), (.45, -.005), (.61, -.045)), ((.0, .0), (.25, -.03), (.45, -.065))): line([a, m, b], .008, .004)
        else:
            cell = [(.0, .0), (.17, -.03), (.36, -.07), (.40, -.15), (.33, -.23), (.16, -.17), (.0, -.02)]; line(cell[:3], .010, .007); line(cell[2:5], .006, .006); line(cell[4:], .006, .009)
            for a, m, b in (((.30, -.055), (.46, -.03), (.64, -.055)), ((.37, -.085), (.55, -.10), (.735, -.18)), ((.40, -.13), (.56, -.19), (.725, -.30)), ((.385, -.18), (.52, -.29), (.64, -.43)), ((.35, -.22), (.44, -.37), (.52, -.53)), ((.29, -.215), (.33, -.40), (.385, -.60)), ((.20, -.185), (.21, -.36), (.255, -.565)), ((.08, -.10), (.09, -.28), (.15, -.42))): line([a, m, b], .008, .004)
        v = np.clip(v, 0, 1) * cov; n = cv2.GaussianBlur(rng.rand(H, W).astype('f4'), (0, 0), 14); n = (n - n.min()) / np.ptp(n); st = cv2.resize(rng.rand(H, 60).astype('f4'), (W, H), interpolation=cv2.INTER_CUBIC); fine = rng.rand(H, W).astype('f4'); fine = cv2.GaussianBlur(fine, (0, 0), 1.6, sigmaY=.6); fine = (fine - .5) * 3 + .5
        out[name] = dict(cov=cov.astype('f4'), vein=cv2.GaussianBlur(v, (0, 0), 1.2), dist=(dist * (cov > .5)).astype('f4'), noise=n, fine=np.clip(fine, 0, 1))
    return out
def cells(w):
    """distance to the nearest vein, for patch shapes between veins"""
    return cv2.distanceTransform((w['vein'] < .4).astype('u1'), cv2.DIST_L2, 5) / S
