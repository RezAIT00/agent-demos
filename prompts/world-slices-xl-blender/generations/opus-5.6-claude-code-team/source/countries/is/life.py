"""Iceland: geyser, houses, church, turf farm, harbour, platform, animals, traffic, people. Called from build.py with its helpers."""
import math, os, numpy as np, bpy
from a3geo import *
import a3lib as A, people as pp
import terrain as T
from wedge import _quads


def nt_unlink(m, s):
    for l in list(s.links): m.node_tree.links.remove(l)


def simple(name, col, rough=.7, noise=.4, var=None, metal=0.0, bump=None, coat=0.0, scale=1.7):
    m, n = A.material(name); co = n("TexCoord").outputs["Object"]
    c = n("RGB").outputs[0]; c.default_value = (*col, 1)
    if var: c = n.ramp(n.attr("rnd").outputs[2], [(i / len(var), v) for i, v in enumerate(var)], "CONSTANT")
    c = n.mix(n.rng(n.noise(co, scale, 6, .7), .40, .68, 0, noise), c, n.mix(1.0, c, (.38, .35, .31), "MULTIPLY"))
    p = n("BsdfPrincipled", Base_Color=c, Roughness=rough, Metallic=metal); p.inputs["Coat Weight"].default_value = coat
    if bump:                                                     # corrugated sheet or boards: ribs along attribute u (metres)
        uu = n.attr("u").outputs[2]; zz = n("SeparateXYZ", Vector=co).outputs[2]; sk = n.noise(n("CombineXYZ", X=n.m("MULTIPLY", uu, 2.6), Y=n.m("MULTIPLY", n.attr("rnd").outputs[2], 31.0), Z=n.m("MULTIPLY", zz, .22)).outputs[0], 1.0, 5, .66).outputs[0]; pt_ = n.noise(co, .55, 6, .72).outputs[0]
        c = n.mix(n.rng(sk, .50, .74, 0, .45), c, n.mix(.55, c, (.62, .60, .56))); c = n.mix(n.m("MULTIPLY", n.rng(sk, .46, .30), n.rng(pt_, .50, .64, 0, .8)), c, (.135, .055, .022)); jo = n.rng(n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FRACT", n.m("DIVIDE", uu, .92)), .5)), .485, .497, 0, .35); c = n.mix(jo, c, n.mix(1.0, c, (.4, .4, .4), "MULTIPLY")); p.inputs["Base Color"].links and nt_unlink(m, p.inputs["Base Color"]); n.put(p, "Base Color", c); n.put(p, "Roughness", n.rng(pt_, .35, .7, rough - .08, rough + .22))
        rib = n("TexWave", {"wave_type": "BANDS", "bands_direction": "X", "wave_profile": "SIN"}, Vector=n("CombineXYZ", X=n.attr("u").outputs[2], Y=0.0, Z=0.0).outputs[0], Scale=.314 / bump)
        n.put(p, "Normal", n("Bump", Strength=.8, Distance=.02, Height=rib.outputs[1]).outputs[0])
    A.out(n, p); return m


# ------------------------------------------------------------------ geyser
def geyser(coll, near, p0, f0=536, seed=5):
    """Strokkur: a blue-white column to 30 m in three pushes, falling clumps, drifting steam. Ballistic with drag, no simulation."""
    g = np.random.default_rng(seed)
    m, n = A.material("is_geyser_water"); c = (.90, .93, .95, 1)
    A.out(n, n("MixShader", i0=.5, i1=n("BsdfDiffuse", Color=c), i2=n("BsdfTranslucent", Color=c)))
    tb, V, S = [], [], []
    for df, vz, k, dur, J in ((0, 30, 120000, 12, 90), (10, 26, 90000, 12, 80), (22, 21, 60000, 14, 60), (38, 13, 26000, 30, 40)):          # pushes; J = torn fingers, every droplet belongs to one
        ja, jr, jv, jt, js = g.uniform(0, 6.28, J), np.abs(g.normal(0, 1, J)), g.beta(5, 1.1, J), g.uniform(0, 1, J), g.uniform(.05, .22, J); j = g.integers(0, J, k)
        sp = jr[j] * .85 + js[j] * np.abs(g.normal(0, 1, k)); a = ja[j] + g.normal(0, 1, k) * js[j] * 1.3; b = (f0 + df + dur * (.72 * jt[j] + .28 * g.random(k)**1.3)) / 30
        vv = vz * np.clip(jv[j] * g.beta(10, 1.1, k), .10, 1) * (1 - .09 * sp); rad = .20 + sp * (1.15 + .5 * g.random(k))
        tb.append(b); V.append(np.stack([np.cos(a) * rad + .4, np.sin(a) * rad - .1, vv], 1)); S.append(np.clip(g.lognormal(-4.25, .55, k), .006, .075))
    tb, V, S = np.concatenate(tb), np.concatenate(V), np.concatenate(S); k = len(tb)
    me = bpy.data.meshes.new("is_geyser"); me.vertices.add(k); co_ = np.zeros((k, 3), np.float32); co_[:, 0] = g.normal(0, .42, k); co_[:, 1] = g.normal(0, .42, k); me.vertices.foreach_set("co", co_.ravel())
    for nm, v in (("tb", tb), ("sz", S), ("dr", g.uniform(.75, 1.35, k))): me.attributes.new(nm, "FLOAT", "POINT").data.foreach_set("value", v.astype(np.float32))
    me.attributes.new("vel", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", V.astype(np.float32).ravel()); me.materials.append(m)
    ob = bpy.data.objects.new("is_geyser", me); near.objects.link(ob); ob.location = p0
    G = bpy.data.node_groups.new("is_geyser_gn", "GeometryNodeTree")
    G.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); G.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n = A.N(G); gi, go = n("NodeGroupInput"), n("NodeGroupOutput")
    def at(nm, t="FLOAT"):
        nd = n("GeometryNodeInputNamedAttribute", {"data_type": t}, Name=nm); return next(o for o in nd.outputs if o.enabled and o.name == "Attribute")
    t = n.m("SUBTRACT", n.m("DIVIDE", n("GeometryNodeInputSceneTime").outputs["Frame"], 30.0), at("tb")); tp = n.m("MAXIMUM", t, 0.0); kd = n.m("DIVIDE", .0040, n.m("ADD", at("sz"), .004)); kd = n.m("MULTIPLY", kd, at("dr"))          # small droplets brake first and hang in the air as mist
    e = n.m("DIVIDE", n.m("SUBTRACT", 1.0, n.m("EXPONENT", n.m("MULTIPLY", n.m("MULTIPLY", tp, kd), -1.0))), kd); q = n("SeparateXYZ", Vector=at("vel", "FLOAT_VECTOR")); ter = n.m("DIVIDE", 9.81, kd)
    wx = n.m("SUBTRACT", tp, e)                                                                   # share of the wind a droplet has picked up
    x = n.m("ADD", n.m("MULTIPLY", q.outputs[0], e), n.m("MULTIPLY", wx, 3.4)); y = n.m("SUBTRACT", n.m("MULTIPLY", q.outputs[1], e), n.m("MULTIPLY", wx, 1.1))
    z = n.m("SUBTRACT", n.m("MULTIPLY", n.m("ADD", q.outputs[2], ter), e), n.m("MULTIPLY", tp, ter))
    alive = n.m("MULTIPLY", n.m("MULTIPLY", n.rng(t, 0.0, .04), n.rng(z, -.5, .1)), n.rng(tp, 7.0, 5.0))
    sp = n("GeometryNodeSetPosition", Geometry=gi.outputs[0], Offset=n("CombineXYZ", X=x, Y=y, Z=z).outputs[0])
    mp = n("GeometryNodeMeshToPoints", Mesh=sp.outputs[0], Radius=n.m("MULTIPLY", n.m("MULTIPLY", at("sz"), 1.35), alive)); ip = n("GeometryNodeSetMaterial", Geometry=mp.outputs[0], Material=m)
    G.links.new(ip.outputs[0], go.inputs[0]); ob.modifiers.new("geyser", "NODES").node_group = G
    # steam: one small volume that rises, leans with the wind and thins out
    v, f = A.sphere(16, 10); st = A.Acc().add(v * [17, 15, 32] + [9, -3, 30], f)
    m, n = A.material("is_steam"); co = n("TexCoord").outputs["Object"]; fr = frame_value(n); t = n.m("DIVIDE", fr, 30.0); s = n("SeparateXYZ", Vector=co)
    ax = n("CombineXYZ", X=n.m("SUBTRACT", s.outputs[0], n.m("MULTIPLY", n.m("POWER", n.m("MAXIMUM", s.outputs[2], 0.0), 1.5), .055)), Y=n.m("ADD", s.outputs[1], n.m("MULTIPLY", s.outputs[2], .06)), Z=0.0).outputs[0]
    rr = n("VectorMath", {"operation": "LENGTH"}, i0=ax).outputs[1]; wd = n.m("ADD", 1.3, n.m("MULTIPLY", s.outputs[2], .20))
    ns = n.noise(n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("CombineXYZ", X=n.m("MULTIPLY", t, -2.2), Y=0.0, Z=n.m("MULTIPLY", t, -6.0)).outputs[0]).outputs[0], .26, 4, .62)
    top = n.rng(fr, f0 - 2, f0 + 38, 1.0, 60.0); on = n.m("MULTIPLY", n.rng(fr, f0 - 3, f0 + 3), n.rng(fr, f0 + 60, f0 + 260, 1, .12))
    d = n.m("MULTIPLY", n.m("MULTIPLY", n.rng(rr, wd, n.m("MULTIPLY", wd, .15), 0, 1, "SMOOTHSTEP"), n.rng(ns, .36, .66)), n.m("MULTIPLY", n.rng(s.outputs[2], top, n.m("MULTIPLY", top, .55)), on))
    o = n("OutputMaterial"); n.put(o, "Volume", n("VolumeScatter", Color=(.97, .98, 1, 1), Density=n.m("MULTIPLY", d, .42), Anisotropy=.25))
    so = st.build("is_steam", [m], coll); so.location = p0
    return ob


