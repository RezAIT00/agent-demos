"""Bead 5: glowing mushroom night. We glide in under one colossal cap; light pulses outward through its gills, pod houses hang from it on ropes, the ground is a town of mushroom houses."""
from ds_kit import *
CAPC, CAPR, CAPZ = A([.4, 1.5]), 16.5, 22.6                                 # axis (x, y), radius, height of the gills at the stalk
def cap_r(a): return CAPR*(1+.055*np.sin(3*a+.6)+.035*np.sin(7*a+2)+.012*np.sin(17*a))
def cap_z(q, a): return CAPZ-5.2*q**2.3+(.75*np.sin(5*a+1)+.35*np.sin(11*a))*q**5
def gill_mat():
    m, nt = new_mat("DS_K5_gill"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); x, y, z = xyz(nt, oc); f = fval(nt); x, y = x-float(CAPC[0]), y-float(CAPC[1]); r = (x*x+y*y).max(1e-4).sqrt()/CAPR; dp = out(node(nt, "ShaderNodeAttribute", attribute_name="vlit"), "Fac"); rv = out(node(nt, "ShaderNodeAttribute", attribute_name="vrnd"), "Fac")
    wob = noise(nt, oc, .35, 2)*1.3; w = ((r*15.-f*.42+wob*3).sin()*.5+.5); w = w*w*w; vein = noise(nt, vm(nt, "MULTIPLY", oc, (3., 3., .7)), 1.6, 4, .65)
    col = ramp(nt, r, [(0, (.55, .10, 1.)), (.22, (.10, .16, 1.)), (.50, (.0, .62, .85)), (.78, (.0, 1., .50)), (1, (.35, 1., .10))]); k = (dp*.85+.10)*(vein.step(.25, .75)*.75+.3)*(rv*.4+.75)*(w*1.7+.38)*(1-r.step(.92, 1.03)*.4)
    b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": mix(nt, .5, col, (.5, .7, .8)), "Roughness": .45, "Emission Color": col}); put(nt, k*.95, b.inputs["Emission Strength"]); finish(nt, b); return m
def cap_mat(tag, cols, spot, em=1.6):
    m, nt = new_mat("DS_K5_cap_"+tag); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); ge = node(nt, "ShaderNodeNewGeometry"); vo = node(nt, "ShaderNodeTexVoronoi", {"Vector": oc, "Scale": 1.25, "Randomness": .85}); d = out(vo, "Distance"); s = 1-d.step(.24, .30); n1 = noise(nt, oc, 2.2, 5); base = mix(nt, n1.step(.3, .7), cols[0], cols[1])
    b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": mix(nt, s, base, spot), "Roughness": .28, "Coat Weight": .5, "Coat Roughness": .1}); put(nt, mix(nt, s, base, spot), b.inputs["Emission Color"]); put(nt, s*em*((1-d*2.4).max(0)*.6+.5)+.10, b.inputs["Emission Strength"]); put(nt, bump(nt, s*1.2+n1*.3+noise(nt, oc, 14., 3)*.15, .06, .8), b.inputs["Normal"]); finish(nt, b); return m
def big_cap(K):
    """returns the under side (gills) and the top"""
    m = MB(5); na = 288; a = np.linspace(0, 2*pi, na+1); q = np.linspace(.0, 1, 40); Q, AA = np.meshgrid(q, a, indexing="ij"); R_ = cap_r(AA)*Q; G = np.stack([CAPC[0]+R_*np.cos(AA), CAPC[1]+R_*np.sin(AA), cap_z(Q, AA)+.05], -1); m.grid(G[:, ::-1], 0, lit=.22, smooth=True, rnd=.5)
    for j in range(216):                                                        # gills: long, half, quarter ones
        th = 2*pi*j/216+m.r.uniform(-.004, .004); q0 = (.10, .62, .36, .62)[j % 4]; q = np.linspace(q0, .985, 26); u = (q-q0)/(1-q0); dep = (1.55-.45*(j % 2))*np.sin(np.clip(u*.97+.03, 0, 1)*pi)**.5*(1-.25*u); wv = .012*np.sin(q*31+j*1.7)+.006*np.sin(q*70+j); r = cap_r(th)*q; z = cap_z(q, th); rows = []
        for v in (0, .35, .7, 1.): rows.append(np.stack([CAPC[0]+r*np.cos(th+wv*v), CAPC[1]+r*np.sin(th+wv*v), z-dep*v], -1))
        m.grid(np.stack(rows), 0, lit=np.repeat(A([.10, .30, .62, 1.05])[:, None], 26, 1), smooth=True, rnd=float(m.r.uniform(0, 1)))
    t = MB(6); q = np.concatenate([np.linspace(0, .9, 30), np.linspace(.91, 1.0, 14)]); Q, AA = np.meshgrid(q, a, indexing="ij"); th_ = np.sqrt(np.clip(1-Q**2.4, 0, 1)); G = np.stack([CAPC[0]+cap_r(AA)*Q*np.cos(AA), CAPC[1]+cap_r(AA)*Q*np.sin(AA), cap_z(Q, AA)+.05+4.6*th_+.25*np.sin(AA*9+Q*7)*Q*th_], -1); t.grid(G, 0, smooth=True)
    return m, t
