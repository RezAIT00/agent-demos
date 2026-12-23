"""Sydney Opera House: every shell is a piece of the same 75.2 m sphere, ribs are great circles fanning from the pedestals at 3.65 degrees."""
import sys; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src", r"{{FOLDER}}\countries\au\src"]
from a5 import *
from base import load_geo
G = load_geo('au')
RS = 75.2; RIB = math.radians(3.65); PZ = 12.4                      # sphere radius, rib angle, podium top above the sea (shell tip 54.6 above it = 67 m)
TILE, CONC, GRAN, GLASS, BRONZE, WARM, STEP, DARK = range(8)

def mats():
    n = mat("au_op_tile"); u, v, _ = n.sep(n.uv()); fu = n.m("FRACT", u); ch = n.add(v, n.mul(n.m("ABSOLUTE", n.sub(fu, .5)), 3.1))              # chevron lids
    row = n.m("FRACT", n.m("DIVIDE", ch, 2.3)); wid = n.m("MAXIMUM", n.mul(n.m("SINE", n.m("DIVIDE", v, RS)), RS*RIB), .3)
    ds = n.mul(n.m("MINIMUM", fu, n.sub(1, fu)), wid); dc = n.mul(n.m("MINIMUM", row, n.sub(1, row)), 2.3*.6); e = n.m("MINIMUM", ds, dc)          # metres to the edge of the lid
    gap = n.ss(e, .035, .012); matte = n.ss(e, .30, .26)
    cell = n.comb(n.m("FLOOR", u), n.m("FLOOR", n.m("DIVIDE", ch, 2.3)), 0); wn = n.new("ShaderNodeTexWhiteNoise"); n.set(wn.inputs[0], cell); lid = wn.outputs[0]
    d1, d2 = n.add(n.mul(fu, wid), v), n.sub(n.mul(fu, wid), v); k = .7071/.12; tl = n.m("MINIMUM", *[n.m("PINGPONG", n.mul(d, k), .5) for d in (d1, d2)]); joint = n.mul(n.ss(tl, .06, .02), n.remap(n.new("ShaderNodeCameraData").outputs["View Distance"], 25, 130, 1, 0))
    dirt = n.noise(n.obj(), .22, 6, .62); stre = n.noise(n.comb(n.mul(u, 9), n.mul(v, .13), 0), 1.0, 5, .6)
    c = n.mix(matte, (.80, .775, .715), (.69, .635, .53)); c = n.hsv(c, .5, 1, n.remap(lid, 0, 1, .93, 1.03)); c = n.mix(n.mul(n.ss(stre, .52, .75), .28), c, (.42, .38, .31)); c = n.mix(n.mul(joint, .5), c, (.38, .36, .32)); c = n.mix(gap, c, (.10, .09, .08))
    r = n.mixf(matte, n.remap(dirt, .3, .7, .13, .26), .55); n.out(n.bsdf(c, r, normal=n.bump(n.sub(n.mul(lid, .25), n.mul(gap, 1.0)), .02), spec=.55, coat=.25))
    def conc(name, col, form=.6):
        n = mat(name); p = n.obj(); a = n.noise(p, .5, 7, .62); b = n.noise(p, 9, 5, .6); u, v, _ = n.sep(n.uv()); j = n.m("PINGPONG", n.m("DIVIDE", v, 4.6), .5); s = n.ss(n.mul(j, 4.6), .03, .012)
        st = n.noise(n.scale(p, (1.2, 1.2, .1)), 1, 5, .6); c = n.hsv(col, .5, 1, n.add(.72, n.mul(a, .55))); c = n.mix(n.mul(n.ss(st, .5, .8), .45), c, tuple(q*.45 for q in col)); c = n.mix(s, c, tuple(q*.3 for q in col))
        return n.out(n.bsdf(c, .78, normal=n.bump(n.sub(n.mul(b, .3), s), .012)))
    conc("au_op_conc", (.44, .40, .345))
    n = mat("au_op_granite"); p = n.pos(); u, v, _ = n.sep(n.uv()); g = n.noise(p, 38, 3, .7); a = n.noise(p, .35, 6, .6); ju = n.mul(n.m("PINGPONG", n.m("DIVIDE", u, 1.83), .5), 1.83); jv = n.mul(n.m("PINGPONG", n.m("DIVIDE", v, 7.3), .5), 7.3); s = n.ss(n.m("MINIMUM", ju, jv), .022, .008)
    wn = n.new("ShaderNodeTexWhiteNoise"); n.set(wn.inputs[0], n.comb(n.m("FLOOR", n.m("DIVIDE", u, 1.83)), n.m("FLOOR", n.m("DIVIDE", v, 7.3)), 1))
    c = n.mix(g, (.30, .215, .17), (.50, .395, .33)); c = n.hsv(c, .5, 1, n.mul(n.remap(wn.outputs[0], 0, 1, .86, 1.08), n.remap(a, .3, .7, .82, 1.1))); c = n.mix(s, c, (.06, .05, .045)); n.out(n.bsdf(c, .62, normal=n.bump(n.sub(n.mul(g, .15), s), .012)))
    n = mat("au_op_glass"); p = n.pos(); w = n.bump(n.noise(p, .55, 2), .02); lw = n.new("ShaderNodeFresnel"); lw.inputs["IOR"].default_value = 1.5; n.set(lw.inputs["Normal"], w)
    gl = n.shader("BsdfGlossy", Color=(1, .97, .92), Roughness=.015, Normal=w); tr = n.shader("BsdfTransparent", Color=(.62, .50, .36)); n.out(n.mixs(n.add(n.mul(lw.outputs[0], .9), .05), tr, gl))
    simple("au_op_bronze", (.115, .078, .05), .42, .75, .25, 4)
    n = mat("au_op_warm"); p = n.obj(); x, y, z = n.sep(p); f = n.noise(p, .16, 3, .5); sl = n.m("PINGPONG", n.m("DIVIDE", n.add(x, y), .8), .5); c = n.mix(n.ss(sl, .12, .06), n.mix(f, (.30, .15, .07), (.48, .28, .14)), (.05, .03, .02)); lv = n.m("PINGPONG", n.m("DIVIDE", z, 4.2), .5); n.out(n.bsdf(c, .6, emit=n.mix(.5, c, (1, .55, .24)), estr=n.mul(n.remap(f, .35, .7, .05, .55), n.remap(lv, 0, .5, .5, 1.2))))
    n = mat("au_op_step"); p = n.pos(); g = n.noise(p, 30, 3, .7); a = n.noise(p, .3, 6, .6); st = n.noise(p, 2.2, 5, .7); c = n.mix(g, (.36, .27, .22), (.52, .42, .355)); c = n.hsv(c, .5, 1, n.remap(a, .3, .7, .8, 1.1)); c = n.mix(n.mul(n.ss(st, .6, .72), .35), c, (.15, .12, .1)); n.out(n.bsdf(c, .7))
    simple("au_op_dark", (.03, .026, .023), .7)
    return [bpy.data.materials["au_op_" + k] for k in ("tile", "conc", "granite", "glass", "bronze", "warm", "step", "dark")]

