"""paints the deep geology of a country as sections through ONE set of layers, so the beds run on without a break along both faces and round the rim.
python strata.py ke|au   -> countries/<cc>/assets/deep_{in,out,rim}.npz (col uint8 sRGB, h float16 metres <= 0, mask, glow) + previews in status/agent5/deep_*.jpg
every unit has its own thickness that swells and pinches out, the pile tilts and folds, faults run at a slant, only two flows carry columns"""
import os; os.environ.setdefault("NUMBA_NUM_THREADS", "6")
import numpy as np, math, sys, time
from numba import njit, prange
R_ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))); HALF = math.radians(22.5); PX = .35
@njit(cache=True)
def _h(i, j, s):
    n = (i*374761393 + j*668265263 + s*1442695041) & 0xffffffff; n = ((n ^ (n >> 13))*1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffffff)/16777215.
@njit(parallel=True, cache=True)
def _vn(x, y, s):
    o = np.empty(x.size, np.float32); X, Y = x.ravel(), y.ravel()
    for k in prange(X.size):
        i, j = int(math.floor(X[k])), int(math.floor(Y[k])); u, v = X[k]-i, Y[k]-j; u, v = u*u*u*(u*(u*6-15)+10), v*v*v*(v*(v*6-15)+10); a, b, c, d = _h(i, j, s), _h(i+1, j, s), _h(i, j+1, s), _h(i+1, j+1, s); o[k] = (a*(1-u)+b*u)*(1-v) + (c*(1-u)+d*u)*v
    return o
def fbm(x, y, o=5, s=0, g=.5):
    """0..1, mean .5"""
    x, y = np.broadcast_arrays(np.asarray(x, np.float64), np.asarray(y, np.float64)); x, y = np.ascontiguousarray(x), np.ascontiguousarray(y); r = np.zeros(x.shape, np.float32); a, t = 1., 0.; c, q = math.cos(.65), math.sin(.65)
    for k in range(o): r += a*_vn(x, y, s+k*17).reshape(x.shape); t += a; a *= g; x, y = (x*c - y*q)*2.03 + 5.3, (x*q + y*c)*2.03 + 1.7
    return r/t
@njit(parallel=True, cache=True)
def _wor(x, y, s, jit):
    n = x.size; X, Y = x.ravel(), y.ravel(); d1, e, c = np.empty(n, np.float32), np.empty(n, np.float32), np.empty(n, np.float32)
    for k in prange(n):
        i, j = int(math.floor(X[k])), int(math.floor(Y[k])); a, b, id_, ax, ay = 9e9, 9e9, 0., 0., 0.; bx, by = 0., 0.
        for di in range(-2, 3):
            for dj in range(-2, 3):
                p = i+di+.5+(_h(i+di, j+dj, s)-.5)*jit; q = j+dj+.5+(_h(i+di, j+dj, s+7)-.5)*jit; dx, dy = p-X[k], q-Y[k]; d = dx*dx+dy*dy
                if d < a: a, ax, ay, id_ = d, dx, dy, _h(i+di, j+dj, s+13)
        for di in range(-2, 3):
            for dj in range(-2, 3):
                p = i+di+.5+(_h(i+di, j+dj, s)-.5)*jit; q = j+dj+.5+(_h(i+di, j+dj, s+7)-.5)*jit; dx, dy = p-X[k], q-Y[k]; ex, ey = dx-ax, dy-ay; l = math.sqrt(ex*ex+ey*ey)
                if l > 1e-5: b = min(b, ((dx+ax)*.5*ex + (dy+ay)*.5*ey)/l)
        d1[k], e[k], c[k] = math.sqrt(a), b, id_
    return d1, e, c
def wor(x, y, s=0, jit=.9):
    """distance to the cell's point, distance to the cell's border, random number of the cell"""
    x, y = np.broadcast_arrays(np.asarray(x, np.float64), np.asarray(y, np.float64)); a = _wor(np.ascontiguousarray(x), np.ascontiguousarray(y), s, jit); return [q.reshape(x.shape) for q in a]