def pod(m, seed, s=1.):
    """a hanging house: round, shingled, with a balcony. hangs from (0, 0, 0) downward"""
    g = np.random.default_rng(seed); L = g.uniform(1.0, 2.6); W = [(.42, .22, .10), (.30, .15, .08), (.50, .30, .15)][seed % 3]; T = [(.42, .05, .16), (.06, .22, .30), (.30, .08, .34)][seed % 3]; z0 = -L
    pipe(m, A([(0, 0, .5), (.03, .02, z0*.5), (0, 0, z0)]), .035, WOOD, 6, col=(.35, .26, .16)); lathe(m, [(.05, z0+.02), (.12, z0-.12), (.55, z0-.55), (1.10, z0-.92), (1.18, z0-1.05), (.86, z0-1.0)], TILE, sides=20, col=T)
    for k in range(4): lathe(m, [(.16+.25*k, z0-.18-.19*k), (.24+.25*k, z0-.30-.19*k), (.20+.25*k, z0-.29-.19*k)], TILE, sides=20, col=tuple(q*(1.15-.1*(k % 2)) for q in T))
    lathe(m, [(.84, z0-1.0), (.92, z0-1.35), (.90, z0-1.75), (.70, z0-2.15), (.44, z0-2.38)], PLASTER, sides=20, col=(.80, .62, .42), smooth=True); lathe(m, [(.43, z0-2.36), (.50, z0-2.38), (.48, z0-2.46), (.40, z0-2.45)], WOOD, sides=20, col=W); lathe(m, [(.41, z0-2.42), (.34, z0-2.58), (.20, z0-2.68), (.01, z0-2.72)], GLOW, sides=20, col=(1., .34, .04), lit=1.1, smooth=True); [pipe(m, A([(cos(a_)*.43, sin(a_)*.43, z0-2.43), (cos(a_)*.35, sin(a_)*.35, z0-2.60), (cos(a_)*.2, sin(a_)*.2, z0-2.70), (0, 0, z0-2.74)]), .016, WOOD, 4, col=W) for a_ in np.arange(6)*pi/3]; lathe(m, [(.93, z0-1.74), (1.24, z0-1.72), (1.26, z0-1.80), (.93, z0-1.86)], WOOD, sides=20, col=W)
    for k in range(16): a = k*pi/8; pipe(m, A([(cos(a)*1.21, sin(a)*1.21, z0-1.74), (cos(a)*1.21, sin(a)*1.21, z0-1.44)]), .018, WOOD, 4, col=W)
    lathe(m, [(1.19, z0-1.42), (1.24, z0-1.42), (1.24, z0-1.46), (1.19, z0-1.46)], WOOD, sides=24, col=W)
    for k in range(6):
        a = k*pi/3+g.uniform(-.1, .1); n0 = len(m.V); door = k == 0; h = .30 if door else .17
        for q_, (r_, mt, off, lt) in enumerate(((.20, WOOD, .0, 0), (.155, GLOW, .02, 1.5))):
            t_ = np.linspace(0, 2*pi, 17)[:-1]; ring = np.stack([0*t_+.90+off+.02, r_*np.cos(t_), z0-1.42+(h/.17 if door else 1.)*r_*np.sin(t_)*.9-(.12 if door else 0)], 1); m.poly(ring, mt, col=W if mt == WOOD else (1., .42, .07), lit=lt) if hasattr(m, "poly") else m.tris([(ring[0], ring[j], ring[j+1]) for j in range(1, 15)], np.zeros((3, 2)), mt, col=W if mt == WOOD else (1., .42, .07), lit=lt)
        pipe(m, A([(.95, -.15, z0-1.42), (.95, .15, z0-1.42)]), .012, WOOD, 4, col=W); pipe(m, A([(.95, 0, z0-1.57), (.95, 0, z0-1.27)]), .012, WOOD, 4, col=W); shift(m, n0, rz(a))
    for k in range(3): a = g.uniform(0, 6.28); p = A([cos(a)*1.16, sin(a)*1.16, z0-1.08]); lathe(m, [(.03, .08), (.08, .02), (.08, -.08), (.03, -.13)], GLOW, p-A([0, 0, .16]), 8, col=(1., .30, .04), lit=1.6)
    return L+2.6
