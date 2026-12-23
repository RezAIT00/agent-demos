"""Mount Kenya by erosion (system Python): uplift, streams (implicit stream power), slope limit by rock strength -> assets/mount.npz (z, flow, hard; 1 m grid)
python erode_ke.py [preview.png]"""
import sys, os, math, numpy as np
from numba import njit
from skimage.morphology import reconstruction
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); X0, X1, Y0, Y1, D = -452., 64., 876., 1216., 1.0
X, Y = np.meshgrid(np.arange(X0, X1 + D/2, D), np.arange(Y0, Y1 + D/2, D)); NY, NX = X.shape
def noise(sx, seed, o=5, g=.5, ridged=False):
    import cv2; rng = np.random.default_rng(seed); out = np.zeros(X.shape, np.float32); a = 1.; t = 0.
    for i in range(o):
        c = sx/2.03**i
        if c < 1.6: break
        w, h = int(NX/c) + 5, int(NY/c) + 5; G = rng.normal(0, .5, (h, w)).astype(np.float32); M = np.float32([[c, 0, -c*rng.random()], [0, c, -c*rng.random()]]); q = cv2.warpAffine(G, M, (NX, NY), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT); out += a*((1 - 2*np.abs(q)) if ridged else q); t += a*a; a *= g
    return out/math.sqrt(t)
SM = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x-a)/(b-a), 0, 1))
@njit(cache=True)
def step(z, U, K, Sc, dt, m, base, order, A, rec, dist):
    ny, nx = z.shape; n = ny*nx; zf = z.ravel(); Kf, Uf, Sf, bf = K.ravel(), U.ravel(), Sc.ravel(), base.ravel()
    oy = (-1, -1, -1, 0, 0, 1, 1, 1); ox = (-1, 0, 1, -1, 1, -1, 0, 1)
    for i in range(n):
        y, x = i//nx, i % nx; best, r, dd = 0., i, 1.
        if not bf[i]:
            for k in range(8):
                yy, xx = y+oy[k], x+ox[k]
                if 0 <= yy < ny and 0 <= xx < nx:
                    d = 1.41421356 if oy[k]*ox[k] else 1.; s = (zf[i]-zf[yy*nx+xx])/d
                    if s > best: best, r, dd = s, yy*nx+xx, d
        rec[i], dist[i], A[i] = r, dd, 1.
    for j in range(n-1, -1, -1):
        i = order[j]
        if rec[i] != i: A[rec[i]] += A[i]
    for j in range(n):
        i = order[j]
        if bf[i]: zf[i] = 0.; continue
        h = zf[i] + Uf[i]*dt
        if rec[i] != i: c = Kf[i]*dt*A[i]**m/dist[i]; h = (h + c*zf[rec[i]])/(1 + c)
        zf[i] = h
@njit(cache=True)
def talus(z, Sc, order):
    ny, nx = z.shape; zf, Sf = z.ravel(), Sc.ravel(); oy = (-1, -1, -1, 0, 0, 1, 1, 1); ox = (-1, 0, 1, -1, 1, -1, 0, 1)
    for i in order:
        y, x = i//nx, i % nx; h = zf[i]
        for k in range(8):
            yy, xx = y+oy[k], x+ox[k]
            if 0 <= yy < ny and 0 <= xx < nx: h = min(h, zf[yy*nx+xx] + Sf[i]*(1.41421356 if oy[k]*ox[k] else 1.))
        zf[i] = h
@njit(cache=True)
def smp(z, x, y):
    ny, nx = z.shape
    if x < 0 or y < 0 or x > nx-1.001 or y > ny-1.001: return -1e3
    i, j = int(y), int(x); a, b = y-i, x-j; return (z[i, j]*(1-b) + z[i, j+1]*b)*(1-a) + (z[i+1, j]*(1-b) + z[i+1, j+1]*b)*a