ss = lambda x, a, b: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
mix = lambda a, b, t: a + (b-a)*(t[..., None] if np.ndim(t) == 2 and np.ndim(a) != 2 else t)
C3 = lambda c, sh: np.broadcast_to(np.asarray(c, np.float32), sh + (3,)).copy()
def depth(r): return 120 + 320*(np.clip((1200 - r)/1140, 0, 1))**1.0                          # only for the preview's outline
# kind, mean thickness, how much it swells (1 = pinches out), length of the swells, colour a, colour b, hardness (0 soft, set back .. 1 stands proud)
UNITS = dict(
 ke=[("soil", 7, .8, 210, (.235, .075, .038), (.33, .125, .06), .15), ("columns", 24, .55, 420, (.052, .050, .053), (.118, .108, .102), .9), ("ash", 9, .9, 260, (.36, .27, .175), (.50, .41, .29), .2), ("rubble", 17, .75, 300, (.115, .078, .060), (.25, .165, .115), .45), ("lake", 7, 1.15, 240, (.50, .46, .38), (.68, .64, .55), .3), ("massive", 33, .45, 520, (.105, .110, .100), (.185, .185, .165), .85), ("soil", 5, .9, 180, (.26, .070, .030), (.36, .12, .055), .1), ("ignimbrite", 23, .7, 380, (.33, .205, .145), (.46, .315, .235), .55), ("rubble", 9, 1.1, 230, (.080, .066, .060), (.19, .145, .115), .4), ("columns", 40, .4, 600, (.074, .064, .060), (.150, .125, .110), 1.), ("ash", 12, 1.0, 330, (.30, .25, .20), (.42, .37, .31), .2), ("conglomerate", 18, .8, 350, (.20, .125, .085), (.34, .235, .165), .5), ("massive", 30, .6, 480, (.145, .095, .080), (.225, .155, .130), .8), ("gneiss", 900, 0, 1, (.080, .070, .072), (.30, .205, .175), .9)],
 au=[("shale", 9, .7, 260, (.115, .085, .070), (.20, .15, .12), .15), ("sandstone", 30, .4, 520, (.42, .265, .145), (.56, .40, .245), .9), ("shale", 7, 1.0, 230, (.085, .075, .072), (.155, .135, .125), .1), ("coal", 5, 1.2, 300, (.010, .010, .011), (.045, .042, .042), .3), ("sandstone", 38, .5, 450, (.47, .36, .235), (.64, .54, .39), .85), ("opalclay", 13, .8, 330, (.44, .39, .34), (.60, .55, .49), .25), ("sandstone", 26, .6, 380, (.36, .165, .080), (.50, .27, .14), .8), ("conglomerate", 16, .9, 280, (.255, .165, .11), (.40, .29, .20), .55), ("limestone", 34, .55, 470, (.34, .315, .27), (.50, .475, .42), .75), ("shale", 12, .8, 260, (.13, .055, .040), (.22, .11, .08), .1), ("columns", 28, .6, 520, (.060, .056, .054), (.130, .115, .105), 1.), ("sandstone", 24, .6, 420, (.31, .22, .155), (.44, .34, .25), .7), ("gneiss", 900, 0, 1, (.085, .075, .072), (.32, .215, .165), .9)])
TOP = dict(ke=-50., au=-60.); SEED = dict(ke=11, au=47)
# faults: place along the section at z = -100, slant (metres sideways per metre down), throw, width of the drag. they die out upwards
FAULTS = dict(ke=dict(**{"in": [(345, .62, 17, 26), (905, -.75, -13, 22)]}, out=[(300, -.7, -15, 24), (690, .58, 19, 30), (716, .50, 5, 8)], rim=[(-120, .7, 14, 22)]),
              au=dict(**{"in": [(560, .66, 16, 26), (985, -.6, -12, 20)]}, out=[(330, .7, -14, 24), (640, -.62, 18, 28), (612, -.55, 5, 8)], rim=[(140, -.7, 13, 22)]))
def plan(side, s):
    if side == "rim": a = s/1200; return 1200*np.sin(a), 1200*np.cos(a)
    return s*math.sin(HALF)*(-1 if side == "in" else 1), s*math.cos(HALF)
def boundaries(cc, side, s):
    """z of the top of every unit along the section, from noise in plan: the same bed on all faces"""
    x, y = plan(side, s); sd = SEED[cc]; z = TOP[cc] + .030*(x if cc == "ke" else -x) + .018*(y-700) + 20*(fbm(x/520+3, y/520, 3, sd)-.5)*2*.5 + 5*(fbm(x/90, y/90, 3, sd+1)-.5); B = [z]
    for k, (kind, th, var, L, *_r) in enumerate(UNITS[cc]):
        q = (fbm(x/L + 9.1*k, y/L + 3.3*k, 3, sd+20+k)-.5)*3.4; t = np.maximum(th*(1 + 1.45*var*q), 0); t = t*ss(t, 0, .25*th); rough = dict(columns=1.6, massive=1.5, rubble=2.2, conglomerate=1.4, gneiss=0, limestone=1.2).get(kind, .5); B.append(B[-1] - t - 0*rough)
    return np.array(B)
