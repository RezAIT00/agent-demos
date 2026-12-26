"""DEWSTRING kit: mesh builder with uv + colour, textured materials, trees, petals, placement on a ball."""
from ds_beads import *
import importlib.util, glob
def _load(name, f): sp = importlib.util.spec_from_file_location(name, os.path.join(HERE, "lib", f)); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m
XV = _load("xm_village", "xm_village.py"); MB, to_mesh, vnoise = XV.MB, XV.to_mesh, XV.vnoise
Z = A([0, 0, 1.]); RP = 9.                                                   # planet radius

# ------------------------------------------------------------ textures and materials
def img(asset, kind, prj=(EM, XM, ROOT)):
    alias = dict(diff=("diff", "diffuse", "Color"), nor=("nor_gl",), rough=("rough", "Roughness"), disp=("disp",))[kind]
    for p in prj:
        for res in ("2k", "1k", "4k"):
            for a in alias:
                f = os.path.join(p, "downloads", "polyhaven", asset, res, "%s_%s_%s.jpg" % (asset, a, res))
                if os.path.exists(f):
                    n = "DS_%s_%s" % (asset, kind); im = bpy.data.images.get(n)
                    if not im:
                        im = bpy.data.images.load(f); im.name = n
                        if kind != "diff": im.colorspace_settings.name = "Non-Color"
                    return im
    raise FileNotFoundError(asset+" "+kind)
def tex(nt, asset, kind, v, box=False, blend=.3):
    n = node(nt, "ShaderNodeTexImage", {"Vector": v}, image=img(asset, kind))
    if box: n.projection = "BOX"; n.projection_blend = blend
    return E(nt, n.outputs[0])
def bw(nt, c): return out(node(nt, "ShaderNodeRGBToBW", {0: c}))
def grey(nt, v): return out(node(nt, "ShaderNodeCombineColor", {0: v, 1: v, 2: v}))
def hsv(nt, c, h=.5, s=1., v=1.): return out(node(nt, "ShaderNodeHueSaturation", {"Hue": h, "Saturation": s, "Value": v, "Color": c}))
def bump(nt, h, dist=.02, st=1., nrm=None):
    b = node(nt, "ShaderNodeBump", {"Height": h, "Distance": dist, "Strength": st})
    if nrm is not None: put(nt, nrm, b.inputs["Normal"])
    return out(b)