@njit(cache=True)
def view(z, cam, F, Rt, Up, tx, w, h, sun, fl):
    img = np.zeros((h, w, 3), np.float32)
    for py in range(h):
        for px in range(w):
            u, v = (2*(px+.5)/w - 1)*tx, (1 - 2*(py+.5)/h)*tx*h/w; d = F + Rt*u + Up*v; d = d/np.sqrt((d*d).sum()); t = 2.; hit = False
            while t < 900:
                p = cam + d*t; g = smp(z, p[0], p[1])
                if g > -500 and p[2] < g: hit = True; break
                t += max(.35, (p[2]-g)*.22) if g > -500 else 2.
            if not hit: img[py, px] = np.array((.52, .60, .70)); continue
            p = cam + d*t; e = 1.; nx_, ny_ = -(smp(z, p[0]+e, p[1]) - smp(z, p[0]-e, p[1]))/2, -(smp(z, p[0], p[1]+e) - smp(z, p[0], p[1]-e))/2; q = np.sqrt(nx_*nx_ + ny_*ny_ + 1); n = np.array((nx_/q, ny_/q, 1/q)); li = max(0., (n*sun).sum()); s = 1.5
            while li > 0 and s < 260:
                g = smp(z, p[0]+sun[0]*s, p[1]+sun[1]*s)
                if g > p[2] + sun[2]*s + .3: li = 0.
                s += 2.
            zz = p[2]; c = np.array((.06, .075, .03)); 
            if zz > 55: c = np.array((.20, .17, .08))
            if n[2] < .62 or zz > 120: c = np.array((.20, .18, .165))
            if zz > 125 and n[2] + .5*smp(fl, p[0], p[1])*0 > .50 - (zz-125)*.0012: c = np.array((.80, .83, .88))
            img[py, px] = c*(li*2.4 + .32 + .25*n[2])
    return img
def look(z, fl, cam, at, lens, w=800, h=450, az=70, el=28):
    c = np.array([(cam[0]-X0)/D, (cam[1]-Y0)/D, cam[2]]); a = np.array([(at[0]-X0)/D, (at[1]-Y0)/D, at[2]]); F = (a-c)/np.linalg.norm(a-c); Rt = np.cross(F, [0, 0, 1.]); Rt /= np.linalg.norm(Rt); Up = np.cross(Rt, F); az, el = math.radians(az), math.radians(el)
    sun = np.array([math.sin(az)*math.cos(el), math.cos(az)*math.cos(el), math.sin(el)]); im = view(z.astype(np.float64), c, F, Rt, Up, 18/lens, w, h, sun, fl.astype(np.float64)); return (np.clip(im, 0, 1)**(1/2.2)*255).astype(np.uint8)
