"""Hand-knotted rug: real tufts coloured from a public-domain photo of a real carpet (Met 447487, CC0), worn walking lane, pile crushed by furniture, one corner curled, tangled fringe."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from livlib import *
FAST = "--fast" in sys.argv
sc = fresh(); C = coll("LIVING_rug"); G = plan.RUG; W_, D_ = G["w"], G["d"]; a0 = math.radians(G["rot"]); ca, sa = math.cos(a0), math.sin(a0)
def world(u, v): return G["x"] + u * ca - v * sa, G["y"] + u * sa + v * ca
im = bpy.data.images.load(os.path.join(HERE, "rug_flat.png")); iw, ih = im.size; px = np.empty(iw * ih * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(ih, iw, 4)[..., :3]; px = np.where(px <= .04045, px / 12.92, ((px + .055) / 1.055) ** 2.4); bpy.data.images.remove(im)
def blur(a, s):
    k = int(3 * s) + 1; w = np.exp(-.5 * (np.arange(-k, k + 1) / s) ** 2); w /= w.sum()
    for ax in (0, 1): p = np.pad(a, [(k, k) if i == ax else (0, 0) for i in range(3)], mode="edge"); a = sum(w[j] * np.take(p, np.arange(j, j + a.shape[ax]), axis=ax) for j in range(2 * k + 1))
    return a
fine, wide = blur(px, 1.5), blur(px, 7.); lf, lw = fine.mean(2, keepdims=True), wide.mean(2, keepdims=True); lim = np.clip(lf, lw * .50, lw * 1.55 + .01); px = fine * lim / (lf + 1e-5)      # one colour per knot, no lone white or black knots
def edge(u, v):
    """outline wobble: hand-made rugs are never square"""
    return u + .010 * np.sin(2.1 * v + .6) + .004 * np.sin(7.3 * v), v + .007 * np.sin(2.7 * u + 1.)
def lift(u, v):
    """height of the backing above the floor, plus sideways pull-in at the curled corner"""
    t = ((u - W_ / 2) + (v - D_ / 2)) / math.sqrt(2) + .150; t = np.maximum(t, 0); R = .185; z = R * (1 - np.cos(t / R)); pull = t - R * np.sin(t / R)
    t2 = np.maximum(((-u - W_ / 2) + (v - D_ / 2)) / math.sqrt(2) + .06, 0); z += 1.6 * t2 ** 2
    r = .0075 * np.exp(-((v + .52 + .18 * u) / .030) ** 2) * ss(-.15, .25, u) * ss(.80, .55, u)      # a small ruck he has kicked up
    z += r + .0012 * (noise(np.stack([u, v, 0 * u], 1), 3.5, 3) + .4); return z, pull
# backing sheet
nu, nv = 150, 215; U, V = np.meshgrid(np.linspace(-W_ / 2, W_ / 2, nu), np.linspace(-D_ / 2, D_ / 2, nv)); u, v = U.ravel(), V.ravel(); z, pull = lift(u, v); eu, ev = edge(u, v); eu, ev = eu - pull / 1.414, ev - pull / 1.414; X, Y = world(eu, ev)
def sheet(dz, flip): m = M(); I = m.add(np.stack([X, Y, z + dz], 1)).reshape(nv, nu); m.grid(I, np.stack([U / W_ + .5, V / D_ + .5], -1), 0, flip); return m
kb = N("rug_back"); t = kb.n("TexImage"); t.image = bpy.data.images.load(os.path.join(HERE, "rug_flat.png")); t.image.name = "LIVING_rug_flat"; kb.t.links.new(kb.n("UVMap", uv_map="UVMap").outputs[0], t.inputs[0]); kb.surf(kb.n("BsdfPrincipled", {"Base Color": kb.mix(1., t.outputs[0], (.32, .28, .25), "MULTIPLY"), "Roughness": 1., "Specular IOR Level": .1}))
o = sheet(.0030, False).obj("LIVING_rug_base", [kb.mat], C); s = o.modifiers.new("t", "SOLIDIFY"); s.thickness = .0026; s.offset = -1
# tufts
P_ = .0052 if FAST else .0036; nx, ny = int(W_ / P_), int(D_ / P_); r = np.random.default_rng(3); I, J = np.meshgrid(np.arange(nx), np.arange(ny)); u = ((I.ravel() + .5 + r.uniform(-.28, .28, nx * ny)) / nx - .5) * W_; v = ((J.ravel() + .5 + r.uniform(-.28, .28, nx * ny)) / ny - .5) * D_
q = np.stack([u, v, 0 * u], 1); n1, n2, n3 = noise(q, 2.2, 11), noise(q, 7, 12), noise(q, 34, 13)
lane = np.exp(-(((u + .05 * n2) - (.24 + .42 * (v + .95))) / .23) ** 2) * ss(.55, .0, v) ; feet = np.exp(-(((u - .12) / .30) ** 2 + ((v + .92) / .17) ** 2)); worn = np.clip(.85 * lane + .9 * feet + .35 * np.maximum(n1, 0) + .25 * ss(.35, .8, n2), 0, 1.15)
thin = (worn > .80) & (n3 > .22); keep = ~(thin & (r.random(len(u)) < .75)); keep &= r.random(len(u)) > .004; u, v, worn, n1, n2, n3 = (x[keep] for x in (u, v, worn, n1, n2, n3)); n = len(u)
wx, wy = world(*edge(u, v)); crush = np.zeros(n)
T = plan.TABLE; at = math.radians(T["rot"])
for sx in (-1, 1):
    for sy in (-1, 1): lx, ly = sx * (T["w"] / 2 - .045), sy * (T["d"] / 2 - .045); d = np.hypot(wx - (T["x"] + lx * math.cos(at) - ly * math.sin(at)), wy - (T["y"] + lx * math.sin(at) + ly * math.cos(at))); crush = np.maximum(crush, ss(.050, .030, d))
z, pull = lift(u, v); eu, ev = edge(u, v); eu, ev = eu - pull / 1.414, ev - pull / 1.414; x, y = world(eu, ev); h = (.0088 - .0040 * np.clip(worn, 0, 1)) * (1 + .16 * r.normal(0, 1, n).clip(-2, 2) + .12 * n2) * (1 - .8 * crush)
ang = -math.pi / 2 + a0 + .55 * n2 + .35 * n1 + r.normal(0, .35, n); foot = ss(.1, .5, noise(np.stack([u, v, 0 * u], 1), 5.5, 21)); ang = ang + foot * (r.random() * 0 + 2.4 * noise(np.stack([u, v, 0 * u], 1), 1.9, 22)); lean = np.clip(.45 + .25 * n1 + .35 * worn + .3 * foot, .1, 1.2)   # nap direction: brushed one way, stroked the other by feet
dx, dy = np.cos(ang) * np.sin(lean), np.sin(ang) * np.sin(lean); dz = np.cos(lean); gx = np.zeros(n); t = np.maximum(((u - W_ / 2) + (v - D_ / 2)) / math.sqrt(2) + .150, 0) / .185; nxw = -np.sin(t) / 1.414; nz = np.cos(t)     # surface normal on the curl
base = np.stack([x, y, z + .0026], 1); up = np.stack([nxw * (ca - sa), nxw * (sa + ca), nz], 1); d = up * dz[:, None] + np.stack([dx, dy, 0 * dx], 1); mid = base + (up * .75 + d * .25) * h[:, None] * .5; tip = base + d * h[:, None] + r.normal(0, .0004, (n, 3))
ix = np.clip(((u / W_ + .5) * iw).astype(int), 0, iw - 1); iy = np.clip(((v / D_ + .5) * ih).astype(int), 0, ih - 1); c = px[iy, ix].astype(float)
g = c.mean(1, keepdims=True); c = g + (c - g) * np.array([.44, .50, .62]); c = c * 1.45 + .060; c = c * np.array([.95, .99, 1.01])                                        # decades of light: washed-out wool, neutral bounce (LIGHT asked for albedo .2-.35 and little red)
c *= (1 + .16 * np.sin(v * 9 + 2 * n1)[:, None] * .5) * np.exp(r.normal(0, .060, (n, 1))) * np.exp(r.normal(0, .022, (n, 3)))      # abrash (dye lots) + knot variation
sun = np.clip(.55 * ss(-.2, 1.1, v) * ss(-.4, .8, u) + .15 * n1, 0, .6)[:, None]; g = c.mean(1, keepdims=True); c = c * (1 - .5 * sun) + .5 * sun * (g * .8 + .035) * [1.12, 1., .82]        # bleached on the window side
dirt = np.clip(.65 * worn * (.5 + .5 * ss(-.5, .5, n3)) + .25 * ss(.3, .8, n1), 0, .8)[:, None]; g = c.mean(1, keepdims=True); c = c * (1 - .55 * dirt) + .55 * dirt * np.array([.115, .088, .062]); c = np.clip(c, .004, .75); log('rug albedo mean', c.mean(0).round(3))
kt = N("rug_yarn"); col = kt.n("Attribute", attribute_name="tint").outputs[0]; ci = kt.n("HairInfo"); shade = kt.rng(ci.outputs["Intercept"], 0., 1., .58, 1.0); cc = kt.mix(1., col, kt.n("CombineColor", {0: shade, 1: shade, 2: shade}).outputs[0], "MULTIPLY")
kt.surf(kt.n("BsdfPrincipled", {"Base Color": cc, "Roughness": .95, "Specular IOR Level": .08, "Sheen Weight": .07, "Sheen Roughness": .6}))
rad = np.stack([np.full(n, .00150), np.full(n, .00185), np.full(n, .00155)], 1) * (P_ / .0031) ** .9 * (1 + .12 * r.normal(0, 1, (n, 1)).clip(-2, 2)); curves("LIVING_rug_pile", np.stack([base, mid, tip], 1), rad, kt.mat, c, C); log("tufts", n)
# side cords (overcast selvedge) and fringe
for s_ in (-1, 1):
    vv = np.linspace(-D_ / 2 + .01, D_ / 2 - .01, 500); uu = np.full(500, s_ * W_ / 2); z, pull = lift(uu, vv); eu, ev = edge(uu, vv); x, y = world(eu - pull / 1.414 + s_ * .002, ev - pull / 1.414); m = M(); tube(m, np.stack([x, y, z + .0045], 1), .0042, 8, 0, False, wob=.35); kc = plain("rug_cord", (.10, .045, .035), .95, bump=.8, bscale=900); m.obj("LIVING_rug_cord", [kc], C)
kf = N("rug_fringe"); kf.surf(kf.n("BsdfPrincipled", {"Base Color": kf.mix(kf.n("HairInfo").outputs["Random"], (.42, .36, .26), (.58, .52, .40)), "Roughness": .95, "Sheen Weight": .2}))
pts = []; K = 9
for s_ in (-1, 1):
    nt = 190
    for i in range(nt):                                   # tassels of ~14 threads, some torn off, some tangled together
        u0 = -W_ / 2 + W_ * (i + .5 + r.uniform(-.2, .2)) / nt
        if noise(np.array([[u0, s_, 0]]), 6, 31)[0] > .48 or r.random() < .05: continue
        L = r.uniform(.028, .062); th = r.normal(0, .38) + .7 * noise(np.array([[u0, s_, 1.]]), 3, 32)[0]; k2 = r.normal(0, 10.)
        for j in range(6 if FAST else 15):
            s = np.linspace(0, 1, K); l = L * r.uniform(.55, 1.1); aa = th + k2 * s * l * 2 + r.normal(0, .12 + .25 * 1) * s; du = np.cumsum(np.sin(aa)) * l / K + r.normal(0, .0012); dv = s_ * np.cumsum(np.cos(aa)) * l / K; uu, vv = u0 + du, s_ * (D_ / 2 + .001) + dv; z, pull = lift(np.clip(uu, -9, W_ / 2), np.clip(vv, -D_ / 2, D_ / 2)); eu, ev = edge(uu, vv); x, y = world(eu - pull / 1.414, ev - pull / 1.414)
            zz = np.maximum(.0007, z * (1 - s ** 1.5 * (.55 if s_ > 0 and u0 > .55 else 1)) + .004 * (1 - s) ** 2 + r.uniform(.0004, .0032)) + .0006 * np.sin(s * 9 + r.random() * 6); pts.append(np.stack([x + r.normal(0, .0003, K), y + r.normal(0, .0003, K), zz], 1))
curves("LIVING_rug_fringe", np.array(pts), .00042, kf.mat, None, C); log("fringe", len(pts)); save("LIVING_rug")
