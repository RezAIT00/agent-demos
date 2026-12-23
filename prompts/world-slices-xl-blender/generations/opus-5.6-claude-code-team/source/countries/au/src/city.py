"""Sydney city: towers of different ages, Sydney Tower, sandstone blocks of The Rocks, Circular Quay wharves and viaduct"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
from base import load_geo
G = load_geo("au"); GL_A, GL_B, GL_C, STONE, CONC, BRICK, METAL, DARK, WHITE, GOLD, WARM, ROOF, AWN, WOOD = range(14)
EXTRA = ["glassD", "glassE", "glassF", "glassG", "bronze", "sand", "terra", "cream", "gravel", "lawn", "leaf", "solar", "pool", "blackm", "litA"]; GL_D, GL_E, GL_F, GL_G, BRONZE, SAND, TERRA, CREAM, GRAVEL, LAWN, LEAF, SOLAR, POOL, BLACKM, GL_H = range(14, 29)
def window_mat(name, tint, refl, warm, lit, blind=.3, fh=3.9, bay=1.5):
    """one pane per cell; behind it a shallow fake room: ceiling lights, back wall, blinds; UV metres (u along the wall, v height)"""
    n = mat(name); u, v, _ = n.sep(n.uv()); rd = n.rnd(); cu, cv = n.m("FLOOR", n.m("DIVIDE", u, bay)), n.m("FLOOR", n.m("DIVIDE", v, fh)); fu, fv = n.m("FRACT", n.m("DIVIDE", u, bay)), n.m("FRACT", n.m("DIVIDE", v, fh))
    def wn(a, b, c): w = n.new("ShaderNodeTexWhiteNoise"); n.set(w.inputs[0], n.comb(a, b, c)); return w.outputs[0]
    ro = n.m("FLOOR", n.m("DIVIDE", cu, 4)); r1, r2, r3 = wn(ro, cv, 1), wn(cu, cv, 2), wn(0, cv, 3); on = n.m("LESS_THAN", r1, lit); on = n.m("MAXIMUM", on, n.m("LESS_THAN", r3, lit*.35)); bl = n.mul(n.m("LESS_THAN", r2, blind), n.m("GREATER_THAN", fv, n.remap(r2, 0, blind, .25, .8)))
    furn = n.noise(n.comb(n.mul(u, 1.1), n.mul(v, .9), r1), 1.0, 3, .6); ceil = n.ss(fv, .62, .86); room = n.mul(n.add(.25, n.mul(ceil, 1.6)), n.remap(furn, .35, .65, .45, 1.15)); em = n.mul(n.mul(on, room), n.remap(r1, 0, lit, .5, 1.2)); col = n.mix(1, n.ramp(wn(ro, cv, 5), [(0, (1, .55, .25)), (.34, (1, .72, .44)), (.62, (1, .86, .66)), (.84, (.92, .95, 1)), (.94, (.62, .80, 1))], "CONSTANT"), n.comb(1, 1, 1), "MULTIPLY"); em = n.mul(em, n.remap(wn(cu, cv, 7), 0, 1, .15, 1.0)); inside = n.mix(bl, n.mix(n.ss(fv, .0, .5), (.02, .018, .016), (.05, .046, .042)), (.42, .39, .33))
    em = n.mul(em, n.sub(1, n.mul(bl, .6))); wob = n.bump(n.add(n.noise(n.pos(), .35, 2), n.mul(n.sub(r2, .5), .25)), .012); fr = n.new("ShaderNodeFresnel"); fr.inputs[0].default_value = 1.5; n.set(fr.inputs["Normal"], wob)
    body = n.bsdf(n.mix(1, inside, tint, "MULTIPLY"), .7, emit=n.mix(1, col, tint, "MULTIPLY"), estr=em, spec=0); return n.out(n.mixs(n.m("MINIMUM", n.add(n.mul(fr.outputs[0], 1.0), refl), .95), body, n.shader("BsdfGlossy", Color=(.95, .97, 1), Roughness=.02, Normal=wob)))
def mats():
    window_mat("au_ct_glassA", (.55, .75, .80), .30, (1, .74, .45), .22); window_mat("au_ct_glassB", (.70, .62, .50), .16, (1, .70, .40), .27, .45, 3.6, 1.8); window_mat("au_ct_glassC", (.9, .9, .88), .06, (1, .66, .34), .24, .5, 3.7, 2.2)
    def stone(name, a, b, bw, rh, mort=.018, rough=.88):
        n = mat(name); u, v, _ = n.sep(n.uv()); p = n.pos(); br = n.new("ShaderNodeTexBrick"); n.set(br.inputs["Vector"], n.comb(u, v, 0))
        for k, q in (("Scale", 1.0), ("Mortar Size", mort), ("Brick Width", bw), ("Row Height", rh), ("Color1", (.82, .82, .82, 1)), ("Color2", (1.08, 1.08, 1.08, 1)), ("Mortar", (.45, .45, .45, 1))): br.inputs[k].default_value = q
        c = n.mix(1, n.mix(n.noise(p, .6, 6, .6), a, b), br.outputs[0], "MULTIPLY"); st = n.ss(n.noise(n.scale(p, (.7, .7, .08)), 1, 5, .62), .5, .78); c = n.mix(n.mul(st, .45), c, tuple(q*.25 for q in a)); n.out(n.bsdf(c, rough, normal=n.bump(n.sub(n.mul(n.noise(p, 6, 4, .7), .4), br.outputs[1]), .02)))
    stone("au_ct_stone", (.46, .33, .19), (.62, .47, .29), 1.1, .45); stone("au_ct_conc", (.36, .345, .32), (.50, .48, .45), 3.0, 3.7, .012); stone("au_ct_brick", (.22, .085, .05), (.34, .14, .08), .24, .086, .008)
    simple("au_ct_metal", (.42, .44, .45), .35, .8, .12, .4); simple("au_ct_dark", (.03, .032, .035), .5); simple("au_ct_white", (.72, .71, .68), .5, 0, .12, .3); simple("au_ct_gold", (.46, .31, .12), .48, .55, .2, .5)
    n = mat("au_ct_warm"); n.out(n.shader("Emission", Color=(1, .70, .38), Strength=4.0)); simple("au_ct_roof", (.20, .19, .18), .9, 0, .3, .5)
    n = mat("au_ct_awn"); u, v, _ = n.sep(n.uv()); n.out(n.bsdf(n.mix(n.m("GREATER_THAN", n.m("PINGPONG", u, .3), .15), (.03, .16, .13), (.74, .70, .60)), .8)); simple("au_ct_wood", (.20, .13, .08), .75, 0, .3, 2)
    # more families: bronze, green, near black and gold mirror glass, dark bronze frames, pale Hawkesbury sandstone, terracotta, cream render; roofs with gravel, lawn, shrubs, solar cells, water
    window_mat("au_ct_glassD", (.62, .36, .17), .26, (1, .66, .34), .30); window_mat("au_ct_glassE", (.30, .62, .50), .32, (1, .78, .50), .24); window_mat("au_ct_glassF", (.16, .17, .20), .20, (1, .72, .42), .34); window_mat("au_ct_glassG", (.82, .58, .26), .46, (1, .70, .38), .14); window_mat("au_ct_litA", (.92, .82, .66), .12, (1, .72, .40), .52, .4, 3.6, 1.8)
    simple("au_ct_bronze", (.115, .066, .036), .38, .75, .25, .5); stone("au_ct_sand", (.52, .41, .26), (.72, .58, .39), 1.4, .55, .014); stone("au_ct_terra", (.34, .125, .065), (.50, .21, .11), 1.2, .30, .012); stone("au_ct_cream", (.56, .51, .42), (.70, .65, .55), 3.6, 3.6, .008)
    n = mat("au_ct_gravel"); p = n.pos(); v = n.vor(p, 5, out="Color"); c = n.mix(n.sep(v)[0], (.20, .185, .165), (.42, .39, .34)); c = n.mix(n.mul(n.ss(n.noise(p, .30, 5, .7), .50, .66), .7), c, (.085, .078, .070)); n.out(n.bsdf(c, .93))
    n = mat("au_ct_lawn"); p = n.pos(); c = n.mix(n.noise(p, .8, 6, .7), (.035, .070, .016), (.135, .175, .045)); n.out(n.bsdf(n.mix(n.ss(n.noise(p, .25, 4), .55, .7), c, (.20, .165, .07)), .95, normal=n.bump(n.noise(p, 9, 4), .05)))
    n = mat("au_ct_leaf"); p = n.pos(); c = n.mix(n.noise(p, 2.2, 6, .75), (.012, .030, .008), (.085, .135, .030)); n.out(n.bsdf(c, .75, normal=n.bump(n.noise(p, 5, 5, .75), .16)))
    n = mat("au_ct_solar"); u, v, _ = n.sep(n.uv()); gr = n.m("MAXIMUM", n.m("LESS_THAN", n.m("FRACT", u), .06), n.m("LESS_THAN", n.m("FRACT", n.mul(v, .5)), .05)); n.out(n.bsdf(n.mix(gr, (.008, .014, .040), (.35, .36, .38)), .16, spec=.6)); simple("au_ct_pool", (.05, .42, .50), .06, 0, .15, .8); simple("au_ct_blackm", (.030, .030, .033), .45, .5, .2, .6)
    return [bpy.data.materials["au_ct_"+k] for k in ("glassA", "glassB", "glassC", "stone", "conc", "brick", "metal", "dark", "white", "gold", "warm", "roof", "awn", "wood", *EXTRA)]

def bush(mb, W, u, v, z, r, g):
    """clipped shrub or small tree in a tub"""
    t = g.uniform(0, 6.28, 9); P0 = np.array([(0, 0, 0)] + [(math.cos(a)*r*g.uniform(.75, 1.15), math.sin(a)*r*g.uniform(.75, 1.15), r*g.uniform(.35, .8)) for a in np.linspace(0, 6.28, 9)[:-1]] + [(math.cos(a)*r*g.uniform(.4, .7), math.sin(a)*r*g.uniform(.4, .7), r*g.uniform(1.1, 1.5)) for a in np.linspace(.4, 6.68, 9)[:-1]] + [(0, 0, r*1.7)]); F = []
    for i in range(8): a, b = 1+i, 1+(i+1) % 8; c, e = 9+i, 9+(i+1) % 8; F += [(0, b, a), (a, b, e, c), (c, e, 17)]
    mb.raw(W(P0 + [u, v, z]), F, LEAF)
def roof(mb, W, bx, a, b, z, h, style, g, fr):
    """what stands on a roof: lift house, cooling towers with fans, ducts, solar rows, a garden with pergola or a pool deck, window-cleaning crane"""
    lx, ly = g.uniform(-.18, .18)*a, g.uniform(-.18, .18)*b; sx, sy, sz = a*g.uniform(.26, .40), b*g.uniform(.24, .38), g.uniform(3.2, 5.5); bx(lx, ly, z+sz/2, sx, sy, sz, fr); bx(lx, ly, z+sz+.1, sx+.5, sy+.5, .22, METAL); [bx(lx + q*sx*.5, ly, z+sz*.45, .08, sy*.7, sz*.5, DARK) for q in (-1.01, 1.01)]
    kind = int(g.integers(3)) if style != "glass" or h < 100 else int(g.integers(2)); sg = 1 if lx < 0 else -1
    for i in range(int(g.integers(2, 5))):                                                                  # cooling towers
        u, v = sg*a*.36, -b*.34 + i*3.1
        if v > b*.36: break
        bx(u, v, z+1.3, 2.4, 2.6, 2.2, METAL); F = [(math.cos(q)*.95, math.sin(q)*.95, 0) for q in np.linspace(0, 6.28, 13)[:-1]]; mb.raw(W(np.array(F) + [u, v, z+2.45]), [tuple(range(12))], DARK); mb.raw(W(np.concatenate([np.array(F) + [u, v, z+2.4], np.array(F)*1.08 + [u, v, z+2.9]])), [(i_, (i_+1) % 12, 12+(i_+1) % 12, 12+i_) for i_ in range(12)], METAL)
    mb.tube(W(np.array([(lx, ly, z+1.0), (sg*a*.30, ly, z+1.0), (sg*a*.30, -b*.30, z+1.0)])), .35, 6, METAL); [bx(g.uniform(-.42, .42)*a, g.uniform(-.42, .42)*b, z+.45, g.uniform(.6, 1.6), g.uniform(.6, 1.6), .9, [METAL, CONC, DARK][int(g.integers(3))]) for _ in range(6)]
    if kind == 0:                                                                                           # solar rows
        for v in np.arange(-b*.40, b*.40, 2.1):
            u0, u1 = sorted((-sg*a*.44, -sg*a*.10)); q = np.array([(u0, v, z+.35), (u1, v, z+.35), (u1, v+1.5, z+1.15), (u0, v+1.5, z+1.15)])
            if abs(v - ly) < sy/2 + 1.7: continue
            mb.raw(W(q), [(0, 1, 2, 3), (3, 2, 1, 0)], SOLAR, [(0, 0), (u1-u0, 0), (u1-u0, 1.6), (0, 1.6)])
    elif kind == 1:                                                                                         # garden
        bx(-sg*a*.27, 0, z+.16, a*.40, b*.80, .30, LAWN); bx(-sg*a*.27, 0, z+.33, 1.3, b*.78, .04, SAND)
        for _ in range(int(14 + a*b*.02)): bush(mb, W, -sg*a*.27 + g.uniform(-.19, .19)*a, g.uniform(-.38, .38)*b, z+.3, g.uniform(.4, 1.25), g)
        for q in np.linspace(-1.6, 1.6, 7): bx(-sg*a*.27 + q, -b*.22, z+2.9, .12, 4.4, .18, WOOD)
        [bx(-sg*a*.27 + p_, -b*.22 + q_, z+1.5, .16, .16, 2.8, WOOD) for p_ in (-1.7, 1.7) for q_ in (-2, 2)]
    else:                                                                                                   # pool deck
        bx(-sg*a*.26, 0, z+.25, a*.38, b*.76, .5, WOOD); bx(-sg*a*.26, 0, z+.53, a*.18, b*.56, .08, POOL); [bx(-sg*a*.26 + s_*a*.14, v, z+.75, .7, 1.7, .25, WHITE) for s_ in (-1, 1) for v in np.arange(-b*.3, b*.3, 2.2)]; [bush(mb, W, -sg*a*.26 + s_*a*.18, v, z+.5, .7, g) for s_ in (-1, 1) for v in np.arange(-b*.34, b*.36, 3.4)]
    if h > 90: q = np.array([(sg*a*.40, b*.40, z), (sg*a*.40, b*.40, z+3.4), (sg*a*.40 + 0*a, -b*.1, z+5.2)]); mb.tube(W(q), [.3, .3, .16], 6, AWN)
def tower(mb, x, y, w, d, h, rz, style, g, z0):
    """style: glass, grid (60s concrete), fins, stone (Victorian), brick (30s), resid"""
    c, s = math.cos(rz), math.sin(rz); W = lambda p: np.stack([x + p[..., 0]*c - p[..., 1]*s, y + p[..., 0]*s + p[..., 1]*c, z0 + p[..., 2]], -1); f0 = 5.5
    fh = dict(glass=3.9, fins=3.9, grid=3.6, stone=3.7, brick=3.7, resid=3.6)[style]; gl = dict(glass=GL_A, fins=GL_A, grid=GL_B, stone=GL_C, brick=GL_C, resid=GL_B)[style]; fr = dict(glass=METAL, fins=METAL, grid=CONC, stone=STONE, brick=BRICK, resid=WHITE)[style]
    q_ = int(abs(x*7.3 + y*3.1)*10) % 997; pick_ = lambda *a: a[q_ % len(a)]                                          # each building gets its own skin
    gl = dict(glass=pick_(GL_A, GL_D, GL_E, GL_F, GL_G), fins=pick_(GL_F, GL_D, GL_A), grid=pick_(GL_B, GL_H, GL_D), stone=pick_(GL_C, GL_H), brick=pick_(GL_H, GL_C), resid=pick_(GL_B, GL_E, GL_H))[style]
    fr = dict(glass=pick_(METAL, BRONZE, BLACKM, BLACKM, BRONZE), fins=pick_(BRONZE, SAND, METAL), grid=pick_(SAND, CONC, TERRA, CREAM), stone=pick_(STONE, SAND), brick=pick_(BRICK, TERRA, BRICK, SAND), resid=pick_(WHITE, CREAM, BRONZE, TERRA))[style]; f2 = BRONZE if fr in (SAND, BRONZE, TERRA) else WHITE
    tiers = [(1.0, h)] if style in ("glass", "grid", "resid") or h < 40 else [(1.0, h*.55), (.80, h*.82), (.58, h)]
    def bx(cx, cy, cz, dx, dy, dz, m): 
        M_ = np.array([(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)])*[dx/2, dy/2, dz/2] + [cx, cy, cz]; F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; ax = [(0, 1), (0, 1), (0, 2), (1, 2), (0, 2), (1, 2)]; V = np.concatenate([M_[list(q)] for q in F]); uv = np.concatenate([M_[list(q)][:, a] for q, a in zip(F, ax)]); mb.raw(W(V), [tuple(range(4*i, 4*i+4)) for i in range(6)], m, uv)
    zb = 0.0
    for k, zt in tiers:
        a, b = w*k, d*k; nf = max(1, int((zt - zb)/fh)); zt = zb + nf*fh; rec = dict(glass=.05, fins=.35, grid=.55, stone=.45, brick=.35, resid=1.5)[style]; ou = g.uniform(0, 900)
        for i, (L, px, py, nx, ny) in enumerate(((a, 0, -b/2, 0, -1), (b, a/2, 0, 1, 0), (a, 0, b/2, 0, 1), (b, -a/2, 0, -1, 0))):
            t = np.array([-ny, nx, 0.]); nn = np.array([nx, ny, 0.]); o = np.array([px, py, 0.]); e = L/2 - rec
            q = np.array([o - nn*rec - t*e + [0, 0, zb], o - nn*rec + t*e + [0, 0, zb], o - nn*rec + t*e + [0, 0, zt], o - nn*rec - t*e + [0, 0, zt]]); mb.raw(W(q), [(0, 1, 2, 3)], gl, [(ou+i*200, zb), (ou+i*200+2*e, zb), (ou+i*200+2*e, zt), (ou+i*200, zt)])
            bay = dict(glass=1.5, fins=1.5, grid=3.6, stone=4.4, brick=4.4, resid=6.0)[style]; nb = max(2, int(round(L/bay))); pw = dict(glass=.09, fins=.22, grid=.7, stone=1.9, brick=2.0, resid=.35)[style]; pd = dict(glass=.12, fins=.75, grid=.65, stone=.55, brick=.45, resid=1.5)[style]
            for j in range(nb+1): m_ = o + t*(-L/2 + L*j/nb) - nn*(pd/2 - .02*(style == "glass") - (.3 if style == "fins" else 0)); bx(m_[0], m_[1], (zb+zt)/2, pw if nx == 0 else pd, pd if nx == 0 else pw, zt-zb, fr if style != "fins" or j % 2 else f2)
            sh = dict(glass=.35, fins=.5, grid=1.1, stone=.9, brick=1.5, resid=.35)[style]; sd = dict(glass=.10, fins=.3, grid=.55, stone=.5, brick=.40, resid=1.5)[style]
            for f in range(nf+1): m_ = o - nn*(sd/2); bx(m_[0], m_[1], zb + f*fh, L if nx == 0 else sd, sd if nx == 0 else L, sh, fr)
            if style == "resid":
                for f in range(nf): m_ = o + nn*.02; bx(m_[0], m_[1], zb + f*fh + .7, L if nx == 0 else .04, .04 if nx == 0 else L, .9, GL_A)
            if style in ("stone", "brick"):
                for zc, hc, pr in ((zt, 1.1, .7), (zb+fh, .5, .35)): m_ = o + nn*(pr/2 - .3); bx(m_[0], m_[1], zc, L + pr*2 if nx == 0 else pr + .6, pr + .6 if nx == 0 else L + pr*2, hc, fr)
        bx(0, 0, zt+.15, a-.3, b-.3, .3, pick_(GRAVEL, ROOF, GRAVEL)); [bx(px_, py_, zt+.65, sx_, sy_, 1.1, fr) for px_, py_, sx_, sy_ in ((0, -b/2+.18, a, .32), (0, b/2-.18, a, .32), (-a/2+.18, 0, .32, b), (a/2-.18, 0, .32, b))]; zb = zt
        if k > tiers[-1][0]:                                                                                    # terraces on the set-backs
            for _ in range(10): ang = g.uniform(0, 6.28); u_, v_ = np.clip(1.1*math.cos(ang), -1, 1)*(a/2-1.1), np.clip(1.1*math.sin(ang), -1, 1)*(b/2-1.1); bush(mb, W, u_, v_, zt+.3, g.uniform(.5, 1.0), g)
    k = tiers[-1][0]; roof(mb, W, bx, w*k, d*k, zb+.3, h, style, g, fr)
    if h > 70: q = W(np.array([(0, 0, zb), (0, 0, zb + g.uniform(8, 22))])); mb.tube(q, [.3, .06], 6, METAL)
    if style in ("glass", "fins", "grid"): bx(0, 0, 2.6, w+3, d+3, .35, METAL); bx(0, 0, 2.4, w-1, d-1, .1, WARM)

def sydney_tower(mb, x, y, z0, k=.78):
    H = 309*k; c = (x, y, z0); mb.lathe([(3.4*k, 0), (3.4*k, H*.74)], 20, WHITE, c)
    for i in range(28):                                                 # the 56 stay cables twist into a waist
        a = 2*np.pi*i/28; 
        for sg in (1, -1): t = np.linspace(0, 1, 9); r = (13*(1-t)**1.6 + 4.6 + 4.5*t**3)*k; b = a + sg*t*1.35; mb.tube(np.stack([x + r*np.cos(b), y + r*np.sin(b), z0 + t*H*.735], 1), .10, 4, METAL)
    p = np.array([(5, .715), (13.0, .745), (14.6, .757), (14.6, .775), (14.2, .776), (14.9, .79), (14.9, .806), (13.6, .82), (9.5, .832), (6.2, .838), (6.2, .862), (4.0, .866), (3.6, .905), (1.2, .91), (.9, .965), (.25, 1.0)])*[k, H]; mb.lathe(p, 48, GOLD, c)
    for zf, r in ((.766, 14.68), (.798, 14.98)): mb.lathe([(r*k, H*(zf-.0052)), (r*k, H*(zf+.0052))], 48, GL_A, c)

def quay(mb):
    """Circular Quay: five wharves with green roofs, promenade cafes, the railway viaduct with lit arches behind"""
    q = G.QUAY_Z; ferries = []
    for i, x in enumerate(np.linspace(-14, 46, 5)):
        mb.box((x, 638, q-.9), (8.5, 44, .9), WOOD)
        for y in np.arange(618, 660, 5): 
            for sg in (-1, 1): mb.tube([(x+sg*3.8, y, -9), (x+sg*3.8, y, q+.5)], .28, 8, WOOD)
        for y in np.arange(622, 658, 4.5):
            for sg in (-1, 1): mb.beam((x+sg*3.2, y, q-.45), (x+sg*3.2, y, q+3.4), .22, .22, WHITE)
        mb.raw([(x-4.6, 619, q+3.4), (x+4.6, 619, q+3.4), (x+4.6, 660, q+3.4), (x-4.6, 660, q+3.4), (x, 620, q+5.4), (x, 659, q+5.4)], [(0, 4, 5, 3), (1, 2, 5, 4), (0, 1, 4), (2, 3, 5), (3, 2, 1, 0)], AWN if i % 2 else ROOF, [(0, 0), (9, 0), (9, 40), (0, 40), (4.5, 0), (4.5, 40)]); mb.box((x, 640, q+3.3), (7.5, 36, .05), WARM)
    zc = q + 7.5                                                         # viaduct: station below, expressway on top
    for x in np.arange(-26, 58, 7.0): mb.box((x, 603, q+zc/2-1), (1.4, 13, zc-1), STONE); mb.box((x+3.5, 603.5, q+2.4), (5.2, 11, 4.6), GL_C); mb.box((x+3.5, 609.2, q+5.4), (5.6, 1.6, .15), AWN)
    mb.box((16, 603, q+zc), (92, 15, 1.2), CONC); mb.box((16, 610.6, q+zc+1.1), (92, .25, 1.2), WHITE); mb.box((16, 603, q+zc+6.2), (92, 14, .9), CONC)
    for x in np.arange(-26, 60, 6.0): 
        for sg in (-6, 6): mb.box((x, 603+sg, q+zc+3), (.5, .5, 6), CONC)
    for x in np.arange(-24, 56, 4.4):                                     # umbrellas and tables
        for y in (613.2, 616.2):
            X = x + (y > 614)*2.0; mb.lathe([(1.55, 2.35), (.06, 2.95)], 8, WHITE if int(x) % 3 else AWN, (X, y, q)); mb.tube([(X, y, q), (X, y, q+2.8)], .04, 5, METAL); mb.lathe([(.45, .74), (.0, .76)], 12, WOOD, (X, y, q))

def layout():
    g = np.random.default_rng(12); T = []; big = [(-64, 540, 24, 26, 128, "glass"), (-28, 515, 26, 24, 158, "fins"), (30, 530, 25, 30, 138, "grid"), (62, 505, 28, 24, 172, "glass"), (100, 520, 26, 26, 120, "fins"), (132, 545, 22, 26, 92, "grid"), (-60, 490, 26, 22, 104, "grid"), (0, 470, 30, 24, 118, "glass"), (40, 465, 24, 22, 98, "brick"), (92, 468, 24, 26, 132, "resid"), (128, 490, 24, 22, 86, "glass"), (-34, 452, 22, 20, 76, "brick"), (150, 515, 18, 20, 58, "resid"), (68, 560, 26, 22, 84, "stone"), (104, 562, 24, 20, 66, "glass"), (28, 575, 28, 16, 46, "stone"), (-4, 560, 20, 24, 72, "brick"), (-86, 505, 18, 20, 52, "resid"), (66, 440, 22, 18, 62, "resid"), (110, 440, 20, 18, 50, "brick"), (4, 440, 22, 16, 48, "stone")]
    for b in big: T.append((*b[:5], g.uniform(-.06, .06) + .05, b[5]))
    P_ = [(t[0], t[1], max(t[2], t[3])*.62) for t in T] + [(12, 500, 20), (112, 443, 17)]                        # low blocks fill the streets between
    for _ in range(4000):
        x, y = g.uniform(-90, 172), g.uniform(432, 632); w, d = g.uniform(11, 20), g.uniform(10, 18); r = max(w, d)*.62
        if G.sdf(np.array([x]), np.array([y]), G.CITY)[0] > -7 or any(math.hypot(x-a, y-b) < r + c for a, b, c in P_): continue
        dr = np.abs((np.array([x, y]) - G.BR_S) @ G.BR_W)
        if dr < 24 + r and y < 680: continue
        if 598 < y < 625 and -40 < x < 66 or (x > 34 and y > 568 and x < 180): continue
        P_.append((x, y, r)); old = x < -20 or g.random() < .45; T.append((x, y, w, d, g.uniform(11, 26) if old else g.uniform(20, 48), g.uniform(-.1, .1), ["stone", "brick"][g.integers(2)] if old else ["grid", "resid", "glass"][g.integers(3)]))
        if len(T) > 85: break
    return T

def build(c):
    M = mats(); mb = MB(); g = np.random.default_rng(3); T = layout()
    np.save(P("countries/au/assets/city_rects.npy"), np.array([(x, y, w, d, rz) for x, y, w, d, h, rz, st in T] + [(12, 500, 9, 9, 0), (112, 443, 22, 22, 0)]))
    for x, y, w, d, h, rz, st in T: z = float(G.height(np.array([x-w/2, x+w/2, x]), np.array([y, y, y])).min()); tower(mb, x, y, w, d, h, rz, st, g, z-.6)
    sydney_tower(mb, 12, 500, float(G.height(12., 500.))); o1 = mb.ob("au_city", c, M); m2 = MB(); quay(m2); o2 = m2.ob("au_quay", c, M); return [o1, o2], T

if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); c = coll("au_city", bpy.context.scene.collection); o, T = build(c); print("CITY tris", [tris(q.data) for q in o], "buildings", len(T)); ws.save("countries/au/assets/city.blend")