# ------------------------------------------------------------------ houses
class House:
    """Boxes and gables in one mesh. materials: 0 wall, 1 roof, 2 trim, 3 glass, 4 stone, 5 turf, 6 dark wood"""
    def __init__(s): s.a = A.Acc(["rnd", "u"])
    def tf(s, p, o, an): p = np.asarray(p, float); c, k = math.cos(an), math.sin(an); return np.stack([o[0] + p[..., 0] * c - p[..., 1] * k, o[1] + p[..., 0] * k + p[..., 1] * c, o[2] + p[..., 2]], -1)
    def box(s, o, an, x0, x1, y0, y1, z0, z1, m, rnd=.5):
        v, f = A.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0)); s.a.add(s.tf(v, o, an), f, m, smooth=False, rnd=rnd, u=v[:, 0] + v[:, 1])
    def gable(s, o, an, W, L, H, P, wall=.05, roof=.05, y0=0.0, over=.35, mw=0, mr=1, th=.12):
        """front gable at y=y0 facing -Y, length L, wall height H, ridge P above the wall"""
        p = np.array([(-W / 2, 0, -1.0), (W / 2, 0, -1.0), (W / 2, 0, H), (0, 0, H + P), (-W / 2, 0, H)]); q = p + [0, L, 0]; V = np.r_[p, q] + [0, y0, 0]; u = V[:, 0] + V[:, 1]
        s.a.add(s.tf(V, o, an), [[0, 1, 2, 4], [6, 5, 9, 7], [1, 6, 7, 2], [5, 0, 4, 9]], mw, smooth=False, rnd=wall, u=u); s.a.f.append((np.array([[2, 3, 4], [9, 8, 7]]) + s.a.n - 10, mw, False))
        k = math.hypot(W / 2, P); ex = over / k
        for cx in (-W / 2, W / 2):
            for cy in (0, L): s.box((o[0] + math.cos(an) * cx - math.sin(an) * (cy + y0), o[1] + math.sin(an) * cx + math.cos(an) * (cy + y0), o[2]), an, -.035 if cx < 0 else -.10, .10 if cx < 0 else .035, -.035 if cy == 0 else -.10, .10 if cy == 0 else .035, -.3, H - .05, 2)
        s.box(o, an, -.16, .16, y0 - over - .03, y0 + L + over + .03, H + P + th - .05, H + P + th + .05, mr, roof)
        for sg in (-1, 1):
            a = np.array([0, 0, H + P + .02]); b = np.array([sg * W / 2 * (1 + ex), 0, H - P * ex + .02]); e = np.array([0, 0, th])
            Q = np.array([a, b, b + e, a + e]); Q = np.r_[Q + [0, y0 - over, 0], Q + [0, y0 + L + over, 0]]; s.a.add(s.tf(Q, o, an), [[0, 1, 5, 4], [3, 7, 6, 2], [0, 3, 2, 1], [4, 5, 6, 7], [1, 2, 6, 5]], mr, smooth=False, rnd=roof, u=Q[:, 1])
            s.a.add(s.tf(np.array([a + [0, y0 - over - .02, -.10], b + [0, y0 - over - .02, -.10], b + [0, y0 - over - .02, th + .02], a + [0, y0 - over - .02, th + .02]]), o, an), [[0, 1, 2, 3]], 2, smooth=False, rnd=.1)
    def window(s, o, an, x, y, z, w, h, side=0, rnd=.5):
        """side 0 = front (-Y), 1 = +X wall, -1 = -X wall. x,y = centre on the wall"""
        t = .05
        if side == 0: s.box(o, an, x - w / 2 - .09, x + w / 2 + .09, y - t, y + .02, z - .09, z + h + .09, 2); s.box(o, an, x - w / 2, x + w / 2, y - t - .02, y + .02, z, z + h, 3, rnd); s.box(o, an, x - .025, x + .025, y - t - .04, y, z, z + h, 2); s.box(o, an, x - w / 2, x + w / 2, y - t - .04, y, z + h * .55, z + h * .55 + .05, 2)
        else: a, b = (x - .02, x + t) if side > 0 else (x - t, x + .02); s.box(o, an, a, b, y - w / 2 - .09, y + w / 2 + .09, z - .09, z + h + .09, 2); s.box(o, an, a - .02 * (side < 0), b + .02 * (side > 0), y - w / 2, y + w / 2, z, z + h, 3, rnd); a, b = a - .035 * (side < 0), b + .035 * (side > 0); s.box(o, an, a, b, y - .025, y + .025, z, z + h, 2); s.box(o, an, a, b, y - w / 2, y + w / 2, z + h * .55, z + h * .55 + .05, 2); s.box(o, an, a - .05 * (side < 0), b + .05 * (side > 0), y - w / 2 - .12, y + w / 2 + .12, z - .14, z - .08, 2)