def mhouse(m, seed, H):
    """a mushroom you can live in"""
    g = np.random.default_rng(seed); r = H*g.uniform(.16, .21); lean = A([g.normal(0, .04), g.normal(0, .04)])*H; t = np.linspace(0, 1, 12); prof = [(r*(1.35-.75*q+.35*q*q), q*H*.72-.4) for q in t]; lathe(m, prof, PLASTER, sides=24, col=(.78, .66, .52), smooth=True); R_ = H*g.uniform(.42, .56); zc = H*.66
    lathe(m, [(R_*q, zc+R_*(.62*np.sqrt(max(0, 1-q**2.2)))-.12*R_*q**3) for q in np.linspace(.001, 1, 18)][::-1], SPOT, sides=36, smooth=True); n0 = len(m.V)
    for j in range(44): a = j*2*pi/44; c_, s_ = cos(a), sin(a); q = np.linspace(.32, .98, 7); G = np.stack([np.stack([R_*q*c_, R_*q*s_, zc-.12*R_*q**3-v*R_*.13*np.sin(np.clip(q, 0, 1)*pi)**.6], -1) for v in (0, 1.)]); m.grid(G, GLOW, col=np.broadcast_to(A([.02, .75, .62]) if seed % 2 else A([.75, .08, .85]), (2, 7, 3)), lit=np.stack([np.full(7, .12), np.full(7, .55)]), smooth=True)
    lathe(m, [(R_*.98, zc-.12*R_), (r*.9, zc+.02*R_)], CLOTH, sides=36, col=(.10, .16, .20))
    for k in range(7):
        a = g.uniform(0, 6.28) if k else 0.; z = (H*.13 if k == 0 else g.uniform(.24, .54)*H); w = r*.34 if k == 0 else r*.24; h = r*.62 if k == 0 else r*.30; q = (z+.4)/(H*.72); rr = r*(1.35-.75*q+.35*q*q)*1.02; n0 = len(m.V); t_ = np.linspace(0, 2*pi, 15)[:-1]
        for s_, mt, of in ((1.28, WOOD, 0), (1., GLOW, .03)): ring = np.stack([0*t_+rr+of+.03, w*s_*np.cos(t_), z+h*s_*np.sin(t_)], 1); m.tris([(ring[0], ring[j], ring[j+1]) for j in range(1, 13)], np.zeros((3, 2)), mt, col=(.24, .13, .07) if mt == WOOD else (1., .40, .06), lit=1.5 if mt == GLOW else 0)
        pipe(m, A([(rr+.08, -w, z), (rr+.08, w, z)]), w*.07, WOOD, 4, col=(.2, .11, .06)); pipe(m, A([(rr+.08, 0, z-h), (rr+.08, 0, z+h)]), w*.07, WOOD, 4, col=(.2, .11, .06)); shift(m, n0, rz(a))
    pipe(m, A([(r*.3, r*.2, zc+R_*.4), (r*.3, r*.2, zc+R_*.95)]), r*.16, STONE, 8, col=(.4, .36, .34))