class Shell:
    """half shells of one arch. local frame: s along the hall (mouth at +s), w across, z up from the podium. pedestal (sp, W, 0), apex (sp+lean, 0, H), sphere centre lead metres past the apex"""
    def __init__(s, sp, W, H, lean, lead):
        a = lean; cs = a + lead; lo, hi = -75.0, 5.0
        f = lambda cw: (W-cw)**2 + ((H*H - W*W + 2*W*cw - cs*cs + (a-cs)**2)/(2*H))**2 + cs*cs - RS**2
        for _ in range(60):
            m = (lo+hi)/2
            if f(m) > 0: lo = m
            else: hi = m
        cw = lo; cz = (H*H - W*W + 2*W*cw - cs*cs + (a-cs)**2)/(2*H); s.C = np.array([sp+cs, cw, cz]); s.P = np.array([sp, W, 0.]); s.A = np.array([sp+a, 0, H]); s.W, s.H, s.sp = W, H, sp
        s.p = (s.P - s.C)/RS; x = s.A - s.C; x = x/RS - (x/RS @ s.p)*s.p; s.e1 = x/np.linalg.norm(x); s.e2 = np.cross(s.p, s.e1)
        if (s.e2 @ np.array([1., 0, 0])) > 0: s.e2 = -s.e2                       # positive angles go towards the back
    def ridge_z(s, x): return s.C[2] + np.sqrt(np.maximum(RS**2 - s.C[1]**2 - (x - s.C[0])**2, 0))
    def end(s, th):
        t = np.cos(th)*s.e1[1] + np.sin(th)*s.e2[1]; A, B, D = s.p[1], t, -s.C[1]/RS; k = np.hypot(A, B); b = np.arctan2(B, A); d = np.arccos(np.clip(D/k, -1, 1))
        c = np.stack([(b-d) % (2*np.pi), (b+d) % (2*np.pi)]); return c.min(0)
    def pt(s, th, ph, off=0.0):
        t = np.cos(th)[..., None]*s.e1 + np.sin(th)[..., None]*s.e2; return s.C + (RS + off)[..., None]*(np.cos(ph)[..., None]*s.p + np.sin(ph)[..., None]*t) if not np.isscalar(off) else s.C + (RS+off)*(np.cos(ph)[..., None]*s.p + np.sin(ph)[..., None]*t)
    def back_angle(s, z):                                          # rib that meets the ridge at height z
        th = np.linspace(0, math.radians(100), 800); q = s.pt(th, s.end(th))[:, 2]; k = np.argmax(q < z); return th[k] if k else th[-1]