def village(coll, near, L, rng, road_z):
    H = House(); z_ = lambda x, y: float(T.height(np.array([x]), np.array([y]))[0])
    # church: white corrugated iron, red roof, tower with a red spire
    cx, cy = T.CHURCH; o = (cx, cy, z_(cx, cy) + .35); an = math.radians(-128)                # door towards the camera's climb
    W, Ln, Hw, P = 7.6, 14.5, 4.6, 4.3
    H.box(o, an, -W / 2 - .15, W / 2 + .15, -.15, Ln + .15, -1.5, .25, 4); H.gable(o, an, W, Ln, Hw, P, .01, .01)
    H.gable(o, an, 4.6, 3.6, 3.6, 2.6, .01, .01, y0=Ln)                                        # choir
    for y in (2.4, 5.6, 8.8, 12.0):
        for sd in (-1, 1): H.window(o, an, sd * W / 2, y, 1.6, .95, 2.0, sd)
    tw = 3.5; ty = -1.6; H.box(o, an, -tw / 2, tw / 2, ty, ty + tw, -1.5, 9.4, 0, .01); H.box(o, an, -tw / 2 - .18, tw / 2 + .18, ty - .18, ty + tw + .18, 9.3, 9.6, 2); H.box(o, an, -1.35, 1.35, ty + .4, ty + tw - .4, 9.6, 11.7, 0, .01); H.box(o, an, -1.52, 1.52, ty + .23, ty + tw - .23, 11.6, 11.85, 2)
    ap = np.array([(-1.6, ty + .15, 11.85), (1.6, ty + .15, 11.85), (1.6, ty + tw - .15, 11.85), (-1.6, ty + tw - .15, 11.85), (0, ty + tw / 2, 17.4)]); H.a.add(H.tf(ap, o, an), np.zeros((0, 4), int), 1, rnd=.01); H.a.f.append((np.array([[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]]) + H.a.n - 5, 1, False))
    H.box(o, an, -.05, .05, ty + tw / 2 - .05, ty + tw / 2 + .05, 17.2, 19.2, 2); H.box(o, an, -.5, .5, ty + tw / 2 - .05, ty + tw / 2 + .05, 18.4, 18.5, 2)
    H.box(o, an, -.85, .85, ty - .06, ty, .1, 2.6, 6); H.window(o, an, 0, ty, 4.2, .9, 1.5); H.window(o, an, 0, ty + .4, 9.9, .8, 1.3); H.window(o, an, 0, ty, 7.2, .8, .8)
    for i in range(3): H.box(o, an, -1.4, 1.4, ty - .5 - i * .35, ty, -1.2, .1 - i * .16, 4)
    a = np.linspace(0, 2 * np.pi, 73)[:-1]                                                        # churchyard wall and crosses
    for q in a:
        if abs(q - 4.71) < .12: continue
        px, py = H.tf(np.array([[math.cos(q) * 15, 7 + math.sin(q) * 17, 0]]), o, an)[0][:2]; H.box((px, py, z_(px, py)), an + q + math.pi / 2, -.78, .78, -.32, .32, -.6, .75 + rng.normal(0, .05), 4, rng.random())
    for _ in range(26):
        x, y = rng.uniform(5.2, 11) * rng.choice([-1, 1]), rng.uniform(0, 16); px, py = H.tf(np.array([[x, y, 0]]), o, an)[0][:2]; b = (px, py, z_(px, py)); h = rng.uniform(.7, 1.2); H.box(b, an, -.05, .05, -.04, .04, -.2, h, 2); H.box(b, an, -.27, .27, -.04, .04, h * .62, h * .62 + .09, 2)
    # turf farm: five gables shoulder to shoulder under one grass back
    tx, ty_ = cx + 40, cy + 14; ta = math.radians(-118); to = (tx, ty_, z_(tx, ty_) + .1); grass = []
    for i in range(5):
        w = [4.2, 4.8, 5.4, 4.6, 3.8][i]; x0 = [-10.4, -5.6, 0, 5.4, 10.0][i]; h = [1.5, 1.7, 2.0, 1.7, 1.4][i]; pk = [2.2, 2.5, 2.9, 2.4, 2.0][i]; oo = tuple(H.tf(np.array([[x0, 0, 0]]), to, ta)[0])
        H.gable(oo, ta, w - .9, .6, h + .1, pk * .92, [.01, .22, .01, .42, .01][i], .9, over=.05, mr=6); H.box(oo, ta, -.45, .45, -.06, .02, 0, 1.75, 6 if i % 2 else 2); H.window(oo, ta, 0, 0, h + .25, .6, .7)
        for sd in (-1, 1):
            if w > 4.5: H.window(oo, ta, sd * w * .27, 0, .75, .55, .75)
        u, v = np.meshgrid(np.linspace(0, 1, 34), np.linspace(0, 1, 26), indexing="ij"); s_ = u * 2 - 1       # thick rounded turf shell
        px = s_ * (w / 2 + .75); pz = (h + pk) * (1 - np.abs(s_)**1.55 * .93) + .28 - np.where(np.abs(s_) > .93, 1.4, 0); py = .12 + v * 10.5; pz = pz * np.interp(v, [0, .82, 1], [1, .96, .1])
        pz = pz + .14 * fbm((px + x0) / .9, py / .9, 4, 300 + i); q = H.tf(np.stack([px, py, pz], -1), oo, ta); H.a.add(q, _quads(34, 26), 5, u=0)
        lip = np.stack([np.stack([px[:, 0], py[:, 0] * 0 - .12, pz[:, 0] - .02], -1), np.stack([px[:, 0] * .86, py[:, 0] * 0 - .02, pz[:, 0] - .42], -1)], 1); H.a.add(H.tf(lip, oo, ta), _quads(34, 2), 5, u=0); H.a.add(H.tf(np.stack([lip[:, 0], np.stack([px[:, 0], py[:, 0], pz[:, 0]], -1)], 1), oo, ta), _quads(34, 2), 5, u=0)
        k = rng.integers(0, 34 * 26, 150); grass.append(q.reshape(-1, 3)[k])
    gr = np.concatenate(grass); A.scatter("is_turf_roofs", near, L["WS_MEADOW_SHORT"], gr - [0, 0, .10], rng.uniform(0, 6.28, len(gr)), rng.uniform(.35, .62, len(gr)), rng.integers(0, 4, len(gr)), rng.normal(0, .25, (len(gr), 2)))
    # farms and the fishing village by the fjord
    def farm(x, y, an, W, Ln, h, p, wall, roof):
        ft = H.tf(np.array([(a_, b_, 0) for a_ in (-W / 2, 0, W / 2) for b_ in (-1.5, Ln / 2, Ln + 1)]), (x, y, 0), an); zs = T.height(ft[:, 0], ft[:, 1])
        o = (x, y, float(zs.max()) + .05); H.box(o, an, -W / 2 - .1, W / 2 + .1, -.1, Ln + .1, -7, .2, 4); H.gable(o, an, W, Ln, h, p, wall, roof); H.box(o, an, -.45, .45, -.06, .02, .2, 2.2, 6)
        for sx in (-1, 1): H.window(o, an, sx * W * .3, 0, 1.0, .8, 1.1, 0, rng.random())
        H.window(o, an, 0, 0, h + .3, .8, 1.0, 0, rng.random())
        for y_ in np.arange(1.6, Ln - 1, 2.6):
            for sd in (-1, 1): H.window(o, an, sd * W / 2, y_, 1.0, .9, 1.1, sd, rng.random())
        H.box(o, an, -.3, .3, Ln * .6, Ln * .6 + .6, h + p - .4, h + p + 1.0, 4)
    for x, y, a_ in ((150, 742, 40), (164, 752, 130), (140, 760, 44)): farm(x, y, math.radians(a_), 7, 11, 3.2, 2.9, rng.random(), rng.random())
    k = 0
    for _ in range(0):                                                                       # the town now comes from fill.py
        x, y = rng.uniform(205, 300), rng.uniform(925, 1120); f = float(T._fj(np.array([x]), np.array([y]))[0])
        if not 11 < f < 46 or T.edge_in(x, y) < 1 or T.edge_out(x, y) < 13 or math.hypot(x, y) > 1180 or k >= 24: continue
        if any(math.hypot(x - q[0], y - q[1]) < 15 for q in farm.__dict__.setdefault("p", [])): continue
        farm.p.append((x, y)); gx, gy = float(T._fj(np.array([x + 2.]), np.array([y]))[0]) - f, float(T._fj(np.array([x]), np.array([y + 2.]))[0]) - f
        farm(x, y, math.atan2(gy, gx) - math.pi / 2 + rng.normal(0, .2) + (math.pi / 2 if rng.random() < .3 else 0), rng.uniform(6.2, 8.5), rng.uniform(8, 13), rng.uniform(3, 5.2), rng.uniform(2.4, 3.4), rng.random(), rng.random()); k += 1
    # quay
    q0 = (268, 1022, 1.35)
    H.box(q0, math.radians(82), -34, 34, -4, 4, -6, 0, 4)
    for x in np.arange(-33, 34, 3.0): H.box(q0, math.radians(82), x - .2, x + .2, -4.35, -4.0, -6, .3, 6)
    for i in range(16): x = rng.uniform(-30, 30); H.box(q0, math.radians(82), x, x + 1.2, 1.2, 2.2, 0, rng.uniform(.6, 1.7), 0, rng.random())
    wv = [(.62, .61, .57), (.62, .61, .57), (.46, .05, .035), (.62, .60, .55), (.05, .13, .24), (.55, .33, .06), (.10, .20, .13), (.60, .59, .56), (.30, .32, .33)]
    turf = turf_mat()
    mats = [simple("is_hwall", (.6, .6, .56), .55, .35, wv, bump=.10), simple("is_hroof", (.4, .04, .03), .5, .45, [(.36, .035, .025), (.36, .035, .025), (.09, .10, .11), (.30, .045, .03), (.05, .11, .09), (.13, .06, .045)], bump=.10),
            simple("is_htrim", (.66, .65, .61), .6, .3), window_glass(), simple("is_hstone", (.13, .125, .12), .9, .7, scale=3.0), turf, simple("is_hwood", (.045, .028, .018), .75, .5, bump=.16)]
    H.a.build("is_houses", mats, coll); return o, to


