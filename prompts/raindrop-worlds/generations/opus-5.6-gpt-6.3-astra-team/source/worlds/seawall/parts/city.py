"""white city kit + layout. import from build_dev: city.build(coll, M). Local frame z-up; the whole city is then laid on its side (z -> +X world)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from swlib import *
import cam as C
PL, DK, TQ, GD, SH, TR, WD, GR, MG, PO = range(10)   # plaster, dark, turquoise tile, gold, shutters, stone trim, wood, green, magenta, pool
class K:
    def __init__(s): s.v = []; s.q = []; s.t = []; s.qm = []; s.tm = []; s.sm = []; s.round = False; s.n = 0
    def add(s, v, f, m):
        v = np.asarray(v, float).reshape(-1, 3); f = np.asarray(f, int); L, M = (s.q, s.qm) if f.shape[1] == 4 else (s.t, s.tm); L.append(f+s.n); M.append(np.broadcast_to(m, len(f)).astype(int)); f.shape[1] == 4 and s.sm.append(np.full(len(f), s.round)); s.v.append(v); s.n += len(v)
    def box(s, x0, x1, y0, y1, z0, z1, m=PL, top=1.):
        cx, cy = (x0+x1)/2, (y0+y1)/2; a = np.array([[x, y, z] for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], float); a[4:, 0] = cx+(a[4:, 0]-cx)*top; a[4:, 1] = cy+(a[4:, 1]-cy)*top
        s.add(a, [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], m)
    def lathe(s, prof, n, m=PL, c=(0, 0), ph=0.):
        a = np.arange(n)/n*2*np.pi+ph; P = np.array([[c[0]+r_*np.cos(a), c[1]+r_*np.sin(a), 0*a+z_] for r_, z_ in prof]).transpose(0, 2, 1); k = len(prof); i, j = np.meshgrid(np.arange(k-1), np.arange(n), indexing="ij"); q = np.stack([i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j], -1).reshape(-1, 4); s.add(P.reshape(-1, 3), q, m)
    def dome(s, r, z, n=28, m=TQ, c=(0, 0), h=1., fin=True, onion=0.):
        t = np.linspace(0, np.pi/2, 11); pr = [(r*(np.cos(x)+onion*np.sin(2*x)*.5), z+r*h*np.sin(x)) for x in t]; pr[-1] = (.02*r, pr[-1][1]); s.round = True; s.lathe(pr, max(n, 32), m, c); s.round = False; [s.lathe([(r*1.06, z-.04*r), (r*1.06, z+.04*r), (r*.98, z+.05*r)], n, TR, c)]
        if fin: zt = z+r*h; s.round = True; s.lathe([(.10*r, zt-.04*r), (.05*r, zt+.10*r), (.12*r, zt+.17*r), (.05*r, zt+.25*r), (.015*r, zt+.5*r), (.002, zt+.52*r)], 12, GD, c); s.round = False
    def facade(s, W, H, nb, nf, mp, r, ww=.42, wh=.62, dep=.45, arch=True, blank=.08, shut=.35, z0=0.):
        """bays x floors of real recessed openings. mp(u, v, d) -> xyz, u 0..W, v 0..H, d outwards"""
        cw, ch = W/nb, H/nf; an = np.linspace(0, np.pi, 9) if arch else np.array([0, np.pi/4, np.pi/2, np.pi*3/4, np.pi]); na = len(an)
        for i in range(nb):
            for j in range(nf):
                u0, v0 = i*cw, z0+j*ch
                if r.random() < blank: q = np.array([[u0, v0, 0], [u0+cw, v0, 0], [u0+cw, v0+ch, 0], [u0, v0+ch, 0]]); s.add(mp(*q.T), [[0, 1, 2, 3]], PL); continue
                w = cw*ww/2; b = ch*.16 if j else ch*.04; sp = b+ch*wh-w*(1. if arch else 0); sp = max(sp, b+.1*ch); cx = cw/2
                o = [(cx-w, b), (cx+w, b)]+[(cx+w*np.cos(x), sp+(w*np.sin(x) if arch else (0 if x in (0, np.pi) else 0))) for x in an] if arch else [(cx-w, b), (cx+w, b), (cx+w, sp), (cx+w, b+ch*wh), (cx, b+ch*wh), (cx-w, b+ch*wh), (cx-w, sp)]
                be = [(0, 0), (cw, 0)]
                for x in an:
                    if x <= np.pi/4: be.append((cw, sp+(ch-sp)*x/(np.pi/4)))
                    elif x < np.pi*3/4: be.append((cw*(1-(x-np.pi/4)/(np.pi/2)), ch))
                    else: be.append((0, ch-(ch-sp)*(x-np.pi*3/4)/(np.pi/4)))
                o, be = np.array(o), np.array(be); N_ = len(o); a = np.arange(N_); b_ = (a+1) % N_; e = np.zeros(N_)
                V = np.concatenate([np.c_[be, e], np.c_[o, e], np.c_[o, e-dep]])+[u0, v0, 0]; s.add(mp(*V.T), np.concatenate([np.stack([a, b_, b_+N_, a+N_], -1), np.stack([a+N_, b_+N_, b_+2*N_, a+2*N_], -1)]), PL)
                g = SH if r.random() < shut else DK; V = np.concatenate([np.c_[o, e-dep], [[cx, b+ch*wh*.5, -dep]]])+[u0, v0, 0]; s.add(mp(*V.T), np.stack([a, b_, 0*a+N_], -1), g)
                if g == DK and r.random() < .7: bw = .045*cw; [s.add(mp(*(np.array([[x0, y0, -dep*.8], [x1, y0, -dep*.8], [x1, y1, -dep*.8], [x0, y1, -dep*.8]])+[u0, v0, 0]).T), [[0, 1, 2, 3]], SH) for x0, x1, y0, y1 in ((cx-bw/2, cx+bw/2, b, b+ch*wh), (cx-w, cx+w, b+ch*wh*.45, b+ch*wh*.45+bw))]
                if r.random() < .16 and j: # balcony
                    q = [(cx-w*1.5, cx+w*1.5, b-.12*ch, b-.05*ch, 0, .9), (cx-w*1.5, cx+w*1.5, b+.20*ch, b+.225*ch, .82, .9)]+[(cx-w*1.5+k*w*3/7, cx-w*1.5+k*w*3/7+.07, b-.05*ch, b+.20*ch, .82, .9) for k in range(8)]
                    for a0, a1, c0, c1, d0, d1 in q: V = np.array([[x, y, z] for z in (d0, d1) for x, y in ((a0, c0), (a1, c0), (a1, c1), (a0, c1))])+[u0, v0, 0]; s.add(mp(*V.T), [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], TR)
    def block(s, x0, x1, y0, y1, z0, h, r, floor=3.6, bay=3.6, **k):
        """rectangular building body with 4 facades and a flat roof with parapet"""
        w, d = x1-x0, y1-y0; nf = max(1, round(h/floor)); P = lambda f: (lambda u, v, q: np.stack(f(u, v, q), -1))
        s.facade(w, h, max(1, round(w/bay)), nf, P(lambda u, v, q: (x0+u, y0-q, z0+v)), r, **k); s.facade(w, h, max(1, round(w/bay)), nf, P(lambda u, v, q: (x1-u, y1+q, z0+v)), r, **k)
        s.facade(d, h, max(1, round(d/bay)), nf, P(lambda u, v, q: (x1+q, y0+u, z0+v)), r, **k); s.facade(d, h, max(1, round(d/bay)), nf, P(lambda u, v, q: (x0-q, y1-u, z0+v)), r, **k)
        t = z0+h; s.box(x0-.25, x1+.25, y0-.25, y1+.25, t-.35, t+.05, TR); s.box(x0+.3, x1-.3, y0+.3, y1-.3, t, t+.08, TR); p = .28; hp = 1.0
        for a in ((x0, x1, y0, y0+p), (x0, x1, y1-p, y1), (x0, x0+p, y0+p, y1-p), (x1-p, x1, y0+p, y1-p)): s.box(*a, t, t+hp)
        return t
    def cyl(s, R_, z0, h, nb, nf, r, c=(0, 0), **k):
        s.facade(2*np.pi*R_, h, nb, nf, lambda u, v, q: np.stack([c[0]+(R_+q)*np.cos(u/R_), c[1]+(R_+q)*np.sin(u/R_), z0+v], -1), r, **k); return z0+h
    def ring(s, R_, z, t=.5, o=.6, m=TR, n=40, c=(0, 0)): s.lathe([(R_*.98, z), (R_+o*.6, z+t*.2), (R_+o, z+t*.5), (R_+o, z+t), (R_*.96, z+t)], n, m, c)
    def rail(s, R_, z, h=1.1, n=36, c=(0, 0), m=TR):
        s.lathe([(R_-.12, z+h-.15), (R_+.12, z+h-.15), (R_+.12, z+h), (R_-.12, z+h), (R_-.12, z+h-.15)], n, m, c)
        for a in np.arange(n)/n*2*np.pi: x, y = c[0]+R_*np.cos(a), c[1]+R_*np.sin(a); s.box(x-.09, x+.09, y-.09, y+.09, z, z+h-.1, m)
    def tree(s, x, y, z, h, r, kind="cyp"):
        n = 900 if kind == "cyp" else 700; t = r.random(n)**.8; a = r.uniform(0, 6.283, n)
        if kind == "cyp": rr = h*.115*np.sin(np.pi*np.clip(t*.93+.05, 0, 1))**.75*(1.05-t*.6)*r.uniform(.75, 1.08, n); p = np.c_[rr*np.cos(a), rr*np.sin(a), h*(.05+.95*t)]; sz = .035*h+.18
        else: b = nrm(r.normal(size=(n, 3)))*r.uniform(.7, 1, n)[:, None]*[h*.42, h*.42, h*.30]; b += r.normal(0, h*.05, (n, 3)); p = b+[0, 0, h*.68]; sz = .07*h
        u = nrm(r.normal(size=(n, 3))+[0, 0, .8 if kind == "cyp" else 0]); w = nrm(np.cross(u, r.normal(size=(n, 3)))); q = sz*r.uniform(.6, 1.2, n)[:, None]; c_ = p+[x, y, z]; V = np.stack([c_-u*q-w*q*.5, c_-u*q*.2+w*q*.7, c_+u*q*1.1, c_-w*q*.75], 1); s.add(V.reshape(-1, 3), np.arange(n*4).reshape(-1, 4), GR if kind != "bou" else MG); s.lathe([(h*.022, z-1), (h*.014, z+h*.5)], 6, WD, (x, y))
    def mesh(s, name, mats): V = np.concatenate(s.v); F = [np.concatenate(l) for l in (s.q, s.t) if l]; mi = np.concatenate([np.concatenate(l) for l in (s.qm, s.tm) if l]); me = mesh(name, V, F, mats, False, mi); sm = np.concatenate(s.sm+[np.zeros(sum(map(len, s.t)), bool)]) if s.sm else np.zeros(len(mi), bool); me.polygons.foreach_set("use_smooth", sm); me.update(); return me      # only domes and their golden tips are shaded round
def roof_life(k, x0, x1, y0, y1, t, r):
    w, d = x1-x0, y1-y0; c = r.random()
    if c < .30: R_ = min(w, d)*r.uniform(.24, .36); cx, cy = (x0+x1)/2, (y0+y1)/2; k.cyl(R_, t, R_*.55, 10, 1, r, (cx, cy), blank=0, shut=0); k.dome(R_*1.02, t+R_*.55, 28, r.choice([TQ, TQ, PL, GD], p=[.45, .2, .27, .08]), (cx, cy), r.uniform(.85, 1.15))
    elif c < .62: a = r.uniform(.35, .6); k.block(x0+w*.06, x0+w*(.06+a), y0+d*.08, y0+d*.8, t, r.uniform(3, 6.5), r)
    if r.random() < .5:   # pergola with flowers
        px, py = x1-w*.36, y0+d*.1
        for i in range(4): k.box(px+i*w*.1, px+i*w*.1+.16, py, py+d*.4, t+2.5, t+2.66, WD)
        for i in (0, 3): k.box(px+i*w*.1, px+i*w*.1+.16, py, py+.16, t, t+2.5, WD); k.box(px+i*w*.1, px+i*w*.1+.16, py+d*.4-.16, py+d*.4, t, t+2.5, WD)
        n = 260; p = np.c_[r.uniform(px-.4, px+w*.33, n), r.uniform(py-.3, py+d*.42, n), t+2.6+r.gamma(2, .15, n)]; e = r.normal(0, .26, (n, 4, 3)); k.add((p[:, None]+e).reshape(-1, 3), np.arange(n*4).reshape(-1, 4), r.choice([MG, GR], p=[.6, .4]))
    if r.random() < .28: k.box(x1-w*.4, x1-w*.08, y1-d*.42, y1-d*.1, t+.06, t+.16, PO)
    for i in range(r.integers(0, 4)): k.tree(r.uniform(x0+1, x1-1), r.uniform(y0+1, y1-1), t, r.uniform(2.2, 4.5), r, r.choice(["cyp", "rnd"]))
def house(r, big=1.):
    k = K(); w, d = r.uniform(11, 19, 2)*big; h = r.uniform(8, 27)*big; t = k.block(-w/2, w/2, -d/2, d/2, -14, h+14, r, floor=4.6, bay=4.4, blank=.26); roof_life(k, -w/2, w/2, -d/2, d/2, t, r)
    if r.random() < .65: a, b = r.uniform(.35, .6, 2); s_ = r.choice([-1, 1]); x0, x1 = sorted((s_*w*.5, s_*(w*.5+w*a))); t2 = k.block(x0, x1, -d*b, d*.2, -14, 14+h*r.uniform(.35, .8), r, blank=.2); roof_life(k, x0, x1, -d*b, d*.2, t2, r)
    n = r.integers(6, 14); [k.box(-w/2-1.6, -w/2, -d*.4+i*.42, -d*.4+(i+1)*.42, -14, i*.36+.36, TR) for i in range(n)]; return k
def palace(r):
    k = K(); w = r.uniform(26, 38); d = r.uniform(22, 32); h = r.uniform(14, 24); t = k.block(-w/2, w/2, -d/2, d/2, -14, h+14, r, floor=7.4, bay=5.6, blank=0, shut=.0, dep=1.6, ww=.54, wh=.70); t1 = k.block(-w*.32, w*.32, -d*.32, d*.32, t, h*.35, r, blank=0, shut=.1); R_ = min(w, d)*.27; k.ring(R_, t1, .7, .7); t2 = k.cyl(R_, t1+.5, R_*.6, 16, 1, r, blank=0, shut=0, dep=.8); k.ring(R_, t2, .6, .6); k.dome(R_, t2+.5, 48, r.choice([TQ, GD], p=[.8, .2]), h=1.1); k.cyl(R_*.2, t2+R_*1.08, R_*.35, 8, 1, r, blank=0, shut=0)
    for sx in (-1, 1):
        for sy in (-1, 1): c = (sx*w*.42, sy*d*.42); q = k.cyl(w*.055, t, h*.45, 8, 2, r, c, blank=0, shut=0); k.dome(w*.06, q, 20, TQ, c, 1.2)
    return k
def tower(r, h, kind, wd):
    """a hero tower, h metres tall, about wd wide"""
    k = K(); z = -20.
    if kind == "round":
        R_ = wd/2; tiers = r.integers(4, 6); hs = np.array([.34, .25, .18, .13, .10][:tiers]); hs = hs/hs.sum()*h*.86; hs[0] += 20
        for i, q in enumerate(hs): nb = max(7, int(2*np.pi*R_/7.0)); k.ring(R_*1.01, z, 1.1, 1.0, n=56); z = k.cyl(R_, z, q, nb, max(1, round(q/11.)), r, blank=.0, shut=.0, dep=2.2, ww=.56, wh=.74); k.ring(R_, z, .9, 2.1, n=56); k.rail(R_+1.7, z+.9, n=48); z += .4; R_ *= .84
        z = k.cyl(R_*.9, z, R_*1.5, 10, 1, r, blank=0, shut=0, ww=.62, wh=.8, dep=1.6); k.ring(R_*.9, z, .7, .8); k.dome(R_*.98, z+.6, 40, r.choice([TQ, GD]), h=1.25, onion=.12)
    elif kind == "square":
        w = wd/2; hs = np.array([.40, .24, .15, .10]); hs = hs/hs.sum()*h*.84; hs[0] += 20
        for i, q in enumerate(hs):
            z = k.block(-w, w, -w, w, z, q, r, floor=(13., 11., 9., 8.)[i], bay=(8.4, 6.8, 5.2, 4.4)[i], blank=.0, shut=.0, dep=2.0, ww=.50 if i < 2 else .6, wh=.74); [k.box(sx*w-.7, sx*w+.7, sy*w-.7, sy*w+.7, z-q, z+1.8, TR) for sx in (-1, 1) for sy in (-1, 1)]; k.box(-w-1.4, w+1.4, -w-1.4, w+1.4, z-.7, z-.1, TR); [k.dome(1.1, z+1.8, 10, GD, (sx*w, sy*w), 1.6) for sx in (-1, 1) for sy in (-1, 1)]; w *= .80
        R_ = w*.98; z = k.cyl(R_, z, R_*1.2, 12, 1, r, blank=0, shut=0, ww=.6, wh=.8, dep=1.2); k.ring(R_, z, .7, .8); k.dome(R_*1.02, z+.5, 40, TQ, h=1.35)
    else:   # slender lighthouse with a spiral of windows and wide galleries
        R0 = wd/2; n = 9; hh = (h*.8+20)/n
        for i in range(n): R_ = R0*(1-.045*i); z = k.cyl(R_, z, hh, max(6, int(R_*.95)), max(1, round(hh/11.)), r, blank=.30, shut=.0, dep=1.6, ww=.44, wh=.66); k.ring(R_, z-.3, .5, .55, n=48)
        k.ring(R_, z, 1.4, 3.4, n=56); k.rail(R_+3., z+1.4, 1.3, 56); z = k.cyl(R_*.78, z+1.2, h*.07, 12, 1, r, blank=0, shut=0, ww=.7, wh=.82, dep=1.5); k.ring(R_*.78, z, .9, 2.0, n=48); k.rail(R_*.78+1.7, z+.9, n=36); z = k.cyl(R_*.5, z+.6, h*.05, 10, 1, r, blank=0, shut=0, ww=.7, wh=.82, dep=.8); k.dome(R_*.62, z, 36, GD, h=1.3)
    return k
def basilica(r, R_=46., tile=TQ):
    """one of the giants: a drum with two rows of huge arches, a ribbed dome, a gold lantern and four minarets"""
    k = K(); z = k.cyl(R_, -24, 56, 26, 2, r, blank=0, shut=0, dep=5., ww=.56, wh=.76); k.ring(R_, z, 2.2, 3.6, n=96); k.rail(R_+3., z+2.2, 1.8, 96); z += 2.; q = R_*.80; z = k.cyl(q, z, 22, 30, 1, r, blank=0, shut=0, dep=3., ww=.60, wh=.80); k.ring(q, z, 1.8, 2.4, n=96); z += 1.5
    k.dome(q, z, 96, tile, h=1.12, fin=False)
    for a in np.arange(24)/24*2*np.pi:   # gold ribs
        t = np.linspace(0, 1.42, 18); rr, zz = q*1.012*np.cos(t), z+q*1.133*np.sin(t); w_ = .55*np.cos(t)**.5+.12; e = np.array([-math.sin(a), math.cos(a)]); d_ = np.array([math.cos(a), math.sin(a)]); V = np.concatenate([np.c_[np.outer(rr+o, d_)+np.outer(s_*w_, e), zz+o*.3] for s_, o in ((-1, -.4), (-.6, .7), (.6, .7), (1, -.4))]); f = [[i+j*18, i+1+j*18, i+1+(j+1)*18, i+(j+1)*18] for j in range(3) for i in range(17)]; k.add(V, np.array(f)[:, ::-1], GD)
    zt = z+q*1.10; z = k.cyl(q*.19, zt, q*.30, 12, 1, r, blank=0, shut=0, dep=1., ww=.64, wh=.84); k.ring(q*.19, z, .9, 1.2, n=36); k.dome(q*.20, z+.6, 36, GD, h=1.5)
    for a in np.arange(4)/4*2*np.pi+math.pi/4:
        c = (R_*1.22*math.cos(a), R_*1.22*math.sin(a)); w_ = 5.6; z = -24.
        for i, h in enumerate((64, 40, 26)): z = k.cyl(w_, z, h, 7, max(1, round(h/12)), r, c, blank=.2, shut=0, dep=1.2, ww=.42, wh=.6); k.ring(w_, z, 1.1, 2.4, c=c); w_ *= .80
        k.dome(w_*1.25, z+1, 24, GD, c, 1.7)
    return k
def arcade(r, L, h, sp=9.):
    """bridge / aqueduct on arches along x, centred"""
    k = K(); n = max(1, round(L/sp)); s_ = L/n; m = 10
    for i in range(n):
        x0 = -L/2+i*s_; a = np.linspace(np.pi, 0, m); rad = s_*.38; ax = x0+s_/2+rad*np.cos(a); az = h-rad*1.35+rad*np.sin(a)
        for sy, o in ((-2., 1), (2., -1)):
            V = np.concatenate([np.c_[ax, 0*ax+sy, az], np.c_[x0+s_*(np.arange(m)/(m-1)), 0*ax+sy, 0*ax+h]]); q = np.stack([np.arange(m-1), np.arange(1, m), np.arange(1, m)+m, np.arange(m-1)+m], -1); k.add(V, q[:, ::o], PL)
        V = np.concatenate([np.c_[ax, 0*ax-2, az], np.c_[ax, 0*ax+2, az]]); k.add(V, np.stack([np.arange(m-1), np.arange(m-1)+m, np.arange(1, m)+m, np.arange(1, m)], -1), PL); k.box(x0-s_*.12, x0+s_*.12, -2, 2, -16, h-rad*.3)
    k.box(-L/2, L/2, -2.5, 2.5, h, h+.6, TR); k.box(-L/2, L/2, -2.5, -2.1, h+.6, h+1.6); k.box(-L/2, L/2, 2.1, 2.5, h+.6, h+1.6); return k
def terrain(u, v):
    """ground height (towards the sea) in city coordinates u = Y, v = Z"""
    p = np.stack([np.asarray(u)*.0052, np.asarray(v)*.0052, 0*np.asarray(u)+3.3], -1); h = 34*fbm(p, 3, 2)+16; st = 9.; q = h/st; f = q-np.floor(q); return st*(np.floor(q)+smooth(.80, 1., f))
YA, YB, ZA, ZB = -190., 1020., 250., 1560.
def edge_dist(u, v):   # ragged outline of the torn-off coast
    u, v = np.asarray(u, float), np.asarray(v, float); d = np.minimum.reduce([u-YA, YB-u, v-ZA, ZB-v]); return d-55+60*fbm(np.stack([u*.009, v*.009, 0*u], -1), 4, 8)
def build(c, M, obj_):
    r = np.random.default_rng(21); mats = M.city(); lib = {}; T_ = Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0)))      # local z -> X, x -> Y, y -> Z
    for i in range(16): lib["h%d" % i] = house(np.random.default_rng(100+i)).mesh("SW_house%d" % i, mats)
    for i in range(5): lib["p%d" % i] = palace(np.random.default_rng(200+i)).mesh("SW_palace%d" % i, mats)
    for i in range(4): lib["a%d" % i] = arcade(r, (34, 52, 70, 26)[i], (12, 18, 24, 9)[i]).mesh("SW_arcade%d" % i, mats)
    for i in range(3): k = K(); [k.tree(*r.uniform(-5, 5, 2), 0, r.uniform(6, 15), r, ("cyp", "rnd", "cyp")[j % 3]) for j in range(7)]; k.tree(*r.uniform(-4, 4, 2), 0, 3, r, "bou"); lib["g%d" % i] = k.mesh("SW_garden%d" % i, mats)
    n = 0
    def put(me, u, v, z, a, s=1.):
        nonlocal n
        o = bpy.data.objects.new(me.name+"_%d" % n, me); n += 1; c.objects.link(o); o.matrix_world = Matrix.Translation((C.CITY_X+z, u, v)) @ (T_ @ Matrix.Rotation(a, 3, "Z") @ Matrix.Scale(s, 3)).to_4x4(); return o
    # hero towers: (u, v, height, width, kind). The whale's corridor over the roofs stays low.
    H_ = [(-60, 452, 205, 30, "square"), (18, 572, 226, 24, "light"), (62, 478, 238, 30, "round"), (118, 706, 232, 32, "round"), (176, 452, 214, 24, "light"), (250, 540, 158, 34, "square"), (262, 792, 208, 24, "square"), (300, 420, 168, 28, "round"), (366, 566, 192, 24, "light"), (392, 820, 200, 28, "round"), (470, 690, 170, 26, "square"), (520, 940, 215, 24, "light"), (590, 540, 190, 28, "round"), (650, 780, 200, 26, "square"), (250, 1010, 210, 27, "round"), (120, 930, 185, 25, "square"), (380, 1130, 205, 24, "light"), (-120, 620, 170, 26, "round"), (760, 620, 205, 26, "light"), (820, 900, 200, 28, "square"), (560, 1240, 210, 26, "round")]
    used = []
    for i, (u, v, h, w, kd) in enumerate(H_):
        if min(np.hypot(u-a, v-b)-d_ for a, b, d_ in ((C.NEAR_DOME[0], C.NEAR_DOME[1], 112), (345, 530, 88), (645, 800, 94), (250, 1180, 82), (668, 958, 60), (455, 935, 40), (120, 640, 40))) < w*.5+4: continue
        put(tower(np.random.default_rng(300+i), h, kd, w).mesh("SW_tower%d" % i, mats), u, v, float(terrain(u, v)), 0. if kd == "square" else r.uniform(0, 6)); used.append((u, v, w*.5+8))
    # the giants: shapes you can read on a phone
    for i, (u, v, R_, tl, sc) in enumerate(((C.NEAR_DOME[0], C.NEAR_DOME[1], 46., TQ, C.NEAR_DOME[2]), (345, 530, 46., TQ, 1.3), (645, 800, 58., TQ, 1.3), (250, 1180, 50., GD, 1.3))): put(basilica(np.random.default_rng(400+i), R_, tl).mesh("SW_basilica%d" % i, mats), u, v, float(terrain(u, v)), .4*i, sc); used.append((u, v, R_*sc*1.34+16))
    u, v = 668, 958; put(tower(np.random.default_rng(420), 300, "round", 64).mesh("SW_colossus", mats), u, v, float(terrain(u, v)), 0.); used.append((u, v, 46))
    big = arcade(r, 96, 21, 13.7).mesh("SW_viaduct", mats)
    for u, v, a, s_ in ((455, 935, .92, 3.4), (120, 640, .35, 2.6)): put(big, u, v, float(terrain(u, v)), a, s_); used += [(u+t_*math.cos(a), v+t_*math.sin(a), 6+4*s_) for t_ in np.linspace(-48*s_, 48*s_, 13)]
    BIG_ = np.array(used)
    # ten great palaces on open squares: the landmarks of the city
    for i, (u, v, sc) in enumerate(((-8, 400, 1.9), (128, 560, 2.3), (196, 640, 1.8), (318, 520, 2.4), (300, 690, 2.0), (430, 760, 2.5), (60, 800, 2.1), (210, 900, 2.4), (480, 560, 2.0), (-110, 540, 1.7), (560, 860, 2.3), (690, 700, 2.2), (400, 1000, 2.3), (120, 1080, 2.2))):
        if (np.hypot(BIG_[:, 0]-u, BIG_[:, 1]-v) < BIG_[:, 2]+22*sc).any(): continue
        put(lib["p%d" % (i % 5)], u, v, float(terrain(u, v)), (i % 4)*.39, sc); used.append((u, v, 25.*sc))
        for a in np.arange(12)/12*2*np.pi: uu, vv = u+27*sc*math.cos(a), v+27*sc*math.sin(a); put(lib["g%d" % (i % 3)], uu, vv, float(terrain(uu, vv)), a, .9)
    U_ = np.array(used); g = 21.
    for iu, u in enumerate(np.arange(YA, YB, g)):
        for iv, v in enumerate(np.arange(ZA, ZB, g)):
            uu, vv = u+r.uniform(-2.2, 2.2), v+r.uniform(-2.2, 2.2); z = float(terrain(uu, vv))
            if edge_dist(uu, vv) < 9 or (np.hypot(U_[:, 0]-uu, U_[:, 1]-vv) < U_[:, 2]+3).any(): continue
            if iu % 7 == 3 or iv % 6 == 2:   # avenues: trees now and then
                if iu % 7 == 3 and r.random() < .5: sd_ = r.choice([-1, 1]); put(lib["g%d" % r.integers(3)], u+sd_*8.2, vv, float(terrain(u+sd_*8.2, vv)), r.uniform(0, 6), r.uniform(.55, .85))
                if iu % 7 == 3 and iv % 9 == 4: put(lib["a3"], u, vv, z, 0., 1.)
                continue
            q = r.random()
            if q < .03: put(lib["p%d" % r.integers(5)], uu, vv, z, r.integers(4)*math.pi/2, r.uniform(.75, 1.1))
            elif q < .10: put(lib["a%d" % r.integers(4)], uu, vv, z, r.integers(2)*math.pi/2)
            elif q < .18: put(lib["g%d" % r.integers(3)], uu, vv, z, r.uniform(0, 6), r.uniform(.9, 1.5))
            else: put(lib["h%d" % r.integers(16)], uu, vv, z, r.integers(4)*math.pi/2+r.normal(0, .03), r.uniform(.85, 1.3))
    # the slab: terraces on top, broken rock round and behind
    d = 4.; u = np.arange(YA-60, YB+60, d); v = np.arange(ZA-60, ZB+60, d); U, V = np.meshgrid(u, v, indexing="ij"); e = edge_dist(U, V); inn = smooth(-4, 10, e); P3 = np.stack([U*.03, V*.03, 0*U], -1); dp = np.maximum(-e, 0); top = terrain(U, V)*inn-(dp*2.6+26*np.abs(fbm(P3*1.7, 5, 4))*smooth(0, 14, dp)); back = -150-90*np.abs(fbm(P3*.35, 5, 6))*2-20*fbm(P3*1.5, 4, 7); back = np.maximum(back, -330); keep = top > back+4; top = np.maximum(top, back)
    jx = 5*fbm(P3*2.2, 3, 12)*(1-inn); f = grid_faces(len(u), len(v)); kf = keep.ravel()[f].any(1); f = f[kf]; N_ = U.size; A = np.c_[C.CITY_X+top.ravel(), (U+jx).ravel(), (V+jx).ravel()]; B = np.c_[C.CITY_X+back.ravel(), U.ravel(), V.ravel()]; me = mesh("SW_slab", np.concatenate([A, B]), np.concatenate([f, f[:, ::-1]+N_]), [M.rock()]); attr(me, "paved", np.r_[inn.ravel(), 0*inn.ravel()]); obj_("SW_slab", me, c); return n
