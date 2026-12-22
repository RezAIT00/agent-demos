"""Living-window curtains: drape from sims.py, linen that glows, clip rings, rod. Breeze = 6 shape keys (values keyed in build.py from core/wind.py)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from livlib import *
import pickle
sc = fresh(); C = coll("LIVING_curtains"); RZ, RY = 2.200, -.246
k = N("curtain_linen"); uv = k.uv(1.15 / .27); lum = k.n("RGBToBW", {0: k.img(ph("rough_linen", "Diffuse"), uv, False)}).outputs[0]; v = k.math("POWER", k.math("DIVIDE", lum, .40), 1.5); hem = k.attr("hem"); dirt = k.attr("dirt")
base = k.mix(1., (.66, .61, .52), k.n("CombineColor", {i: k.rng(v, .4, 1.6, .72, 1.18) for i in range(3)}).outputs[0], "MULTIPLY"); base = k.mix(k.math("MULTIPLY", dirt, .45), base, (.34, .28, .20)); nm = k.n("NormalMap", {0: .8, 1: k.img(ph("rough_linen", "nor_gl"), uv)}, uv_map="UVMap").outputs[0]
p = k.n("BsdfPrincipled", {"Base Color": base, "Roughness": .92, "Normal": nm, "Sheen Weight": .15, "Specular IOR Level": .2}); trc = k.mix(1., base, k.mix(hem, (1.22, 1.12, .96), (.62, .52, .38)), "MULTIPLY"); tr = k.n("BsdfTranslucent", {0: trc, 1: nm}); m1 = k.n("MixShader", {0: k.lerp(hem, .58, .34), 1: p, 2: tr})
hole = k.math("MULTIPLY", k.rng(v, .95, .45, .02, .34), k.math("SUBTRACT", 1., hem), clamp=True); k.surf(k.n("MixShader", {0: hole, 1: m1, 2: k.n("BsdfTransparent", {0: (.95, .92, .86)})})); LIN = k.mat
ROD = plain("curtain_rod", (.045, .035, .028), .38, .7, bump=.2, bscale=60)

def panel(n, seed):
    d = pickle.load(open(os.path.join(SIM, "curtain_" + n + ".pkl"), "rb")); w = d["states"]["rest"]; m = M(); m.f, m.uv, m.m, m.v, m.n = d["f"], d["uv"], d["m"], [w], len(w); o = m.obj("LIVING_curtain_" + n, [LIN], C); w = verts(o); top, len_, flat, S, Z = d["top"], d["len"], d["flat"], d["S"], d["Z"]
    q_ = np.clip((top - w[:, 2]) / len_, 0, 1); x, y, zz = w.T; x0 = x.min(); o.shape_key_add(name="Basis"); Z0 = 0 * x; kx = 2 * np.pi / .33
    def key(n, d): b = o.shape_key_add(name=n); b.data.foreach_set("co", (w + d).astype(np.float32).ravel()); b.slider_min = -2.; b.slider_max = 2.
    key("sway", np.stack([Z0, -.10 * q_ ** 1.6, .10 ** 2 / 2.4 * q_ ** 2.2], 1)); key("side", np.stack([.06 * q_ ** 1.7, Z0, .06 ** 2 / 3 * q_ ** 2], 1))
    for k_, f in (("sin", np.sin), ("cos", np.cos)): key("wave_" + k_, np.stack([Z0, -.022 * q_ ** 1.3 * (1 + f(kx * x + 2.2 * q_)), Z0], 1)); key("ripple_" + k_, np.stack([.012 * q_ * f(2 * np.pi * 1.4 * q_ + 1), -.020 * q_ * (1 + f(2 * np.pi * 1.4 * q_ + 2.5 * (x - x0))), Z0], 1))
    attr(o, "hem", np.clip(np.maximum(ss(len_ - .085, len_ - .078, Z), np.maximum(ss(.024, .018, S), ss(flat - .024, flat - .018, S))) + ss(.055, .05, Z) * .9, 0, 1)); pn = np.stack([S, Z, 0 * S], 1); attr(o, "dirt", np.clip(.55 * ss(len_ - .30, len_, Z) * (.5 + .5 * noise(pn, 7, 3)) + .25 * ss(.35, .7, noise(pn, 3, 4)), 0, 1))
    sb = o.modifiers.new("s", "SUBSURF"); sb.levels = 0; sb.render_levels = 1; m = M(); tt = np.linspace(0, 2 * np.pi, 25)[:-1]; q = np.random.default_rng(seed)
    for xx in d["xr"]:
        t = q.normal(0, .16); tube(m, np.stack([xx + .0155 * np.cos(tt) * math.sin(t), RY + .0155 * np.cos(tt) * math.cos(t), RZ - .0062 + .0155 * np.sin(tt)], 1), .0013, 6, 0); tube(m, np.array([(xx, RY, RZ - .021), (xx + .001, RY, RZ - .028), (xx, RY, RZ - .040)]), .0022, 6, 0, False)
    m.obj("LIVING_curtain_rings_" + n, [ROD], C)
panel("L", 4); panel("R", 6)
m = M(); x = np.linspace(-3.44, -1.17, 40); tube(m, np.stack([x, np.full(40, RY), RZ - .004 * (1 - ((x + 2.30) / 1.1) ** 2) + .0025 * (x + 2.3)], 1), .0085, 14, 0, False)
for xx, s_ in ((-3.445, -1), (-1.165, 1)):
    b = np.linspace(0, np.pi, 10); I = np.array([m.add(np.stack([np.full(16, xx + s_ * (.014 - .016 * math.cos(a))), RY + max(.0005, .016 * math.sin(a)) * np.cos(np.linspace(0, 2 * np.pi, 17)[:-1]), RZ + .0025 * (xx + 2.3) + max(.0005, .016 * math.sin(a)) * np.sin(np.linspace(0, 2 * np.pi, 17)[:-1])], 1)) for a in b]); I = np.concatenate([I, I[:, :1]], 1); m.grid(I, np.zeros((*I.shape, 2)), 0)
for xx in (-3.36, -1.24):
    zz = RZ + .0025 * (xx + 2.3); tube(m, np.array([(xx, -.161, zz - .012), (xx, -.20, zz - .012), (xx, RY, zz - .012), (xx, RY - .012, zz - .006), (xx, RY - .013, zz + .004)]), .0042, 8, 0, False); th = np.linspace(0, 2 * np.pi, 21)[:-1]; c = m.add([(xx, -.1655, zz - .012)])[0]; I = m.add(np.stack([xx + .017 * np.cos(th), np.full(20, -.1655), zz - .012 + .024 * np.sin(th)], 1)); J = m.add(np.stack([xx + .018 * np.cos(th), np.full(20, -.1602), zz - .012 + .025 * np.sin(th)], 1))
    for j in range(20): m.f.append([int(c), int(I[j]), int(I[(j + 1) % 20])]); m.uv.append([(0, 0)] * 3); m.m.append(0); m.f.append([int(I[j]), int(J[j]), int(J[(j + 1) % 20]), int(I[(j + 1) % 20])]); m.uv.append([(0, 0)] * 4); m.m.append(0)
m.obj("LIVING_curtain_rod", [ROD], C)
save("LIVING_curtains")
