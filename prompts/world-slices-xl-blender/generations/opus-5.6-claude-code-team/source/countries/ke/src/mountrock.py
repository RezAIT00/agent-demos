"""turns the steep parts of the eroded mountain into real rock: a 3D field with joint blocks at two sizes, open cracks, ledges and overhangs, cut out by marching cubes (system Python)
reads assets/mount.npz (erode_ke.py), writes assets/mount2.npz: z = highest ground with the rock, sink = how far the plain height field has to step back under it, rock + ice meshes"""
import os; os.environ.setdefault("NUMBA_NUM_THREADS", "5")
import sys, math, time, numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter as gf, map_coordinates, grey_closing, maximum_filter
from skimage.measure import marching_cubes
A = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets"); T0 = time.time()
@njit(cache=True)
def h3(i, j, k, s): n = (i*374761393 + j*668265263 + k*2147483647 + s*1442695041) & 0xffffffff; n = ((n ^ (n >> 13))*1274126177) & 0xffffffff; n = ((n ^ (n >> 15))*1911520717) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffffff)/16777215.
@njit(cache=True)
def vn(x, y, z, s):
    i, j, k = int(math.floor(x)), int(math.floor(y)), int(math.floor(z)); a, b, c = x-i, y-j, z-k; a, b, c = a*a*(3-2*a), b*b*(3-2*b), c*c*(3-2*c); r = 0.
    for di in range(2):
        for dj in range(2):
            for dk in range(2): r += h3(i+di, j+dj, k+dk, s)*(a if di else 1-a)*(b if dj else 1-b)*(c if dk else 1-c)
    return r
@njit(cache=True)
def fb(x, y, z, o, s):
    r, a, t = 0., 1., 0.
    for q in range(o): r += a*vn(x, y, z, s+q*13); t += a; a *= .5; x, y, z = x*2.03+3.1, y*2.03+1.7, z*2.03+5.9
    return r/t - .5
@njit(cache=True)
def wo(x, y, z, s):
    """random number of the nearest cell, distance to its border (0 = on the joint), height of a plane tilted at random through its middle (flat facets)"""
    i, j, k = int(math.floor(x)), int(math.floor(y)), int(math.floor(z)); d1, d2, id_, tl = 9e9, 9e9, 0., 0.
    for di in range(-1, 2):
        for dj in range(-1, 2):
            for dk in range(-1, 2):
                a, b, c = i+di, j+dj, k+dk; px, py, pz = a+.5+.82*(h3(a, b, c, s+1)-.5), b+.5+.82*(h3(a, b, c, s+5)-.5), c+.5+.82*(h3(a, b, c, s+9)-.5); d = math.sqrt((px-x)**2 + (py-y)**2 + (pz-z)**2)
                if d < d1: d2 = d1; d1 = d; id_ = h3(a, b, c, s+21); tl = (x-px)*(h3(a, b, c, s+31)-.5) + (y-py)*(h3(a, b, c, s+37)-.5) + (z-pz)*(h3(a, b, c, s+41)-.5)
                elif d < d2: d2 = d
    return id_, d2-d1, tl