def nmap(nt, asset, v, s=1.): return out(node(nt, "ShaderNodeNormalMap", {"Color": tex(nt, asset, "nor", v), "Strength": s}, uv_map="UVMap"))
WOOD, TILE, PLASTER, STONE, SAND, THATCH, LEAF, PETAL, GLOW, BARK, CLOTH, GOLD, DARK, RUBBLE, PAPER, FLAME = range(16)
KN = "wood tile plaster stone sand thatch leaf petal glow bark cloth gold dark rubble paper flame".split()
def kit_mats(tag="K", glow=6., over={}):
    """one set of materials; vcol (face colour), vrnd (face random), uv in metres"""
    ms = []
    for nm in KN:
        nm_ = "DS_%s_%s" % (tag, nm); m = bpy.data.materials.get(nm_)
        if m: ms.append(m); continue
        m, nt = new_mat(nm_); ms.append(m); uv = E(nt, node(nt, "ShaderNodeUVMap", uv_map="UVMap").outputs[0]); r = out(node(nt, "ShaderNodeAttribute", attribute_name="vrnd"), "Fac"); col = E(nt, node(nt, "ShaderNodeAttribute", attribute_name="vcol").outputs["Color"]); oc = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Object"])
        lit = out(node(nt, "ShaderNodeAttribute", attribute_name="vlit"), "Fac"); s = lambda k: vm(nt, "SCALE", uv, 1./k); b = node(nt, "ShaderNodeBsdfPrincipled", {"Roughness": .6}); I = b.inputs; sh = b
        mul = lambda c, g, lo, hi, a=.05, z=.45: mix(nt, 1., c, grey(nt, g.step(a, z, lo, hi)), "MULTIPLY"); med = noise(nt, oc, 1.4, 4)
        if nm == "wood": g = bw(nt, tex(nt, "rough_wood", "diff", s(1.6))); put(nt, mix(nt, med.step(.5, .75)*.4, mul(col, g*(r*.5+.75), .35, 1.6, .03, .42), (.05, .035, .025)), I["Base Color"]); put(nt, nmap(nt, "rough_wood", s(1.6)), I["Normal"]); I["Roughness"].default_value = .62
        elif nm == "tile": g = noise(nt, oc, 5., 4); c = mix(nt, g.step(.45, .75)*.5, hsv(nt, col, r*.03+.485, 1., r*.7+.62), vm(nt, "SCALE", col, .45)); put(nt, c, I["Base Color"]); put(nt, r*.22+.24, I["Roughness"]); I["Coat Weight"].default_value = .25; I["Coat Roughness"].default_value = .2; x, y, _ = xyz(nt, uv); saw = out(node(nt, "ShaderNodeMath", {0: y*3.3}, operation="FRACT")); put(nt, bump(nt, saw+g*.4, .05, .8), I["Normal"])
        elif nm == "plaster": g = bw(nt, tex(nt, "white_rough_plaster", "diff", s(2.4))); put(nt, mix(nt, med.step(.5, .72)*.35, mul(col, g, .68, 1.1, .05, .6), (.34, .27, .19)), I["Base Color"]); put(nt, nmap(nt, "white_rough_plaster", s(2.4)), I["Normal"]); I["Roughness"].default_value = .88
        elif nm == "stone": put(nt, mix(nt, 1., hsv(nt, tex(nt, "stone_wall_04", "diff", s(2.)), .5, .35, r*.6+1.5), col, "MULTIPLY"), I["Base Color"]); put(nt, nmap(nt, "stone_wall_04", s(2.), 1.3), I["Normal"]); I["Roughness"].default_value = .8
        elif nm == "sand": g = bw(nt, tex(nt, "white_rough_plaster", "diff", s(3.))); c = mul(col, g*(r*.3+.85), .66, 1.15, .05, .6); put(nt, mix(nt, noise(nt, vm(nt, "MULTIPLY", oc, (1., 1., .22)), 1.7, 4).step(.5, .7)*.45, c, vm(nt, "SCALE", col, .5)), I["Base Color"]); put(nt, nmap(nt, "white_rough_plaster", s(3.), 1.4), I["Normal"]); I["Roughness"].default_value = .92
        elif nm == "thatch": g = bw(nt, tex(nt, "thatch_roof_angled", "diff", s(1.7))); put(nt, mul(col, g*(r*.5+.75), .25, 1.7, .02, .35), I["Base Color"]); put(nt, nmap(nt, "thatch_roof_angled", s(1.7), 1.5), I["Normal"]); I["Roughness"].default_value = .85
        elif nm in ("leaf", "petal"):
            c = hsv(nt, col, r*.03+.485, 1., r*.5+.75); put(nt, c, I["Base Color"]); I["Roughness"].default_value = .45 if nm == "leaf" else .6; tr = node(nt, "ShaderNodeBsdfTranslucent", {"Color": hsv(nt, c, .49 if nm == "leaf" else .5, 1.1, 1.5 if nm == "leaf" else 1.15)}); sh = mixs(nt, .42 if nm == "leaf" else .5, b, tr)
        elif nm == "glow":                                                          # lit from inside: hot in the middle, deeper and darker toward the edge
            fa = out(node(nt, "ShaderNodeLayerWeight", {"Blend": .35}), "Facing"); deep = mix(nt, 1., col, col, "MULTIPLY"); put(nt, mix(nt, fa.step(.05, .75), col, deep), I["Emission Color"]); put(nt, col, I["Base Color"]); put(nt, lit*(r*.5+.65)*(1-fa.step(.1, .95)*.62)*glow, I["Emission Strength"]); I["Roughness"].default_value = .3
        elif nm == "paper":                                                         # paper lantern: a flame low inside, ribs, fibres. uv: u 0..1 round, v 0..1 up
            x, y, _ = xyz(nt, uv); fa = out(node(nt, "ShaderNodeLayerWeight", {"Blend": .4}), "Facing"); q = (y-.36)*3.1; heat = (q*q*-1).exp()*(1-fa.step(.05, .95)*.75); fi = noise(nt, vec(nt, x*26., y*9., r*9), 1., 5, .7)*.7+noise(nt, vec(nt, x*7., y*46., r*5), 1., 3)*.3; rib = (out(node(nt, "ShaderNodeMath", {0: y*13.}, operation="FRACT"))-.5).abs().step(.36, .49); k_ = (fi.step(.30, .70)*.55+.50)*(1-rib*.55)
            c = mix(nt, (heat*fi.step(.2, .6)).step(.10, .85), vm(nt, "MULTIPLY", col, (.95, .62, .5)), (1., .56, .14)); put(nt, c, I["Emission Color"]); put(nt, col, I["Base Color"]); put(nt, (heat*1.15+.17)*k_*lit*(r*.35+.80)*glow*.62, I["Emission Strength"]); I["Roughness"].default_value = .6; put(nt, bump(nt, fi*.5-rib, .02, .6), I["Normal"])
        elif nm == "flame":                                                         # a tongue of fire: see-through at its edges and tip, torn by noise that climbs with the frames. uv: u 0..1 round, v 0..1 up
            x, y, _ = xyz(nt, uv); fa = out(node(nt, "ShaderNodeLayerWeight", {"Blend": .5}), "Facing"); a_ = x*6.28318; nz = noise(nt, vec(nt, a_.cos()*.75+r*37., a_.sin()*.75, y*2.6-fval(nt)*.13), 1., 5, .62)
            heat = (1-fa)*.88+(nz-.5)*2.3-y*.72+.16; c = ramp(nt, heat, [(.10, (.55, .020, .001)), (.36, (1., .13, .003)), (.66, (1., .34, .008)), (1., (1., .60, .06))])
            em = node(nt, "ShaderNodeEmission", {0: c, 1: heat.step(.1, 1.1, .55, 2.2)*lit}); sh = mixs(nt, heat.step(.10, .42)*(1-y.step(.86, 1.)), node(nt, "ShaderNodeBsdfTransparent"), em)
        elif nm == "bark": g = bw(nt, tex(nt, "bark_brown_02", "diff", s(1.4))); put(nt, mul(col, g, .4, 1.6, .03, .4), I["Base Color"]); put(nt, nmap(nt, "bark_brown_02", s(1.4), 1.5), I["Normal"]); I["Roughness"].default_value = .85
        elif nm == "cloth": put(nt, col, I["Base Color"]); I["Roughness"].default_value = .85; tr = node(nt, "ShaderNodeBsdfTranslucent", {"Color": col}); sh = mixs(nt, .4, b, tr)
        elif nm == "gold": put(nt, mix(nt, med, (.95, .55, .16), (.55, .30, .09)), I["Base Color"]); I["Metallic"].default_value = 1; I["Roughness"].default_value = .24
        elif nm == "dark": put(nt, vm(nt, "SCALE", col, .25), I["Base Color"]); I["Roughness"].default_value = .12
        elif nm == "rubble": put(nt, mix(nt, 1., hsv(nt, tex(nt, "rock_face_03", "diff", vm(nt, "SCALE", oc, .5), True), .5, .4, 1.7), col, "MULTIPLY"), I["Base Color"]); I["Roughness"].default_value = .8; put(nt, bump(nt, noise(nt, oc, 3., 6, .65), .12, .8), I["Normal"])
        finish(nt, sh)
    return ms

