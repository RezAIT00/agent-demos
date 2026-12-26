"""building generator: numpy facade cells (real reveals, frames, panes, rooms), five styles. Local frame of every building: facade centre at the street = origin, street side looks to -X."""
import bpy, numpy as np, math
import fr_motion as M
W_, T_, F_, G_, R_, D_, S_, L_, B_ = range(9)         # wall, trim, frame, glass, room, dark metal, shop room, lamp, roof
FACES = {"f": 0, "u": 1, "d": 2, "l": 3, "r": 4, "b": 5}
def qb(u0, u1, v0, v1, w0, w1, which="fudlr"):
    a, b, c, d, e, f = u0, u1, v0, v1, w0, w1
    Q = dict(f=[(a,c,f),(b,c,f),(b,d,f),(a,d,f)], b=[(b,c,e),(a,c,e),(a,d,e),(b,d,e)], u=[(a,d,f),(b,d,f),(b,d,e),(a,d,e)], d=[(a,c,e),(b,c,e),(b,c,f),(a,c,f)], l=[(a,c,e),(a,c,f),(a,d,f),(a,d,e)], r=[(b,c,f),(b,c,e),(b,d,e),(b,d,f)]); return [Q[k] for k in which]
class Cell:
    """quads in facade space (u along, v up, w out) with material, room kind and uv"""
    def __init__(s): s.q, s.m, s.k, s.t = [], [], [], []
    def add(s, qs, mat, kind=0., uv=None):
        for q in qs: s.q.append(q); s.m.append(mat); s.k.append(kind); s.t.append(uv or [(0,0),(1,0),(1,1),(0,1)])
        return s
    def box(s, *a, mat=W_, which="fudlr"): return s.add(qb(*a, which), mat)
    def hole(s, b, h, u0, u1, v0, v1, dep=.24, mat=W_):
        """wall b x h with an opening and its reveals"""
        s.add([[(0,0,0),(b,0,0),(b,v0,0),(0,v0,0)], [(0,v1,0),(b,v1,0),(b,h,0),(0,h,0)], [(0,v0,0),(u0,v0,0),(u0,v1,0),(0,v1,0)], [(u1,v0,0),(b,v0,0),(b,v1,0),(u1,v1,0)]], mat)
        return s.add([[(u0,v0,0),(u1,v0,0),(u1,v0,-dep),(u0,v0,-dep)], [(u0,v1,-dep),(u1,v1,-dep),(u1,v1,0),(u0,v1,0)], [(u0,v0,-dep),(u0,v0,0),(u0,v1,0),(u0,v1,-dep)][::-1], [(u1,v0,0),(u1,v0,-dep),(u1,v1,-dep),(u1,v1,0)][::-1]], mat)
    def pane(s, u0, u1, v0, v1, w): return s.add([[(u0,v0,w),(u1,v0,w),(u1,v1,w),(u0,v1,w)]], G_)
    def bars(s, u0, u1, v0, v1, w, t=.055, d=.06, nu=1, nv=2, mat=F_):
        s.box(u0, u1, v0, v0+t, w-d/2, w+d/2, mat=mat); s.box(u0, u1, v1-t, v1, w-d/2, w+d/2, mat=mat); s.box(u0, u0+t, v0, v1, w-d/2, w+d/2, mat=mat); s.box(u1-t, u1, v0, v1, w-d/2, w+d/2, mat=mat)
        for i in range(1, nu): x = u0+(u1-u0)*i/nu; s.box(x-t*.4, x+t*.4, v0, v1, w-d/2, w+d/2, mat=mat, which="flr")
        for i in range(1, nv): y = v0+(v1-v0)*i/nv; s.box(u0, u1, y-t*.45, y+t*.45, w-d/2, w+d/2, mat=mat, which="fud")
        return s
    def room(s, u0, u1, v0, v1, w, dep=3.4, mat=R_, curtain=0, shelf=False, r=None):
        e = w-dep; s.add([[(u0,v0,e),(u1,v0,e),(u1,v1,e),(u0,v1,e)]], mat, 0.); s.add([[(u0,v1,w),(u0,v1,e),(u1,v1,e),(u1,v1,w)]], mat, .25, [(0,0),(0,1),(1,1),(1,0)]); s.add([[(u0,v0,w),(u1,v0,w),(u1,v0,e),(u0,v0,e)]], mat, .5)
        s.add([[(u0,v0,w),(u0,v0,e),(u0,v1,e),(u0,v1,w)]], mat, .75); s.add([[(u1,v0,e),(u1,v0,w),(u1,v1,w),(u1,v1,e)]], mat, .75, [(1,0),(0,0),(0,1),(1,1)]); c = w-.12; m = (u0+u1)/2; W = u1-u0
        if curtain == 1: s.add([[(u0,v0,c),(u0+W*.27,v0,c),(u0+W*.27,v1,c),(u0,v1,c)], [(u1-W*.27,v0,c),(u1,v0,c),(u1,v1,c),(u1-W*.27,v1,c)]], mat, 1.)
        elif curtain == 2: y = v0+(v1-v0)*.45; s.add([[(u0,y,c),(u1,y,c),(u1,v1,c),(u0,v1,c)]], mat, 1., [(0,2),(1,2),(1,3),(0,3)])
        elif curtain == 3: s.add([[(u0,v0,c),(u1,v0,c),(u1,v1,c),(u0,v1,c)]], mat, 1., [(0,2),(1,2),(1,3.6),(0,3.6)])
        if shelf and r is not None:
            for i in range(shelf): x = r.uniform(u0+.1, u1-.6); y = r.uniform(.5, .62*(v1-v0)); z = r.uniform(.5, dep*.7); s.box(x, x+r.uniform(.3, 1.1), v0, v0+y, w-z-.35, w-z, mat=D_)
        return s
    def arr(s): return np.array(s.q, float), np.array(s.m), np.array(s.k), np.array(s.t, float)