def half(mb, S, th1, T, nl=30, fr0=.034):
    n = max(3, int(round(th1/RIB))); sub = 4; th = np.linspace(0, n, n*sub+1)*RIB; fr = np.linspace(0, n, n*sub+1); pe = S.end(th); k = np.linspace(0, 1, nl)
    ph = fr0 + (pe[:, None] - fr0)*k[None]; TH = np.repeat(th[:, None], nl, 1); wid = np.sin(ph)*RS*RIB; tri = 1 - np.abs(2*(fr[:, None] % 1) - 1)
    out = S.pt(TH, ph, .0*ph); dpt = .55 + np.minimum(1.35, wid*.55)*tri + .25*(ph*RS/60); dpt[0] += .5; inn = S.pt(TH, ph, -dpt)
    out[:, -1, 1] = np.maximum(out[:, -1, 1], 0); inn[..., 1] = np.maximum(inn[..., 1], .02); uv = np.stack([np.repeat(fr[:, None], nl, 1), ph*RS], -1)
    for sg in (1, -1):
        f = np.array([1, sg, 1.])
        # split per rib so the chevron mapping stays exact at the joints
        for j in range(n):
            a, b = j*sub, j*sub + sub + 1; uu = uv[a:b].copy(); uu[..., 0] = np.clip(uu[..., 0], j + 1e-4, j + 1 - 1e-4); mb.grid(T(out[a:b]*f), TILE, uu.reshape(-1, 2), flip=sg < 0)
        mb.grid(T(inn*f), CONC, np.stack([np.repeat(fr[:, None], nl, 1)*2, ph*RS], -1).reshape(-1, 2), flip=sg > 0, smooth=False)
        for i, fl in ((0, sg > 0), (-1, sg < 0)):                    # mouth edge: concrete face with a tiled lip
            lip = out[i] + (inn[i] - out[i])*.28; mb.grid(T(np.stack([out[i], lip])*f), TILE, np.stack([np.full((2, nl), 1e-3), np.stack([ph[i]*RS]*2)], -1).reshape(-1, 2), flip=fl, smooth=False); mb.grid(T(np.stack([lip, inn[i]])*f), CONC, np.stack([np.zeros((2, nl)), np.stack([ph[i]*RS]*2)], -1).reshape(-1, 2), flip=fl, smooth=False)
        # pedestal
        q = S.P*f; b0, b1 = out[0, 0]*f, out[-1, 0]*f; c0, c1 = inn[0, 0]*f, inn[-1, 0]*f; top = np.array([b0, b1, c1, c0]); m = top.mean(0); bot = np.array([q + (t-m)*np.array([1.9, 1.7, 0]) + [0, 0, -.3] for t in top]); mb.grid(T(np.stack([np.vstack([bot, bot[:1]]), np.vstack([top, top[:1]])])), CONC, np.zeros((10, 2)), smooth=False)
        mb.grid(T(np.stack([np.vstack([bot, bot[:1]]), np.vstack([top, top[:1]])])), CONC, np.zeros((10, 2)), flip=True, smooth=False)
    return th, pe

