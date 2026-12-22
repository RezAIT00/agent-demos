"""The island: terrain mesh, its materials, glowing lava, waterfalls.   build(scene, quality) / update(scene, t, quality)"""
import os, sys, time
import numpy as np
import bpy
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
for p in (HERE, os.path.join(ROOT, "shared")):
    if p not in sys.path: sys.path.insert(0, p)
import api, timeline as T
from nodes import N
TEX = os.path.join(ROOT, "downloads", "land")
S = {}


def image(name, data=True):
    im = bpy.data.images.load(os.path.join(TEX, name), check_existing=True)
    im.colorspace_settings.name = "Non-Color" if data else "sRGB"
    return im


def collection(scene, name="land"):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if name not in scene.collection.children: scene.collection.children.link(c)
    return c


# ------------------------------------------------------------------ mesh
def grid_mesh(name, X, Y, keep):
    """Triangle-free grid mesh from lattice X, Y (2-D arrays); `keep` marks quads. Returns mesh and lattice index of each vertex."""
    ny, nx = X.shape
    q = np.flatnonzero(keep.ravel()); j, i = np.divmod(q, nx - 1)
    a = j * nx + i
    quads = np.stack([a, a + 1, a + nx + 1, a + nx], 1)
    used = np.zeros(nx * ny, bool); used[quads.ravel()] = True
    idx = np.flatnonzero(used); remap = np.full(nx * ny, -1, np.int32); remap[idx] = np.arange(idx.size, dtype=np.int32)
    me = bpy.data.meshes.new(name)
    me.vertices.add(idx.size); me.loops.add(quads.size); me.polygons.add(len(quads))
    co = np.zeros((idx.size, 3), np.float32); co[:, 0] = X.ravel()[idx]; co[:, 1] = Y.ravel()[idx]
    me.vertices.foreach_set("co", co.ravel())
    me.loops.foreach_set("vertex_index", remap[quads.ravel()].astype(np.int32))
    me.polygons.foreach_set("loop_start", np.arange(0, quads.size, 4, dtype=np.int32))
    me.update(calc_edges=False); me.shade_smooth()
    return me, idx, co


class Lerp:
    """Bilinear look-up of an n x n map at fixed points, with the weights worked out once."""

    def __init__(s, x, y, n, ext=api.EXT):
        c = n / (2 * ext)
        u = np.clip((x + ext) * c - .5, 0, n - 1.001); v = np.clip((y + ext) * c - .5, 0, n - 1.001)
        i, j = u.astype(np.int32), v.astype(np.int32); fu, fv = (u - i).astype(np.float32), (v - j).astype(np.float32)
        s.o = j * n + i; s.n = n
        s.w = ((1 - fu) * (1 - fv), fu * (1 - fv), (1 - fu) * fv, fu * fv)

    def __call__(s, g):
        r = g.ravel(); o = s.o
        return r[o] * s.w[0] + r[o + 1] * s.w[1] + r[o + s.n] * s.w[2] + r[o + s.n + 1] * s.w[3]


class Ground:
    """api.ground for a fixed set of points, fast."""

    def __init__(s, x, y):
        s.x, s.y = x, y
        s.l = {2048: Lerp(x, y, 2048), 1024: Lerp(x, y, 1024)}
        s.rel = np.asarray(api.relief(x, y, np.full(x.shape, 100., np.float32), 99.0), np.float32)     # masks applied below
        e = 2176.0
        s.in2 = np.flatnonzero(np.maximum(np.abs(x), np.abs(y)) < e - 6)
        s.l2 = Lerp(x[s.in2], y[s.in2], 2176, e)
        s.w2 = np.clip((e - 6 - np.maximum(np.abs(x[s.in2]), np.abs(y[s.in2]))) / 60.0, 0, 1).astype(np.float32)
        s.forest0 = None

    def layer(s, name, t):
        g = api.grid(name, t)
        return s.l[g.shape[0]](g)

    def height(s, t, forest):
        h = s.layer("height", t)
        m = api.meta()["layers"]
        if "height2" in m:
            T_ = m["height2"]["times"]
            tm = api.warp(t)
            if T_[0] < tm < T_[-1]:
                w = min((tm - T_[0]) / .4, 1.0, (T_[-1] - tm) / .4)
                h[s.in2] += (s.l2(api.grid("height2", t)) - h[s.in2]) * (s.w2 * np.float32(w))
        k = np.clip((h - 1.0) / 8.0, 0, 1) * (1 - .75 * forest) * np.float32(.7 + .3 * min(max((t - 6.0) / 3.0, 0), 1))
        return h + s.rel * k