def wm(o):
    """matrix of an object that is not in the scene (matrix_world is only filled in for scene objects)"""
    return wm(o.parent) @ o.matrix_parent_inverse @ o.matrix_basis if o.parent else o.matrix_basis.copy()


def trawler_paint(coll):
    """the download is all white: red antifouling, coloured hull with a white line, off-white house, rust running down from scuppers and rails, dark glass left as it is"""
    m, n = A.material("is_trawler_paint"); wp = n.attr("tpos").outputs["Vector"]; z = n("SeparateXYZ", Vector=wp).outputs[2]; r = n("ObjectInfo").outputs["Random"]          # position in the ship, baked below: world space would slide when the slice folds
    hull = n.ramp(r, [(0, (.030, .085, .20)), (.3, (.26, .030, .022)), (.55, (.035, .15, .10)), (.8, (.045, .05, .06))], "CONSTANT"); c = n.mix(n.m("GREATER_THAN", z, 5.2), hull, (.60, .60, .56)); c = n.mix(n.m("MULTIPLY", n.m("GREATER_THAN", z, 5.0), n.m("LESS_THAN", z, 5.3)), c, (.62, .62, .58)); c = n.mix(n.m("LESS_THAN", z, .8), c, (.20, .028, .018))
    st = n.noise(n("Mapping", Vector=wp, Scale=(1.6, 1.6, .16)).outputs[0], 1.0, 6, .7).outputs[0]; ru = n.m("MULTIPLY", n.rng(st, .55, .70), n.rng(n.noise(wp, .35, 4).outputs[0], .40, .60, .15, .9)); c = n.mix(ru, c, (.20, .075, .028)); dk = n.rng(n.attr("tup").outputs[2], .75, .92); c = n.mix(n.m("MULTIPLY", dk, n.m("LESS_THAN", z, 6.5)), c, (.13, .16, .13)); c = n.mix(n.rng(n.noise(wp, 2.4, 6, .75).outputs[0], .50, .75, 0, .35), c, (.12, .11, .10))
    p = n("BsdfPrincipled", Base_Color=c, Roughness=n.mixf(ru, .38, .85), Normal=n("Bump", Strength=.3, Distance=.02, Height=st).outputs[0]); A.out(n, p)
    for o in coll.all_objects:
        for s in o.material_slots:
            b = s.material and s.material.use_nodes and next((q for q in s.material.node_tree.nodes if q.type == "BSDF_PRINCIPLED"), None)
            if s.material is None: s.material = m; continue
            v = b.inputs["Base Color"].default_value if b else (.8, .8, .8, 1); print("[is] trawler part", o.name, s.material.name, [round(x, 2) for x in v[:3]], bool(b and b.inputs["Base Color"].links))
            if min(v[:3]) > .45 and not (b and b.inputs["Base Color"].links): s.material = m
        if o.type == "MESH" and not o.material_slots: o.data.materials.append(m)
        if o.type == "MESH":
            if o.data.users > 1: o.data = o.data.copy()
            M_ = np.array(wm(o)); v = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3) @ M_[:3, :3].T + M_[:3, 3]; o.data.attributes.new("tpos", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", v.astype(np.float32).ravel())
            f = np.zeros(len(o.data.polygons) * 3); o.data.polygons.foreach_get("normal", f); f = f.reshape(-1, 3) @ np.linalg.inv(M_[:3, :3]); o.data.attributes.new("tup", "FLOAT", "FACE").data.foreach_set("value", (f[:, 2] / np.maximum(np.linalg.norm(f, axis=1), 1e-9)).astype(np.float32))


def window_glass():
    if "is_hglass" in bpy.data.materials: return bpy.data.materials["is_hglass"]          # making it twice would take it away from the first houses
    m, n = A.material("is_hglass"); r = n.attr("rnd").outputs[2]; q = n.m("FRACT", n.m("MULTIPLY", r, 17.3))
    p = n("BsdfPrincipled", Base_Color=(.02, .026, .03, 1), Roughness=.05); p.inputs["Coat Weight"].default_value = 1.0
    n.put(p, "Emission Color", n.ramp(q, [(0, (1, .38, .11)), (.6, (1, .50, .19)), (.9, (1, .68, .36))], "CONSTANT"))
    n.put(p, "Emission Strength", n.m("MULTIPLY", n.m("GREATER_THAN", r, .22), n.m("ADD", n.mixf(n.m("GREATER_THAN", q, .52), .006, .07), n.m("MULTIPLY", A.night_value(n, "is"), n.rng(q, 0, 1, 1.1, 2.6))))); A.out(n, p); return m


def night_lights(cc, coll, quay, lamps):
    """lamp posts on the quay and round the church and farms, floodlit church, glowing tents near the lupins"""
    z_ = lambda x, y: float(T.height(np.array([x]), np.array([y]))[0]); post = A.Acc(); D = []
    for q in lamps:
        x, y = q[:2]; z = 1.3 if len(q) == 3 else z_(x, y); h = 5.0 if len(q) == 3 else 3.2
        v, f, *_ = A.tube([(x, y, z - .5), (x, y, z + h)], .06, 7); post.add(v, f); D.append((x, y, z + h + .1))
    post.build("is_lampposts", [simple("is_postmetal", (.05, .05, .055), .5, .2, metal=.5)], coll); A.dots("is_lamps", cc, coll, D, .17, (1, .72, .40), 90.0, .1)
    cx, cy = T.CHURCH; z = z_(cx, cy)
    for i, (a, w) in enumerate(((-2.75, 4200), (-1.2, 3400), (1.6, 2200))): A.night_lamp(f"is_flood_{i}", cc, coll, (cx + math.cos(a) * 17, cy + math.sin(a) * 17, z + .8), (cx, cy, z + 7), w, (1, .86, .62), 70, .25)
    g = np.random.default_rng(12); tn = A.Acc(["rnd"]); v, f = A.sphere(20, 12); v = v[:, :3] * [1.55, 1.25, 1.15]
    for i, (x, y) in enumerate(((82, 764), (87, 769), (79, 772), (92, 762), (86, 776))):
        a = g.uniform(0, 6.28); q = np.stack([v[:, 0] * math.cos(a) - v[:, 1] * math.sin(a) + x, v[:, 0] * math.sin(a) + v[:, 1] * math.cos(a) + y, np.maximum(v[:, 2], -.3) * (1 - .10 * np.abs(np.sin(np.arctan2(v[:, 1], v[:, 0]) * 2))) + z_(x, y)], 1); tn.add(q, f, 0, rnd=i / 5 + .05)
    m, n = A.material("is_tent"); c = n.ramp(n.attr("rnd").outputs[2], [(0, (.80, .30, .03)), (.2, (.75, .55, .05)), (.4, (.55, .06, .04)), (.6, (.10, .34, .20)), (.8, (.78, .40, .06))], "CONSTANT")
    p = n("BsdfPrincipled", Base_Color=c, Roughness=.6, Emission_Color=n.mix(1.0, c, (1, .74, .45), "MULTIPLY"), Emission_Strength=n.m("MULTIPLY", A.night_value(n, cc), 2.6))
    A.out(n, n("MixShader", i0=.35, i1=p, i2=n("BsdfTranslucent", Color=c))); tn.build("is_tents", [m], coll)
    A.dots("is_boat_lights", cc, coll, [(280, 1022, 7.5), (280, 1016, 5), (277, 1046, 6), (276, 1000, 3), (300, 1070, 6), (292, 1010, 2)], .16, [(1, .80, .52), (1, .9, .75), (.2, 1, .35), (1, .1, .05)], 90.0)


def turf_mat():
    if "is_turfwall" in bpy.data.materials: return bpy.data.materials["is_turfwall"]          # used by the turf farm and by the turf village
    m, n = A.material("is_turfwall"); co = n("TexCoord").outputs["Object"]
    c = n.mix(.6, n.mix(1.0, tex2(n, "sparse_grass", co, 1.6), (.8, .95, .5), "MULTIPLY"), n.ramp(n.noise(co, .7, 6, .7), [(.3, (.045, .062, .014)), (.55, (.085, .108, .022)), (.75, (.16, .15, .045))]))
    A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=.95, Normal=n("Bump", Strength=1.0, Distance=.12, Height=n.noise(co, 5, 6, .75)).outputs[0])); return m