@njit(parallel=True, cache=True)
def field(h, g, m, pu, rz, x0, y0, z0, st, nz):
    ny, nx = h.shape; F = np.empty((nz, ny, nx), np.float32); C = np.empty((nz, ny, nx), np.float32)
    for k in prange(nz):
        z = z0 + k*st
        for j in range(ny):
            y = y0 + j*st
            for i in range(nx):
                x = x0 + i*st; d = (z - h[j, i])/math.sqrt(1 + g[j, i]**2); mm = m[j, i]; cr = 0.
                if mm < .01 or abs(d) > 16: F[k, j, i] = d + 3.; C[k, j, i] = 0; continue
                wx, wy, wz = x + 3*fb(x/19, y/19, z/19, 2, 1), y + 3*fb(x/19, y/19, z/19, 2, 2), z + 3*fb(x/19, y/19, z/19, 2, 3); a, e, ta = wo((.92*wx+.39*wy)/9.5, (-.39*wx+.92*wy)/7.5, (wz + .10*wx)/13., 31); b, f, tb = wo((.80*wx+.6*wy)/3.7, (-.6*wx+.8*wy)/3.0, (wz + .16*wx)/3.3, 57); a2, e2, tc = wo(wx/27., wy/27., wz/48., 77)
                q = (z + .16*x + .07*y + 22*fb(x/46, y/46, z/70, 3, 8))/10.5; fr = q - math.floor(q); led = (min(1., fr/.72) - .5)*(1. if h3(int(math.floor(q)), 3, 3, 4) > .32 else .25)          # beds jut out and fall back
                c1, c2, c3 = math.exp(-(e/.075)**2), math.exp(-(f/.085)**2), math.exp(-(e2/.045)**2); am = min(1.35, max(.22, .75 + 2.6*fb(x/58, y/58, z/46, 2, 63))); D = 5.0*(a2-.5) + 9.0*tc + am*(3.4*(a-.5) + 6.5*ta + 1.3*(b-.5) + 2.6*tb - .55*c2) - (.7 + .9*am)*c1 - 3.4*c3 - (1.7 if fb(x/22, y/22, z/22, 2, 14) > -.02 else .35)*led + 4.0*fb(x/34, y/34, z/80, 2, 9) + .45*fb(x/2.6, y/2.6, z/2.6, 2, 12); D += rz[j, i]*(max(D, .3 + .45*D) - D); F[k, j, i] = d - D*mm - .8*mm - pu[j, i] + 1.1*(1-mm)**2; C[k, j, i] = max(c1, max(c3, .6*c2))
    return F, C
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def main():
    q = np.load(A + "/mount.npz"); z, fl, o = q["z"].astype(float), q["fl"].astype(float), q["o"]; ny, nx = z.shape; X, Y = o[0] + np.arange(nx)*o[2], o[1] + np.arange(ny)*o[2]; XX, YY = np.meshgrid(X, Y); rng = np.random.default_rng(3)
    ns = lambda s, seed: (lambda n: n/n.std())(gf(np.random.default_rng(seed).normal(size=z.shape), s))
    # hanging valley with room for the hut, same place as before
    bx, by, bz = -98., 1046., 68.; u, v = (XX-bx)*.41 + (YY-by)*.91, (XX-bx)*.91 - (YY-by)*.41; k = ss(1.55, .92, np.hypot(u/27, v/14) + .07*ns(4, 5)); z = z*(1-k) + (bz + .55*ns(5, 6) + .10*ns(1.5, 7) - .05*v)*k
    # level ground for the granite kopje at the mountain's foot
    dk_ = np.hypot(XX+150, YY-922) + 3*ns(6, 41); kk = ss(66, 37, dk_); z = z*(1-kk) + np.minimum(z, 1.2 + .06*np.clip(YY-900, 0, 80))*kk
    # glacier troughs: (x, y, height of the ice, half width) from the saddle down
    G_ = [[(-160, 1096, 131, 9), (-158, 1078, 121, 14), (-152, 1056, 104, 13), (-147, 1036, 86, 9), (-145, 1020, 72, 4)], [(-214, 1056, 142, 5), (-216, 1040, 122, 9), (-221, 1022, 101, 9), (-227, 1004, 80, 4)], [(-252, 1084, 128, 5), (-262, 1096, 112, 9), (-272, 1112, 96, 8), (-280, 1128, 82, 4)], [(-268, 1070, 119, 6), (-277, 1050, 100, 10), (-287, 1030, 80, 5)]]; ice0 = np.full(z.shape, -99.)
    z_o = gf(z, 1.5)
    for q in G_:
        q = np.array(q, float); t = np.linspace(0, len(q)-1, 160); P_ = np.stack([gf(np.interp(t, np.arange(len(q)), q[:, k]), 9, mode="nearest") for k in range(4)], 1); lv = []
        for a in P_: e = np.hypot(XX-a[0], YY-a[1]) < a[3]*1.15; lv.append(np.percentile(z_o[e], 24) - 1.2)
        lv = np.minimum.accumulate(np.array(lv)); P_[:, 2] = gf(lv, 5, mode="nearest"); print("  ice from", round(P_[0, 2]), "to", round(P_[-1, 2]), "m, length", round(float(np.hypot(*np.diff(P_[:, :2], axis=0).T).sum()))); d = np.full(z.shape, 1e9); zi_, w_ = np.zeros(z.shape), np.ones(z.shape)
        for a in P_: e = np.hypot(XX-a[0], YY-a[1]); k_ = e < d; d[k_] = e[k_]; zi_[k_] = a[2]; w_[k_] = a[3]
        f = d/(w_*(1 + .16*ns(5, 31))); bed = zi_ - 5.5 + 5.*np.clip(f, 0, 3)**2; z = np.where(f < 1.8, np.minimum(z, bed + np.maximum(0, (f-1.05)*w_*2.4)), z); z = np.where(f < 1.1, np.maximum(z, zi_ - 8), z); ice0 = np.where(f < 1.25, np.maximum(ice0, zi_ + .9*(1-f**2) + .22*ns(3, 32)), ice0)
    z = np.where(ice0 > -50, z, gf(z, .4)); icy = ss(.2, 1.6, gf(np.where(ice0 > -50, ice0 - z, -1.), .8))
    g = np.hypot(*np.gradient(gf(z, 1.6))); m = ss(.80, 1.25, gf(g, 1.2))*ss(22, 40, z); m = np.clip(gf(maximum_filter(m, 5), 1.6), 0, 1)*(1 - .97*ss(.975, .999, k)); R = np.hypot(XX, YY); ed = (math.radians(22.5) - np.abs(np.arctan2(XX, YY)))*R; m = m*ss(5, 14, ed)*ss(1196, 1186, R)*(1 - .97*icy)
    # glaciers: ice fills the hollows between the towers above 100 m
    rz = gf(ss(.015, .16, k)*(1 - ss(.985, .9995, k)), .8)*(1 - icy)*(1 - ss(bz+2.5, bz+7, gf(z, 1.)))          # not at the wall behind the camp
    cl = z; ice = np.where(ice0 > -50, np.clip(ice0 - z, 0, 12), 0); zi = z + ice; print("ice", int((ice > .8).sum()), "m2, mean thickness", round(float(ice[ice > .8].mean()), 1))
    jj, ii = np.where(m > .02); st = 1.2; x0, x1, y0, y1 = X[ii.min()]-3, X[ii.max()]+3, Y[jj.min()]-3, Y[jj.max()]+3; z0, z1 = 22., z.max() + 9; ax, ay = np.arange(x0, x1, st), np.arange(y0, y1, st); nz_ = int((z1-z0)/st); GX, GY = np.meshgrid(ax, ay); S = lambda a, od=1: map_coordinates(a, [(GY-o[1])/o[2], (GX-o[0])/o[2]], order=od, mode="nearest"); h_, g_, m_ = S(z, 3), np.clip(S(gf(g, 1.)), 0, 6), S(m)
    print("grid", len(ax), len(ay), nz_, round(len(ax)*len(ay)*nz_/1e6, 1), "M cells"); F, C = field(h_, g_, m_, S(gf(4.6*ss(.30, .75, k)*(1 - ss(.985, .9995, k))*ss(.5, 1.4, gf(g, 1.)), .7)), S(rz), x0, y0, z0, st, nz_); print("field", round(time.time()-T0, 1), "s"); rg_ = S(gf(4.6*ss(.30, .75, k)*(1 - ss(.985, .9995, k))*ss(.5, 1.4, gf(g, 1.)), .7)); ov = np.clip(S(z_o)*0 + rg_/1.2, 0, 1); cp_ = bz + 1.2 + 1.5*np.clip(S(ns(2.4, 91)), -1, 1.6) + 200*(1 - ov)**3; F = np.maximum(F, (z0 + st*np.arange(nz_, dtype=np.float32)[:, None, None] - cp_[None].astype(np.float32))*.8); from scipy.ndimage import label; lb, nl = label(F < 0); big_ = np.bincount(lb.ravel())[1:].argmax()+1; from scipy.ndimage import binary_opening, generate_binary_structure; F = np.where((lb > 0) & (lb != big_), 1.0, F); op = binary_opening(F < 0, generate_binary_structure(3, 1), 1); F = np.where((F < 0) & ~op, .45, F); lb, _ = label(F < 0); big_ = np.bincount(lb.ravel())[1:].argmax()+1; F = np.where((lb > 0) & (lb != big_), 1.0, F); print("loose pieces dropped", nl-1); V, Fc, N, _ = marching_cubes(F, 0., spacing=(st, st, st)); ci = np.round(V/st).astype(int); cav = C[np.clip(ci[:, 0], 0, nz_-1), np.clip(ci[:, 1], 0, len(ay)-1), np.clip(ci[:, 2], 0, len(ax)-1)]
    W = np.stack([V[:, 2]+x0, V[:, 1]+y0, V[:, 0]+z0], 1); mv = map_coordinates(m, [(W[:, 1]-o[1])/o[2], (W[:, 0]-o[0])/o[2]], order=1, mode="nearest"); keep = (mv[Fc] > .06).any(1); Fc = Fc[keep]; us = np.unique(Fc); re = np.full(len(W), -1); re[us] = np.arange(len(us)); W, Fc, cav, mv = W[us], re[Fc], cav[us], mv[us]
    P0, P1, P2 = W[Fc[:, 0]], W[Fc[:, 1]], W[Fc[:, 2]]; nn = np.cross(P1-P0, P2-P0); hs = map_coordinates(gf(z, 2), [(P0[:, 1]-o[1]), (P0[:, 0]-o[0])], order=1); up = (nn[:, 2]*np.sign(P0[:, 2]-hs + 1e-3)).sum(); Fc = Fc if nn[:, 2].sum() > 0 else Fc[:, ::-1]
    top = np.full(h_.shape, -9.); inside = F < 0; anyi = inside.any(0); top[anyi] = (z0 + st*(nz_-1-np.argmax(inside[::-1], 0)) + .5*st)[anyi]; T = map_coordinates(top, [np.clip((YY-y0)/st, 0, len(ay)-1), np.clip((XX-x0)/st, 0, len(ax)-1)], order=1); ing = (XX > x0+1) & (XX < x1-2) & (YY > y0+1) & (YY < y1-2); has = T > 5; zt = np.where(ing & (m > .06) & has, np.where(m > .5, T, np.maximum(T, z - 1.5)), z); zt = np.where(ice > .8, np.maximum(zi, np.where(m > .5, zt, 0)), zt); from scipy.ndimage import minimum_filter; und = np.minimum(z - ss(.25, .8, m)*np.minimum(6.5*np.sqrt(1+g*g), 30), np.where(ing & has & (m > .5), minimum_filter(np.where(has, T, 0), 5) - 2.5*ss(.5, .8, m), 1e9)); und = und*(1-rz) + (z - ss(.05, .6, m)*np.minimum(1.5*np.sqrt(1+g*g), 9))*rz; und = np.where(m > .5, gf(und, 1.), np.where(k > .5, z - 1.3*ss(.03, .30, m), und)); und = np.where(ice > .4, np.minimum(und, minimum_filter(z, 7) - 2.5), und); und = np.maximum(und, 0); sink = np.maximum(zt - und, 0)
    # ice as its own sheet with crevasses across the flow
    big = 2; zz = np.repeat(np.repeat(zi, 1, 0), 1, 1); s_ = gf(ns(2.2, 21), .6); gy, gx = np.gradient(gf(cl, 4)); along = np.cumsum(np.ones(nx))[None]*0 + zi; cre = np.exp(-((((zi + 3*ns(6, 22))/5.5) % 1 - .5)/.10)**2)*ss(-.2, .7, ns(9, 23))*ss(1.5, 4., ice); zc = zi + .25*s_ - 2.4*cre; on = ice > .35; jj, ii = np.where(on[:-1, :-1] | on[1:, :-1] | on[:-1, 1:] | on[1:, 1:]); iF = np.stack([jj*nx+ii, jj*nx+ii+1, (jj+1)*nx+ii+1, (jj+1)*nx+ii], 1); us = np.unique(iF); re = np.full(nx*ny, -1); re[us] = np.arange(len(us)); iV = np.stack([XX.ravel()[us], YY.ravel()[us], np.where(on, zc, z - 4).ravel()[us]], 1); iF = re[iF]
    np.savez_compressed(A + "/mount2.npz", z=zt.astype(np.float32), raw=z.astype(np.float32), sink=sink.astype(np.float32), fl=fl.astype(np.float32), m=m.astype(np.float32), ice=ice.astype(np.float32), o=o, rv=W.astype(np.float32), rf=Fc.astype(np.int32), rc=cav.astype(np.float32), rm=mv.astype(np.float32), iv=iV.astype(np.float32), if_=iF.astype(np.int32), ic=cre.ravel()[us].astype(np.float32)); print("rock", len(Fc), "tris, ice", len(iF), "quads, top", round(float(zt.max()), 1), round(time.time()-T0, 1), "s"); return W, Fc, cav, iV, iF
