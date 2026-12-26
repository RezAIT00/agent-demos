"""KALEIDO real things: boats, lanterns, leaves, water lilies, neon stage. Solid, bevelled, made to be lit by one key light. Piece plane = local XY, +Z = toward the lens."""
import bpy, random, math
import numpy as np
from math import *
from kl_util import *
import kl_mats as KM

# ================================================================ materials
def varnish(name="varnish", a=(.115, .036, .010), b=(.40, .155, .042), ax=1):
    """varnished planks: grain along the piece, dark pores, deep clear coat"""
    m, t, o, I = KM.new(name); c, x, y, z = KM.pos(t); sc = [9., 9., 9.]; sc[ax] = .55; v = t.n("ShaderNodeVectorMath", operation="MULTIPLY", i={0: c, 1: tuple(sc)}).outputs[0]; rn = t.n("ShaderNodeAttribute", attribute_name="KLr").outputs["Fac"]
    v = t.n("ShaderNodeVectorMath", operation="ADD", i={0: v, 1: t.n("ShaderNodeCombineXYZ", i={0: t.math("MULTIPLY", rn, 31.), 1: t.math("MULTIPLY", rn, 17.), 2: 0.}).outputs[0]}).outputs[0]
    g = t.noise(v, .8, 6., .62); p = t.noise(v, 5., 3., .6); col = t.mix(t.ramp(g, .32, .70), (*a, 1), (*b, 1)); col = t.mix(t.ramp(p, .60, .72, 0, .55), col, (*[q*.3 for q in a], 1)); col = t.hsv(col, .5, 1., t.math("ADD", .72, t.math("MULTIPLY", rn, .55)))
    t.set(I["Base Color"], col); I["Roughness"].default_value = .38; I["Coat Weight"].default_value = 1.; I["Coat Roughness"].default_value = .06; t.set(I["Normal"], KM.bump(t, t.math("ADD", g, t.math("MULTIPLY", p, .5)), .012, .5)); return m
def silk(name, col, gold=(.95, .52, .12), k=1., sheen=(.8, (1., .55, .45, 1))):
    """woven silk: fine weave, gold lotus lattice, sheen that turns with the folds"""
    m, t, o, I = KM.new(name); uv = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeUVMap", uv_map="UVMap").outputs[0]}); u, v = uv.outputs[0], uv.outputs[1]; fx, fy = [t.math("DIVIDE", t.math("PINGPONG", t.math("ADD", q, 20.), .30), .30) for q in (u, v)]
    d = t.math("ADD", fx, fy); g = t.math("MAXIMUM", t.ramp(t.math("ABSOLUTE", t.math("SUBTRACT", d, 1.)), .10, .05), t.math("MAXIMUM", t.ramp(d, .30, .25), t.ramp(d, 1.70, 1.75))); w = t.math("MULTIPLY", t.math("SINE", t.math("MULTIPLY", u, 210.)), t.math("SINE", t.math("MULTIPLY", v, 210.)))
    t.set(I["Base Color"], t.mix(g, (*col, 1), (*gold, 1))); t.set(I["Metallic"], t.math("MULTIPLY", g, .85)); t.set(I["Roughness"], t.math("SUBTRACT", .48, t.math("MULTIPLY", g, .22))); I["Sheen Weight"].default_value = sheen[0]; I["Sheen Roughness"].default_value = .35; I["Sheen Tint"].default_value = sheen[1]
    t.set(I["Normal"], KM.bump(t, t.math("ADD", t.math("MULTIPLY", w, .3), g), .012, .6)); t.set(I["Emission Color"], t.mix(g, (*col, 1), (*gold, 1))); I["Emission Strength"].default_value = .05*k; return m