# ------------------------------------------------------------ builder extras
def box(m, x0, x1, y0, y1, z0, z1, mat, **k): m.hexa([(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)], mat, **k)
def pipe(m, P_, r, mat, sides=8, **k):
    V, F, u = tube(P_, r, sides); n = len(P_); m.grid(np.concatenate([V.reshape(n, sides, 3), V.reshape(n, sides, 3)[:, :1]], 1), mat, **k)
def lathe(m, prof, mat, c=(0, 0, 0), sides=20, squash=1., **k):
    """prof: (r, z) list"""
    p = np.asarray(prof, float); a = np.linspace(0, 2*pi, sides+1); m.grid(np.stack([p[:, 0, None]*np.cos(a), p[:, 0, None]*np.sin(a)*squash, np.repeat(p[:, 1, None], sides+1, 1)], -1)+np.asarray(c), mat, out=None, **k)
def shift(m, n0, M, t=(0, 0, 0)):
    """transform everything added to builder m since block n0"""
    for i in range(n0, len(m.V)): m.V[i] = m.V[i] @ np.asarray(M).T+np.asarray(t)
def rz(a): return A([(cos(a), -sin(a), 0), (sin(a), cos(a), 0), (0, 0, 1.)])

# ------------------------------------------------------------ trees
def limbs(rnd, p, d, L, r, lvl, kids=(4, 4, 3), up=.12, wob=.35, out_=None, spread=(.6, 1.1)):
    """recursive branches -> list of (points, radii, level)"""
    out_ = [] if out_ is None else out_; n = 7; P_ = [p]; q = p; dd = d
    for k in range(n-1): dd = unit(dd+rnd.normal(0, wob/n, 3)*2+Z*up/n*2); q = q+dd*L/(n-1); P_.append(q)
    P_ = A(P_); R_ = r*np.linspace(1, .55 if lvl < len(kids) else .15, n); out_.append((P_, R_, lvl))
    if lvl < len(kids):
        for k in range(kids[lvl]):
            t = rnd.uniform(.45, 1.) if k else 1.; i = min(n-2, int(t*(n-1))); b = P_[i]+(P_[i+1]-P_[i])*rnd.random(); T = unit(P_[i+1]-P_[i]); s = unit(np.cross(T, rnd.normal(0, 1, 3))); a = rnd.uniform(*spread)*(.45 if k == 0 else 1)
            limbs(rnd, b, unit(T*cos(a)+s*sin(a)), L*rnd.uniform(.55, .8), r*.55*(1.1-.4*t), lvl+1, kids, up, wob, out_, spread)
    return out_