def side_shell(mb, S1, t1, S2, t2, T, bulge=3.0):
    """tiled louvre shell between two shells that stand back to back"""
    nl, nq = 22, 13; k = np.linspace(0, 1, nl); q = np.linspace(0, 1, nq); e = []
    for S, t, T0 in ((S1, t1, None), (S2, t2, None)): th = np.full(nl, t); ph = .06 + (S.end(th) - .06)*k; e.append(S.pt(th, ph))
    e[1] = e[1]*np.array([1, 1, 1]) if S2.C is not None else e[1]; return e

def glass(mb, S, T, inset=2.4, splay=0.0, zk=9.0, step=2.2, base=0.0, floors=()):
    """bronze-mullioned glass hung from inside the mouth of a shell, standing on the podium; splay pushes the foot outward like the northern foyers"""
    th = np.array([math.radians(1.2)]); pe = S.end(np.full(1, th[0]))[0]; ph = np.linspace(.05, pe, 60); c = S.pt(np.full(60, th[0]), ph, -1.6); w, z, s0 = c[:, 1], c[:, 2], c[:, 0] - inset
    W = np.arange(-math.floor((w.max()-.6)/step)*step, w.max()-.5, step); top = np.interp(np.abs(W), w[::-1], z[::-1]); ss = np.interp(np.abs(W), w[::-1], s0[::-1]); foot = S.sp + 3.0 + splay
    kz = np.minimum(zk, top*.8); ks = foot - splay*.75; X0 = np.stack([ss, W, top], 1); X1 = np.stack([ks + (ss-ks)*.18, W, kz], 1); X2 = np.stack([foot + 0*W + splay*.25*(1-(W/w.max())**2), W*(1+.10*(splay > 0)), 0*W + base], 1)
    ok = top > base + 1.5; X0, X1, X2 = X0[ok], X1[ok], X2[ok]
    for a, b in ((X0, X1), (X1, X2)): mb.grid(T(np.stack([a, b])), GLASS, np.zeros((2*len(a), 2)), smooth=False)
    for i in range(len(X0)):
        a, b, c_ = T(X0[i]), T(X1[i]), T(X2[i]); mb.beam(a, b, .16, .42, BRONZE); mb.beam(b, c_, .16, .42, BRONZE)
    for a, b, m in ((X0, X1, 7), (X1, X2, 3)):
        for k in np.linspace(0, 1, m+1)[1:]:
            L = T(a + (b-a)*k)
            for i in range(len(L)-1): mb.beam(L[i], L[i+1], .09, .12, BRONZE)
    return X2