def paper(name, col, k, r=.8):
    """washi over a flame: real paper that takes the key light, glowing low in the middle, fibres, seams"""
    m, t, o, I = KM.new(name); c, x, y, z = KM.pos(t); f = t.noise(c, 7., 5., .7); fib = t.noise(t.n("ShaderNodeVectorMath", operation="MULTIPLY", i={0: c, 1: (30., 30., 5.)}).outputs[0], 1., 3.); lw = t.n("ShaderNodeLayerWeight", i={0: .5}).outputs["Facing"]
    core = t.math("POWER", t.math("SUBTRACT", 1., lw), 1.5); low = t.ramp(z, .85*r, -.55*r, .50, 1.15); seam = t.ramp(t.math("PINGPONG", t.math("ADD", t.math("ARCTAN2", y, x), 7.), pi/8), .035, .012); fl = t.math("MULTIPLY", t.ramp(f, .25, .75, .72, 1.12), t.math("SUBTRACT", 1., t.math("MULTIPLY", seam, .45)))
    hot = t.mix(t.math("MULTIPLY", core, low), (*[q*.6 for q in col], 1), (1., min(1, col[1]*2.3+.04), col[2]*2.+.015, 1)); t.set(I["Base Color"], t.hsv((.90, .05+.9*col[1], .03+.8*col[2], 1), .5, 1., t.ramp(fib, .3, .7, .7, 1.1))); I["Roughness"].default_value = .55
    t.set(I["Emission Color"], hot); t.set(I["Emission Strength"], t.math("MULTIPLY", t.math("MULTIPLY", t.math("ADD", .16, core), low), t.math("MULTIPLY", fl, k))); t.set(I["Normal"], KM.bump(t, t.math("ADD", fib, f), .010, .6)); return m
def leafmat(name, a, b, vein, trans=.35, gloss=.22):
    """leaf / enamel petal: UV x across (-1..1), y along (0..1). Ribs, blush toward the tip, light through the blade"""
    m, t, o, I = KM.new(name); uv = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeUVMap", uv_map="UVMap").outputs[0]}); u, v = uv.outputs[0], uv.outputs[1]; au = t.math("ABSOLUTE", u); c = t.n("ShaderNodeTexCoord").outputs["Object"]
    q = t.math("PINGPONG", t.math("ADD", t.math("SUBTRACT", t.math("MULTIPLY", v, 1.), t.math("MULTIPLY", au, .16)), 5.), .045); rib = t.math("MAXIMUM", t.ramp(q, .010, .003), t.ramp(au, .055, .02)); n = t.noise(c, .9, 5.); fine = t.noise(c, 9., 3.)
    col = t.mix(t.ramp(v, .05, .95), (*a, 1), (*b, 1)); col = t.hsv(col, .5, 1., t.math("ADD", .62, t.math("MULTIPLY", n, .75))); col = t.mix(t.math("MULTIPLY", rib, .7), col, (*vein, 1)); t.set(I["Base Color"], col); I["Roughness"].default_value = gloss+.12; I["Coat Weight"].default_value = .8; I["Coat Roughness"].default_value = gloss*.4
    t.set(I["Normal"], KM.bump(t, t.math("ADD", t.math("MULTIPLY", t.ramp(q, .0, .045), .8), t.math("MULTIPLY", fine, .15)), .06, .55)); b_ = next(n_ for n_ in t.t.nodes if n_.bl_idname == "ShaderNodeBsdfPrincipled"); tr = t.n("ShaderNodeBsdfTranslucent", i={0: t.hsv(col, .5, 1.15, 1.6)}); mx = t.n("ShaderNodeMixShader", i={0: trans}); t.t.links.new(b_.outputs[0], mx.inputs[1]); t.t.links.new(tr.outputs[0], mx.inputs[2]); t.t.links.new(mx.outputs[0], o.inputs[0]); return m