def main():
    wx, wy = X + 15*noise(70, 1), Y + 15*noise(70, 2); dx, dy = wx+196, wy-1066; q = np.hypot(dx/np.where(dx < 0, 232, 194), dy/np.where(dy < 0, 164, 196)); foot = np.clip(1-q, 0, 1); ed = (math.radians(22.5) - np.abs(np.arctan2(X, Y)))*np.hypot(X, Y)
    P = [(-216, 1072, 32, 1.0), (-190, 1060, 26, .95), (-250, 1050, 28, .80), (-240, 1108, 30, .78), (-204, 1022, 20, .60),          # Batian, Nelion and their satellites
         (-122, 1090, 26, .92), (-102, 1108, 20, .84), (-140, 1112, 22, .76), (-92, 1078, 17, .62),                                     # the second group, across the glacier
         (-300, 1078, 26, .74), (-322, 1100, 22, .62), (-286, 1132, 24, .58), (-278, 1036, 18, .46), (-168, 1132, 20, .52),
         (-352, 1070, 30, .60), (-374, 1096, 26, .50), (-330, 1034, 26, .54), (-262, 996, 24, .48), (-212, 984, 22, .42), (-150, 1002, 22, .46), (-62, 1058, 24, .56), (-58, 1104, 26, .62), (-84, 1136, 24, .58), (-218, 1150, 26, .60)]; hard = np.zeros(X.shape)      # last two lines: shoulders
    jx, jy = X + 9*noise(26, 5), Y + 9*noise(26, 6)
    for px, py, r, s in P: hard = np.maximum(hard, s*SM(1.75, .50, np.hypot(jx-px, jy-py)/r))
    U = (.25 + 1.25*foot**.62 + .95*hard)*SM(0, .10, foot); K = .058*(1 - .80*hard)*(1 + .35*noise(40, 7)); Sc = (.66 + .50*SM(.10, .55, foot) + .24*noise(30, 8) + 1.45*hard**1.4*(1 + .75*noise(19, 11, 4)) + .35*hard*noise(7, 12, 3))
    base = (foot <= 0) | (ed < 6); z = 22*foot*(1 + .5*noise(34, 9)) + .8*noise(5, 10, 3); z = np.maximum(z, 0); z[base] = 0; n = z.size; A, rec, dist = np.ones(n), np.zeros(n, np.int64), np.ones(n)
    for it in range(260):
        o = np.argsort(z.ravel(), kind="stable"); step(z, U, K, Sc, 1.6, .47, base, o, A, rec, dist)
        if it % 4 == 3: talus(z, Sc, np.argsort(z.ravel(), kind="stable"))
        if it % 40 == 39: s = z.copy(); s[1:-1, 1:-1] = z.max(); z = np.maximum(z, reconstruction(s, z, method="erosion") - .05*0)
    talus(z, Sc, np.argsort(z.ravel(), kind="stable")); top = z.max(); z = z*(214/top); z = z + 26*SM(.16, .52, foot)*SM(130, 40, z)*(.8 + .3*noise(60, 41)); z = np.where(z > 100, 100 + (z-100)*.74, z)
    rock = SM(.9, 1.7, np.hypot(*np.gradient(z)))*SM(40, 90, z)                    # broken cliffs: ribs and joints, then ledges that dip a little
    z = z + rock*(15*(noise(30, 21, 5, .58, True) - .35) + 8*(noise(11, 22, 4, .62, True) - .35)); st = z/11 + .012*X + .006*Y + 1.1*noise(60, 23); f = st - np.floor(st); led = SM(.0, .62, f) - f; z = z + rock*11*led*np.clip(.62 + .5*noise(24, 24), 0, 1)*.85; z = z + rock*1.6*(noise(4, 25, 2) )
    z = z + SM(.03, .25, foot)*(1 - rock)*4.5*(noise(24, 26, 5, .55, True) - .35); z = z*(1 - .55*SM(1128, 1196, np.hypot(X, Y))); z = np.where(base, 0, np.maximum(z, 0)); fl = np.log1p(A.reshape(X.shape))/np.log(n); print("peak raw", round(top), "slope median", round(float(np.median(np.hypot(*np.gradient(z))[z > 15])), 2), "at rim max", round(float(z[np.abs(np.hypot(X, Y)-1198) < 1].max())), "h/edge max", round(float((z/np.maximum(ed, 1))[(ed > 3)].max()), 2))
    np.savez_compressed(R + "/assets/mount.npz", z=z.astype(np.float32), fl=fl.astype(np.float32), hard=hard.astype(np.float32), o=np.array([X0, Y0, D])); return z, fl, hard
if __name__ == "__main__":
    z, fl, hard = main(); V = [look(z, fl, c, a, l) for c, a, l in (((40, 860, 60), (-170, 1080, 110), 26), ((-500, 620, 200), (-190, 1060, 90), 34), ((120, 1720, 330), (-190, 1060, 90), 45), ((-190, 700, 420), (-190, 1060, 60), 32))]
    if len(sys.argv) > 1: Image.fromarray(np.vstack([np.hstack(V[:2]), np.hstack(V[2:])])).save(sys.argv[1])