def shroom(m, seed, H, col):
    """a small glowing one"""
    g = np.random.default_rng(seed)
    for k in range(5):
        h = H*(1 if k == 0 else g.uniform(.3, .75)); x, y = (0, 0) if k == 0 else g.normal(0, H*.28, 2); r = h*g.uniform(.24, .4); b_ = A([(x, y, -.3), (x+h*.05, y, h*.5), (x+h*g.normal(0, .12), y+h*g.normal(0, .12), h)]); q_ = np.linspace(0, 1, 18)[:, None]; b2 = b_[0]*(1-q_)**2+2*q_*(1-q_)*(2*b_[1]-(b_[0]+b_[2])/2)+q_**2*b_[2]; q_ = q_[:, 0]
        # a grown stem: thick foot, soft bend, a torn skirt under the cap, light running down from the gills
        pipe(m, b2, h*(.036+.045*np.exp(-q_*5.5)+.012*np.exp(-((q_-.97)/.07)**2)+.0025*np.sin(q_*31+seed)), GLOW, 14, col=np.stack([np.stack([(.5*c_+.05)*(.35+.75*q_) for c_ in col], 1)]*15, 1), lit=np.repeat((.05+.24*q_**2)[:, None], 15, 1), smooth=True); top = b_[-1]; an_ = np.linspace(0, 2*pi, 33); sk = h*(.040+np.array([0, .035, .062, .080]))[:, None]*(1+.10*np.sin(an_*7+seed)*np.array([0, .3, .7, 1.])[:, None]); c3 = b2[14]
        m.grid(np.stack([c3[0]+sk*np.cos(an_), c3[1]+sk*np.sin(an_), c3[2]+h*np.repeat(np.array([.012, .004, -.014, -.045])[:, None], 33, 1)*(1+.25*np.sin(an_*7+seed))], -1), GLOW, col=tuple(.62*c_+.06 for c_ in col), lit=.30, smooth=True); lathe(m, [(r*q, r*(.75*np.sqrt(max(0, 1-q*q)))-r*.25*q**3) for q in np.linspace(.001, 1, 9)][::-1], SPOT, top, 24, smooth=True); lathe(m, [(r*.98, -r*.25), (h*.05, r*.05)], GLOW, top, 16, col=col, lit=1.15)
def fern(m, seed, H):
    g = np.random.default_rng(seed)
    for k in range(9):
        a = k*2*pi/9+g.normal(0, .2); L = H*g.uniform(.7, 1.1); t = np.linspace(0, 1, 14); c_ = np.stack([cos(a)*L*.8*t, sin(a)*L*.8*t, L*(1.1*t-.95*t**2.4)], 1); pipe(m, c_, np.linspace(.03, .006, 14)*H*.5, LEAF, 4, col=(.03, .16, .12)); s = A([-sin(a), cos(a), 0]); T_ = []
        for j in range(1, 14):
            w = L*.24*np.sin(pi*min(1, t[j]*.9+.1))**.8
            for sg in (-1, 1): p = c_[j]; q = p+s*sg*w+A([cos(a), sin(a), 0])*w*.35-Z*w*.2; T_.append((p, (p+q)/2+(c_[j]-c_[j-1])*.55, q)); T_.append((p, q, (p+q)/2-(c_[j]-c_[j-1])*.35))
        m.tris(T_, np.zeros((3, 2)), LEAF, col=(.02, .20, .15))
def sky(nt, n, f):
    x, y, z = xyz(nt, n); q = vm(nt, "ADD", vm(nt, "MULTIPLY", n, (1.3, 1.3, 2.2)), vec(nt, f*.002, 0., 0.)); g = noise(nt, q, 1.4, 7, .62, 1.); base = mix(nt, g.step(.46, .74), (.004, .001, .014), (.075, .006, .16)); base = mix(nt, noise(nt, q, 2.1, 6, .6, .6).step(.56, .78)*.7, base, (.0, .05, .11)); s = 0
    for sc, th, k in ((55., .06, 4.), (120., .05, 1.6)):
        vo = node(nt, "ShaderNodeTexVoronoi", {"Vector": n, "Scale": sc}); s = (1-out(vo, "Distance").step(th*.4, th*1.6))*bw(nt, vo.outputs["Color"]).step(.45, .9)*k+s
    return mix(nt, 1., base, mix(nt, 1., (.75, .8, 1.), grey(nt, s), "MULTIPLY"), "ADD")