def pond(name, open_name="open"):
    """night water seen from above: nearly black, mirrors the lanterns, rings of ripples, a little blue light in the depth. Opens like an iris"""
    m = bpy.data.materials.new("KL_"+name); t = NT(m); o = t.n("ShaderNodeOutputMaterial"); c, x, y, z = KM.pos(t); r = t.math("SQRT", t.math("ADD", t.math("MULTIPLY", x, x), t.math("MULTIPLY", y, y))); ph = t.n("ShaderNodeValue"); ph.name = "swell"
    q = t.math("SUBTRACT", r, 13.2); bx = t.math("DIVIDE", x, 1.); dr = t.math("SQRT", t.math("ADD", t.math("MULTIPLY", bx, bx), t.math("POWER", t.math("MULTIPLY", q, .42), 2.)))      # ellipse round the boat
    wv = t.math("MULTIPLY", t.math("SINE", t.math("SUBTRACT", t.math("MULTIPLY", dr, 4.6), ph.outputs[0])), t.ramp(dr, 9., 2., .12, 1.)); wv = t.math("ADD", wv, t.math("MULTIPLY", t.math("SINE", t.math("SUBTRACT", t.math("MULTIPLY", r, 3.1), ph.outputs[0])), .35)); h = t.math("ADD", wv, t.math("MULTIPLY", t.noise(c, .7, 3.), 1.3)); nr = KM.bump(t, h, .05, .55)
    wc, w_t = KM.water_light(t, c, .22, (.0, .002, .014), (.0, .010, .050), (.02, .16, .42)); b = t.n("ShaderNodeBsdfPrincipled", i={"Base Color": (.001, .003, .010, 1), "Roughness": .02, "IOR": 1.33, "Normal": nr, "Emission Color": wc, "Emission Strength": .85}); g = t.n("ShaderNodeBsdfGlossy", i={0: (.70, .82, 1., 1), "Roughness": .015, "Normal": nr}); a = t.n("ShaderNodeMixShader", i={0: .34}); t.t.links.new(b.outputs[0], a.inputs[1]); t.t.links.new(g.outputs[0], a.inputs[2])
    op = t.n("ShaderNodeValue"); op.name = open_name; mx = t.n("ShaderNodeMixShader", i={0: t.math("GREATER_THAN", r, op.outputs[0])}); tr = t.n("ShaderNodeBsdfTransparent"); t.t.links.new(tr.outputs[0], mx.inputs[1]); t.t.links.new(a.outputs[0], mx.inputs[2]); t.t.links.new(mx.outputs[0], o.inputs[0]); m.cycles.emission_sampling = "NONE"; return m, w_t

# ================================================================ meshes
def set_uv(me, UV):      # per vertex uv -> loops
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", li); me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(UV, np.float32)[li].ravel())
def lantern(name, mats, r=.8, ribs=9):
    """paper lantern: the paper bellies out between real bamboo hoops. mats: 0 paper, 1 gold, 2 bamboo, 3 tassel"""
    b = B(); env = lambda a: max(.30*r, r*sin(a)**.80); zz = lambda a: -cos(a)*r*.90; pr = []; a0, a1 = .22, pi-.22; N = ribs*8
    for i in range(N+1): a = a0+(a1-a0)*i/N; u = (i/8) % 1; pr.append((env(a)*(1-.085*(1-sin(pi*u)**.7)), zz(a)))
    b.lathe(pr, 32, 0)
    for i in range(ribs+1): a = a0+(a1-a0)*i/ribs; q = env(a)*.925; b.tube([(q*cos(t), q*sin(t), zz(a)) for t in np.linspace(0, 2*pi, 29)[:-1]], .020*r, 5, 2, closed=True)
    for s in (-1, 1): z = s*.885*r; b.lathe([(.001, z), (.33*r, z-s*.02*r), (.36*r, z+s*.03*r), (.36*r, z+s*.10*r), (.30*r, z+s*.14*r), (.10*r, z+s*.15*r), (.001, z+s*.15*r)][::s], 24, 1)
    b.tube([(.13*r*cos(t), 0, 1.05*r+.13*r*sin(t)) for t in np.linspace(0, pi, 9)], .022*r, 6, 1); b.lathe([(.05*r, -1.05*r), (.075*r, -1.12*r), (.05*r, -1.2*r), (.10*r, -1.3*r), (.13*r, -1.75*r), (.001, -1.74*r)], 12, 3); return b.mesh(name, mats, True)