def hall(mb, org, rot, sc, table):
    """table of shells; builds one hall"""
    c, s_ = math.cos(rot), math.sin(rot)
    def T(p): p = np.asarray(p, float)*sc; return np.stack([org[0] + p[..., 0]*-s_ + p[..., 1]*c, org[1] + p[..., 0]*c + p[..., 1]*s_, PZ + p[..., 2]], -1)
    Tm = lambda p: T(np.asarray(p)*np.array([-1, 1, 1.]) if np.ndim(p) else p)                     # shells that face south
    A = {}
    for nm, (sp, W, H, lean, lead, zb, south) in table.items():
        S = Shell(sp if not south else -sp, W, H, lean, lead); t1 = S.back_angle(zb); A[nm] = (S, half(mb, S, t1, Tm if south else T)[0][-1], south)
    # louvre shell between the backs of the first two
    if "1" in A:
        (S1, t1, _), (S2, t2, _) = A["1"], A["2"]; nl, nq = 24, 17; k = np.linspace(0, 1, nl); q = np.linspace(0, 1, nq)
        e = [S.pt(np.full(nl, t), .05 + (S.end(np.full(nl, t)) - .05)*k) for S, t in ((S1, t1), (S2, t2))]; e[0] = e[0]*np.array([-1, 1, 1.])
        lift = .42*np.sin(np.pi*q)**.8; V = np.zeros((nq, nl, 3)); uv = np.zeros((nq, nl, 2))
        for j in range(nq):
            kk = lift[j] + (1-lift[j])*k; a, b = [np.stack([np.interp(kk, k, x[:, i]) for i in range(3)], 1) for x in e]; V[j] = a + (b-a)*q[j] + np.array([0, 1, .35])*(4*q[j]*(1-q[j])*(1-kk)*3.4)[:, None]; uv[j] = np.stack([np.full(nl, q[j]*5.0), kk*30], 1)
        for sg in (1, -1):
            f = np.array([1, sg, 1.]); mb.grid(T(V*f), TILE, uv.reshape(-1, 2), flip=sg < 0); mb.grid(T((V - [0, .9, .35])*f), CONC, uv.reshape(-1, 2), flip=sg > 0)
            lo = V[:, 0]; mb.grid(T(np.stack([lo, lo - [0, .9, .35]])*f), CONC, np.zeros((2*nq, 2)), smooth=False)
            g0 = lo - [0, 1.1, 0]; g1 = g0*[1, 1, 0]; mb.grid(T(np.stack([g0, g1])*f), GLASS, np.zeros((2*nq, 2)), smooth=False)
            for j in range(nq): mb.beam(T(g0[j]*f), T(g1[j]*f), .16, .5, BRONZE)
    for n1, n2 in (("2", "3"), ("3", "4")):                          # tiled side shells that close the flank between one shell and the next
        if n2 not in A: continue
        (S1, _, _), (S2, t2, _) = A[n1], A[n2]; nl, nq = 20, 15; k = np.linspace(0, 1, nl); q = np.linspace(0, 1, nq); z0 = np.zeros(nl)
        a = S1.pt(z0 + math.radians(1.5), .05 + (S1.end(z0)*.62 - .05)*k, -.9); b = S2.pt(z0 + t2, .05 + (S2.end(z0 + t2)*.97 - .05)*k, -.1); V = np.zeros((nq, nl, 3)); uv = np.zeros((nq, nl, 2)); lift = .34*np.sin(np.pi*q)**.8
        for j in range(nq):
            kk = lift[j] + (1-lift[j])*k; x, y = [np.stack([np.interp(kk, k, w[:, i]) for i in range(3)], 1) for w in (a, b)]; V[j] = x + (y-x)*q[j] + np.array([0, 1, .3])*(4*q[j]*(1-q[j])*(1-kk)*1.6)[:, None]; uv[j] = np.stack([np.full(nl, q[j]*4.0), kk*30], 1)
        for sg in (1, -1):
            f = np.array([1, sg, 1.]); mb.grid(T(V*f), TILE, uv.reshape(-1, 2), flip=sg > 0); mb.grid(T((V - [0, .8, .3])*f), CONC, uv.reshape(-1, 2), flip=sg < 0)
            lo = V[:, 0]; mb.grid(T(np.stack([lo, lo - [0, .8, .3]])*f), CONC, np.zeros((2*nq, 2)), smooth=False); g0 = lo - [0, 1.0, 0]; g1 = g0*[1, 1, 0]; mb.grid(T(np.stack([g0, g1])*f), GLASS, np.zeros((2*nq, 2)), smooth=False)
            for j in range(nq): mb.beam(T(g0[j]*f), T(g1[j]*f), .16, .5, BRONZE)
    for nm, (S, t, south) in A.items():
        last = nm == max(A); glass(mb, S, Tm if south else T, 2.6, 11.0 if last else (5.0 if south else 0.0), 11.0 if last else 8.0)
    # auditorium block and lit foyers inside the glass
    lo, hi = min(-S.sp if so else S.sp for S, _, so in A.values()), max(S.sp for S, _, so in A.values() if not so)
    def bx(s0, s1, w, z0, z1, mi):
        ps = np.array([(s0, -w), (s1, -w), (s1, w), (s0, w)]); V = [[*p, z] for z in (z0, z1) for p in ps]; V = T(np.array(V)); mb.raw(V, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mi)
    if hi - lo > 30: bx(lo + 8, hi - 9, 9.5, 0, 9, WARM); bx(lo+24, hi-34, 7, 9, 15, DARK); bx(hi - 9, hi + 9, 11.5, 4.2, 4.6, WARM); bx(hi - 9, hi + 3, 11.0, 8.4, 8.8, WARM); bx(lo - 4, lo + 8, 12, 4.4, 4.8, WARM)
    return A, T

