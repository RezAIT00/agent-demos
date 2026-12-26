"""Bead 2: tropical lagoon. The whole planet is clear turquoise water; the lens skims over it between palms and stilt houses, and a river leaps over our heads."""
from ds_kit import *
WOODC, THATCHC, WEAVE = (.42, .28, .16), (.95, .74, .44), (.80, .60, .36)
def frond(m, rnd, base, d, L, col, sag=.9):
    """one palm leaf: midrib + ~60 leaflets, each folded and drooping"""
    n = 16; t = np.linspace(0, 1, n); side = unit(np.cross(d, Z)); P_ = base+np.outer(t*L, d)+np.outer(-sag*L*.55*t**2.1, Z)+np.outer(t*t*rnd.normal(0, .08)*L, side); pipe(m, P_, np.linspace(.05, .008, n)*L*.33, LEAF, 4, col=(.40, .42, .10)); T = np.gradient(P_, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    q = np.linspace(.10, .995, 34); i = np.minimum((q*(n-1)).astype(int), n-2); fr = q*(n-1)-i; b = P_[i]+(P_[i+1]-P_[i])*fr[:, None]; tt = T[i]; s = np.cross(tt, Z); s /= np.linalg.norm(s, axis=1)[:, None]+1e-9; up = np.cross(s, tt); l = L*.30*np.sin(pi*np.clip(q*.86+.12, 0, 1))**.7*rnd.uniform(.85, 1.1, 34); w = L*.016; V, F = [], []
    for sg in (1, -1):
        dd = tt*.62+s*sg*.75+up*.14; dd /= np.linalg.norm(dd, axis=1)[:, None]; mid = b+dd*l[:, None]*.55; tip = b+dd*l[:, None]-Z*(l*.42)[:, None]; a = tt*w; k = len(V)*0; V.append(np.stack([b-a, b+a, mid-a*1.15, mid+a*1.15, tip], 1).reshape(-1, 3))
    V = np.concatenate(V); i5 = np.arange(68)[:, None]*5; c = np.asarray(col)*rnd.uniform(.8, 1.15); r_ = rnd.random(); m.add(V, i5+A([0, 1, 3, 2]), np.zeros((4, 2)), LEAF, rnd=r_, col=c); nv = len(V); F3 = i5+A([2, 3, 4])+m.nv-nv; m.F.append((F3, np.zeros((68, 3, 2), np.float32), LEAF, np.full(68, r_, np.float32), np.tile(np.clip(c*1.15, 0, 1), (68, 1)).astype(np.float32), np.ones((68, 3), np.float32), False))
def palm(m, seed, H, lean=.35, nf=19, L=3.6):
    rnd = np.random.default_rng(seed); t = np.linspace(0, 1, 26); a = rnd.uniform(0, 6.28); x = lean*H*t**1.7; P_ = np.stack([x*cos(a), x*sin(a), H*t-.5], 1); r = np.linspace(.23, .12, 26)*(1+.07*(np.arange(26) % 2)); r[:3] *= [1.5, 1.25, 1.1]; pipe(m, P_, r, BARK, 12, col=(.62, .50, .38), smooth=True); top = P_[-1]
    for k in range(nf): az = 2.4*k; el = 1.15-1.55*(k/nf)+rnd.normal(0, .08); frond(m, rnd, top, A([cos(az)*cos(el), sin(az)*cos(el), sin(el)]), L*rnd.uniform(.85, 1.1), (.16, .42, .05) if k < nf*.8 else (.42, .34, .08), sag=.5+.7*k/nf)
    S_, F_ = ico(2)
    for k in range(6): m.add(S_*.17+top+A([cos(k*1.05)*.26, sin(k*1.05)*.26, -.22]), F_, np.zeros((3, 2)), PLASTER, col=(.30, .42, .10) if k % 2 else (.55, .32, .10), smooth=True)
def hut(m, w=4.2, d=4.6, two=False):
    r = m.r; a, b = w/2, d/2; z = 1.5
    for x in (-a-.4, 0, a+.4):
        for y in (-b-.5, 0, b+1.4): pipe(m, A([(x*1.05, y*1.03, -3.), (x, y, z)]), .13, WOOD, 8, col=(.34, .24, .15))
    for k, y in enumerate(np.arange(-b-.7, b+1.8, .21)): box(m, -a-.7, a+.7, y, y+.185, z, z+.09, WOOD, along=0, col=tuple(q*r.uniform(.85, 1.25) for q in (.52, .36, .21)))
    h = 2.3; z += .09
    for x in (-a, a):
        for y in (-b, b): pipe(m, A([(x, y, z), (x, y, z+h)]), .12, WOOD, 8, col=(.38, .25, .14))
    for ax, (p, q) in enumerate(((a, b), (b, a))):
        for sd in (-1, 1):
            R_ = rz(0 if ax == 0 else pi/2)
            def bx(x0, x1, z0, z1, mat, off=0., th=.06, **k): m.hexa(A([(x, y, zz) for zz in (z0, z1) for y in (sd*q-th+off*sd, sd*q+th+off*sd) for x in (x0, x1)]) @ R_.T, mat, **k)
            op = .55*p; bx(-p, -op, z, z+h, THATCH, col=WEAVE); bx(op, p, z, z+h, THATCH, col=WEAVE); bx(-op, op, z, z+.75, THATCH, col=WEAVE); bx(-op, op, z+h-.35, z+h, THATCH, col=WEAVE); bx(-op, op, z+.75, z+h-.35, GLOW, off=-.12, col=(1., .50, .16), lit=.10); [bx(-op+op*2*g_/9-.02, -op+op*2*g_/9+.02, z+.75, z+h-.35, WOOD, off=-.03, th=.03, col=(.26, .16, .09)) for g_ in range(1, 9)]; [bx(-op, op, z+.75+g_*.3, z+.79+g_*.3, WOOD, off=-.03, th=.03, along=0, col=(.26, .16, .09)) for g_ in range(1, 4)]
            for x in (-op, 0, op): bx(x-.05, x+.05, z+.7, z+h-.3, WOOD, off=.05, col=(.30, .19, .10))
            bx(-op-.1, op+.1, z+.7, z+.8, WOOD, off=.06, along=0, col=(.30, .19, .10))
    # shaggy thatched roof: three layers
    e, H = 1.05, 3.0; rg = max(.15, abs(d-w)/2+.3)
    for k, (o, zt) in enumerate(((0, 0), (.32, .10), (.60, .22))):
        A_, B_ = a+e-o*2.2, b+e-o*2.2; zb = z+h-.35+zt+o*2.2*H/(a+e)*.92; n = 40; th = np.linspace(0, 2*pi, 4*n+1); 
        def outline(X, Y): per = []; [per.extend([(X*(-1+2*t) if s_ in (0,) else X*(1-2*t) if s_ == 2 else X*(1 if s_ == 1 else -1), Y*(-1 if s_ == 0 else 1) if s_ in (0, 2) else (Y*(-1+2*t) if s_ == 1 else Y*(1-2*t))) for t in np.linspace(0, 1, n, endpoint=False)]) for s_ in range(4)]; per.append(per[0]); return A(per)
        lo = outline(A_, B_); hi = outline(.05, rg); g = np.random.default_rng(k+3); jag = g.uniform(-.16, .05, len(lo)); jag[-1] = jag[0]; rows = [np.c_[lo*.93, np.full(len(lo), zb-.05)], np.c_[lo, zb+jag]]
        for t in np.linspace(.12, 1, 8): q = lo*(1-t)+hi*t; rows.append(np.c_[q, zb+.10+(H-(zb-(z+h-.35)))*t**.92+g.normal(0, .02, len(q))])
        u = np.cumsum(np.r_[0, np.linalg.norm(np.diff(lo, axis=0), axis=1)]); m.grid(np.stack(rows), THATCH, uv=np.stack([np.broadcast_to(u, (10, len(u))), np.repeat(np.linspace(0, 3.4, 10)[:, None], len(u), 1)], -1), out=A([0, 0, 1.]), smooth=True, col=THATCHC, rnd=m.r.random())
    pipe(m, A([(0, -rg-.3, z+h+H-.25), (0, rg+.3, z+h+H-.25)]), .17, THATCH, 8, col=(.7, .52, .30))
    for s_ in (-1, 1): pipe(m, A([(s_*.45, b+1.5, -2.2), (s_*.45, b+1.5, z+.7)]), .05, WOOD, 6, col=(.4, .28, .16))
    for k in range(8): box(m, -.45, .45, b+1.47, b+1.55, -1.8+k*.42, -1.74+k*.42, WOOD, along=0, col=(.45, .32, .18))
def walk(m, L=9.):
    for y in np.arange(-L/2, L/2, .24): box(m, -.62, .62, y, y+.2, 1.25, 1.33, WOOD, along=0, col=tuple(q*m.r.uniform(.8, 1.3) for q in (.50, .36, .22)))
    for y in np.linspace(-L/2, L/2, 6):
        for s_ in (-1, 1): pipe(m, A([(s_*.6, y, -2.5), (s_*.6, y, 2.0)]), .07, WOOD, 6, col=(.35, .25, .16))
    for s_ in (-1, 1): y = np.linspace(-L/2, L/2, 31); pipe(m, np.stack([0*y+s_*.6, y, 1.95-.16*np.abs(np.sin((y+L/2)/L*5*pi))], 1), .03, CLOTH, 5, col=(.80, .72, .55))
def boat(m, sail):
    t = np.linspace(-1, 1, 21); w = .42*(1-np.abs(t)**2.6); y = t*2.9; zc = .10+.55*np.abs(t)**3; rows = [np.stack([w*c_, y, zc-.05+(-.42*(1-t**4))*s_], 1) for c_, s_ in ((1.12, -.55), (1.05, .0), (.75, .6), (0, 1.), (-.75, .6), (-1.05, 0), (-1.12, -.55))]; m.grid(np.stack(rows), WOOD, col=(.48, .20, .08), smooth=True); m.grid(np.stack([r_*A([.86, .97, 1])+A([0, 0, .05]) for r_ in rows]), WOOD, col=(.60, .42, .24), smooth=True)
    pipe(m, np.stack([0*t+2.0, t*2.2, .05+.3*np.abs(t)**3], 1), .13*(1.05-np.abs(t)), WOOD, 8, col=(.85, .80, .68))
    for yy in (-.9, .9): pipe(m, A([(0, yy, .45), (1.2, yy, .62), (2.0, yy, .1)]), .05, WOOD, 6, col=(.5, .35, .2))
    pipe(m, A([(0, .4, 0), (0, .2, 4.8)]), .06, WOOD, 8, col=(.5, .36, .22)); u, v = np.meshgrid(np.linspace(0, 1, 11), np.linspace(0, 1, 11)); X = np.stack([.55*np.sin(pi*u*.9)*(1-v)*np.sin(pi*(v*.8+.15)), .25+(-2.7*u)*(1-v)**.8, .75+v*3.9+.35*u*(1-v)], -1); m.grid(X, CLOTH, col=np.where((np.floor(v*5) % 2)[..., None] > .5, A(sail), A([.95, .90, .78])), smooth=True)
def gull(m):
    for s_ in (-1, 1): m.grid(A([[(0, -.12, 0), (s_*.35, -.15, .16), (s_*.75, -.05, .10), (s_*1.15, .10, -.02)], [(0, .16, 0), (s_*.35, .10, .17), (s_*.75, .10, .10), (s_*1.15, .13, -.02)]]), CLOTH, col=(.95, .95, .95))
    lathe(m, [(.0, -.42), (.07, -.25), (.10, 0), (.06, .3), (0, .42)], PLASTER, sides=8, col=(.95, .95, .95), smooth=True); m.V[-1] = m.V[-1][:, [0, 2, 1]]
ISL = [((-.62, -.55, .56), .30), ((.60, -.30, .74), .28), ((.30, -.93, -.2), .26), ((-.45, .45, .77), .30), ((.55, .55, .62), .26), ((-.85, .1, -.5), .3), ((.1, -.55, -.83), .33), ((.93, -.35, .05), .22), ((-.35, -.93, .05), .20), ((0, .98, .2), .25)]
def bottom(V):
    """depth map: < 0 under water"""
    h = -.62+fbm(V, 2.2, 5, 4)*.42
    for c_, r in ISL: a = np.arccos(np.clip(V @ unit(c_), -1, 1))+fbm(V, 5., 3, 9)*.05; h = np.maximum(h, .30*(1-(a/r)**2)-.02) if False else h+np.clip(1.25-a/r, 0, 1)**1.2*1.15
    h -= .55*np.exp(-(V[:, 0]/.13)**4)*(V[:, 2] > -.6); return np.clip(h, -1.05, .32)
def dolphin(m, L=1.7, Rl=1.25):
    """body bent along the circle it leaps on: circle in the xz plane round the origin, swims toward +angle (clockwise seen from -y)"""
    t = np.linspace(0, 1, 60); an = (t-.5)*L/Rl; rad = np.interp(t, [0, .03, .08, .16, .30, .45, .62, .80, .92, .97, 1.], [.030, .055, .075, .11, .185, .215, .185, .10, .050, .038, .015][::1])  # t = 0 is the tail end after the flip below
    t2 = 1-t; rad = np.interp(t2, [0, .05, .10, .13, .20, .34, .50, .68, .84, .94, 1.], [.022, .040, .052, .095, .150, .205, .215, .165, .085, .042, .030]); ctr = np.stack([np.sin(an)*Rl, 0*t, np.cos(an)*Rl], 1); a = np.linspace(0, 2*pi, 97); up = ctr/Rl; X = ctr[:, None]+up[:, None]*(rad[:, None]*np.cos(a))[..., None]*A([1, 1, 1.])+A([0, 1., 0])*(rad[:, None]*np.sin(a)*.92)[..., None]
    be = np.clip((-np.cos(a)+.10+.18*np.sin(t*9+1)[:, None])/.42, 0, 1); be = (be*be*(3-2*be))[..., None]; col = A([.26, .42, .60])*(1-be)+A([2.9, 3.1, 3.3])*be; m.grid(X, DARK, col=np.broadcast_to(col, X.shape), smooth=True)
    def fin(p0, d1, d2, th, L_, w, sweep):
        """swept fin: root at p0, grows along d1, chord along d2"""
        u = np.linspace(0, 1, 9); c_ = w*(1-u**1.7)+.004; le = u**1.5*sweep; rows = []
        for q in range(9): s_ = np.linspace(0, 2*pi, 13); rows.append(p0+d1*L_*u[q]+d2[None]*((le[q]+c_[q]*(.5-.5*np.cos(s_)))[:, None])+np.cross(d1, d2)[None]*(th*(1-u[q]*.8)*np.sin(s_)*(.5+.5*np.cos(s_/2+.4)))[:, None])
        m.grid(np.stack(rows), DARK, col=(.24, .38, .55), smooth=True)
    fr = lambda q: (lambda an_: (A([sin(an_), 0, cos(an_)]), A([-cos(an_), 0, sin(an_)])))((q-.5)*L/Rl)      # up, backward at body station q (1 = nose)
    u_, b_ = fr(.56); fin(u_*(Rl+.17), u_, b_, .035, .24, .27, .22)
    for s_ in (-1, 1): u_, b_ = fr(.70); fin(u_*(Rl-.08)+A([0, s_*.13, 0]), unit(A([0, s_*1., 0])-u_*.55+b_*.35), b_, .03, .34, .15, .16); u_, b_ = fr(.03); fin(u_*Rl+A([0, s_*.005, 0]), unit(A([0, s_*1., 0])+b_*.30), b_, .022, .30, .16, .16)
    V, F = ico(2)
    for s_ in (-1, 1): u_, b_ = fr(.855); m.add(V*.016+u_*(Rl+.012)+A([0, s_*.108, 0]), F, np.zeros((3, 2)), DARK, col=(.03, .03, .03))
def fish(m, col, col2):
    t = np.linspace(0, 1, 40); a = np.linspace(0, 2*pi, 13); r = np.sin(np.clip(t*.93+.04, 0, 1)*pi)**.75; X = np.stack([np.sin(a)[None]*r[:, None]*.13, np.repeat((.5-t)[:, None], 13, 1), np.cos(a)[None]*r[:, None]*.27], -1); bar = ((np.abs(t-.24) < .045) | (np.abs(t-.52) < .055) | (np.abs(t-.80) < .035))[:, None, None]; m.grid(X, GLOW, col=np.where(bar, A(col2), A(col))*np.ones((40, 13, 1)), lit=.40, smooth=True)
    m.grid(A([[(0, -.44, .03), (0, -.72, .27)], [(0, -.44, -.03), (0, -.72, -.27)]]), CLOTH, col=col, smooth=False); m.grid(A([[(0, .10, .25), (0, -.12, .42)], [(0, -.30, .16), (0, -.38, .30)]]), CLOTH, col=col, smooth=False)
def branch_coral(m, seed, col):
    g = np.random.default_rng(seed)
    if seed % 3 == 2:                                                          # brain coral
        V, F = ico(4); V = V*(1+.075*np.sin(fbm(V, 2.6, 3, seed)*22)+.10*fbm(V, 1.4, 2, seed+3))[:, None]; m.add(V*A([.42, .42, .32])+A([0, 0, .08]), F, np.zeros((3, 2)), GLOW, col=A(col)*.62, lit=.07, smooth=True); return
    def grow(p, d, L, r, lv):
        q = p+d*L; pipe(m, A([p, (p+q)/2+g.normal(0, L*.06, 3), q]), [r, r*.86, r*.74], GLOW, 7, col=A(col)*(.40+.12*(4-lv)), lit=.08); 
        if lv == 0: V, F = ico(1); m.add(V*r*.95+q, F, np.zeros((3, 2)), GLOW, col=A(col)*.80+.05, lit=.13, smooth=True); return
        for _ in range(3 if lv > 1 else 2): grow(q, unit(d+g.normal(0, .55, 3)+A([0, 0, .25])), L*g.uniform(.62, .85), r*.74, lv-1)
    for _ in range(4): grow(A([0, 0, -.05]), unit(A([g.normal(0, .6), g.normal(0, .6), 1.])), .22, .050, 3)
def spin(o, C_, M0, ax, w, f0, a, b):
    """turns o round the planet's axis ax (local) with w radians per frame"""
    o.rotation_mode = "QUATERNION"; last = None
    for f in range(a, b+1, 2):
        q = (M0.to_3x3() @ Matrix.Rotation(w*(f-f0), 3, Vector(ax.tolist()))).to_quaternion()
        if last is not None and q.dot(last) < 0: q.negate()
        last = q; o.rotation_quaternion = q; o.keyframe_insert("rotation_quaternion", frame=f)
    set_interp(o, "LINEAR", "rotation_quaternion")
def sky(nt, n, f):
    c = env(nt, vec(nt, *xyz(nt, n)), r"{{FILMS}}\backyard-pov\assets\hdri\kloofendal_48d_partly_cloudy_puresky_4k.exr", (0, 0, 150)); x, y, z = xyz(nt, n)
    c = mix(nt, 1., hsv(nt, c, .5, 1.45, 1.35), (.72, .95, 1.12), "MULTIPLY"); low = mix(nt, noise(nt, n, 2.2, 6).step(.42, .66), (.05, .36, .62), (.75, .95, 1.05)); return vm(nt, "MINIMUM", mix(nt, z.step(-.05, .10), low, c), (5., 5., 5.))
def build(i, c, path):
    rnd = np.random.default_rng(21); B_ = Ball(i, c, path); K = kit_mats("K2", 5.); k = .27
    V, F = ico(7); h = bottom(V); m, nt = new_mat("DS_K2_sand"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); hh = out(node(nt, "ShaderNodeAttribute", attribute_name="h"), "Fac"); sand = mix(nt, noise(nt, oc, 9., 4), (.82, .68, .46), (.98, .90, .72)); reef = noise(nt, oc, 1.6, 6, .65); vo = node(nt, "ShaderNodeTexVoronoi", {"Vector": oc, "Scale": 5.}); coral = mix(nt, bw(nt, vo.outputs["Color"]), (.02, .14, .12), (.60, .22, .16)); under = 1-hh.step(-.10, .0)
    col = mix(nt, under*reef.step(.52, .62)*.9, sand, coral); w = oc; f = fval(nt); ca = node(nt, "ShaderNodeTexVoronoi", {"Vector": vm(nt, "ADD", vm(nt, "SCALE", oc, 1.7), vm(nt, "SCALE", E(nt, node(nt, "ShaderNodeTexNoise", {"Vector": vm(nt, "ADD", oc, vec(nt, f*.02, f*.013, 0.)), "Scale": 1.2}).outputs[1]), 1.3))}, feature="SMOOTH_F1"); caus = out(ca, "Distance").step(.45, .85)*under; wet = 1-hh.step(.0, .05)
    b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": hsv(nt, col, .5, 1., 1-wet*.15), "Roughness": .85}); put(nt, col, b.inputs["Emission Color"]); put(nt, caus*.9, b.inputs["Emission Strength"]); put(nt, bump(nt, noise(nt, oc, 14., 4)+reef*2*under, .05, .7), b.inputs["Normal"]); finish(nt, b)
    B_.add("DS_2_sand", mesh("DS_2_sand", V*(RP+h)[:, None], F, [m], True, link=False, h=h))
    m, nt = new_mat("DS_K2_sea"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); f = fval(nt); d = (out(node(nt, "ShaderNodeAttribute", attribute_name="h"), "Fac")*-1).max(0); tint = ramp(nt, d, [(0, (.97, 1., .98)), (.12, (.80, 1., .96)), (.45, (.42, .92, .88)), (.8, (.08, .55, .68)), (1., (.01, .26, .50))])
    dr = vec(nt, f*.035, f*.022, f*.03); wv = noise(nt, vm(nt, "ADD", vm(nt, "SCALE", oc, 1.5), dr), 1., 4, .55)*.55+noise(nt, vm(nt, "SUBTRACT", vm(nt, "SCALE", oc, 5.5), vm(nt, "SCALE", dr, 2.2)), 1., 3)*.13; nr = bump(nt, wv, .22, 1.)
    rf = node(nt, "ShaderNodeBsdfRefraction", {"Color": tint, "Roughness": 0, "IOR": 1.2, "Normal": nr}); gl = node(nt, "ShaderNodeBsdfAnisotropic", {"Color": (1, 1, 1, 1), "Roughness": .02, "Normal": nr}); fr = node(nt, "ShaderNodeFresnel", {"IOR": 1.33, "Normal": nr}); foam = (1-(d-.035).abs().step(0, .035))*noise(nt, vm(nt, "ADD", oc, dr), 7., 4).step(.42, .58); df = node(nt, "ShaderNodeBsdfDiffuse", {"Color": (.95, .98, 1, 1)}); body = node(nt, "ShaderNodeBsdfDiffuse", {"Color": mix(nt, .5, tint, (.02, .55, .60))})
    lp = node(nt, "ShaderNodeLightPath"); tr = node(nt, "ShaderNodeBsdfTransparent", {"Color": mix(nt, .5, tint, (1, 1, 1))}); x_ = mixs(nt, d.step(.25, 1.05)*.30, rf, body); x_ = mixs(nt, out(fr), x_, gl); x_ = mixs(nt, foam*.85, x_, df); finish(nt, mixs(nt, out(lp, "Is Shadow Ray").max(out(lp, "Is Diffuse Ray")), x_, tr))
    B_.add("DS_2_sea", mesh("DS_2_sea", V*RP, F, [m], True, link=False, h=h))
    mk = lambda nm, fn, sd=1: (lambda mb: (fn(mb), to_mesh(mb, nm, K)[0])[1])(MB(sd))
    palms = [mk("DS_2_palm%d" % q, lambda mb: palm(mb, 60+q, H_, ln), q) for q, (H_, ln) in enumerate([(7.5, .35), (9.5, .5), (6., .2), (11., .55)])]; huts = [mk("DS_2_hut%d" % q, lambda mb: hut(mb, w, d_), q+7) for q, (w, d_) in enumerate([(4.2, 4.8), (5., 5.6), (3.6, 4.2)])]
    wk = mk("DS_2_walk", walk); boats = [mk("DS_2_boat%d" % q, lambda mb: boat(mb, s_), q) for q, s_ in enumerate([(.90, .16, .06), (.98, .55, .05), (.05, .35, .55)])]; gl_ = mk("DS_2_gull", gull)
    # rows of stilt houses on both sides of the lens path, joined by a boardwalk
    for q, ph in enumerate((6, 36, 66, 96, 128)):
        for sd in (-1, 1):
            n = P.skim(ph+(9 if sd > 0 else 0), 1., sd*.30); 
            if B_.clear(n, 1.0, 2.0, 1.0): B_.put(huts[(q+(sd > 0)) % 3], n, pi/2*sd+pi*0, k*1.05, 0, 1.0)
    for q, ph in enumerate((21, 51, 82, 112)):
        for sd in (-1, 1): B_.put(wk, P.skim(ph+(9 if sd > 0 else 0), 1., sd*.30), 0, k*.95, 0, None)
    for q, (n, kk, y) in enumerate([((-.44, -.62, .65), .52, 2.6), ((.47, -.20, .86), .56, .5), ((-.36, .22, .90), .50, 3.9), ((.42, -.80, .42), .46, 5.2), ((.38, .52, .76), .5, 1.), ((-.42, -.88, .2), .5, 2.), ((.30, .84, .44), .74, .3), ((-.32, .86, .36), .70, 2.2), ((.10, .95, .28), .62, 4.)]):
        for yy in np.arange(0, 6.3, .4):
            L = (B_.cam-unit(n)*RP) @ B_.basis(n, y+yy)/kk; tip = A([[.45*9, 0, 8.]]); me = palms[1 if q % 2 else 3]
            a = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", a); a = a.reshape(-1, 3)[::37]; dm = min(np.min(np.linalg.norm(a-l_, axis=1)) for l_ in L)*kk
            if dm > .75: B_.put(me, n, y+yy, kk, .05, .5); break
    isl = [unit(c_) for c_, _ in ISL]
    for c_, r in ISL:
        for q in range(7):
            n = unit(unit(c_)+rnd.normal(0, r*.42, 3))
            if bottom(n[None])[0] > .02 and B_.clear(n, 1.2, 3., .9): B_.put(palms[rnd.integers(0, 4)], n, rnd.uniform(0, 6.28), k*rnd.uniform(.8, 1.25), .1, None)
    # dolphins leap beside the lens: each one turns on a circle whose middle lies under the water
    rl = 1.3; cl = []; dol = mk("DS_2_dolphin", lambda mb: dolphin(mb, 1.75, rl)); S3, S3F = ico(2); dw = water("DS_K2_drops", 1.33, (.85, .98, 1.))
    for q, (ph, x_, fm, kk) in enumerate([(60, -1.75, 764, 1.), (70, -2.15, 767, .86), (79, 1.85, 769, .95), (91, -1.6, 772, 1.), (104, 1.9, 774.5, .9), (98, -2.5, 776, .8)]):
        n = unit(P.skim(ph, RP, x_)); fw = unit(P.skim(ph+4, RP, x_*.82)-P.skim(ph, RP, x_)); fw = unit(fw-n*(fw@n)); sd = np.cross(n, fw); M = Matrix(np.block([[np.stack([fw, sd, n], 1), (n*(RP-.32))[:, None]], [np.zeros((1, 3)), 1.]]).tolist())
        J = Join(); g = np.random.default_rng(500+q)
        for _ in range(230): th_ = -g.uniform(.55, 1.5)**1.2; J.add(S3*float(np.clip(g.lognormal(-4.25, .5), .006, .034))+A([sin(th_), 0, cos(th_)])*(rl-abs(th_+.5)*g.uniform(0, .35)+g.normal(0, .07))+A([0, g.normal(0, .10*(1+abs(th_))), 0]), S3F, 0)
        dm_ = J.make("DS_2_spray%d" % q, [dw], True, col=c); od = bpy.data.objects.new("DS_2_dolphin%d" % q, dol); c.objects.link(od); w_ = .21
        for o_ in (od, dm_):
            o_.rotation_mode = "QUATERNION"; last = None; o_.location = (B_.M0 @ M).translation; o_.scale = (kk,)*3
            for f_ in range(int(B_.f[0])-2, int(B_.f[-1])+4):
                an_ = np.clip(w_*(f_-fm), -2.6, 2.6); R3 = (B_.M0 @ M).to_3x3() @ Matrix.Rotation(an_, 3, "Y"); qn = R3.to_quaternion()
                if last is not None and qn.dot(last) < 0: qn.negate()
                last = qn; o_.rotation_quaternion = qn; o_.keyframe_insert("rotation_quaternion", frame=f_)
            set_interp(o_, "LINEAR", "rotation_quaternion")
        for j, f_ in enumerate(B_.f):
            aa = w_*(f_-fm)+np.linspace(-.7, .7, 9); pts = (n*(RP-.32))[None]+(np.sin(aa)[:, None]*fw+np.cos(aa)[:, None]*n)*rl*kk; cl.append((round(float(np.min(np.linalg.norm(pts-B_.cam[j], axis=1))), 2), int(f_), q))
        B_.taken.append((n, .9))
    print("LAG dolphins, closest to the lens:", sorted(cl)[:4])
    # the reef and its fish
    cor = [mk("DS_2_coral%d" % q, lambda mb: branch_coral(mb, 30+q, col_), q) for q, col_ in enumerate([(2.3, .10, .30), (2.4, .40, .03), (1.3, .10, .95), (2.2, .75, .06), (.10, .95, .75), (2.4, .22, .55)])]; nr = 0
    for _ in range(2600):
        if nr >= 420: break
        n = unit(P.skim(rnd.uniform(5, 150), 1., rnd.normal(0, .26))); b0 = bottom(n[None])[0]
        if b0 < -.24 and fbm(n[None], 3.5, 2, 77)[0] > -.12: B_.put(cor[rnd.integers(0, 6)], n, rnd.uniform(0, 6.28), min(.85, (-b0-.05)/.62)*rnd.uniform(.6, 1.), .02, None, r0=RP+b0); nr += 1
    fm_ = [mk("DS_2_fish%d" % q, lambda mb: fish(mb, a_, b_), q) for q, (a_, b_) in enumerate([((3.4, .33, .008), (2.2, 1.25, 1.1)), ((3.2, .80, .012), (2.2, 1.25, 1.1)), ((3.4, .24, .01), (2.2, 1.25, 1.1))])]; ns = 0; gf = np.random.default_rng(4242)
    for q in range(26):
        n0 = unit(P.skim(rnd.uniform(35, 125), 1., rnd.uniform(-.36, .36)))
        if bottom(n0[None])[0] > -.42: continue
        hd = unit(np.cross(n0, unit(rnd.normal(0, 1, 3))))
        for _ in range(400):                                                   # over the bright shallows: deep water swallows every warm colour
            if -.66 < bottom(n0[None])[0] < -.44: break
            n0 = unit(P.skim(gf.uniform(35, 125), 1., gf.uniform(-.36, .36)))
        hd = unit(np.cross(n0, unit(gf.normal(0, 1, 3)))); ax = np.cross(n0, hd); me_ = fm_[q % 3]; g = np.random.default_rng(700+q); ns += 1
        for j in range(16):
            v = unit(n0+(hd*g.normal(0, .085)+ax*g.normal(0, .06))); y_ = unit(np.cross(ax, v)); r_ = RP-g.uniform(.21, .33); k_ = g.uniform(.20, .33); M = Matrix(np.block([[np.stack([np.cross(y_, v), y_, v], 1)*k_, (v*r_)[:, None]], [np.zeros((1, 3)), 1.]]).tolist())
            o_ = bpy.data.objects.new("DS_2_fish%d_%d" % (q, j), me_); c.objects.link(o_); o_.rotation_mode = "QUATERNION"; o_.scale = (k_,)*3; last = None
            for f_ in range(int(B_.f[0])-2, int(B_.f[-1])+4, 3):
                T = B_.M0 @ Matrix.Rotation(.0085*(f_-768)+.004*sin(f_*.35+j), 4, Vector(ax.tolist())) @ M @ Matrix.Rotation(.16*sin(f_*.9+j*1.7), 4, "Z"); qn = T.to_quaternion()
                if last is not None and qn.dot(last) < 0: qn.negate()
                last = qn; o_.rotation_quaternion = qn; o_.location = T.translation; o_.keyframe_insert("rotation_quaternion", frame=f_); o_.keyframe_insert("location", frame=f_)
    print("LAG coral", nr, "schools", ns)
    done = B_.scatter(rnd, 13, [(b_, 1.0, 1.4, (k, k*1.25), 1.) for b_ in boats], pad=.9, gap=.9, bias=lambda d_: bottom(d_[None])[0] < -.12, sink=0); print("LAG boats", done)
    # the river that leaps over us: a rope of water with loose drops
    wm = water("DS_K2_river", 1.24, (.88, .99, 1.), rim=(.72, .95, 1.10)); wd = water("DS_K2_loose", 1.30, (.90, .99, 1.), rim=(.80, .97, 1.08), edge=(.80, .99)); t = np.linspace(-.1, 1.1, 150); ang = -1.02+t*2.04; r = 9+9.2*np.sin(np.clip(t, 0, 1)*pi)**.8; r[(t < 0) | (t > 1)] = 8.6; ctr = np.stack([np.sin(ang)*r, 2.4+2.2*np.sin(t*5), np.cos(ang)*r], 1); V2, F2, u = tube(ctr, .50+.16*np.sin(t*23)+.12*np.sin(t*51+1), 28); nn = V2-ctr[u]; V2 = V2+nn*(fbm(V2, .9, 3, 2)*.55)[:, None]; J = Join(); J.add(V2, F2, 0); S_, SF = ico(3)
    for q in range(520): kk = rnd.integers(4, 146); J.add(S_*float(np.clip(rnd.lognormal(-3.15, .6), .014, .11))+ctr[kk]+rnd.normal(0, 1, 3)*.62, SF, 1)
    o = J.make("DS_2_river", [wm, wd], True, col=c); o.matrix_world = B_.M0
    # a corkscrew of water round the way out
    cs = MB(1); t = np.linspace(0, 1, 260); cp = P.spline(np.arange(len(B_.cam)), B_.cam, np.interp(t, [0, 1], [776-B_.f[0], 788-B_.f[0]])); an = t*2*pi*2.6+.4; rr = 2.5+1.3*t; ctr = cp+np.stack([np.cos(an)*rr, 0*t, np.sin(an)*rr], 1); ctr = ctr[(np.linalg.norm(ctr, axis=1) < 32) & (np.linalg.norm(ctr, axis=1) > 10)]; n_ = len(ctr); V2, F2, u = tube(ctr, (.17+.07*np.sin(np.arange(n_)*.37)+.05*np.sin(np.arange(n_)*.9))*np.sin(np.linspace(.04, 1, n_)*pi)**.5+.01, 20); nn = V2-ctr[u]; V2 = V2+nn*(fbm(V2, .9, 3, 6)*.5)[:, None]; J = Join(); J.add(V2, F2, 0)
    for q in range(260): kk = rnd.integers(0, n_); J.add(S_*float(np.clip(rnd.lognormal(-3.4, .55), .012, .085))+ctr[kk]+rnd.normal(0, 1, 3)*.42, SF, 1)
    o = J.make("DS_2_corkscrew", [wm, wd], True, col=c); o.matrix_world = B_.M0
    for q in range(34):
        p = A([rnd.uniform(-7, 7), rnd.uniform(0, 26), rnd.uniform(11, 21)]) if q < 16 else A([rnd.uniform(-7, 7), rnd.uniform(17, 29), rnd.uniform(4, 16)]); 
        if np.min(np.linalg.norm(B_.cam-p, axis=1)) > 1.6: o = bpy.data.objects.new("DS_2_gull%d" % q, gl_); c.objects.link(o); o.matrix_world = B_.M0 @ Matrix.Translation(p.tolist()) @ Matrix.Rotation(rnd.uniform(-1, 1), 4, "Z") @ Matrix.Rotation(rnd.uniform(-.5, .5), 4, "Y") @ Matrix.Scale(rnd.uniform(.45, .7), 4)
    lamp("SUN", "DS_sun_2", c, 8.5, (1, .95, .84), direction=(-.55, -.25, .75), angle=.6, i=i, recv=c)
SKY, HALO = sky, (.75, .85, .80)