def boat(name, mats, L=15., W=3.9):
    """lantern boat seen from above, bow at +Y. mats: 0 lacquer, 1 varnished wood, 2 gold, 3 silk, 4 rope, 5 dark inside"""
    b = B(); KR = []; rn = random.Random(4); ns = 64; wid = lambda t: W/2*(sin(pi*min(1, max(0, t*.94+.03)))**.72); keel = lambda t: -1.25*sin(pi*t)**.6+.1; sheer = lambda t: .45+2.6*abs(2*t-1)**3.2
    def add(V, F, m, k): n0 = b.n; b.add(V, F, m); KR.append(np.full(b.n-n0, k))
    def pc(m, k, f): q = B(); f(q); add(np.concatenate(q.V), q.F, m, k)
    # clinker hull: 5 strakes a side, every strake a solid board that laps over the one below
    ST = 5; prof = lambda t, a, s, o: (s*(wid(t)+o)*sin(a)**.62, (t-.5)*L, sheer(t)-(sheer(t)-keel(t))*cos(a)**.9 if a < pi/2 else sheer(t))
    for s in (-1, 1):
        for q in range(ST):
            aa, bb = pi/2*q/ST+.04, pi/2*(q+1)/ST+(.03 if q < ST-1 else 0); V = []
            for i in range(ns+1):
                t = i/ns
                for a, o in ((aa, .02), (bb, .09), (bb, -.03), (aa, -.09)): V.append(prof(t, min(a, pi/2), s, o))
            F = [(i*4+j, i*4+(j+1) % 4, (i+1)*4+(j+1) % 4, (i+1)*4+j)[::s] for i in range(ns) for j in range(4)]+[(0, 1, 2, 3), tuple(ns*4+j for j in (3, 2, 1, 0))]; add(V, F, 0 if q > 1 else 1, rn.random())
        pc(1, rn.random(), lambda c: c.tube([(s*(wid(t)-.02), (t-.5)*L, sheer(t)+.05) for t in np.linspace(.004, .996, 65)], .135, 8, 0)); pc(2, .5, lambda c: c.tube([(s*(wid(t)+.12), (t-.5)*L, sheer(t)-.10) for t in np.linspace(.01, .99, 65)], .05, 6, 0))
    for i in range(17):      # ribs
        t = .10+.80*i/16; w = wid(t)-.10; pc(1, rn.random(), lambda c: c.tube([(-w*cos(a), (t-.5)*L, sheer(t)-.12-(sheer(t)-keel(t)-.18)*sin(a)**.8) for a in np.linspace(.05, pi-.05, 15)], .06, 6, 0))
    for i in range(7):       # floor boards run the length, with gaps
        x = (i-3)*.40; pts = [t for t in np.linspace(.10, .90, 33) if wid(t)*.80 > abs(x)+.18]; t0, t1 = pts[0], pts[-1]; pc(1, rn.random(), lambda c: [c.box(x-.17, x+.17, (ta-.5)*L, (tb-.5)*L-.02, -.42, -.34, 0) for ta, tb in ((t0, .5*(t0+t1)), (.5*(t0+t1), t1))])
    for t in (.17, .27, .73, .83): w = wid(t)-.05; k = rn.random(); pc(1, k, lambda c: c.box(-w, w, (t-.5)*L-.26, (t-.5)*L+.26, .16, .27, 0))
    for s in (-1, 1): y = s*L/2; t = 0 if s < 0 else 1; z = sheer(t); pc(2, .5, lambda c: c.tube([(0, y-s*.8, z-1.2), (0, y-s*.05, z-.3), (0, y+s*.30, z+.55), (0, y+s*.12, z+1.25), (0, y-s*.35, z+1.45), (0, y-s*.62, z+1.12), (0, y-s*.42, z+.86)], [.16, .20, .19, .16, .13, .09, .05], 12, 0))
    # canopy: folded silk over hoops, thick hem, gold ridge
    R = W*.40; ya, yb = -2.7, 1.9; nu, nv = 41, 28; V, UV = [], []
    for th in (0, 1):
        for i in range(nu+1):
            y = lerp(ya, yb, i/nu); sag = .055*(1-abs(cos(pi*4*i/nu)))
            for j in range(nv+1): a = pi*j/nv; rr = (R-.05*th)*(1-sag)*(1+.012*sin(a*22+i*.3)); V.append((-rr*cos(a), y, .34+rr*1.02*sin(a))); UV.append((a*R, y))
    m = nv+1; N = (nu+1)*m; F = [(i*m+j, i*m+j+1, (i+1)*m+j+1, (i+1)*m+j)[::-1] for i in range(nu) for j in range(nv)]+[(N+i*m+j, N+i*m+j+1, N+(i+1)*m+j+1, N+(i+1)*m+j) for i in range(nu) for j in range(nv)]; n_uv0 = b.n; add(V, F, 3, .5)
    for k in range(5): y = lerp(ya, yb, k/4); pc(2 if k in (0, 4) else 1, .5, lambda c: c.tube([(-(R+.03)*cos(a), y, .34+(R+.03)*1.02*sin(a)) for a in np.linspace(0, pi, 25)], .075 if k in (0, 4) else .045, 8, 0))
    pc(2, .5, lambda c: c.tube([(0, ya-.35, .36+R*1.02), (0, yb+.35, .36+R*1.02)], .07, 8, 0))
    for s in (-1, 1): pc(1, rn.random(), lambda c: (c.tube([(s*.95, -6.0, .55), (s*1.25, 3.4, .62)], .055, 7, 0), c.box(s*1.20-.17, s*1.20+.17, 2.9, 4.4, .55, .63, 0)))      # oars
    pc(4, .5, lambda c: c.tube([((.18+.09*q/6.28)*cos(q)+.1, -5.9+(.18+.09*q/6.28)*sin(q), .32+.02*sin(q*3)) for q in np.linspace(0, 6.28*3.4, 80)], .042, 6, 0))
    me = b.mesh(name, mats, False); A = np.zeros((b.n, 2)); A[n_uv0:n_uv0+len(UV)] = UV; set_uv(me, A); me.attributes.new("KLr", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(KR).astype(np.float32)); me.set_sharp_from_angle(angle=radians(38)); return me