def preview(W, Fc, cav, iV, iF, out):
    """flat-lit pictures by z-buffer, only for the eye"""
    import cv2; ims = []; T = np.concatenate([Fc, np.concatenate([iF[:, :3], iF[:, [0, 2, 3]]]) + len(W)]); P = np.concatenate([W, iV]); ice = np.r_[np.zeros(len(Fc)), np.ones(2*len(iF))]; n = np.cross(P[T[:, 1]]-P[T[:, 0]], P[T[:, 2]]-P[T[:, 0]]); n /= np.linalg.norm(n, axis=1, keepdims=True)+1e-9; n[ice > 0] *= np.sign(n[ice > 0][:, 2:3]+1e-9); sun = np.array([.83, .30, .47])
    for cam, at, lens in (((60, 860, 60), (-190, 1080, 95), 30), ((-10, 990, 90), (-98, 1060, 85), 30), ((500, 700, 230), (-190, 1070, 80), 60), ((-190, 720, 330), (-190, 1070, 90), 34)):
        w, h = 960, 540; c = np.array(cam, float); f = np.array(at, float)-c; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); u = np.cross(r, f); q = P-c; d = q@f; x, y = (q@r)/d*lens/18*w/2 + w/2, -(q@u)/d*lens/18*w/2 + h/2; dc = d[T].mean(1); od = np.argsort(-dc); im = np.full((h, w, 3), (205, 175, 150), np.uint8); face = ((P[T[:, 0]]-c)*n).sum(1) < 0; li = np.clip(n@sun, 0, 1)*.85 + .22 + .10*n[:, 2]; co = np.where(ice[:, None] > 0, (235, 225, 215), (118, 128, 138))*li[:, None]*(1 - .45*np.r_[cav[Fc].mean(1), np.zeros(2*len(iF))])[:, None]; pts = np.stack([x[T], y[T]], -1)
        for t in od:
            if dc[t] > 2 and (face[t] or ice[t]): cv2.fillConvexPoly(im, pts[t].astype(np.int32), tuple(float(min(255, v)) for v in co[t]))
        ims.append(im)
    cv2.imwrite(out, np.vstack([np.hstack(ims[:2]), np.hstack(ims[2:])]))
if __name__ == "__main__": r = main(); preview(*r, sys.argv[1]) if len(sys.argv) > 1 else None