def along(rnd, L, per, lvls, jitter):
    """random points along the thin branches"""
    P_ = []
    for p, r, l in L:
        if l in lvls:
            n = max(1, int(per*np.linalg.norm(p[-1]-p[0]))); t = rnd.uniform(.1, 1.02, n)*(len(p)-1); i = np.minimum(t.astype(int), len(p)-2); P_.append(p[i]+(p[i+1]-p[i])*(t-i)[:, None]+rnd.normal(0, jitter, (n, 3)))
    return np.concatenate(P_)
def frames(N_, rnd):
    """random tangent frames for normals N_ (n,3)"""
    N_ = N_/np.linalg.norm(N_, axis=1)[:, None]; a = rnd.normal(0, 1, N_.shape); X = np.cross(N_, a); X /= np.linalg.norm(X, axis=1)[:, None]; return X, np.cross(N_, X), N_
def flowers(m, C_, N_, size, cols, rnd, petals=5, cup=.35, mat=PETAL):
    """real little blossoms: 5 notched, cupped petals each"""
    n = len(C_); X, Y, N_ = frames(N_, rnd); size = np.broadcast_to(size, n)[:, None, None]; prof = A([(0, 0), (.62, .34), (1., .13), (1., -.13), (.62, -.34)]); lift = A([0, .5, 1., 1., .5])*cup; V = []
    for k in range(petals):
        a = 2*pi*k/petals; x = prof[:, 0]*cos(a)-prof[:, 1]*sin(a); y = prof[:, 0]*sin(a)+prof[:, 1]*cos(a); V.append(C_[:, None]+size*(X[:, None]*x[None, :, None]+Y[:, None]*y[None, :, None]+N_[:, None]*lift[None, :, None]))
    V = np.stack(V, 1).reshape(-1, 3); idx = np.arange(n*petals)[:, None]*5; F4 = idx+A([1, 2, 3, 4]); F3 = idx+A([0, 1, 4]); c = np.repeat(np.asarray(cols)[rnd.integers(0, len(cols), n)]*rnd.uniform(.85, 1.12, (n, 1)), petals, 0); rr = np.repeat(rnd.random(n), petals)
    m.add(V, F4, np.zeros((4, 2)), mat, rnd=rr, col=np.clip(c, 0, 1)); nv = len(V); m.F[-1:] = [m.F[-1]]; m.F.append((F3+m.nv-nv, np.zeros((len(F3), 3, 2), np.float32), mat, rr.astype(np.float32), np.clip(c*A([.95, .6, .7]), 0, 1).astype(np.float32), np.ones((len(F3), 3), np.float32), False))