def leaf(name, mats, L=10., W=3.6, cup=.10, lift=.12, th=.10, rim=.09, tip=.62, nu=12, nv=26, wave=0.):
    """solid leaf / petal from y = 0 to y = L with a gold wire rim. mats: 0 blade, 1 gold"""
    b = B(); f = lambda v: W/2*(sin(pi*min(1, v**tip))**.80 if v < 1 else 0)+.02; zf = lambda u, v: L*(lift*v*v)+cup*W*u*u*(1.1-.6*v)+wave*sin(v*17+u*2)*abs(u)*.12; V, UV = [], []
    for s in (1, -1):
        for j in range(nv+1):
            for i in range(nu+1): v = j/nv; u = 2*i/nu-1; V.append((u*f(v), v*L, zf(u, v)+s*th/2)); UV.append((u, v))
    m = nu+1; N = (nv+1)*m; F = [(j*m+i, j*m+i+1, (j+1)*m+i+1, (j+1)*m+i) for j in range(nv) for i in range(nu)]+[(N+j*m+i, N+(j+1)*m+i, N+(j+1)*m+i+1, N+j*m+i+1) for j in range(nv) for i in range(nu)]; b.add(V, F, 0)
    if rim: P = [(f(j/nv), j/nv*L, zf(1, j/nv)) for j in range(nv+1)]; P = P+[(-x, y, z) for x, y, z in P[::-1][1:]]; b.tube(P, rim, 7, 1); b.tube([(0, v*L, zf(0, v)+th*.5) for v in np.linspace(.0, .97, 24)], np.linspace(rim*.9, rim*.35, 24), 6, 1)
    me = b.mesh(name, mats, True); A = np.zeros((b.n, 2)); A[:len(UV)] = UV; set_uv(me, A); return me