def platform(coll, near, rng):
    """timber deck with rail beside the pool, visitors photographing the fall"""
    wood = simple("is_deckwood", (.20, .165, .125), .8, .6, bump=.14); H = House(); an = math.radians(20); o = (-139.0, 696.0, 3.6)
    H.box(o, an, -4.5, 4.5, -3, 3, -.16, 0, 0)
    for x in (-4.4, -1.5, 1.5, 4.4):
        for y in (-2.9, 2.9): H.box(o, an, x - .09, x + .09, y - .09, y + .09, -4, 1.1, 0)
    for z in (.5, 1.02):
        for y in (-2.9, 2.9): H.box(o, an, -4.5, 4.5, y - .04, y + .04, z, z + .09, 0)
        H.box(o, an, 4.4, 4.48, -3, 3, z, z + .09, 0)
    for i in range(26): H.box(o, an, -4.5 - (i + 1) * .62, -4.5 - i * .62, -.8, .8, -.16 - i * .10, -.02 - i * .10, 0)
    H.a.build("is_platform", [wood], coll)
    P = H.tf(np.array([(x, y, .01) for x, y in ((3.6, 2.0), (3.8, .6), (3.5, -1.2), (2.2, 2.1), (.6, 1.9), (-1.5, 2.2), (1.0, -1.8), (-2.6, .4), (3.4, -2.3))]), o, an)
    d = [(-104 - p[0], 716 - p[1]) for p in P]; pp.crowd(P.tolist(), d, "is", 81, {"photo": 5, "stand": 3, "wave": 1}, 0, near, name="is_ppl_deck")