def leaves(m, C_, N_, L, W, cols, rnd, mat=LEAF, fold=.18, droop=.15):
    """folded leaves (4 tris)"""
    n = len(C_); X, Y, N_ = frames(N_, rnd); L = np.broadcast_to(L, n)[:, None, None]; W = np.broadcast_to(W, n)[:, None, None]
    x = A([0, .45, 1., .45, .5]); y = A([0, .5, 0, -.5, 0]); z = A([0, fold, -droop, fold, 0]); V = (C_[:, None]+L*(X[:, None]*x[None, :, None]+N_[:, None]*z[None, :, None])+W*Y[:, None]*y[None, :, None]).reshape(-1, 3)
    i = np.arange(n)[:, None]*5; F = np.concatenate([i+A(t) for t in ((0, 4, 1), (1, 4, 2), (0, 3, 4), (3, 2, 4))]); c = np.clip(np.asarray(cols)[rnd.integers(0, len(cols), n)]*rnd.uniform(.75, 1.2, (n, 1)), 0, 1); m.add(V, F, np.zeros((3, 2)), mat, rnd=np.tile(rnd.random(n), 4), col=np.tile(c, (4, 1)))
def bark_limbs(m, L, col, sides=(12, 8, 6, 4), mat=BARK):
    for p, r, l in L: pipe(m, p, r, mat, sides[min(l, len(sides)-1)], col=col)

# ------------------------------------------------------------ on the ball
class Ball:
    """places things on planet i; keeps clear of the lens"""
    def __init__(s, i, c, path): s.i, s.c = i, c; s.fr = frame_of(i); s.f, s.cam = cam_local(i, path); s.taken = []; s.M0 = Matrix.Translation(P.C[i].tolist()) @ Matrix(s.fr.tolist()).to_4x4(); s.n = 0
    def world(s, M): return s.M0 @ M
    def basis(s, n, yaw=0.):
        n = unit(n); a = A([0, 1., 0]) if abs(n[1]) < .95 else A([1., 0, 0]); x = unit(np.cross(a, n)); y = np.cross(n, x); return np.stack([x*cos(yaw)+y*sin(yaw), -x*sin(yaw)+y*cos(yaw), n], 1)
    def free(s, n, rad, pad=1.): n = unit(n); return all(np.arccos(np.clip(n@q, -1, 1))*RP > (rad+r)*pad for q, r in s.taken)
    def clear(s, n, rad, h, gap=1.3):
        """does a thing of radius rad and height h on direction n stay away from the lens?"""
        n = unit(n); t = np.clip(s.cam @ n, 0, RP+h); return np.min(np.linalg.norm(s.cam-t[:, None]*n, axis=1)) > rad+gap
    def put(s, me, n, yaw=0., k=1., sink=0., rad=None, tilt=0., name=None, r0=RP, take=True):
        B_ = s.basis(n, yaw)
        if tilt: B_ = B_ @ np.asarray(Matrix.Rotation(tilt, 3, "X"))
        n = unit(n); M = Matrix(np.block([[B_*k, (n*(r0-sink))[:, None]], [np.zeros((1, 3)), 1.]]).tolist()); s.n += 1; o = bpy.data.objects.new(name or "DS_%d_%03d" % (s.i+1, s.n), me); s.c.objects.link(o); o.matrix_world = s.world(M)
        if rad and take: s.taken.append((n, rad))
        return o
    def add(s, name, me): o = bpy.data.objects.new(name, me); s.c.objects.link(o); o.matrix_world = s.M0; return o
    def scatter(s, rnd, n, items, tries=40, pad=1., gap=1.3, bias=None, sink=.08, **k):
        """items: (mesh, footprint radius, height, scale range, weight). Poisson-like, biggest first"""
        done = 0; W = A([q[4] for q in items], float); W /= W.sum()
        for _ in range(n*tries):
            if done >= n: break
            q = items[rnd.choice(len(items), p=W)]; d = rnd.normal(0, 1, 3); d = unit(d); sc = rnd.uniform(*q[3])
            if bias is not None and not bias(d): continue
            if s.free(d, q[1]*sc, pad) and s.clear(d, q[1]*sc, q[2]*sc, gap): s.put(q[0], d, rnd.uniform(0, 2*pi), sc, sink, q[1]*sc, **k); done += 1
        return done
def ground(ball, name, mat, h=None, sub=7):
    """planet surface; h(V unit) -> height offset (units)"""
    V, F = ico(sub); d = h(V) if h else 0; me = mesh(name, V*(RP+np.asarray(d))[..., None] if np.ndim(d) else V*RP, F, [mat], True, link=False); return ball.add(name, me)