def podium(mb):
    cx, cy = G.OP_C; W = 57.0; y0, y1 = cy - 76, cy + 79; zq = G.QUAY_Z                                 # steps run south of y0
    def slab(pts, z0, z1, mt, ms):
        p = np.array(pts, float); n = len(p); mb.raw(np.c_[p, np.full(n, z1)], [tuple(range(n))], mt, p)
        for i in range(n):
            a, b = p[i], p[(i+1) % n]; L = np.linalg.norm(b-a); mb.raw([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], [(0, 1, 2, 3)], ms, [(0, z0), (L, z0), (L, z1), (0, z1)])
    # broadwalk round the point, then the podium in two levels, its northern end stepping down with the foyers
    slab([(cx-61, y0-34), (cx+61, y0-34), (cx+60, cy+44), (cx+42, cy+68), (cx+14, cy+77), (cx-14, cy+77), (cx-42, cy+68), (cx-60, cy+44)], -7, zq+.35, STEP, GRAN)
    slab([(cx-W+5, y0), (cx+W-5, y0), (cx+W, y0+22), (cx+W, cy+34), (cx+42, cy+50), (cx+12, cy+56), (cx-12, cy+56), (cx-42, cy+50), (cx-W, cy+34), (cx-W, y0+22)], zq, PZ, STEP, GRAN)
    slab([(cx-W+6, cy+26), (cx+W-6, cy+26), (cx+38, cy+56), (cx+10, cy+63), (cx-10, cy+63), (cx-38, cy+56)], zq, PZ - 4.4, STEP, GRAN)
    # monumental steps, 98 m wide
    n = 58; rise = (PZ - zq - .35)/n; run = .42; ws2 = 47.0
    for i in range(n):
        z = zq + .35 + rise*(i+1); y = y0 - run*(n - i); mb.raw([(cx-ws2, y, z-rise), (cx+ws2, y, z-rise), (cx+ws2, y, z), (cx-ws2, y, z), (cx-ws2, y+run, z), (cx+ws2, y+run, z)], [(0, 1, 2, 3), (3, 2, 5, 4)], STEP, [(0, 0), (94, 0), (94, .16), (0, .16), (0, .6), (94, .6)])
    for sg in (-1, 1):
        x = cx + sg*(ws2 + 1.2); ys = y0 - run*n; mb.raw([(x-1.2, ys, zq), (x+1.2, ys, zq), (x+1.2, y0+.5, zq), (x-1.2, y0+.5, zq), (x-1.2, ys, zq+1.3), (x+1.2, ys, zq+1.3), (x+1.2, y0+.5, PZ+1.1), (x-1.2, y0+.5, PZ+1.1)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], GRAN, [(0, 0), (2.4, 0), (30, 0), (27, 0), (0, 1), (2.4, 1), (30, 9), (27, 9)])
    # parapets and strip windows on the sides, lit from within
    for sg in (-1, 1):
        for z, h in ((5.0, 1.7), (8.7, 1.5)):
            mb.box((cx + sg*(W+.02), cy - 11, z + h/2), (.5, 86, h), DARK)
            for y in np.arange(cy-52, cy+32, 3.05): mb.box((cx + sg*(W+.18), y, z + h/2), (.45, .22, h), GRAN)
            for y in np.arange(cy-51, cy+30, 9.15): mb.box((cx + sg*(W-.02), y + 2, z + h/2), (.62, 2.4, h*.7), WARM)
        mb.box((cx + sg*(W-.25), cy - 10, PZ + .5), (.5, 88, 1.0), GRAN)
    def band(p, q, z, h, nx):                                          # windows, doors and mullions along the northern foyers
        p, q = np.array(p, float), np.array(q, float); L = np.linalg.norm(q-p); d = (q-p)/L; o = np.array([d[1], -d[0]]); o = o if o[1] > 0 else -o; rz = math.atan2(d[1], d[0]); m = (p+q)/2 + o*.05; mb.box((*m, z+h/2), (L-1.6, .3, h), GLASS, rz=0, M=Matrix.Rotation(rz, 3, 'Z').to_4x4()); mb.box((*(m - o*1.4), z+h/2), (L-1.6, .3, h), WARM, M=Matrix.Rotation(rz, 3, 'Z').to_4x4())
        for k in np.linspace(.8, L-.8, nx): mb.box((*(p + d*k + o*.1), z+h/2), (.16, .5, h), BRONZE, M=Matrix.Rotation(rz, 3, 'Z').to_4x4())
        mb.box((*(m + o*.35), z+h+.15), (L-1.0, 1.0, .3), GRAN, M=Matrix.Rotation(rz, 3, 'Z').to_4x4())
    up_, lw_ = [(cx-W, cy+34), (cx-42, cy+50), (cx-12, cy+56), (cx+12, cy+56), (cx+42, cy+50), (cx+W, cy+34)], [(cx-W+6, cy+26), (cx-38, cy+56), (cx-10, cy+63), (cx+10, cy+63), (cx+38, cy+56), (cx+W-6, cy+26)]
    for a, b in zip(up_[:-1], up_[1:]): band(a, b, PZ-3.5, 2.6, 12)
    for a, b in zip(lw_[:-1], lw_[1:]): band(a, b, zq+.6, 3.4, 13)
    for pl, z in ((up_, PZ), (lw_, PZ-4.4), ([(cx-60, cy+44), (cx-42, cy+68), (cx-14, cy+77), (cx+14, cy+77), (cx+42, cy+68), (cx+60, cy+44)], zq+.35)):
        for a, b in zip(pl[:-1], pl[1:]):                              # bronze rails
            a, b = np.array(a), np.array(b); a, b = [q + (np.array([cx, cy]) - q)/np.linalg.norm(np.array([cx, cy]) - q)*.5 for q in (a, b)]; n_ = max(2, int(np.linalg.norm(b-a)/1.8))
            for h in (.55, 1.05): mb.beam((*a, z+h), (*b, z+h), .05, .05, BRONZE)
            for k in range(n_+1): q = a + (b-a)*k/n_; mb.beam((*q, z), (*q, z+1.05), .05, .05, BRONZE)