def animals(coll, near, rng, road):
    src = A.append_src("countries/is/src/animals.blend", ["IS_HORSE", "IS_SHEEP"]); bird = A.append_src("countries/is/src/life.blend", ["puffin"])["puffin"]
    for c in src.values(): c.use_fake_user = True
    bird.use_fake_user = True
    for nm in ("is_horse_brown", "is_horse_light"):                                         # every horse its own coat: bay, black, dun, chestnut, grey
        m = bpy.data.materials.get(nm)
        if not m: continue
        n = A.N(m.node_tree); p = next(q for q in m.node_tree.nodes if q.type == "BSDF_PRINCIPLED"); i = p.inputs["Base Color"]; src_ = i.links[0].from_socket if i.links else tuple(i.default_value[:3])
        n.put(p, "Base Color", n.mix(1.0, src_, n.ramp(n("ObjectInfo").outputs["Random"], [(0, (.50, .36, .27)), (.24, (.16, .13, .115)), (.42, (.80, .66, .48)), (.58, (.42, .23, .14)), (.76, (.95, .93, .90)), (.86, (.30, .22, .17))], "CONSTANT"), "MULTIPLY"))
    def put(name, c, nv, P, yaw, scl, where): P = np.asarray(P, float); A.scatter(name, where, c, np.c_[P, T.height(P[:, 0], P[:, 1]) - .02], yaw, scl, rng.integers(0, nv, len(P)))
    ok = lambda x, y: T._rv(x, y) > 9 and road(np.array([x]), np.array([y]))[0] > 7 and T.edge_in(x, y) > 6 and T.edge_out(x, y) > 6
    P = []
    for cx, cy, k, r in ((4, 792, 9, 11), (66, 786, 6, 12), (96, 752, 8, 16), (-196, 646, 5, 9)):
        for _ in range(k): x, y = cx + rng.normal(0, r * .6), cy + rng.normal(0, r * .6); (P.append((x, y)) if ok(x, y) else None)
    put("is_horses", src["IS_HORSE"], 4, P, rng.normal(.6, .8, len(P)), rng.uniform(.95, 1.08, len(P)), near)
    P = []
    for cx, cy, k, r in ((118, 790, 16, 22), (52, 716, 12, 16), (176, 700, 14, 20), (-206, 626, 12, 12), (130, 650, 14, 24), (60, 600, 12, 26), (-150, 560, 10, 20)):
        for _ in range(k): x, y = cx + rng.normal(0, r * .6), cy + rng.normal(0, r * .6); (P.append((x, y)) if ok(x, y) and T.shore(np.array([x]), np.array([y]))[0][0] > 40 else None)
    put("is_sheep", src["IS_SHEEP"], 3, P, rng.uniform(0, 6.28, len(P)), rng.uniform(.9, 1.1, len(P)), near)
    # puffins on the grassy rim left of the lip, and on the turf edge where the camera comes in
    P = []
    for _ in range(4000):
        if len(P) >= 46: break
        x, y = rng.uniform(-122, -78), rng.uniform(716, 748); c = float(T.cliff(np.array([x]), np.array([y]))[0])
        if 6.0 < c < 9.5 and T._rv(np.array([x]), np.array([y]))[0] > 7 and all(math.hypot(x - a, y - b) > .42 for a, b in P): P.append((x, y))
    n1 = len(P)
    for _ in range(4000):
        if len(P) >= n1 + 34: break
        x, y = rng.uniform(-262, -236), rng.uniform(630, 654); e = T.edge_in(x, y)
        if .8 < e < 7 and all(math.hypot(x - a, y - b) > .45 for a, b in P): P.append((x, y))
    put("is_puffins", bird, 1, P, rng.uniform(0, 6.28, len(P)), rng.uniform(1.15, 1.45, len(P)), near); return n1