def pad(name, mats, R=2., seed=0):
    """lily pad: notch, turned-up wine-red rim, radial ribs. mats: 0 leaf, 1 rim"""
    rn = random.Random(seed); b = B(); n, k = 56, 10; g = .20; V, UV = [], []; p = rn.uniform(0, 6)
    for s in (1, 0):
        for j in range(k+1):
            r = j/k
            for i in range(n+1): a = g+(2*pi-2*g)*i/n; rr = R*r*(1+.025*sin(5*a+p)*r); V.append((rr*cos(a), rr*sin(a), .10*R*max(0, r-.86)**1.3*5+.012*R*abs(sin(a*9))*r-(0 if s else .07))); UV.append(((abs(((a*9/pi) % 1)-.5))*2, r))
    m = n+1; N = (k+1)*m; b.add(V, [(j*m+i, (j+1)*m+i, (j+1)*m+i+1, j*m+i+1) for j in range(k) for i in range(n)]+[(N+j*m+i, N+j*m+i+1, N+(j+1)*m+i+1, N+(j+1)*m+i) for j in range(k) for i in range(n)], 0); b.tube(V[k*m:(k+1)*m], .035*R, 6, 1); me = b.mesh(name, mats, True); A = np.zeros((b.n, 2)); A[:len(UV)] = UV; set_uv(me, A); return me
def lotus(name, mats, R=2., rows=(9, 9, 7, 5), seed=0):
    """water lily in full bloom, pointed cupped petals, a glowing heart. mats: 0 petal, 1 gold stamens, 2 glow"""
    rn = random.Random(seed); b = B(); UV = []
    for q, n in enumerate(rows):
        L = R*(1.02-.15*q); w = L*.40; op = .30+.34*q
        for i in range(n):
            M = Mrot("z", 2*pi*(i+.5*(q % 2))/n+rn.uniform(-.04, .04))@Mrot("x", op+rn.uniform(-.05, .05), (0, .07*R, .02*R+.03*R*q)); V = []
            for s in (1, -1):
                for j in range(13):
                    v = j/12; ww = w/2*(sin(pi*min(1, v**.72*.985+.015))**.9)
                    for k in range(9): u = k/4-1; V.append((u*ww, v*L, L*(.16*u*u*sin(pi*v)+.20*v*v)+s*.012*R)); UV.append((u, v))
            b.add(V, [(j*9+k, j*9+k+1, (j+1)*9+k+1, (j+1)*9+k) for j in range(12) for k in range(8)]+[(117+j*9+k, 117+(j+1)*9+k, 117+(j+1)*9+k+1, 117+j*9+k+1) for j in range(12) for k in range(8)], 0, M)
    n1 = b.n
    for i in range(38): a = 2*pi*i/38; t = rn.uniform(.25, .75); l = R*rn.uniform(.22, .34); p = np.array((cos(a)*sin(t), sin(a)*sin(t), cos(t)))*l; b.tube([(0, 0, .05*R), p*.6+(0, 0, .04*R), p+(0, 0, .02*R)], [.016*R, .013*R, .020*R], 5, 1)
    b.lathe([(.001, .20*R), (.10*R, .17*R), (.13*R, .08*R), (.10*R, .02*R)][::-1], 16, 2); me = b.mesh(name, mats, True); A = np.zeros((b.n, 2)); A[:len(UV)] = UV; set_uv(me, A); return me
def arches(name, mats, sets, rad=.10, z=0.):
    """interlaced gothic arches as real gold wire over the wedge. sets: (n around, r0, r1, half step offset)"""
    b = B()
    for n, r0, r1, off in sets:
        st = 180/n
        for k in range(-n, n):
            c = (2*k+off)*st
            if abs(c) > 30+st: continue
            P = [(a, r0+(r1-r0)*max(0, 1-abs((a-c)/st)**1.7)**.75) for a in np.linspace(c-st, c+st, 41) if abs(a) <= 31]
            if len(P) > 2: b.tube([(r*sin(radians(a)), -r*cos(radians(a)), z) for a, r in P], rad, 8, 0)
    return b.mesh(name, mats, True)