def section(cc, side):
    t0 = time.time(); W0, W1 = (-471.5, 471.5) if side == "rim" else (60., 1200.); z1 = -135. if side == "rim" else -455.; z0 = 2.; nx, nz = int((W1-W0)/PX), int((z0-z1)/PX); s = W0 + (np.arange(nx)+.5)*PX; z = z0 - (np.arange(nz)+.5)*PX; S, Z = np.meshgrid(s, z); sh = S.shape; sd = SEED[cc]*100 + dict(rim=3).get(side, 1 if side == "in" else 2)
    wob = 4.6*(fbm(S/38, Z/30, 4, sd)-.5) + 1.7*(fbm(S/7, Z/6, 4, sd+5)-.5); ZZ = Z + wob; brec = np.zeros(sh, np.float32)
    for f0, sl, thr, dr in FAULTS[cc][side]:
        q = S - f0 + (Z+100)*sl + 7*(fbm(Z/40, S*0+f0, 3, sd+9)-.5); up = ss(Z, -52, -92); ZZ = ZZ + thr*up*(ss(q, -.8, .8) + .30*np.sign(q)*0) + thr*.42*up*np.exp(-np.abs(q)/dr)*np.where(q > 0, -1, 1)*.5; brec = np.maximum(brec, np.exp(-(q/2.1)**2)*up)
    B = boundaries(cc, side, s); U = np.zeros(sh, np.int16)
    for k in range(1, len(UNITS[cc])): U += ZZ < B[k][None]
    span = {}
    for k, u_ in enumerate(UNITS[cc]):                                       # true top and bottom of every bed (after folds and faults), for relief that is built as geometry
        m = U == k; any_ = m.any(0); span[k] = np.stack([np.where(any_, z[np.argmax(m, 0)], np.nan), np.where(any_, z[nz-1-np.argmax(m[::-1], 0)], np.nan)])
    col, H = np.zeros(sh + (3,), np.float32), np.zeros(sh, np.float32); g1, g2, g3 = fbm(S/60, Z/40, 5, sd+30), fbm(S/9, Z/7, 5, sd+31), fbm(S/2.1, Z/1.7, 4, sd+32); topd = np.zeros(sh, np.float32)
    for k, (kind, th, var, L, ca, cb, hard) in enumerate(UNITS[cc]):
        m = U == k
        if not m.any(): continue
        jj, ii = np.where(m); a0, a1, b0, b1 = jj.min(), jj.max()+1, ii.min(), ii.max()+1; w = (slice(a0, a1), slice(b0, b1)); x, zz, zr = S[w], Z[w], ZZ[w]; zt, zb = B[k][None, b0:b1], B[k+1][None, b0:b1]; d = zt - zr; th_ = np.maximum(zt - zb, .5); t = np.clip(d/th_, 0, 1); e = np.minimum(d, zr - zb); n1, n2, n3 = g1[w], g2[w], g3[w]; ca_, cb_ = np.array(ca, np.float32), np.array(cb, np.float32); q = sd + 50*k; h = np.zeros(d.shape, np.float32)
        lam = lambda sc, st, o=4, z_=0: fbm(x/st, (d if not z_ else zz)/sc, o, q+z_)
        if kind in ("ash", "lake", "shale", "opalclay", "coal"):
            l1, l2, l3 = lam(3.2, 170), lam(1.05, 60, 3, 0), fbm(x/22, d/.42, 2, q+3); v = np.clip((l1-.5)*2.6 + (l2-.5)*1.5 + (l3-.5)*.9 + .5, 0, 1); c = mix(C3(ca_, d.shape), C3(cb_, d.shape), v); h = -1.3*np.abs(l2-.5)*2 - .8*l3 - .8*(n2-.5)
            if kind == "ash": lap = wor(x/2.6, d/2.6, q+4); r = ss(lap[2], .90, .93)*ss(lap[0], .34, .20); c = mix(c, C3((.13, .10, .085), d.shape), r*.8); h += r*.5
            if kind == "lake": s_ = ss(np.abs(l1-.56), .02, .006); c = mix(c, C3((.21, .17, .12), d.shape), s_*.8); c = mix(c, C3((.40, .33, .18), d.shape), ss(n1, .55, .7)*.4)
            if kind == "opalclay": c = mix(c, C3((.50, .26, .15), d.shape), ss(fbm(x/14, d/5, 5, q+6), .55, .68)*.75); s_ = ss(np.abs(l1-.47), .016, .004)*ss(n1, .42, .55); c = mix(c, C3((.16, .33, .38), d.shape), s_)
            if kind == "coal": c = c*(.6 + .9*ss(l2, .5, .62))[..., None]; c = mix(c, C3((.25, .20, .155), d.shape), ss(np.abs(l1-.53), .014, .004)*.9)
        elif kind == "soil":
            v = np.clip(.35 + .5*t + (n2-.5)*1.3, 0, 1); c = mix(C3(ca_, d.shape), C3(cb_, d.shape), v); w3 = wor(x/1.5, d/1.2, q+4); c = c*(.70 + .5*ss(w3[1], .0, .10))[..., None]; c = mix(c, C3((.42, .30, .20), d.shape), ss(w3[2], .88, .92)*ss(w3[0], .4, .25)*.7); h = -.8 + .5*ss(w3[1], 0, .15) - n2
        elif kind == "massive":
            v = np.clip(n1*.9 + (n2-.5)*.9, 0, 1); c = mix(C3(ca_, d.shape), C3(cb_, d.shape), v); wx, wy = (x + 9*(n1-.5) + 2.2*(n2-.5))/11., (d + 7*(n1-.5) + 1.6*(n2-.5))/6.2; j1 = wor(wx, wy, q+4, .95); j2 = wor(wx*2.7+3, wy*2.3, q+5, .95); keep = ss(fbm(x/45, d/30, 3, q+6), .42, .56); wd_ = .018 + .040*n2*keep; cr = ss(j1[1], wd_, .003)*(.05 + .95*ss(fbm(x/19, d/13, 3, q+16), .40, .56)*(.25 + .75*keep)); cr2 = ss(j2[1], .05, .010)*keep*ss(fbm(x/12, d/9, 3, q+17), .48, .60)*.45; sheet = ss(np.abs(fbm(x/60, d/1.9, 3, q+7)-.5), .03, .006)*ss(t, .30, .05)*.8; c = c*(.88 + .24*j1[2])[..., None]*(1 - .46*np.maximum(np.maximum(cr, cr2), sheet))[..., None]; c = mix(c, C3((.36, .20, .10), d.shape), ss(fbm(x/16, zz/55, 5, q+8), .60, .74)*.38); h = 2.1*(j1[2]-.5) + .8*(j2[2]-.5)*keep - 1.5*cr - .8*cr2 - 1.2*sheet + 1.3*(n2-.5)
        elif kind == "columns":
            ent = ss(t + .22*(fbm(x/55, x*0+k, 3, q)-.5), .40, .32); fan = 11*(fbm(x/70, d/45, 2, q+1)-.5)*ent*3; j1 = wor((x + fan + .8*(n2-.5))/3.4, d/46 + x*0 + 7, q+4, .55); j2 = wor((x + 2.3*fan)/1.7, (d + 1.1*fan)/8.5, q+5, .9); lo = ss(j1[1], .085, .02); hi = ss(j2[1], .10, .02); cr = lo*(1-ent) + hi*ent*.8; br = wor((x)/3.4, d/5.2, q+9, .8); br_ = ss(np.abs(fbm(x/3.4, d/2.6, 2, q+10)-.5), .02, .004)*(1-ent)*.55; tone = (j1[2]*(1-ent) + j2[2]*ent); v = np.clip(tone*.75 + (n2-.5)*.8 + .12, 0, 1); c = mix(C3(ca_, d.shape), C3(cb_, d.shape), v)*(1 - .80*np.maximum(cr, br_))[..., None]; c = mix(c, C3((.21, .085, .045), d.shape), ss(t, .07, .0)*.8); ves = ss(fbm(x/.9, d/.9, 2, q+11), .66, .74)*ss(t, .22, .05); c = c*(1 - .5*ves)[..., None]; c = mix(c, C3((.30, .19, .11), d.shape), ss(fbm(x/5, zz/42, 4, q+8), .60, .72)*.45*(1-ent)); h = 1.5*(tone-.5) - 1.6*cr - 1.2*br_ - 3.4*(1-ent) + .5*(n3-.5)
        elif kind in ("rubble", "conglomerate"):
            rd = kind == "conglomerate"; st = 1. if not rd else 1.35; w1, w2, w3 = wor(x/(6.2*st), d/4.4, q+4, .95), wor(x/(2.7*st) + 5, d/2.0, q+5, .95), wor(x/(1.1*st) + 9, d/.85, q+6, .95); big, med, sm = ss(w1[2], .62, .66), ss(w2[2], .40, .45), 1.; e1, e2, e3 = [(ss(q_[0], .46, .34) if rd else ss(q_[1], .03, .09)) for q_ in (w1, w2, w3)]; c = C3(ca_*.62, d.shape); hh = np.full(d.shape, -1.6, np.float32)
            for q_, e_, on, a_ in ((w3, e3, sm, .5), (w2, e2, med, 1.0), (w1, e1, big, 1.7)): v = (q_[2]*7.13) % 1; cc_ = mix(C3(ca_, d.shape), C3(cb_, d.shape), np.clip(v*1.2 + (n3-.5)*.6, 0, 1))*(.72 + .5*((q_[2]*13.7) % 1))[..., None]; k_ = e_*on; c = mix(c, cc_, k_); hh = hh*(1-k_) + k_*(a_*(.4 + .6*(1 - np.clip(q_[0]*1.4, 0, 1))) - .6)
            h = hh + .5*(n2-.5)
        elif kind == "ignimbrite":
            v = np.clip(.25 + .75*t + (n1-.5)*.9 + (n2-.5)*.6, 0, 1); c = mix(C3(ca_, d.shape), C3(cb_, d.shape), v); f = wor((x + 6*(n1-.5))/7.5, d/1.25, q+4, .95); fi = ss(f[2], .60, .64)*ss(f[0], .40, .24); c = mix(c, C3((.115, .075, .060), d.shape), fi*.85); p = wor(x/1.9, d/1.3, q+5, .95); pu = ss(p[2], .80, .84)*ss(p[0], .36, .24); c = mix(c, C3((.62, .52, .42), d.shape), pu*.7); vj = wor((x + 13*(n1-.5) + 7*(n2-.5) + 5*(fbm(x/28, d/24, 3, q+18)-.5))/17, d/42 + 3 + .5*n1, q+6, 1.); cr = ss(vj[1], .012 + .022*n2, .003)*ss(fbm(x/14, d/16, 3, q+19), .36, .52); c = c*(1 - .65*cr)[..., None]; h = -.9*fi + .3*pu - 2.0*cr + 1.8*(vj[2]-.5) + 1.2*(n2-.5)
        elif kind == "sandstone":
            sets = 5.2 + 1.8*(k % 3); y0 = d + 2.4*(fbm(x/80, d/14, 3, q)-.5)*2 + 9.*(fbm(x/420, d/11, 3, q+20)-.5); i_ = np.floor(y0/sets); f_ = y0/sets - i_; dirn = np.where(_h_arr(i_.astype(np.int64), k) < .72, 1, -1); fs = (x*dirn + 11*(1-f_)**1.8*3 + 3*(n2-.5)); l1 = fbm(fs/1.25 + i_*31, i_*3.7, 3, q+2); l2 = fbm(x/90, d/1.1, 4, q+3); xb = np.where(_h_arr(i_.astype(np.int64), k+9) < .68, l1, l2); v = np.clip(.5 + (xb-.5)*2.0 + (n1-.5)*1.0, 0, 1); c = mix(C3(ca_, d.shape), C3(cb_, d.shape), v); fe = fbm(x/34 + .8*n2, d/16 + .8*n1, 4, q+4); ring = .5 + .5*np.sin(fe*58); c = mix(c, C3((.36, .115, .040), d.shape), ring*ss(fe, .52, .62)*.55); nb_ = np.round(y0/sets).astype(np.int64); on_ = ss(_h_arr(nb_, k+31)*.55 + .75*fbm(x/62 + nb_*7.3, nb_*1.7, 3, q+21), .52, .74); bd = ss(np.minimum(f_, 1-f_)*sets, .10 + .30*n2, .03)*(.10 + .90*on_); vj = wor((x + 16*(n1-.5) + 7*(n2-.5))/23, d/34 + 3 + .8*n1, q+6, 1.); vk = wor((x + 5*(n2-.5))/6.5, d/8.5, q+22, 1.); br_ = ss(fbm(x/21, d/17, 3, q+23), .47, .60); cr = np.maximum(ss(vj[1], .006 + .014*n2, .002)*(.15 + .85*br_), .55*ss(vk[1], .035, .008)*ss(fbm(x/33, d/20, 3, q+24), .60, .68)); taf = wor(x/1.7, d/1.25, q+25, .95); tf = ss(taf[0], .36, .22)*ss(fbm(x/26, d/9, 4, q+26), .63, .70); c = mix(c, C3(ca_*.30, d.shape), tf*.85); c = c*(1 - .50*np.maximum(bd*.8, cr))[..., None]; h = -1.4*bd - 2.2*tf + .9*(xb-.5) - 1.8*cr + 1.8*(_h_arr(i_.astype(np.int64), k+4)-.5) + 1.7*(vj[2]-.5) + .8*(n2-.5)
        elif kind == "limestone":
            l1 = lam(5.0, 260, 4); y0 = d + 1.5*(n1-.5); i_ = np.floor(y0/3.8); f_ = y0/3.8 - i_; nb_ = np.round(y0/3.8).astype(np.int64); bd = ss(np.minimum(f_, 1-f_), .02 + .06*n2, .008)*(.12 + .88*ss(_h_arr(nb_, k+31)*.5 + .8*fbm(x/48 + nb_*5.1, nb_*1.3, 3, q+21), .50, .74)); v = np.clip(.5 + (l1-.5)*2 + (n2-.5)*.9 + .35*(_h_arr(i_.astype(np.int64), k)-.5), 0, 1); c = mix(C3(ca_, d.shape), C3(cb_, d.shape), v); ho = wor((x + 6*(n2-.5))/14, d/9, q+4, .95); cav = ss(ho[2], .80, .84)*ss(ho[0] + .35*(n3-.5), .30, .16); c = mix(c*(1 - .55*bd)[..., None], C3((.045, .036, .030), d.shape), cav); c = mix(c, C3((.45, .25, .13), d.shape), ss(fbm(x/4, zz/38, 4, q+7), .60, .74)*.45); h = -1.1*bd - 5*cav + 1.2*(n2-.5) + .9*(_h_arr(i_.astype(np.int64), k+2)-.5)
        else:                                                                                                 # basement gneiss with pegmatite and a body of granite
            u_, v_ = x/210 + .9*(n1-.5), zz/62 + 1.2*(g1[w]-.5); f = fbm(u_ + 2.2*fbm(u_*.8, v_*.8, 3, q+1), v_*1.5 + 2.2*fbm(u_*.8+7, v_*.8, 3, q+2), 4, q+3); bands = np.clip(fbm(f*26, f*3 + k, 4, q+12)*2.2 - .6, 0, 1); fine = .5 + .5*np.sin(f*210 + 5*(n2-.5)); c = mix(C3(ca_, d.shape), C3(cb_, d.shape), np.clip(bands*.80 + fine*.16 + (n2-.5)*.45, 0, 1)); gr = fbm(x/230 + 4, zz/120, 3, q+5) + .25*(n2-.5); gm = ss(gr, .605, .625); sp = fbm(x/.8, zz/.8, 2, q+6); gc = mix(C3((.30, .165, .125), d.shape), C3((.47, .34, .28), d.shape), np.clip(sp*1.3 - .1, 0, 1)); jg = wor((x + 6*(n1-.5))/19, zz/8.5, q+8, .8); gc = gc*(1 - .6*ss(jg[1], .035, .008))[..., None]; c = mix(c, gc, gm); pv = np.abs(fbm(x/60 + 1.3*n1, zz/46 + 1.3*n1, 4, q+7)-.5); pe = ss(pv, .010, .004)*ss(fbm(x/70, zz/70, 2, q+9), .42, .55); c = mix(c, C3((.60, .49, .42), d.shape), pe*.9); j1 = wor((x + 8*(n2-.5))/16, (zz + x*.25)/12, q+10, .95); cr = ss(j1[1], .03, .006)*(1-gm)*ss(fbm(x/60, zz/40, 3, q+13), .47, .60); c = c*(1 - .5*cr)[..., None]; h = 1.1*(bands-.5) + 1.8*(j1[2]-.5) - 1.6*cr + .6*pe
        h = h - (1-hard)*4.2*ss(e, 0, 3.2) - .9; mm = m[w]; col[w][mm] = c[mm]; H[w][mm] = h[mm]; topd[w][mm] = d[mm]*0 + hard
    # crushed rock along the faults, rust and lime that run down from the beds, dark drip lines, large stains
    br = wor(S/1.3, Z/1.1, sd+60); bc = mix(C3((.075, .055, .045), sh), C3((.27, .19, .14), sh), br[2])*(.6 + .4*ss(br[1], 0, .12))[..., None]; col = mix(col, bc, brec*.92); H = H*(1-brec) - 2.6*brec
    dr = fbm(S/2.3, Z/34, 4, sd+61); col = col*(1 - .42*ss(dr, .58, .72)*ss(g1, .40, .60))[..., None]; lime = fbm(S/3.1+9, Z/46, 4, sd+62); col = mix(col, C3((.52, .46, .38), sh), ss(lime, .68, .82)*ss(g1, .52, .66)*.34); st = fbm(S/110, Z/70, 4, sd+63); col = col*(.62 + .76*st)[..., None]*(.86 + .28*g3)[..., None]
    H = np.clip(H - 1.2, -9.5, -.1); lap = H - _blur(H, 5); col = col*np.clip(1 + .13*np.minimum(lap, .6), .5, 1.1)[..., None]; mask = ss(ZZ - B[0][None], 1.2, -1.2).astype(np.float32); print(cc, side, sh, "units seen", sorted(set(np.unique(U))), round(time.time()-t0, 1), "s", flush=True); return dict(s0=W0, s1=W1, z0=z0, z1=z1, col=np.clip(col, 0, 1), h=H, mask=mask, B=B, s=s, span=np.array([span[k] for k in range(len(UNITS[cc]))]))