def lattice(res, half, sel):
    """Square lattice of spacing res; quads are kept where land ever stands above the sea and sel(x, y) holds."""
    n = int(2 * half / res); a = (-half + (np.arange(n) + .5) * res).astype(np.float32); X, Y = np.meshgrid(a, a)
    k = max(1, int(round(8.0 / res)))                   # look at every 8 m, that is enough to choose quads
    Xc, Yc = X[::k, ::k], Y[::k, ::k]; lk = Lerp(Xc.ravel(), Yc.ravel(), 2048); top = np.full(Xc.shape, -1e9, np.float32)
    for t in np.concatenate([np.arange(0, 6, .5), np.arange(6, 24.1, 1.0)]):
        top = np.maximum(top, lk(api.grid("height", t)).reshape(Xc.shape))
    k0 = top > np.where(np.hypot(Xc, Yc) < 2100, -1.2, -.25)                      # the sea is opaque: nothing is needed under it
    for _ in range(2):                                                             # and a margin of 16 m
        g = k0.copy(); g[1:] |= k0[:-1]; g[:-1] |= k0[1:]; g[:, 1:] |= k0[:, :-1]; g[:, :-1] |= k0[:, 1:]; k0 = g
    K = np.repeat(np.repeat(k0, k, 0), k, 1)[:n, :n] & sel(X, Y)
    return X, Y, K[:-1, :-1] | K[1:, :-1] | K[:-1, 1:] | K[1:, 1:]


def front(X, Y):
    """what the camera can ever see of the slopes (it swings from azimuth 197 to 276), with a wide margin"""
    a = np.degrees(np.arctan2(Y, X)) % 360
    return (np.abs(a - 236) < 100) | (np.hypot(X, Y) < 650)


def build(scene, quality="preview"):
    col = collection(scene); t0 = time.time()
    res = {"draft": 8.0, "preview": 4.0, "final": 2.0}[quality]
    tag = api.meta().get("tag"); bw, bd = None, np.full(4600, .5, np.float32)
    if tag:                                                 # the very layers the erosion cut into ledges
        bw = np.load(os.path.join(api.MAPS, "bedwarp" + tag + ".npy")); bd = np.load(os.path.join(api.MAPS, "beds" + tag + ".npy"))
    im = bpy.data.images.new("land_beds", 4600, 1, alpha=False, float_buffer=True, is_data=True)
    px = np.ones((4600, 4), np.float32); px[:, :3] = np.clip(bd[:4600], 0, 1)[:, None]
    im.pixels.foreach_set(px.ravel()); im.update(); im.pack(); S["beds"] = im
    mat = ground_material(); S["parts"] = []; S["q"] = quality
    if res < 8: todo = (("terrain", res, front), ("terrain_back", 8.0, lambda X, Y: ~front(X, Y)))
    else: todo = (("terrain", res, lambda X, Y: np.ones(X.shape, bool)),)
    for name, rs, sel in todo:
        me, idx, co = grid_mesh(name, *lattice(rs, 2816.0, sel))
        for nm in ("A", "B"): me.attributes.new(nm, "FLOAT_COLOR", "POINT")
        W = np.zeros(len(co), np.float32) if bw is None else Lerp(co[:, 0], co[:, 1], bw.shape[0], api.meta()["half"])(bw).astype(np.float32)
        me.attributes.new("W", "FLOAT", "POINT").data.foreach_set("value", W)
        ob = bpy.data.objects.new(name, me); col.objects.link(ob); me.materials.append(mat)
        S["parts"].append(dict(me=me, co=co, G=Ground(co[:, 0].copy(), co[:, 1].copy()), buf=np.zeros((len(co), 4), np.float32)))
        print(name, len(co), "vertices")
    print(f"terrain built in {time.time() - t0:.1f} s")
    import falls
    falls.build(col); S["falls"] = falls


def update(scene, t, quality="preview"):
    for p in S["parts"]:
        me, co, G, buf = p["me"], p["co"], p["G"], p["buf"]
        L = {k: G.layer(k, t) for k in ("lava", "age", "soil", "sand", "forest", "grass", "flow", "reef")}
        co[:, 2] = G.height(t, L["forest"])
        me.vertices.foreach_set("co", co.ravel())
        for nm, ks in (("A", ("lava", "age", "soil", "sand")), ("B", ("forest", "grass", "flow", "reef"))):
            for i, k in enumerate(ks): buf[:, i] = L[k]
            me.attributes[nm].data.foreach_set("color", buf.ravel())
        me.update()
    nt = S["mat"].node_tree
    nt.nodes["sub"].outputs[0].default_value = api.sub(t)
    nt.nodes["glow"].outputs[0].default_value = T.glow(t) * (1 + 1.4 * (1 - float(T.smoothstep(2.2, 4.6, t))))     # before dawn the streams burn out the picture a little
    nt.nodes["calm"].outputs[0].default_value = float(T.smoothstep(8.6, 10.8, t))     # layers show once erosion has slowed
    S["falls"].update(t)