def stage(name, mats, r0=7., r1=30., steps=7, n=12, z0=-9., z1=0.):
    """stepped dodecagon theatre around the neon: dark lacquer steps with brass nosings and fluted risers. mats: 0 lacquer, 1 brass, 2 fluting"""
    b = B(); A = [radians(-30+360/n*k/4) for k in range(9)]; pol = lambda r, a: (r*sin(a), -r*cos(a))
    def rad(r, a): h = pi/n; q = (a+h*0) % (2*h); q = q-h; return r*cos(h)/cos(q)       # polygon with corners at 0, 30 deg
    for k in range(steps):
        ra, rb = r0+(r1-r0)*k/steps, r0+(r1-r0)*(k+1)/steps; z = lerp(z0, z1, k/(steps-1)); zl = z-(z1-z0)/(steps-1) if k else z-3; AA = [radians(q) for q in np.linspace(-31, 31, 63)]; P = [pol(rad(ra, a), a) for a in AA]; Q = [pol(rad(rb, a)+.02, a) for a in AA]; m = len(AA)
        b.add([(*p, z) for p in P]+[(*p, z) for p in Q], [(i, i+1, m+i+1, m+i)[::-1] for i in range(m-1)], 0); b.add([(*p, zl) for p in P]+[(*p, z) for p in P], [(i, i+1, m+i+1, m+i)[::-1] for i in range(m-1)], 2); b.tube([(*p, z+.02) for p in P], .11, 8, 1); b.tube([(*pol(rad(ra+.55, a), a), z+.03) for a in AA], .045, 6, 1)
        for a in np.linspace(-30, 30, 13): x, y = pol(rad((ra+rb)/2+.2, radians(a)), radians(a)); b.lathe([(.16, z), (.16, z+.05), (.10, z+.11), (.001, z+.13)], 10, 1, Mrot("z", 0, (x, y, 0)))
    return b.mesh(name, mats)
def neon(name, mats):
    """neon star for one 60 deg wedge, stepping back with the stage: tubes on brass stand-offs with black caps. mats: 0 magenta, 1 cyan, 2 amber, 3 black cap, 4 brass"""
    b = B(); zr = lambda r: lerp(-5.6, 2.4, min(1, max(0, (r-6)/23))); pol = lambda r, a, dz=0.: np.array((r*sin(radians(a)), -r*cos(radians(a)), zr(r)+dz)); T = .30
    def run(P, w, m, post=True):
        Q = [];
        for p, q in zip(P, P[1:]): Q += [p+(q-p)*t for t in np.linspace(0, 1, 7)[:-1]]
        Q.append(P[-1]); b.tube(Q, w, 12, m)
        if post:
            for p, q in zip(P, P[1:]):
                for t in (.25, .75): c = p+(q-p)*t; r = hypot(c[0], c[1]); b.lathe([(.10, -2.3), (.10, -.1), (.17, -.1), (.17, .02)], 8, 4, Mrot("z", 0, c)); d = (q-p)/np.linalg.norm(q-p); b.tube([c-d*.22, c+d*.22], w*1.22, 12, 3)
    run([pol(5.6, a) for a in (-30, 0, 30)], T, 1, False); run([pol(6.8, a, .3) for a in (-30, 0, 30)], T*.7, 0, False)
    run([pol(9.2, -30), pol(15.6, 0), pol(9.2, 30)], T*1.25, 0); run([pol(9.8, -30, .8), pol(13.2, 0, .8), pol(9.8, 30, .8)], T*.7, 2, False)
    run([pol(20.5, -30), pol(13.8, 0, -.9), pol(20.5, 30)], T*1.25, 1); run([pol(22.5, -30, .4), pol(17.8, 0, -.2), pol(22.5, 30, .4)], T*.75, 1, False)
    run([pol(r, a, .6) for r, a in ((25, -30), (22, -20), (25.5, -10), (22, 0), (25.5, 10), (22, 20), (25, 30))], T, 2)
    b.tube([pol(29, a) for a in np.linspace(-30, 30, 25)], T*1.2, 10, 0); b.tube([pol(30.4, a) for a in np.linspace(-30, 30, 25)], T*.7, 10, 1)
    for s in (-1, 1): c = pol(18., s*15.5, .9); b.tube([c+np.array((1.5*cos(t), 1.5*sin(t), 0)) for t in np.linspace(0, 2*pi, 40, endpoint=False)], T*.85, 12, 0, closed=True); b.tube([c+np.array((.85*cos(t), .85*sin(t), .15)) for t in np.linspace(0, 2*pi, 32, endpoint=False)], T*.5, 10, 2, closed=True); b.lathe([(.2, -2.6), (.2, .1), (.42, .1), (.36, .3), (.001, .36)], 14, 4, Mrot("z", 0, c))
    return b.mesh(name, mats, True)
