"""our own car bodies: side profiles and sections (pure numpy, shared by the mesh builder and the map painter). metres, +y = front"""
import numpy as np
S = 400.; UW, UH = 2048, 2112; Y0 = 2.56          # map: 400 px per metre. side at row 0, top at 840, front and rear at 1240
K = dict(
 sedan=dict(L=4.76, W=.93, R=.340, wy=(1.43, -1.41), z0=.165, ef=.80, er=.55, nf=3.0, nr=3.4,
   top=[(-2.38, .90), (-2.16, 1.015), (-1.78, 1.060), (-1.02, 1.345), (-.50, 1.440), (.05, 1.445), (.42, 1.375), (1.16, 1.010), (1.70, .935), (2.12, .865), (2.38, .78)],
   belt=[(-2.38, .86), (-1.75, .955), (-.6, .930), (.85, .900), (1.55, .850), (2.10, .775), (2.38, .70)], cowl=(1.20, .40), back=(-1.74, -1.00), dlo=(-1.50, 1.02), pil=(-.27, -1.12), roof=(.10, -.55)),
 suv=dict(L=4.72, W=.955, R=.375, wy=(1.40, -1.38), z0=.225, ef=.72, er=.26, nf=3.2, nr=4.6,
   top=[(-2.36, 1.16), (-2.27, 1.36), (-2.06, 1.600), (-1.60, 1.690), (-.50, 1.735), (.10, 1.710), (.50, 1.610), (1.24, 1.150), (1.75, 1.080), (2.12, 1.010), (2.36, .92)],
   belt=[(-2.36, 1.02), (-1.70, 1.080), (-.4, 1.050), (.95, 1.020), (1.60, .975), (2.10, .905), (2.36, .82)], cowl=(1.27, .47), back=None, dlo=(-2.05, 1.08), pil=(-.30, -1.22), roof=(.16, -1.35)),
 hatch=dict(L=4.24, W=.895, R=.325, wy=(1.29, -1.27), z0=.170, ef=.70, er=.40, nf=2.8, nr=3.6,
   top=[(-2.12, 1.00), (-2.02, 1.18), (-1.78, 1.350), (-1.25, 1.460), (-.30, 1.500), (.12, 1.470), (.46, 1.390), (1.12, 1.030), (1.58, .960), (1.92, .885), (2.12, .80)],
   belt=[(-2.12, .92), (-1.55, .985), (-.4, .950), (.85, .915), (1.45, .870), (1.90, .800), (2.12, .72)], cowl=(1.16, .43), back=None, dlo=(-1.72, 1.00), pil=(-.28, -1.12), roof=(.10, -.60)),
 van=dict(L=5.10, W=.985, R=.350, wy=(1.60, -1.50), z0=.205, ef=.66, er=.20, nf=3.0, nr=5.0,
   top=[(-2.55, 1.74), (-2.48, 1.90), (-2.25, 1.965), (-.6, 1.985), (.62, 1.965), (1.02, 1.890), (1.30, 1.730), (1.98, 1.190), (2.24, 1.060), (2.44, .930), (2.55, .82)],
   belt=[(-2.55, 1.06), (-1.5, 1.09), (1.0, 1.060), (1.75, .985), (2.25, .860), (2.55, .73)], cowl=(2.02, 1.17), back=None, dlo=(.52, 1.86), pil=(None, None), roof=None))
def curve(pts, y):
    """soft curve through the points"""
    p = np.array(pts, float); return np.mean([np.interp(y+d, p[:, 0], p[:, 1]) for d in np.linspace(-.075, .075, 15)], 0)
def ends(k, y):
    """plan and side rounding at nose and tail: 1 in the middle, 0 at the tips"""
    c = K[k]; h = c["L"]/2; f = np.clip((y-(h-c["ef"]))/c["ef"], 0, 1); r = np.clip((-y-(h-c["er"]))/c["er"], 0, 1); return (1-f**c["nf"])**(1/c["nf"])*(1-r**c["nr"])**(1/c["nr"]), (1-f**7.)**(1/7.)*(1-r**8.)**(1/8.)
def section(k, y, m=52):
    """half outline (x >= 0) from the middle of the floor to the middle of the roof at station y"""
    c = K[k]; zt, zb = float(curve(c["top"], y)), float(curve(c["belt"], y)); H = max(zt-zb, .02); ew, ez = [float(v) for v in ends(k, y)]; w = c["W"]*(1-.035*abs(y/(c["L"]/2))**3); z0 = c["z0"]; g = np.clip((H-.10)/.35, 0, 1); rw = .66 if k != "van" else .80
    q = [(0, z0), (.60*w, z0), (.90*w, z0+.005), (.965*w, z0+.09), (.985*w, z0+.24), (1.0*w, (z0+zb)/2+.05), (.992*w, zb-.17), (.972*w, zb-.075), (.955*w, zb-.045), (.925*w, zb-.004), (w*(.86+.02*g), zb+.012+.02*H),
         (w*(.80+.035*g), zb+.22*H), (w*(.72*(1-g)+g*(.5*(.89+rw)+.03)), zb+.58*H), (w*(.62*(1-g)+g*(rw+.035)), zb+.88*H), (w*(.50*(1-g)+g*(rw-.05)), zb+.975*H), (w*(.36*(1-g)+g*.42), zb+1.0*H), (.16*w, zt+.012*g+.004), (0, zt+.016*g+.005)]
    q = np.array(q, float); q = np.r_[[2*q[0]-q[1]], q, [2*q[-1]-q[-2]]]; n = len(q)-3; t = np.linspace(0, n-1e-6, m); i = t.astype(int); u = (t-i)[:, None]          # uniform cubic B-spline: smooth panels
    P = ((1-u)**3*q[i]+(3*u**3-6*u**2+4)*q[i+1]+(-3*u**3+3*u**2+3*u+1)*q[i+2]+u**3*q[i+3])/6; P[0, 0] = P[-1, 0] = 0.
    zc = (.52 if k != "van" else .62)+.0*z0; return np.stack([P[:, 0]*ew, zc+(P[:, 1]-zc)*ez], 1)
def stations(k, n=190):
    c = K[k]; h = c["L"]/2; a = np.linspace(0, 1, 40)[1:]; f = h-c["ef"]+c["ef"]*(1-(1-a)**2.4); r = -(h-c["er"]+c["er"]*(1-(1-a)**2.4)); return np.r_[r[::-1], np.linspace(-(h-c["er"]), h-c["ef"], n-78), f]