# ------------------------------------------------------------------ material
def ground_material():
    mat = bpy.data.materials.new("land_ground"); mat.use_nodes = True
    S["mat"] = mat
    nt = mat.node_tree; nt.nodes.clear(); g = N(nt)
    P = g.new("ShaderNodeNewGeometry"); pos = P.outputs["Position"]; nz = g.xyz(P.outputs["Normal"])[2]
    vsub = g.new("ShaderNodeValue"); vsub.name = "sub"; glow = g.new("ShaderNodeValue"); glow.name = "glow"
    calm = g.new("ShaderNodeValue"); calm.name = "calm"; calm = calm.outputs[0]
    x, y, z = g.xyz(pos)
    p2 = g.vec(x, y, 0.0)                                   # fixed to the ground: never slides while the land rises, erodes or sinks
    zr = g.add(z, vsub.outputs[0])                          # height in the rock's own frame
    A, B = g.attr("A"), g.attr("B")
    lava, age, soil = g.rgb(A.outputs["Color"]); sand = A.outputs["Alpha"]
    forest, grass, flow = g.rgb(B.outputs["Color"]); reef = B.outputs["Alpha"]
    steep = g.step(.80, .52, nz)                            # 0 below 37 deg .. 1 above 58 deg
    n1 = g.noise(p2, 260, 5, .6); n2 = g.noise(p2, 38, 5, .6); n3 = g.noise(p2, 7, 4, .6)
    c1 = g.sub(n1, .5); c2 = g.sub(n2, .5); c3 = g.sub(n3, .5)
    # photographs of real ground seen from the air, two sizes and angles so that no tile shows
    def tex(name, size, rot, data=True):
        n = g.new("ShaderNodeMapping"); g.put(n.inputs["Vector"], p2); n.inputs["Rotation"].default_value[2] = rot
        n.inputs["Scale"].default_value = (1 / size,) * 3
        return g.img(image(name, data), n.outputs[0])
    dA = tex("aerial_rocks_04_Displacement.jpg", 83, .4); dB = tex("aerial_rocks_02_Displacement.jpg", 47, 2.1)
    dA, dB = g.rgb(dA)[0], g.rgb(dB)[0]
    dC = g.rgb(tex("rocky_terrain_03_Displacement.jpg", 211, 1.2))[0]
    # ---- fresh lava: black, silvery where the skin is glassy, rougher clinker elsewhere
    fresh = g.mix(g.step(.40, .72, n2), (.010, .0098, .010), (.030, .029, .029))
    fresh = g.mix(g.mul(g.step(.45, .75, dA), .7), fresh, (.045, .043, .042))
    r = g.v("LENGTH", p2); q = g.v("NORMALIZE", p2); qx, qy, _ = g.xyz(q)
    # the pile is made of thousands of older tongues lying over each other: each has a raised, blocky edge, its own age, tone and polish
    lp = g.vec(g.add(g.mul(qx, 900.0), g.mul(c2, 34.0), g.mul(c3, 9.0)), g.add(g.mul(qy, 900.0), g.mul(c1, 60.0), g.mul(c3, 9.0)), g.add(g.mul(r, .36), g.mul(c2, 40.0), g.mul(c3, 6.0)))
    e1 = g.voro(lp, 52, "DISTANCE_TO_EDGE"); i1 = g.rgb(g.voro(lp, 52, out=1)); e2 = g.voro(lp, 19, "DISTANCE_TO_EDGE"); i2 = g.rgb(g.voro(lp, 19, out=1))
    lobes = g.add(g.mul(g.step(.0, .16, e1), g.mixf(i1[2], 2.0, 6.5)), g.mul(g.step(.0, .20, e2), g.mixf(i2[2], .3, 2.2)))        # metres
    old = g.add(g.mul(i1[0], .62), g.mul(i2[0], .38)); glassy = g.mul(g.step(.78, .84, i1[1]), g.step(.35, .5, i2[1]))
    fresh = g.mix(g.step(.40, .58, old), fresh, (.040, .035, .031)); fresh = g.mix(g.step(.62, .78, old), fresh, (.068, .054, .045))
    fresh = g.mix(g.mul(glassy, .7), fresh, (.062, .060, .060)); fresh = g.mix(g.step(.30, .20, old), fresh, (.008, .008, .0085))
    # rubble: blocks of 5 to 20 m riding on the tongues, clinker of a few metres between them
    bp = g.vec(g.add(x, g.mul(c3, 7.0)), g.add(y, g.mul(c3, -7.0)), 0.0)
    b1 = g.voro(bp, 17, "DISTANCE_TO_EDGE"); k1 = g.rgb(g.voro(bp, 17, out=1)); b2 = g.voro(bp, 6.5, "DISTANCE_TO_EDGE"); k2 = g.rgb(g.voro(bp, 6.5, out=1))
    big = g.mul(g.step(.03, .15, b1), g.step(.66, .92, k1[0])); small = g.mul(g.step(.02, .16, b2), g.step(.25, .95, k2[0]))
    rubble = g.add(g.mul(big, 3.6), g.mul(small, 1.7))                                                                           # metres
    fresh = g.v("SCALE", fresh, scale=g.mul(g.mixf(g.step(.0, .07, e1), .50, 1.0), g.mixf(small, .72, 1.22), g.mixf(big, 1.0, 1.25)))
    # ---- old rock: grey basalt, brown and rust red, pale lichen, dark water stains; flow layers only on steep faces
    W = g.new("ShaderNodeAttribute", attribute_name="W").outputs["Fac"]
    bu = g.mul(g.add(zr, W, g.mul(c1, 34.0), g.mul(c2, 13.0), g.mul(c3, 3.0), 500.0), 1 / 2300.0)     # flows pinch out and swell along the wall
    hardbed = g.rgb(g.img(S["beds"], g.vec(bu, .5, 0.0)))[0]; hardbed.node.inputs[0].links[0].from_node.extension = "EXTEND"
    lay = g.mixf(.35, hardbed, g.noise(g.vec(g.mul(x, .02), g.mul(y, .02), g.mul(g.add(zr, g.mul(c2, 9.0)), .16)), 1.0, 4, .7))    # thinner sheets inside each flow
    show = g.mul(steep, calm, g.step(.46, .66, g.add(n2, g.mul(c1, .8), g.mul(c3, .25))))                 # bands come and go along the wall
    bed = g.mixf(g.mul(show, .55), g.add(g.mul(n2, .6), g.mul(n3, .4)), lay)
    grey = g.mix(g.step(.30, .70, bed), (.032, .028, .025), (.096, .086, .075))
    red = g.mix(g.step(.30, .70, bed), (.060, .034, .023), (.140, .080, .050))
    rusty = g.add(g.mul(age, .7), g.mul(c1, 1.1), g.mul(c2, .6), g.mul(g.sub(.5, lay), g.mul(show, .35)))    # ash and clinker beds rust first
    rock = g.mix(g.step(.36, .86, rusty), grey, red)
    sx, sy = g.add(x, g.mul(c2, 26.0)), g.add(y, g.mul(c2, 26.0))
    streak = g.noise(g.vec(g.mul(sx, .075), g.mul(sy, .075), g.mul(zr, .006)), 1.0, 5, .66)
    rock = g.mix(g.mul(g.step(.52, .74, streak), g.mul(steep, .55)), rock, (.020, .019, .017))
    rock = g.mix(g.mul(g.step(.60, .80, g.add(n3, g.mul(c2, .6))), .35), rock, (.19, .18, .155))
    base = g.mix(g.step(.03, .38, age), fresh, rock)
    dark = g.mixf(g.step(.25, .60, g.add(g.mul(dA, .55), g.mul(dB, .45))), .55, 1.18)
    base = g.v("SCALE", base, scale=dark)
    # ---- moss, fern and grass on the faces, leaf litter and shade under the forest
    edge = g.add(g.mul(c3, .7), g.mul(c2, .5), g.mul(g.sub(dA, .45), .5))
    ledge = g.mul(show, g.step(.55, .25, lay), .24)
    gr = g.mix(n2, (.030, .060, .012), (.066, .100, .022)); gr = g.mix(g.step(.45, .85, n1), gr, (.105, .110, .034))
    gr = g.mix(g.step(.55, .8, n3), gr, (.022, .044, .010))
    fl = g.mix(n3, (.012, .024, .007), (.028, .046, .013))
    base = g.mix(g.step(.12, .50, g.add(grass, edge, g.mul(ledge, calm))), base, gr)
    base = g.mix(g.step(.25, .6, g.add(forest, edge)), base, fl)
    # ---- streams: wet black rock and deep green along every gully that carries water
    gully = g.mul(g.step(.47, .59, g.add(flow, g.mul(c3, .04))), g.step(.92, .62, nz), calm)
    base = g.mix(g.mul(gully, .62), base, g.mix(g.step(.2, .5, forest), (.013, .015, .012), (.010, .020, .007)))
    # ---- sand, darker where waves wet it
    sd = g.mix(n3, (.56, .48, .36), (.70, .62, .49))
    # the reef islets (Lead, 21 Dec): bleached coral sand, grey rubble on the sea side, creeping beach scrub above the tide
    ring = g.step(1750.0, 1950.0, r)
    motu = g.mix(g.step(.35, .65, g.add(g.mul(n2, .6), g.mul(n3, .4))), (.60, .56, .45), (.80, .755, .62))
    motu = g.mix(g.mul(g.step(.55, .72, g.add(g.mul(n3, .5), g.mul(dA, .5))), .5), motu, (.34, .31, .25))
    scrub = g.mul(g.step(1.3, 2.4, g.add(z, g.mul(c2, 1.6))), g.step(.40, .56, g.add(g.mul(n1, .45), g.mul(n2, .40), g.mul(n3, .15))))
    motu = g.mix(g.mul(scrub, .85), motu, g.mix(n3, (.060, .085, .025), (.17, .18, .070)))
    sd = g.mix(ring, sd, motu)
    wet = g.step(1.5, .4, g.add(z, g.mul(c2, .8)))
    sd = g.mix(g.mul(wet, .8), sd, (.30, .24, .17))
    base = g.mix(g.step(.3, .6, g.add(sand, g.mul(edge, .3))), base, sd)
    black = g.mul(g.step(2.6, .3, g.add(z, g.mul(c2, 2.0))), g.step(.45, .2, sand))
    base = g.mix(g.mul(black, .75), base, (.016, .015, .015))                 # splash zone
    rough = g.mixf(g.step(.1, .6, age), g.mixf(glassy, g.mixf(n3, .66, .90), .52), .92)
    rough = g.mixf(g.mx(g.mul(wet, sand), g.mul(black, .8)), rough, .33)
    # ---- relief finer than the mesh, fixed to the ground
    fine = g.noise(p2, 2.4, 3, .6)
    h = g.add(g.mul(dA, 2.6), g.mul(dB, 1.5), g.mul(dC, 3.0), g.mul(n3, 1.2), g.mul(fine, .35), g.mul(g.mul(lay, show), g.mul(calm, 3.0)), g.mul(g.add(lobes, rubble), g.step(.6, .1, age)))
    bmp = g.bump(h, g.mixf(g.step(.3, .6, sand), .85, .06), 1.0)
    # ---- glow.  L = radiance of the skin: bright narrow core, plates of crust with red seams, then nothing
    pw = g.vec(g.add(g.mul(qx, 620.0), g.mul(c2, 30.0)), g.add(g.mul(qy, 620.0), g.mul(c3, 14.0)), g.add(g.mul(r, .36), g.mul(c2, 22.0)))
    v1 = g.voro(pw, 15, "DISTANCE_TO_EDGE"); v2 = g.voro(pw, 5.2, "DISTANCE_TO_EDGE")
    seam = g.mx(g.step(.13, .0, v1), g.mul(g.step(.16, .0, v2), .7))
    ropes = g.noise(pw, 9, 4, .65)
    lv = g.pw(lava, .75)
    L = g.sat(g.add(lv, g.mul(g.sub(ropes, .5), g.mul(lv, .9))))
    far = g.step(120.0, 1000.0, r)                           # hottest at the vents, crusting over on the way down
    skin = g.step(g.mixf(far, .55, .80), g.mixf(far, .95, 1.25), L)
    T_ = g.mul(L, g.mixf(skin, g.add(.17, g.mul(seam, .75)), 1.0))
    ecol = g.mix(g.step(.25, .62, T_), (1.0, .055, .004), (1.0, .20, .020)); ecol = g.mix(g.step(.6, 1.0, T_), ecol, (1.0, .43, .11))
    estr = g.mul(g.pw(T_, 2.5), 11.0, glow.outputs[0])
    b = g.new("ShaderNodeBsdfPrincipled")
    g.put(b.inputs["Base Color"], base); g.put(b.inputs["Roughness"], rough); g.put(b.inputs["Normal"], bmp)
    b.inputs["Specular IOR Level"].default_value = .32
    g.put(b.inputs["Emission Color"], ecol); g.put(b.inputs["Emission Strength"], estr)
    o = g.new("ShaderNodeOutputMaterial"); g.put(o.inputs["Surface"], b.outputs[0])
    return mat