def fbm(V, scale, oct_=4, seed=0):
    """noise on points (n,3), ~ -1..1"""
    s = 0; a = 1; t = 0
    for k in range(oct_): q = V*scale*2**k+seed*7.3; s = s+a*(vnoise(q[:, 0]+q[:, 2]*.71, q[:, 1]-q[:, 2]*.53, seed+k)+vnoise(q[:, 1]*.9+3+q[:, 0]*.3, q[:, 2]*1.1, seed+k+50))*.7; t += a; a *= .5
    return s/t

# ------------------------------------------------------------ sky helpers
def env(nt, d, f, rot=(0, 0, 0)):
    im = bpy.data.images.get("DS_env_"+os.path.basename(f)) or bpy.data.images.load(f); im.name = "DS_env_"+os.path.basename(f); im.colorspace_settings.name = "Linear Rec.709"
    m = node(nt, "ShaderNodeMapping", {"Vector": d, "Rotation": tuple(radians(a) for a in rot)}); return E(nt, node(nt, "ShaderNodeTexEnvironment", {"Vector": m.outputs[0]}, image=im).outputs[0])
def swarm(name, ball, src_me, n, radii, axis, speed, rnd, scale=(.05, .12), tumble=.25, clear=1.2, flat=None, wave=.6):
    """thousands of small things circling the planet: radii(rnd, n) -> r, height. Frame driven"""
    a = rnd.uniform(0, 2*pi, n); r, h = radii(rnd, n); w = speed*(18/np.maximum(r, 6))**1.2*rnd.uniform(.8, 1.2, n); X = unit(np.cross(axis, A([.3, 1, .2]))); Y = np.cross(axis, X)
    # keep clear of the lens
    f = ball.f[:, None]; an = a+w*(f-ball.f[0]); q = r[None, :, None]*(np.cos(an)[..., None]*X+np.sin(an)[..., None]*Y)+(h[None]+wave*np.sin(an*3+r))[..., None]*axis; dmin = np.min(np.linalg.norm(q-ball.cam[:, None], axis=2), axis=0); k = dmin > clear; a, r, h, w = a[k], r[k], h[k], w[k]; n = len(a)
    me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set("co", np.zeros(n*3, np.float32))
    for q_, v in dict(a=a-w*ball.f[0], r=r, h=h, w=w, s=rnd.uniform(*scale, n), p=rnd.uniform(0, 6.28, n)).items(): me.attributes.new(q_, "FLOAT", "POINT").data.foreach_set("value", v.astype(np.float32))
    o = ball.add(name, me); src = bpy.data.collections.get(name+"_src") or coll(name+"_src", ball.c); so = bpy.data.objects.new(name+"_srcob", src_me); src.objects.link(so); src.hide_render = True
    g, gi, go = geo_tree(name); f = frame_value(g); an = attr(g, "a")+attr(g, "w")*f; rr, hh, p = attr(g, "r"), attr(g, "h"), attr(g, "p"); c_, s_ = an.cos()*rr, an.sin()*rr; z = hh+(an*3+rr).sin()*wave
    pos = vm(g, "ADD", vm(g, "ADD", vm(g, "SCALE", tuple(X), c_), vm(g, "SCALE", tuple(Y), s_)), vm(g, "SCALE", tuple(axis), z)); st = node(g, "GeometryNodeSetPosition"); g.links.new(gi.outputs[0], st.inputs[0]); put(g, pos, st.inputs["Position"])
    mp = node(g, "GeometryNodeMeshToPoints"); g.links.new(st.outputs[0], mp.inputs[0]); ci = node(g, "GeometryNodeCollectionInfo", {"Separate Children": True, "Reset Children": True}); ci.inputs["Collection"].default_value = src
    ip = node(g, "GeometryNodeInstanceOnPoints"); g.links.new(mp.outputs["Points"], ip.inputs["Points"]); g.links.new(ci.outputs[0], ip.inputs["Instance"]); put(g, vec(g, p*7+f*tumble, p*13+f*tumble*.7, p*3+f*tumble*.4), ip.inputs["Rotation"]); k = attr(g, "s"); put(g, vec(g, k, k, k), ip.inputs["Scale"]); g.links.new(ip.outputs[0], go.inputs[0]); o.modifiers.new("swarm", "NODES").node_group = g; print("SWARM", name, n); return o