def build(c):
    M = mats(); mb = MB(); podium(mb); cx, cy = G.OP_C
    #            pedestal  half width  height  lean  lead  back-ridge height  faces south
    big = {"1": (-37.0, 20.5, 37.0, 13.0, 20, 19.0, True), "2": (-12.0, 23.0, 54.6, 17.0, 25, 19.0, False), "3": (11.0, 20.0, 42.0, 17.0, 24, 6.0, False), "4": (33.0, 16.5, 28.5, 16.0, 22, 4.0, False)}
    out = {}
    out["concert"] = hall(mb, (cx-25.5, cy-7), math.radians(3.4), 1.0, big); out["theatre"] = hall(mb, (cx+25.5, cy-5), math.radians(-3.4), .83, big)
    out["bennelong"] = hall(mb, (cx-42, cy-66), math.radians(8), .36, {"1": big["1"], "2": (-12.0, 21.0, 43.0, 15.0, 24, 19.0, False)})
    # hand rails and lamps along the broadwalk
    ob = mb.ob("au_opera", c, M); return ob, out

if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); c = coll("au_opera", bpy.context.scene.collection); ob, _ = build(c); print("OPERA tris", tris(ob.data), "top", max(v.co.z for v in ob.data.vertices))
    ws.save("countries/au/assets/opera.blend")