def ring_road(coll, near, ROAD, rng):
    veh = A.link_lib("shared/vehicles.blend", ["car_bronco", "car_defender", "car_hatch", "car_rv", "car_van", "car_compact"]); cars = bpy.data.collections.new("is_src_cars"); cars.use_fake_user = True
    for i, (nm, c_) in enumerate(sorted(veh.items())): e = bpy.data.objects.new(f"is_car_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = c_; cars.objects.link(e)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ROAD, axis=0), axis=1))]; q = np.arange(0, s[-1], 4.0); x, y = np.interp(q, s, ROAD[:, 0]), np.interp(q, s, ROAD[:, 1]); z = T.ROAD_Z(x, y); z = np.convolve(np.pad(z, 3, "edge"), np.ones(7) / 7, "valid")
    k = 13; ls_ = bpy.data.collections.new("is_src_carlights"); ls_.use_fake_user = True; A.car_lights("is_cl_0", "is", ls_); s0_ = rng.uniform(0, s[-1], k); lp_ = np.where(np.arange(k) % 2, 1, -1); of_ = np.full(k, 1.75) * lp_
    A.traffic("is_traffic_lights", coll, ls_, np.c_[x, y, z + .06], s0_, lp_, of_, np.zeros(k, int))
    A.traffic("is_traffic", coll, cars, np.c_[x, y, z + .06], s0_, lp_, of_, [3, 0, 1, 4, 2, 5, 3, 1, 0, 2, 4, 5, 1])
    # posts along the shoulder, yellow and black
    ac = A.Acc(); t = A.nrm(np.stack([np.gradient(x), np.gradient(y)], 1))
    for i in range(0, len(x), 8):
        for sd in (-4.6, 4.6): v, f = A.box((x[i] + t[i, 1] * sd, y[i] - t[i, 0] * sd, z[i] + .35), (.10, .10, 1.1)); ac.add(v, f, 0, smooth=False)
    ac.build("is_posts", [simple("is_post", (.60, .42, .03), .6, .4)], coll)


def harbour(coll):
    tr = A.append_src("countries/is/src/trawler.blend", ["trawler"])["trawler"]; tr.use_fake_user = True; trawler_paint(tr); bo = A.link_lib("shared/boats.blend", ["boat_trawler", "boat_fisher_blue", "boat_skiff", "boat_sloop"])
    def inst(c, x, y, rz, z=0.0): e = bpy.data.objects.new("is_boat_" + c.name, None); e.instance_type = "COLLECTION"; e.instance_collection = c; coll.objects.link(e); e.location = (x, y, z); e.rotation_euler = (0, 0, rz)
    inst(tr, 280, 1022, math.radians(-8)); inst(bo["boat_trawler"], 277, 1046, math.radians(-10)); inst(bo["boat_fisher_blue"], 276, 1000, math.radians(172)); inst(bo["boat_trawler"], 300, 1070, math.radians(20)); inst(bo["boat_skiff"], 292, 1010, .8); inst(bo["boat_fisher_blue"], 288, 1085, 2.0); inst(bo["boat_sloop"], 318, 1110, .4)