@njit(cache=True)
def _hv(a, k):
    o = np.empty(a.size, np.float32); r = a.ravel()
    for i in range(r.size): o[i] = _h(r[i], 77, k)
    return o
def _h_arr(a, k): return _hv(np.ascontiguousarray(a), k).reshape(a.shape)
def _blur(a, n):
    from scipy.ndimage import uniform_filter; return uniform_filter(uniform_filter(a, n), n)
srgb = lambda c: np.where(c < .0031308, c*12.92, 1.055*np.clip(c, 1e-6, 1)**(1/2.4) - .055)
if __name__ == "__main__":
    from PIL import Image
    cc = sys.argv[1]
    for side in sys.argv[2:] or ("in", "out", "rim"):
        o = section(cc, side); c8 = (srgb(o["col"])*255 + .5).astype(np.uint8); from scipy.ndimage import gaussian_filter; np.savez_compressed(os.path.join(R_, f"countries/{cc}/assets/deep_{side}.npz"), hb=gaussian_filter(o["h"].astype(np.float32), 2.6).astype(np.float16), h=o["h"].astype(np.float16), mask=(o["mask"]*255).astype(np.uint8), ext=np.array([o["s0"], o["s1"], o["z0"], o["z1"]]), span=o["span"].astype(np.float32), s=o["s"], kinds=np.array([u[0] for u in UNITS[cc]]))
        import cv2; q = np.zeros(o["h"].shape + (3,), np.uint16); q[..., 2] = np.clip((o["h"] + 10)/10, 0, 1)*65535; q[..., 1] = np.clip(o["mask"], 0, 1)*65535; q[..., 0] = q[..., 2]; pre = os.path.join(R_, f"countries/{cc}/assets/deep_{cc}_{side}"); cv2.imwrite(pre + "_h.png", q); cv2.imwrite(pre + "_col.png", c8[..., ::-1])
        g = np.gradient(_blur(o["h"], 2)); lit = np.clip(1 + .55*(g[0]*.9 - g[1]*.7), .35, 1.7); p = np.clip(o["col"]*lit[..., None]*(.12 + .88*o["mask"][..., None])*1.25, 0, 1); Image.fromarray((srgb(p)*255).astype(np.uint8)).resize((1900, int(1900*p.shape[0]/p.shape[1])), 3).save(os.path.join(R_, f"status/agent5/deep_{cc}_{side}.jpg"), quality=90)