class Mesh:
    def __init__(s): s.P, s.m, s.c, s.uv = [], [], [], []
    def raw(s, P, mat, col=None, uv=None):
        P = np.asarray(P, float).reshape(-1, 4, 3); n = len(P); s.P.append(P); s.m.append(np.full(n, mat) if np.isscalar(mat) else np.asarray(mat)); s.c.append(np.zeros((n, 4)) if col is None else np.asarray(col).reshape(n, 4)); s.uv.append(np.zeros((n, 4, 2)) if uv is None else np.asarray(uv).reshape(n, 4, 2))
    def box(s, lo, hi, mat):
        (a, b, c), (d, e, f) = lo, hi; s.raw([[(a,b,c),(a,b,f),(a,e,f),(a,e,c)], [(d,b,c),(d,e,c),(d,e,f),(d,b,f)], [(a,b,c),(d,b,c),(d,b,f),(a,b,f)], [(d,e,c),(a,e,c),(a,e,f),(d,e,f)], [(a,b,f),(d,b,f),(d,e,f),(a,e,f)], [(a,e,c),(d,e,c),(d,b,c),(a,b,c)]], mat)
    def cyl(s, c, r0, r1, z0, z1, mat, n=20, cap=True):
        a = np.arange(n+1)/n*2*np.pi; x, y = np.cos(a), np.sin(a); s.raw([[(c[0]+r0*x[i], c[1]+r0*y[i], z0), (c[0]+r0*x[i+1], c[1]+r0*y[i+1], z0), (c[0]+r1*x[i+1], c[1]+r1*y[i+1], z1), (c[0]+r1*x[i], c[1]+r1*y[i], z1)] for i in range(n)], mat)
        if cap: s.raw([[(c[0], c[1], z1), (c[0]+r1*x[i], c[1]+r1*y[i], z1), (c[0]+r1*x[i+1], c[1]+r1*y[i+1], z1), (c[0], c[1], z1)] for i in range(n)], mat)
    def cells(s, cells, pick, O, U, W, us, vs, rnd):
        """place cell variants: pick[i] = variant of slot i at (us, vs)"""
        O, U, W = (np.asarray(a, float) for a in (O, U, W)); V = np.array([0, 0, 1.])
        for k, c in enumerate(cells):
            i = np.nonzero(pick == k)[0]
            if not len(i): continue
            q, m, kd, t = c.arr(); n = len(q); o = O+us[i][:, None]*U+vs[i][:, None]*V; P = o[:, None, None]+q[None, ..., 0:1]*U+q[None, ..., 1:2]*V+q[None, ..., 2:3]*W
            col = np.repeat(rnd[i][:, None], n, 1); col[..., 3] = kd[None]; s.raw(P.reshape(-1, 4, 3), np.tile(m, len(i)), col.reshape(-1, 4), np.tile(t, (len(i), 1, 1, 1)).reshape(-1, 4, 2))
    def mesh(s, name, mats):
        P = np.concatenate(s.P); n = len(P); me = bpy.data.meshes.new(name); me.vertices.add(n*4); me.vertices.foreach_set("co", P.astype("f4").ravel()); me.loops.add(n*4); me.loops.foreach_set("vertex_index", np.arange(n*4, dtype="i4")); me.polygons.add(n); me.polygons.foreach_set("loop_start", np.arange(0, n*4, 4, dtype="i4"))
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set("material_index", np.concatenate(s.m).astype("i4")); me.attributes.new("rnd", "FLOAT_COLOR", "FACE").data.foreach_set("color", np.concatenate(s.c).astype("f4").ravel()); me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.concatenate(s.uv).astype("f4").ravel()); me.update(); return me
SIDES = lambda x0, x1, y0, y1: [((x0, y1, 0), (0, -1, 0), (-1, 0, 0), y1-y0), ((x0, y0, 0), (1, 0, 0), (0, -1, 0), x1-x0), ((x1, y0, 0), (0, 1, 0), (1, 0, 0), y1-y0), ((x1, y1, 0), (-1, 0, 0), (0, 1, 0), x1-x0)]
def lit_rnd(r, nb, nf, style):
    """offices switch whole floors, flats switch single windows"""
    a = r.random((nf, nb, 4))
    if style in ("curtain", "ribbon"):
        fl = r.random((nf, 1, 4)); g = r.random((nf, 1, 1)) < .72; a = np.where(g, fl*.90+a*.10, a)
        run = np.repeat(r.random((nf, nb//3+1, 4)), 3, 1)[:, :nb]; a = np.where(r.random((nf, 1, 1)) < .4, run*.9+a*.1, a)
    return a.reshape(-1, 4)
def cells_for(style, b, h, r):
    C = []
    if style == "brick":
        ww, wh, sl = min(1.25, b*.48), 1.95, .82; u0, u1, v0, v1 = (b-ww)/2, (b+ww)/2, sl, sl+wh
        for cu in (0, 1, 2, 3, 1):
            c = Cell().hole(b, h, u0, u1, v0, v1, .22); c.box(u0-.12, u1+.12, v0-.14, v0, 0, .10, mat=T_); c.box(u0-.10, u1+.10, v1, v1+.26, 0, .05, mat=T_); c.pane(u0, u1, v0, v1, -.18); c.bars(u0, u1, v0, v1, -.17, nu=1 if cu != 2 else 2, nv=2); c.room(.06, b-.06, .15, h-.18, -.24, 3.2, curtain=cu, shelf=1, r=r); C.append(c)
        C[4].box(u0+.08, u1-.08, v0+.02, v0+.50, -.2, .34, mat=D_)       # window air conditioner
        return C, [.34, .28, .14, .03, .21]
    if style == "deco":
        p = .62; ww = (b-p-.26)/2
        for cu in (0, 1, 2, 3):
            c = Cell(); c.box(0, p, 0, h, -.3, .42, which="flr", mat=W_); c.box(p, b, 0, .95, -.3, -.06, which="fu", mat=T_); c.box(p+.12, b-.12, .16, .80, -.08, .0, which="fudlr", mat=T_)
            for i in range(2): a = p+.04+i*(ww+.18); c.pane(a, a+ww, .95, h, -.26); c.bars(a, a+ww, .95, h, -.25, nu=1, nv=3)
            c.box(p+.04+ww, p+.22+ww, .95, h, -.3, -.02, which="flr", mat=T_); c.room(p-.3, b+.25, .05, h-.12, -.34, 4., curtain=cu, shelf=1, r=r); C.append(c)
        return C, [.5, .26, .2, .04]
    if style == "curtain":
        for cu in (0, 0, 2, 3):
            c = Cell(); c.box(-.04, .04, 0, h, -.05, .20, which="flr", mat=F_); c.box(0, b, -.05, .06, -.05, .13, which="fud", mat=F_); c.box(0, b, .82, .88, -.05, .10, which="fud", mat=F_)
            c.add([[(0,.06,0),(b,.06,0),(b,.82,0),(0,.82,0)]], D_); c.pane(0, b, .88, h, 0.); [c.box(b*i/2-.02, b*i/2+.02, .88, h, -.03, .06, which="flr", mat=F_) for i in (1,)]; c.box(0, b, 2.55, 2.60, -.03, .05, which="fud", mat=F_); c.room(-.0, b+.0, .1, h-.28, -.05, 6.5, curtain=cu, shelf=2, r=r); C.append(c)
        return C, [.45, .35, .17, .03]
    if style == "ribbon":
        for cu in (0, 1, 2, 0, 0):
            c = Cell(); t0, t1 = 1.02, h-.40; c.box(0, b/2-.012, 0, t0, -.35, 0, which="fulr"); c.box(b/2+.012, b, 0, t0, -.35, 0, which="fulr"); c.box(0, b, 0, t0, -.36, -.03, which="f", mat=D_); c.box(0, b, t1, h, -.35, 0, which="fd"); c.box(0, b, t0-.04, t0+.05, -.3, .11, which="fud", mat=T_); c.box(0, b, t1-.05, t1+.02, -.3, .34, which="fud", mat=T_)
            c.pane(0, b, t0, t1, -.26); c.bars(0, b, t0, t1, -.25, nu=3, nv=1, t=.05); c.box(0, b, t1-.62, t1-.58, -.28, -.21, which="fud", mat=F_); c.box(-.13, .13, t0, t1, -.35, -.06, which="flr", mat=T_); c.room(0, b, .1, h-.2, -.31, 5.5, curtain=cu, shelf=3, r=r); C.append(c)
        [C[4].box(b/3+.07, b*2/3-.07, t0+.10+i*.13, t0+.16+i*.13, -.25, -.17, which="fud", mat=D_) for i in range(9)]
        return C, [.36, .2, .16, .18, .10]
    if style == "balcony":
        for cu in (0, 1, 3, 1):
            c = Cell().hole(b, h, .35, b-.35, .12, h-.55, .3); c.box(.06, b-.06, -.09, .09, 0, 1.45, mat=T_); c.box(.02, b-.02, -.13, -.05, 1.33, 1.47, mat=D_); [c.box(b*q-.16, b*q+.16, -.115, -.088, .55, .68, which="d", mat=L_) for q in (.5,)]; c.pane(.35, b-.35, .12, h-.55, -.24); c.bars(.35, b-.35, .12, h-.55, -.23, nu=3, nv=1); c.room(.05, b-.05, .1, h-.2, -.3, 4., curtain=cu, shelf=1, r=r)
            for x in np.linspace(.1, b-.1, 15): c.box(x-.012, x+.012, .09, 1.12, 1.38, 1.405, which="flr", mat=D_)
            c.box(.06, b-.06, 1.12, 1.17, 1.36, 1.42, mat=D_)
            for x in (.08, b-.08):
                for z in np.linspace(.1, 1.3, 6): c.box(x-.012, x+.012, .09, 1.12, z, z+.024, which="flr", mat=D_)
                c.box(x-.02, x+.02, 1.12, 1.17, 0, 1.42, mat=D_)
            if cu == 1: c.box(b*.6, b*.6+.8, .1, .95, .1, .5, mat=D_)
            C.append(c)
        return C, [.4, .3, .04, .26]
def storefront(b, h, r, kind):
    """ground floor: shop window, sign band, awning or shutter"""
    c = Cell(); c.box(0, .35, 0, h, -.4, .12, which="flr", mat=T_); c.box(.35, b, 3.35, h, -.4, .06, which="fd", mat=T_); c.box(.35, b, 3.45, 4.5, .06, .30, mat=D_)
    if kind == 2: c.box(.35, b, 0, 3.35, -.3, -.12, which="f", mat=D_); [c.box(.35, b, z, z+.05, -.12, -.09, mat=D_) for z in np.arange(.1, 3.3, .14)]
    else:
        d0 = b*.62; c.box(.35, d0, 0, .5, -.4, .0, which="fu", mat=T_); c.pane(.35, d0, .5, 3.35, -.06); c.bars(.35, d0, .5, 3.35, -.05, nu=2, nv=1, t=.07); c.pane(d0+.08, b-.06, .06, 2.5, -.35); c.bars(d0+.08, b-.06, 0, 2.5, -.34, nu=1, nv=1, t=.08); c.bars(d0+.08, b-.06, 2.5, 3.35, -.34, nu=1, nv=1); c.pane(d0+.08, b-.06, 2.5, 3.35, -.35)
        c.room(.2, b, .05, 3.3, -.42, 4.6, mat=S_, shelf=0, r=r)
        def lathe(x, w, z0, prof, mat, n=10):
            t = np.arange(n+1)/n*2*np.pi; c.add([[(x+p*math.cos(t[i]), z0+h0, w+p*math.sin(t[i])), (x+q*math.cos(t[i]), z0+h1, w+q*math.sin(t[i])), (x+q*math.cos(t[i+1]), z0+h1, w+q*math.sin(t[i+1])), (x+p*math.cos(t[i+1]), z0+h0, w+p*math.sin(t[i+1]))] for (p, h0), (q, h1) in zip(prof, prof[1:]) for i in range(n)], mat)
        for _ in range(3): lathe(r.uniform(.6, d0-.3), -r.uniform(.8, 2.4), r.uniform(2.25, 2.7), [(.01, .36), (.16, .30), (.22, .16), (.16, .02), (.01, 0)], L_); 
        for i in range(4):          # things on pedestals: vases, lamps, busts without faces
            x = .55+(d0-.8)*(i+.5)/4+r.uniform(-.1, .1); w = -r.uniform(.75, 1.7); h0 = r.uniform(.45, .95); c.box(x-.20, x+.20, 0, h0, w-.20, w+.20, mat=T_); k = r.uniform(.8, 1.35); P = [[(.02, 0), (.10, .02), (.17, .16), (.15, .30), (.06, .42), (.09, .52)], [(.12, 0), (.03, .05), (.03, .30), (.20, .32), (.13, .54), (.02, .55)], [(.14, 0), (.16, .10), (.07, .30), (.05, .36), (.11, .44), (.10, .56), (.01, .62)]][int(r.integers(3))]; lathe(x, w, h0, [(a_*k, z_*k) for a_, z_ in P], F_ if r.random() < .5 else T_)
        c.box(d0-.2, b-.1, 0, 1.0, -3.2, -2.6, mat=D_); c.box(d0-.2, b-.1, 1.0, 1.05, -3.25, -2.55, mat=L_)
        if kind == 1: c.add([[(.3,2.55,1.35),(b,2.55,1.35),(b,3.4,.05),(.3,3.4,.05)], [(.3,3.4,.04),(b,3.4,.04),(b,2.54,1.34),(.3,2.54,1.34)], [(.3,2.28,1.35),(b,2.28,1.35),(b,2.55,1.35),(.3,2.55,1.35)], [(b,2.28,1.345),(.3,2.28,1.345),(.3,2.55,1.345),(b,2.55,1.345)]], T_)
    return c
def building(style, Wd, Dp, H, seed, shop=True, tiers=None, bay=None, mast=.13):
    r = np.random.default_rng(seed); g = Mesh(); fh = dict(brick=3.35, deco=3.75, curtain=3.9, ribbon=3.6, balcony=3.15)[style]; bw = bay or dict(brick=2.55, deco=2.9, curtain=2.9, ribbon=3.6, balcony=3.8)[style]; g0 = 5.1 if shop else 0.
    tiers = tiers or [(1., 0.)]; z = g0; cells, pr = cells_for(style, 1, 1, r) if False else (None, None); anchors = []
    for ti, (top, ins) in enumerate(tiers):
        nf = max(1, int(round((H*top-z)/fh))); x0, x1, y0, y1 = ins, Dp-ins*.6, -Wd/2+ins, Wd/2-ins
        for si, (O, U, W, ln) in enumerate(SIDES(x0, x1, y0, y1)):
            nb = max(2, int(round(ln/bw))); b = ln/nb; C, pr = cells_for(style, b, fh, r); us, vs = np.meshgrid(np.arange(nb)*b, z+np.arange(nf)*fh); us, vs = us.ravel(), vs.ravel(); g.cells(C, r.choice(len(C), len(us), p=pr), O, U, W, us, vs, lit_rnd(r, nb, nf, style))
        z2 = z+nf*fh; top_last = ti == len(tiers)-1
        # corners, belt course, parapet, roof
        for cx, cy in ((x0, y0), (x0, y1), (x1, y0), (x1, y1)): g.box((cx-.12, cy-.12, z), (cx+.12, cy+.12, z2+.9), T_)
        for zz, pj, hh in ((z2-.05, .38, .28), (z2+.23, .24, .22), (z2+.45, .10, .75)): 
            for a in ((x0-pj, y0-pj, zz, x1+pj, y0+.1, zz+hh), (x0-pj, y1-.1, zz, x1+pj, y1+pj, zz+hh), (x0-pj, y0, zz, x0+.1, y1, zz+hh), (x1-.1, y0, zz, x1+pj, y1, zz+hh)): g.box(a[:3], a[3:], T_ if style != "curtain" else D_)
        if style == "brick": 
            for y in np.arange(y0+.4, y1-.2, .85): g.box((x0-.44, y, z2-.55), (x0, y+.22, z2-.05), T_)
        g.raw([[(x0, y0, z2+.3), (x1, y0, z2+.3), (x1, y1, z2+.3), (x0, y1, z2+.3)]], B_); anchors.append((x0, y0, y1, z, z2))
        if H > 60:                          # light line round the crown: draws the tooth
            q = .46 if style != "curtain" else .42
            for a in ((x0-q, y0-q, x1+q, y0-q+.09), (x0-q, y1+q-.09, x1+q, y1+q), (x0-q, y0-q, x0-q+.09, y1+q), (x1+q-.09, y0-q, x1+q, y1+q)): g.box((a[0], a[1], z2+.02), (a[2], a[3], z2+.13), L_)
        if ti > 0 or len(tiers) > 1:       # cove light along the setback
            g.box((x0-.02, y0+.6, z2+1.24), (x0+.10, y1-.6, z2+1.32), L_)
        z = z2 if top_last else z2+.31
    if shop:
        O, U, W, ln = SIDES(0, Dp, -Wd/2, Wd/2)[0]; nb = max(2, int(round(ln/4.6))); b = ln/nb; C = [storefront(b, g0, r, k) for k in (0, 1, 2, 0)]; us = np.arange(nb)*b; g.cells(C, r.choice(4, nb, p=[.34, .3, .12, .24]), O, U, W, us, us*0, r.random((nb, 4))); 
        for si, (O, U, W, ln) in enumerate(SIDES(0, Dp, -Wd/2, Wd/2)[1:]):
            nb = max(2, int(round(ln/4.6))); b = ln/nb; C = [storefront(b, g0, r, k) for k in (0, 1, 2, 2)]; us = np.arange(nb)*b; g.cells(C, r.choice(4, nb, p=[.35, .2, .25, .2]), O, U, W, us, us*0, r.random((nb, 4)))
        g.box((-.25, -Wd/2-.05, g0-.16), (.1, Wd/2+.05, g0+.12), T_)
    # roof clutter
    x0, y0, y1, _, zt = anchors[-1]; x1 = Dp-tiers[-1][1]*.6; cx, cy = (x0+x1)/2, 0; zt += .3
    g.box((cx-2.4, cy-2.2, zt), (cx+2.6, cy+2.4, zt+3.1), W_); g.box((cx-2.6, cy-2.4, zt+3.1), (cx+2.8, cy+2.6, zt+3.3), T_)
    for _ in range(5): a, c = r.uniform(x0+1.5, x1-2.5), r.uniform(y0+1.5, y1-2.5); g.box((a, c, zt+.3), (a+r.uniform(1, 2.2), c+r.uniform(1, 2), zt+r.uniform(1.2, 2.2)), D_)
    if style == "brick" or r.random() < .3:
        c = (cx-r.uniform(2.5, 4), r.choice([-1, 1])*Wd*.24); [g.box((c[0]+a*1.2-.08, c[1]+b*1.2-.08, zt), (c[0]+a*1.2+.08, c[1]+b*1.2+.08, zt+3.4), D_) for a in (-1, 1) for b in (-1, 1)]; g.cyl(c, 1.9, 1.9, zt+3.4, zt+3.6, D_); g.cyl(c, 1.75, 1.7, zt+3.6, zt+7., T_, 28); g.cyl(c, 1.95, .1, zt+7., zt+8.4, D_, 28)
        for zz in np.arange(zt+3.9, zt+6.9, .55): g.cyl(c, 1.80, 1.80, zz, zz+.05, D_, 28, False)
    if H > 60:
        g.cyl((cx, cy), .28, .06, zt+3.3, zt+3.3+H*mast, D_, 10); g.box((cx-.16, cy-.16, zt+3.2+H*mast), (cx+.16, cy+.16, zt+3.55+H*mast), L_)
    return g, anchors, z

def skybridge(W=43., seed=1, wide=5.6):
    """covered glass bridge between two towers, seen from above. Broad panels only: we fall 1.3 m a frame past it, everything narrower than that across our way blinks"""
    r = np.random.default_rng(seed); g = Mesh(); NE = 9; top = 3.6; wy = wide/2; nb = 10; xs = np.linspace(-W/2, W/2, nb+1); warm = seed in (1, 4); lamp = (1., .50, .17) if warm else (.10, .58, 1.); lit = lambda P, col, k: g.raw(P, NE, np.tile([*col, k], (len(P), 1)))
    g.box((-W/2, -wy, -.70), (W/2, wy, -.05), D_)
    for sd in (-1, 1):
        g.box((-W/2, sd*wy-.10, -.05), (W/2, sd*wy+.10, .95), D_); g.box((-W/2, sd*wy-.10, top-.45), (W/2, sd*wy+.10, top), D_)
        for p, q in zip(xs, xs[1:]): lit([[(p, sd*wy, .95), (q, sd*wy, .95), (q, sd*wy, top-.45), (p, sd*wy, top-.45)]], lamp, .055+.03*r.random())
        g.raw([[(-W/2, sd*wy, top), (W/2, sd*wy, top), (W/2, sd*1.45, top+.75), (-W/2, sd*1.45, top+.75)]], D_)
    prof = np.linspace(-1.45, 1.45, 49); lev = np.cos(prof/1.45*np.pi/2)**.8                # one wide frosted skylight, bright in the middle, no hard edge
    for i, (p, q) in enumerate(zip(xs, xs[1:])):
        k = .085+.085*r.random(); n = 3; xb = np.linspace(p, q, n+1)
        for x0, x1 in zip(xb, xb[1:]):                    # panes between slim glazing bars. The bars run along our way, so they do not blink
            kk = k*r.uniform(.72, 1.15); [lit([[(x0+.05, a, top+.76), (x1-.05, a, top+.76), (x1-.05, b, top+.76), (x0+.05, b, top+.76)]], lamp, kk*float(lev[m]+lev[m+1])/2) for m, (a, b) in enumerate(zip(prof, prof[1:]))]
            g.box((x1-.05, -1.45, top+.60), (x1+.05, 1.45, top+.83), D_)
        g.box((q-.16, -wy-.12, -.70), (q+.16, wy+.12, top+.05), D_); g.raw([[(q-.16, sd*wy, top+.05), (q+.16, sd*wy, top+.05), (q+.16, sd*1.45, top+.84), (q-.16, sd*1.45, top+.84)] for sd in (-1, 1)], D_)
        if i % 3 == 1: g.box((p+.9, 1.7, top+.15), (p+2.5, 2.5, top+1.15), T_ if "T_" in globals() else D_)          # a plant box on the roof
    return g