SPOT = len(KN)                                                              # the first material after the kit
def build(i, c, path):
    rnd = np.random.default_rng(55); B_ = Ball(i, c, path); red = cap_mat("red", ((.30, .012, .06), (.55, .03, .10)), (.95, .42, .30), .7); blu = cap_mat("blue", ((.02, .06, .30), (.05, .02, .40)), (.05, .85, .95), 1.2); K = kit_mats("K5", 1.9)+[red]; K2 = K[:-1]+[blu]; K3 = K[:-1]+[cap_mat("violet", ((.10, .01, .30), (.30, .03, .50)), (1., .30, .85), 1.0)]; K4 = K[:-1]+[cap_mat("green", ((.005, .10, .09), (.01, .22, .12)), (.45, 1., .20), 1.0)]
    m, nt = new_mat("DS_K5_ground"); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"]); f = fval(nt); st = out(node(nt, "ShaderNodeAttribute", attribute_name="river"), "Fac"); n1 = noise(nt, oc, 1.6, 6, .62); fine = noise(nt, oc, 13., 4, .6); moss = mix(nt, n1.step(.35, .65), (.010, .045, .040), (.035, .13, .085)); moss = mix(nt, fine.step(.5, .8)*.6, moss, (.10, .22, .12)); fl = noise(nt, vm(nt, "ADD", vm(nt, "MULTIPLY", oc, (1.4, 1.4, 1.4)), vec(nt, 0., f*-.05, f*.02)), 2.2, 5, .7, 1.2); w = st.step(.45, .55)
    b = node(nt, "ShaderNodeBsdfPrincipled", {"Base Color": mix(nt, w, moss, (.0, .10, .14))}); put(nt, .85-w*.80, b.inputs["Roughness"]); put(nt, mix(nt, fl.step(.35, .75), (.0, .30, .85), (.02, 1., .70)), b.inputs["Emission Color"]); put(nt, w*(fl.step(.40, .78)*1.5+.10)+(1-w)*st.step(.25, .5)*.10, b.inputs["Emission Strength"]); put(nt, bump(nt, n1*1.3*(1-w)+fine*.35*(1-w)+fl*w*.2, .08, .9), b.inputs["Normal"]); finish(nt, b)
    V, F = ico(7); v2 = V+np.stack([fbm(V, 2., 3, 31), fbm(V, 2., 3, 32), fbm(V, 2., 3, 33)], 1)*.22; rv = np.exp(-(np.abs(v2[:, 0]-.10)/.075)**4); rv = np.maximum(rv, np.exp(-(np.abs(v2[:, 1]*.75+v2[:, 0]*.65-.2)/.05)**4)); h = fbm(V, 2.2, 5, 9)*.42*(1-rv)-.10*rv; B_.add("DS_5_ground", mesh("DS_5_ground", V*(RP+h)[:, None], F, [m], True, link=False, river=rv))
    g_, t_ = big_cap(K); B_.add("DS_5_gills", to_mesh(g_, "DS_5_gills", [gill_mat()])[0]); B_.add("DS_5_captop", to_mesh(t_, "DS_5_captop", [red])[0])
    # the stalk, with a stair and windows
    sm = MB(7); p = [A([-6.3, 2.0, 5.6]), A([-7.6, 2.2, 12.]), A([-4.6, 1.8, 17.5]), A([CAPC[0], CAPC[1], CAPZ+.4])]; t = np.linspace(0, 1, 60)[:, None]; c_ = p[0]*(1-t)**3+3*p[1]*t*(1-t)**2+3*p[2]*t*t*(1-t)+p[3]*t**3; tt = t[:, 0]; pipe(sm, c_, 1.75-1.0*tt+.55*np.clip((tt-.85)/.15, 0, 1)**2+.35*np.clip(1-tt/.12, 0, 1), PLASTER, 28, col=(.42, .40, .52), smooth=True) ; T = np.gradient(c_, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    for j in range(150):
        u = .02+.86*j/150; k = min(58, int(u*59)); a = j*.23; X = unit(np.cross(T[k], A([0, 1., 0]))); Y = np.cross(T[k], X); d = X*cos(a)+Y*sin(a); r = 1.75-1.0*u; n0 = len(sm.V); box(sm, r*.9, r+.55, -.17, .17, -.035, .035, WOOD, col=(.34, .20, .11)); shift(sm, n0, np.stack([d, np.cross(T[k], d), T[k]], 1), c_[k]+(c_[k+1]-c_[k])*(u*59-k))
        if j % 6 == 0: n0 = len(sm.V); lathe(sm, [(.02, .10), (.07, .05), (.07, -.07), (.02, -.1)], GLOW, (r+.5, 0, .55), 8, col=(1., .34, .05), lit=1.6); pipe(sm, A([(r+.5, 0, 0), (r+.5, 0, .5)]), .018, WOOD, 4, col=(.2, .12, .07)); shift(sm, n0, np.stack([d, np.cross(T[k], d), T[k]], 1), c_[k])
    for j in range(44):                                                         # people live in the stalk: round windows and little doors along the stair
        u = .05+.80*j/44; k = min(58, int(u*59)); a = (u-.02)/.86*150*.23+.35+(j % 3-1)*.5; X = unit(np.cross(T[k], A([0, 1., 0]))); Y = np.cross(T[k], X); d = X*cos(a)+Y*sin(a); r = 1.75-1.0*u+.35*max(0, 1-u/.12); n0 = len(sm.V); w = .16+.07*(j % 2); t_ = np.linspace(0, 2*pi, 19)[:-1]
        lathe(sm, [(w*1.32, -.10), (w*1.36, .05), (w*1.02, .07), (w*1.0, .0)], WOOD, sides=18, col=(.30, .17, .09)); sm.tris([(A([0, 0, .035]), A([w*1.02*cos(t_[q]), w*1.02*sin(t_[q]), .035]), A([w*1.02*cos(t_[(q+1) % 18]), w*1.02*sin(t_[(q+1) % 18]), .035])) for q in range(18)], np.zeros((3, 2)), GLOW, col=(1., .42, .06), lit=1.25); pipe(sm, A([(-w, 0, .05), (w, 0, .05)]), .013, WOOD, 4, col=(.2, .11, .06)); pipe(sm, A([(0, -w, .05), (0, w, .05)]), .013, WOOD, 4, col=(.2, .11, .06)); shift(sm, n0, np.stack([np.cross(T[k], d), T[k], d], 1), c_[k]+d*(r-.02)+T[k]*.55)
    B_.add("DS_5_stalk", to_mesh(sm, "DS_5_stalk", K)[0])
    # houses that hang from the gills
    pods = []
    for q in range(6): mb = MB(q); hh = pod(mb, 20+q); pods.append((to_mesh(mb, "DS_5_pod%d" % q, K)[0], hh))
    done = []; 
    for _ in range(4000):
        if len(done) >= 46: break
        q = np.sqrt(rnd.uniform(.03, .93)); a = rnd.uniform(0, 2*pi); xy = CAPC+cap_r(a)*q*A([cos(a), sin(a)]); me, hh = pods[rnd.integers(0, 6)]; k = rnd.uniform(.50, .92); top = A([xy[0], xy[1], cap_z(q, a)-.5]); lo = top[2]-hh*k; zz = np.linspace(top[2], lo-.2, 12); dm = min(np.min(np.linalg.norm(B_.cam-A([xy[0], xy[1], z_]), axis=1)) for z_ in zz)
        if dm < 1.05*k+.95 or np.linalg.norm(A([xy[0], xy[1], lo])) < 12.4 or np.min(np.linalg.norm(c_-A([xy[0], xy[1], lo+1]), axis=1)) < 2.9 or any(np.linalg.norm(xy-o_) < 2.5*max(k, .7) for o_ in done): continue
        done.append(xy); o = bpy.data.objects.new("DS_5_hang%02d" % len(done), me); c.objects.link(o); o.matrix_world = B_.world(Matrix.Translation(top.tolist()) @ Matrix.Rotation(rnd.uniform(0, 6.28), 4, "Z") @ Matrix.Scale(k, 4))
        if len(done) <= 7: pass
    # threads of light that hang from the rim
    td = MB(8); nd = 0
    for _ in range(420):
        q = rnd.choice([rnd.uniform(.9, .985), rnd.uniform(.2, .98)], p=[.7, .3]); a = rnd.uniform(0, 2*pi); xy = CAPC+cap_r(a)*q*A([cos(a), sin(a)]); L = rnd.uniform(1., 5.); z = cap_z(q, a)-.2; zz = np.linspace(z, z-L, 9); P_ = np.stack([xy[0]+.05*np.sin(zz*2+a), xy[1]+.05*np.cos(zz*1.7+a), zz], 1)
        if np.min(np.linalg.norm(B_.cam[:, None]-P_[None], axis=2)) < .85 or np.min(np.linalg.norm(P_, axis=1)) < 11: continue
        pipe(td, P_, .010, GLOW, 4, col=(.02, .7, .9), lit=.35); cc = [(.02, .8, 1.), (.1, 1., .4), (.8, .15, 1.)][nd % 3]
        for j in range(2, 9, 2): lathe(td, [(.005, .07), (.04, .015), (.045, -.02), (.005, -.06)], GLOW, P_[j], 6, col=cc, lit=1.5)
        nd += 1
    B_.add("DS_5_threads", to_mesh(td, "DS_5_threads", K)[0]); k = .27
    hs = []
    for q in range(8): H_ = (7.5, 10., 6., 12., 8.5, 7., 11., 9.)[q]; mb = MB(q); mhouse(mb, 40+q, H_); hs.append((to_mesh(mb, "DS_5_house%d" % q, K if q % 3 else K2)[0], H_*.40, H_*1.05, (k*.85, k*1.25), 1.))
    sh = []
    for q, cc in enumerate([(.0, .75, .95), (.05, 1., .35), (.85, .08, .75), (.35, .15, 1.), (1., .30, .05)]): H_ = (5., 7., 4., 9., 3.5)[q]; mb = MB(q); shroom(mb, 60+q, H_, cc); sh.append((to_mesh(mb, "DS_5_shroom%d" % q, [K, K2, K3, K4, K][q])[0], H_*.24, H_*1.1, (k*.7, k*1.5), 1.))
    fr = []
    for q in range(3): mb = MB(q); fern(mb, 70+q, 3.); fr.append((to_mesh(mb, "DS_5_fern%d" % q, K)[0], 1.5, 1.6, (k*.7, k*1.3), 1.))
    a = B_.scatter(rnd, 40, hs, pad=.74, sink=.04); b_ = B_.scatter(rnd, 130, sh, pad=.55, gap=.9, sink=.03); d_ = B_.scatter(rnd, 170, fr, pad=.42, gap=.8, sink=.02); print("MUSH pods", len(done), "threads", nd, "houses", a, "shrooms", b_, "ferns", d_)
    sp = MB(1); S_, SF = ico(3); sp.add(S_, SF, np.zeros((3, 2)), GLOW, col=(.30, 1., .55), lit=1.8); swarm("DS_5_spores", B_, to_mesh(sp, "DS_5_spore", K)[0], 5200, lambda r, n: (9.8+np.abs(r.normal(0, 1, n))*7, r.uniform(-12, 19, n)), unit(A([.15, .2, .95])), .010, rnd, scale=(.014, .042), clear=.7); s2 = MB(1); s2.add(S_, SF, np.zeros((3, 2)), GLOW, col=(1., .36, .05), lit=2.); swarm("DS_5_fireflies", B_, to_mesh(s2, "DS_5_firefly", K)[0], 900, lambda r, n: (9.8+np.abs(r.normal(0, 1, n))*4, r.uniform(-10, 14, n)), unit(A([-.25, .3, .9])), .016, rnd, scale=(.02, .05), clear=.7)
    for q, (xy, z, col, e) in enumerate([((0, -9), 16.2, (.03, .75, 1.), 420.), ((8, 3), 16.4, (.05, 1., .50), 380.), ((-8, 5), 16.6, (.45, .15, 1.), 380.), ((0, 11), 16.2, (.03, .9, .8), 420.), ((3, -2), 19.2, (.10, .30, 1.), 260.)]): lamp("POINT", "DS_gl_5_%d" % q, c, e, col, loc=(xy[0], xy[1], z), radius=2.2, i=i, recv=c)
    lamp("SUN", "DS_rim_5", c, .55, (.55, .20, 1.), direction=(.7, .55, .1), angle=8., i=i, recv=c); lamp("SUN", "DS_rim2_5", c, .35, (1., .25, .45), direction=(-.7, -.5, -.3), angle=20., i=i, recv=c)
SKY, HALO = sky, (.45, .16, .05)
