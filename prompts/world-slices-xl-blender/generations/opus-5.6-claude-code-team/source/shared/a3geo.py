"""Agent 3 geometry + shading library for Iceland and Brazil: polylines, elevation tiles, textures, cut-face strata, sea with real surf."""
import os, sys, math
import numpy as np, bpy
import a3lib as A
from wscommon import R, R_IN, HALF, ROOT
from wedge import noise, fbm, smooth, axis, depth, _quads
TAN = math.tan(HALF)


def lerp(a, b, t):
    return a + (b - a) * t


def chaikin(p, n=3, closed=False):
    p = np.asarray(p, float)
    for _ in range(n):
        q = np.roll(p, -1, 0) if closed else p[1:]
        a = p if closed else p[:-1]
        s = np.stack([a * .75 + q * .25, a * .25 + q * .75], 1).reshape(-1, 2)
        p = s if closed else np.concatenate([p[:1], s, p[-1:]])
    return p


def poly_dist(x, y, P, closed=False):
    """Distance to polyline, arclength of the nearest point, side sign (+ = left of travel). Any array shape."""
    sh = np.shape(x)
    q = np.stack([np.ravel(x), np.ravel(y)], 1).astype(np.float32)
    P = np.asarray(P, np.float32)
    a, b = (P, np.roll(P, -1, 0)) if closed else (P[:-1], P[1:])
    d = b - a
    L = np.linalg.norm(d, axis=1)
    k = L > 1e-6
    a, d, L = a[k], d[k], L[k]
    acc = np.concatenate([[0], np.cumsum(L)[:-1]])
    best = np.full(len(q), 1e18, np.float32); al = np.zeros(len(q), np.float32); sg = np.ones(len(q), np.float32)
    for i in range(len(a)):
        w = q - a[i]
        t = np.clip((w @ d[i]) / (L[i] * L[i]), 0, 1)
        r = w - t[:, None] * d[i]
        D = np.einsum("ij,ij->i", r, r)
        m = D < best
        best[m] = D[m]; al[m] = acc[i] + t[m] * L[i]
        sg[m] = np.sign(d[i][0] * w[m, 1] - d[i][1] * w[m, 0])
    return np.sqrt(best).reshape(sh), al.reshape(sh), sg.reshape(sh)


def inside(x, y, P):
    x_, y_ = np.ravel(x), np.ravel(y)
    P = np.asarray(P, float)
    c = np.zeros(len(x_), bool)
    for (x0, y0), (x1, y1) in zip(P, np.roll(P, -1, 0)):
        if y0 == y1:
            continue
        m = (y0 > y_) != (y1 > y_)
        c ^= m & (x_ < (x1 - x0) * (y_ - y0) / (y1 - y0) + x0)
    return c.reshape(np.shape(x))


class Raster:
    """2D array on a regular grid with bilinear lookup: r(x, y)."""
    def __init__(s, z, x0, y0, step):
        s.z, s.x0, s.y0, s.st = z.astype(np.float32), x0, y0, step

    def __call__(s, x, y):
        h, w = s.z.shape
        u = np.clip((np.asarray(x) - s.x0) / s.st, 0, w - 1.001); v = np.clip((np.asarray(y) - s.y0) / s.st, 0, h - 1.001)
        i, j = u.astype(int), v.astype(int)
        fu, fv = u - i, v - j
        z = s.z
        return (z[j, i] * (1 - fu) + z[j, i + 1] * fu) * (1 - fv) + (z[j + 1, i] * (1 - fu) + z[j + 1, i + 1] * fu) * fv


def raster_grid(x0=-520, x1=520, y0=20, y1=1220, st=2.0):
    X, Y = np.meshgrid(np.arange(x0, x1 + st, st), np.arange(y0, y1 + st, st))
    return X, Y, x0, y0, st


def shore_field(cache, sea_poly, open_from, open_to):
    """Signed distance (+ land), arclength and shoreward normal for a closed sea polygon. Arclength along sea_poly[open_from:open_to]."""
    import hashlib
    key = hashlib.md5(np.asarray(sea_poly, np.float32).tobytes() + bytes([open_from & 255, open_to & 255])).hexdigest()[:10]
    f = os.path.join(ROOT, cache + "_" + key + ".npz")
    X, Y, x0, y0, st = raster_grid()
    if os.path.exists(f):
        d = np.load(f); sd, al = d["sd"], d["al"]
    else:
        D, _, _ = poly_dist(X, Y, sea_poly, True)
        sd = np.where(inside(X, Y, sea_poly), -D, D)
        _, al, _ = poly_dist(X, Y, sea_poly[open_from:open_to])
        np.savez_compressed(f, sd=sd, al=al)
    sm = sd.copy()
    for _ in range(6):
        sm[1:-1, 1:-1] = (sm[1:-1, 1:-1] * 2 + sm[:-2, 1:-1] + sm[2:, 1:-1] + sm[1:-1, :-2] + sm[1:-1, 2:]) / 6
    gy, gx = np.gradient(sm, st)
    g = np.hypot(gx, gy) + 1e-6
    fs = [Raster(a, x0, y0, st) for a in (sd, al, gx / g, gy / g)]
    return lambda x, y: tuple(f(x, y) for f in fs)


class Dem:
    """Real elevation patch with a similarity transform into wedge space. origin px (col,row) -> local xy, scale = local m per real m."""
    def __init__(s, path, px, xy, scale, rot=0.0, blur=0):
        d = np.load(os.path.join(ROOT, path))
        z = d["z"].astype(np.float32)
        s.mpp = float(d["mpp"])
        for _ in range(blur):
            z = (z + np.roll(z, 1, 0) + np.roll(z, -1, 0) + np.roll(z, 1, 1) + np.roll(z, -1, 1)) / 5
        s.z, s.px, s.xy, s.k, s.rot = z, px, xy, 1 / (scale * s.mpp), math.radians(rot)

    def __call__(s, x, y):
        dx, dy = np.asarray(x) - s.xy[0], np.asarray(y) - s.xy[1]
        c, n = math.cos(s.rot), math.sin(s.rot)
        u, v = (dx * c + dy * n) * s.k + s.px[0], -(-dx * n + dy * c) * s.k + s.px[1]
        h, w = s.z.shape
        u, v = np.clip(u, 0, w - 1.001), np.clip(v, 0, h - 1.001)
        i, j = u.astype(int), v.astype(int)
        fu, fv = u - i, v - j
        z = s.z
        return (z[j, i] * (1 - fu) + z[j, i + 1] * fu) * (1 - fv) + (z[j + 1, i] * (1 - fu) + z[j + 1, i + 1] * fu) * fv


# ------------------------------------------------------------------ textures
def img(name, kind):
    base = os.path.join(ROOT, "shared", "tex", name, f"{name}_{kind}")
    p = next(base + e for e in (".jpg", ".png") if os.path.exists(base + e))
    im = bpy.data.images.load(p, check_existing=True)
    if kind != "diff":
        im.colorspace_settings.name = "Non-Color"
    return im


def tex(n, name, vec, size, kind="diff", rot=0.0, box=0.35, off=(0, 0, 0)):
    """Box-projected image, `size` metres per tile, in object space."""
    mp = n("Mapping", Vector=vec, Rotation=(rot * .3, rot * .2, rot), Scale=(1 / size,) * 3, Location=off)
    t = n("TexImage", {"image": img(name, kind), "projection": "BOX" if box else "FLAT", "projection_blend": box or 0}, Vector=mp.outputs[0])
    return t.outputs[0]


def tex2(n, name, vec, size, kind="diff", mask=None):
    """Two scales and rotations of one texture mixed by noise, so no tile shows."""
    m = mask if mask is not None else n.rng(n.noise(vec, .7 / size, 2), .40, .60)
    a = tex(n, name, vec, size, kind)
    b = tex(n, name, vec, size * 2.63, kind, rot=1.1, off=(.37, .61, .13))
    return n.mix(m, a, b)


def lum(n, c):
    return n("RGBToBW", Color=c).outputs[0]


# ------------------------------------------------------------------ cut-face strata
def strata_material(name, bands, base_tex, dip=(0.0, 0.0), wob=2.5, wet=None, cracks=1.0, tint=None, extra=None):
    """bands: list of (depth_bottom_m, colour, texture, tile_size, colour_gain). Bands follow attribute 'depth' warped by noise.
    Real scanned rock in every band, gradation, pebble lines, seepage and stains. extra(n, ctx) can add layers."""
    m, n = A.material(name)
    co = n("TexCoord").outputs["Object"]
    dp = n.attr("depth").outputs[2]
    sep = n("SeparateXYZ", Vector=co)
    w1 = n.noise(n("Mapping", Vector=co, Scale=(1, 1, 2.2)).outputs[0], .035, 5, .6)
    w2 = n.noise(co, .35, 4, .6)
    d = n.m("ADD", dp, n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", w1.outputs[0], .5), wob * 4), n.m("MULTIPLY", n.m("SUBTRACT", w2.outputs[0], .5), wob * .55)))
    lay = n("Mapping", Vector=co, Scale=(.05, .05, 1.35)).outputs[0]
    fine = n.noise(lay, 1.0, 8, .62, .6)
    col = hgt = None
    prev = 0.0
    for i, (zb, c, tx, size, gain) in enumerate(bands):
        t = tex2(n, tx, co, size)
        g = lum(n, t)
        cc = n.mix(.62, n.mix(1.0, t, tuple(gain * v for v in c), "MULTIPLY"), n.mix(n.rng(g, .05, .75), tuple(v * .42 for v in c), tuple(min(1, v * 1.45) for v in c)))
        h = tex2(n, tx, co, size, "disp")
        if col is None:
            col, hgt = cc, h
        else:
            f = n.rng(d, prev - .22, prev + .22, 0, 1, "SMOOTHSTEP")
            col, hgt = n.mix(f, col, cc), n.mix(f, hgt, h)
        prev = zb
    # thin laminations + stains running down
    col = n.mix(n.rng(fine, .52, .70, 0, .55), col, n.mix(1.0, col, (.42, .38, .36), "MULTIPLY"))
    col = n.mix(n.rng(fine, .44, .30, 0, .35), col, n.mix(1.0, col, (1.5, 1.42, 1.3), "MULTIPLY"))
    st = n.noise(n("Mapping", Vector=co, Scale=(.55, .55, .035)).outputs[0], 1.0, 6, .7)
    stf = n.rng(st, .55, .74, 0, .75)
    col = n.mix(stf, col, n.mix(1.0, col, (.34, .31, .28), "MULTIPLY"))
    ck = None                                                       # joints: broken, wandering lines in two directions
    for sc_, wd, th_ in (((.07, .07, .42), .009, .53), ((.36, .36, .055), .010, .56)):
        ln = n.noise(n("Mapping", Vector=co, Scale=sc_).outputs[0], 1.0, 4, .50, .15).outputs[0]
        l = n.rng(n.m("ABSOLUTE", n.m("SUBTRACT", ln, .5)), 0, wd, 1, 0)
        l = n.m("MULTIPLY", l, n.rng(n.noise(co, .11 + sc_[2] * .1, 4, .6), th_ - .08, th_ + .06))
        ck = l if ck is None else n.m("MAXIMUM", ck, l)
    ck = n.m("MULTIPLY", ck, n.rng(dp, cracks[2], cracks[3], cracks[0], cracks[1]) if isinstance(cracks, tuple) else cracks)          # (top, deep, from depth, to depth): loose sand has no joints
    col = n.mix(n.m("MULTIPLY", ck, .8), col, n.mix(1.0, col, (.14, .12, .11), "MULTIPLY"))
    rough = n.mixf(n.m("MULTIPLY", stf, .8), .92, .38)
    height = n.m("SUBTRACT", n.m("ADD", n.m("MULTIPLY", lum(n, hgt), .30), n.m("MULTIPLY", fine.outputs[0], .55)), n.m("MULTIPLY", ck, .35))
    ctx = dict(co=co, d=d, dp=dp, sep=sep, col=col, rough=rough, height=height, emit=None)
    if extra:
        extra(n, ctx)
    bp = n("Bump", Strength=1.0, Distance=.55, Height=ctx["height"])
    p = n("BsdfPrincipled", Base_Color=ctx["col"], Roughness=ctx["rough"], Normal=bp.outputs[0])
    if ctx["emit"] is not None:
        n.put(p, "Emission Color", ctx["emit"][0]); n.put(p, "Emission Strength", ctx["emit"][1])
    A.out(n, p)
    return m


# ------------------------------------------------------------------ time in shaders
def frame_value(n):
    """Current frame as a shader value (simple driver, evaluates without Python, also when linked)."""
    v = n("Value")
    d = v.outputs[0].driver_add("default_value").driver
    d.type = "SCRIPTED"
    d.expression = "frame"
    return v.outputs[0]


# ------------------------------------------------------------------ sea with surf
def surf_table(Hb=2.6, throw=2.4, w=512, h=256):
    """Wave shape table. columns: s = metres relative to the crest, -24 (behind, seaward) .. +16 (in front, shoreward);
    rows: stage = metres past the break point, -90 .. +50. channels: dx (shoreward), dz, foam, spare."""
    s = np.linspace(-24, 16, w)[None]
    g = np.linspace(-90, 50, h)[:, None]
    H = np.interp(g, [-90, -40, -12, 0, 5, 14, 30, 50], [.40, .52, .78, 1.0, .92, .52, .30, .18]) * Hb
    back = np.interp(g, [-90, -30, 0, 20, 50], [13, 9, 6.0, 7, 6])
    front = np.interp(g, [-90, -30, -8, 0, 8, 50], [13, 8, 3.8, 2.3, 1.6, 1.1])
    z = H * np.where(s < 0, np.exp(-(np.abs(s) / back)**1.7), np.exp(-(np.abs(s) / front)**1.9))
    z = z - H * .16 * np.exp(-((s - front * 2.3) / (front * 1.5))**2)            # trough in front
    k = np.interp(g, [-9, -3, 3, 7, 11], [0, .35, 1.0, .9, 0]) * throw           # lip throw
    lip = np.exp(-((s - .35 * front) / (.36 * front))**2) * np.clip(z / H * 1.5 - .45, 0, 1)
    lip = lip / (lip.max(1, keepdims=True) + 1e-6)
    dx = k * lip * 1.0
    dz = z - np.interp(g, [-3, 1, 5, 9, 12], [0, .10, .52, .62, 0]) * H * lip**2.0
    dx = dx - .55 * z * np.clip(s / front, 0, 2.2) * np.interp(g, [-14, 0, 9], [0, 1, 0]) * .55   # hollow face
    br = smooth(1.5, 8.0, g)
    back_ = np.clip(-s, 0, 99)
    foam = br * np.exp(-np.clip(s - 2.6, 0, 99)**2 / 2.0) * np.exp(-back_ / np.interp(g, [0, 20, 50], [3, 14, 20])) * (.24 + .76 * np.exp(-back_ / 2.3)) * np.interp(g, [8, 24], [1, .46])
    foam = np.maximum(foam, np.interp(g, [-5, 0, 3], [0, .55, 1.0]) * lip * np.clip(1.2 - g / 30, 0, 1))
    return np.stack([dx, dz, foam, z], -1).astype(np.float32)


def float_image(name, a):
    im = bpy.data.images.get(name)
    if im:
        bpy.data.images.remove(im)
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=True, float_buffer=True, is_data=True)
    im.pixels.foreach_set(a.ravel())
    im.pack()
    return im


def travel_time(sd, c0=7.5, c1=3.0, d0=90.0):
    """seconds a crest needs from offshore distance d=-sd to the shore; speed falls from c0 to c1."""
    d = np.maximum(-sd, 0)
    dd = np.linspace(0, 400, 2001)
    c = np.interp(dd, [0, 12, 40, d0, 400], [c1, c1 + 1.0, (c0 + c1) / 2 + .6, c0, c0])
    tt = np.concatenate([[0], np.cumsum(.2 / ((c[1:] + c[:-1]) / 2))])
    return np.interp(d, dd, tt) - np.maximum(sd, 0) / c1, np.interp(d, dd, c)


def broken_water(n, geo, frames, lod=2, size=1.0, froth=None):
    """near the lens the thrown lip draws the mesh out until it looks like crumpled paper. Where the mesh carries `fine` (0..1, fixed to the mesh, so the number of points stays the same from frame to frame) every square is cut 4**lod times,
    but only between the two frames; the foam there is then rounded off and gets heads of froth from .7 m down to 10 cm. froth = material: four matt white grains of .5 to 3 cm on every point of the fine mesh, as many in every frame (radius 0 where there is no foam). geo = output socket of the finished sea; returns the new one"""
    M = n.m; fr = n("GeometryNodeInputSceneTime").outputs["Frame"]; at = lambda k: n("GeometryNodeInputNamedAttribute", {"data_type": "FLOAT"}, Name=k).outputs[0]
    on = M("MULTIPLY", M("GREATER_THAN", fr, frames[0] - .5), M("LESS_THAN", fr, frames[1] + .5)); w = M("MULTIPLY", M("MULTIPLY", at("fine"), n.rng(at("foam"), .16, .45)), on)
    sep = n("GeometryNodeSeparateGeometry", {"domain": "FACE"}, Geometry=geo, Selection=M("GREATER_THAN", at("fine"), .0005)); lv = n("FunctionNodeFloatToInt", Float=M("MULTIPLY", on, float(lod))).outputs[0]
    sb = n("GeometryNodeSubdivideMesh", Mesh=sep.outputs[0], Level=lv); pb = n("GeometryNodeBlurAttribute", {"data_type": "FLOAT_VECTOR"}, Value=n("GeometryNodeInputPosition").outputs[0], Iterations=22, Weight=M("MULTIPLY", w, .95)); s1 = n("GeometryNodeSetPosition", Geometry=sb.outputs[0], Position=pb.outputs[0])
    sec = M("DIVIDE", fr, 30.0); p = n("VectorMath", {"operation": "SUBTRACT"}, i0=n("GeometryNodeInputPosition").outputs[0], i1=n("CombineXYZ", X=M("MULTIPLY", M("MULTIPLY", sec, at("nx")), 3.2), Y=M("MULTIPLY", M("MULTIPLY", sec, at("ny")), 3.2), Z=M("MULTIPLY", sec, -.8)).outputs[0]).outputs[0]; h = None
    eg = M("POWER", M("MAXIMUM", n("GeometryNodeInputMeshFaceArea").outputs[0], 1e-6), .5)
    for sc, am, sp, de in ((1.35, .30, 1.1, 1.0), (3.1, .20, 2.0, 1.0), (7.0, .10, 3.2, 0.0)):          # folded noise: round heads with creases between them; a size that the squares of the mesh are too big for is left out, or it turns into splinters
        q = n("TexNoise", {"noise_dimensions": "4D"}, Vector=p, W=M("MULTIPLY", sec, sp), Scale=sc / size, Detail=de, Roughness=.55).outputs[0]; q = M("MULTIPLY", M("MULTIPLY", M("SUBTRACT", M("SQRT", M("ADD", M("POWER", M("MULTIPLY", M("SUBTRACT", q, .5), 2.8), 2.0), .004)), .32), am * size), n.rng(eg, .14 * size / sc, .42 * size / sc, 1.0, 0.0)); h = q if h is None else M("ADD", h, q)
    s2 = n("GeometryNodeSetPosition", Geometry=s1.outputs[0], Offset=n("VectorMath", {"operation": "SCALE"}, i0=n("GeometryNodeInputNormal").outputs[0], Scale=M("MULTIPLY", h, w)).outputs[0]); jo = n("GeometryNodeJoinGeometry"); lk = jo.id_data.links; lk.new(sep.outputs[1], jo.inputs[0]); lk.new(s2.outputs[0], jo.inputs[0])
    if froth:
        ix = n("GeometryNodeInputIndex").outputs[0]; rv = lambda sd_: n("FunctionNodeRandomValue", {"data_type": "FLOAT"}, ID=ix, Seed=sd_).outputs[0]
        hole = n("TexNoise", {"noise_dimensions": "4D"}, Vector=p, W=M("MULTIPLY", sec, 1.4), Scale=3.4, Detail=4.0, Roughness=.68).outputs[0]; kp = n.rng(M("ADD", M("MULTIPLY", at("foam"), 1.35), M("MULTIPLY", M("SUBTRACT", hole, .5), 2.1)), .50, .78)          # torn edges and holes
        eg2 = M("POWER", M("MAXIMUM", n("GeometryNodeInputMeshFaceArea").outputs[0], 1e-6), .5)
        for k_, (pw_, hi_) in enumerate(((9.0, .05), (6.0, .10), (4.0, .18), (6.0, .42))):          # most lie on the water, some fly just above it
            a_, b_, c_, d_ = (rv(k_ * 10 + j) for j in range(4)); el = M("MINIMUM", M("MAXIMUM", eg2, .02), .16)
            r_ = M("MULTIPLY", M("MULTIPLY", el, M("ADD", .10, M("MULTIPLY", M("POWER", a_, 3.0), .26))), M("MULTIPLY", kp, on))
            of = n("CombineXYZ", X=M("MULTIPLY", M("SUBTRACT", b_, .5), M("MULTIPLY", el, 1.7)), Y=M("MULTIPLY", M("SUBTRACT", c_, .5), M("MULTIPLY", el, 1.7)), Z=0.0).outputs[0]
            up_ = n("VectorMath", {"operation": "SCALE"}, i0=n("GeometryNodeInputNormal").outputs[0], Scale=M("ADD", .003, M("MULTIPLY", M("POWER", d_, pw_), hi_))).outputs[0]
            gm = n("GeometryNodeSwitch", {"input_type": "GEOMETRY"}, Switch=M("GREATER_THAN", on, .5), i2=s2.outputs[0])
            mp = n("GeometryNodeMeshToPoints", Mesh=gm.outputs[0], Position=n("VectorMath", {"operation": "ADD"}, i0=n("VectorMath", {"operation": "ADD"}, i0=n("GeometryNodeInputPosition").outputs[0], i1=of).outputs[0], i1=up_).outputs[0], Radius=r_); lk.new(n("GeometryNodeSetMaterial", Geometry=mp.outputs[0], Material=froth).outputs[0], jo.inputs[0])
    return jo.outputs[0]


def sea_group(cc, table, T, t0, seed, chop=1.0, runup=(5.0, 13.0), lump=0.0, spray=None, hero=None, lip=0.0, fine=None, froth=None):
    """GN: swell + breakers from the table + swash film. Reads attributes tau, spd, stage, amp, sd, bz, nx, ny, calm, ofs."""
    g = bpy.data.node_groups.new(cc + ("_spray_gn" if spray else "_sea_gn"), "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n = A.N(g)
    gi, go = n("NodeGroupInput"), n("NodeGroupOutput")
    M = n.m
    fr = n("GeometryNodeInputSceneTime").outputs["Frame"]
    def at(nm):
        return n("GeometryNodeInputNamedAttribute", {"data_type": "FLOAT"}, Name=nm).outputs[0]
    if spray:                                                         # every drop is computed on the wave of the moment it was thrown, then flies free: smooth at any fraction of a frame
        r1, r2, r3 = at("r1"), at("r2"), at("r3"); life = M("ADD", .55, M("MULTIPLY", r1, .75)); ph_ = M("FRACT", M("ADD", M("DIVIDE", M("DIVIDE", fr, 30.0), life), r2)); age = M("MULTIPLY", ph_, life)
        fr = M("SUBTRACT", fr, M("MULTIPLY", age, 30.0))
    sec = M("DIVIDE", fr, 30.0)
    tau, spd, stage, amp, sd, bz, nx, ny, calm, ofs, top = (at(k) for k in ("tau", "spd", "stage", "amp", "sd", "bz", "nx", "ny", "calm", "ofs", "top"))
    th = M("ADD", M("DIVIDE", M("SUBTRACT", M("ADD", sec, tau), t0), T), ofs)     # crest where th is whole; tau = seconds left to the shore
    fl = M("FLOOR", M("ADD", th, .5))
    s = M("MULTIPLY", M("MULTIPLY", M("SUBTRACT", th, fl), T), spd)                                  # + = shoreward? crest has passed -> behind
    s = M("MULTIPLY", s, -1.0)
    # waves come in separate pieces: each one has its own heights along the shore and breaks at its own distance. hero = arclength whose wave 0 stays whole
    al = at("al"); q_ = n("TexNoise", {"noise_dimensions": "2D"}, Vector=n("CombineXYZ", X=M("DIVIDE", al, 46.0), Y=M("ADD", M("MULTIPLY", fl, 5.37), 11.3), Z=0.0).outputs[0], Scale=1.0, Detail=2.0, Roughness=.55)
    hm = 0.0 if hero is None else M("MULTIPLY", M("EXPONENT", M("MULTIPLY", M("POWER", M("ABSOLUTE", M("DIVIDE", M("SUBTRACT", al, hero), 44.0)), 2.0), -1.0)), M("LESS_THAN", M("ABSOLUTE", fl), .5))
    seg = n.mixf(hm, n.rng(q_.outputs[0], .36, .58, .16, 1.10, "SMOOTHSTEP"), 1.0)
    stage = M("ADD", stage, M("MULTIPLY", M("MULTIPLY", M("SUBTRACT", n("TexNoise", {"noise_dimensions": "2D"}, Vector=n("CombineXYZ", X=M("DIVIDE", al, 70.0), Y=M("ADD", M("MULTIPLY", fl, 3.91), 47.0), Z=0.0).outputs[0], Scale=1.0, Detail=1.0).outputs[0], .5), 46.0), M("SUBTRACT", 1.0, hm)))
    sh = None
    if lip:                                                          # the thrown lip is drawn out six times: let the points of the mesh slide towards it, so it stays smooth
        q = M("SUBTRACT", s, .28); sh = M("MULTIPLY", M("MULTIPLY", M("MULTIPLY", q, M("EXPONENT", M("MULTIPLY", M("POWER", M("ABSOLUTE", M("DIVIDE", q, 2.4)), 2.0), -1.0))), -lip), M("MULTIPLY", n.rng(amp, .02, .2), n.rng(stage, -14, -5))); s = M("ADD", s, sh)
    u = n.rng(s, -24, 16, 0.5 / 512, 1 - .5 / 512)
    v = n.rng(stage, -90, 50, .5 / 256, 1 - .5 / 256)
    im = n("GeometryNodeImageTexture", {"interpolation": "Linear", "extension": "EXTEND"}, Image=table, Vector=n("CombineXYZ", X=u, Y=v).outputs[0])
    c = n("FunctionNodeSeparateColor", Color=im.outputs[0])
    wob = M("ADD", 1.0, M("MULTIPLY", M("SINE", M("ADD", M("MULTIPLY", fl, 2.4), ofs)), .16))         # every wave a little different
    am = M("MULTIPLY", M("MULTIPLY", amp, wob), seg)
    dx = M("MULTIPLY", c.outputs[0], am)
    dz = M("MULTIPLY", c.outputs[1], am)
    foam = M("MULTIPLY", c.outputs[2], n.rng(am, .15, .6))
    foam = M("MAXIMUM", foam, M("MULTIPLY", M("MULTIPLY", M("MULTIPLY", n.rng(s, -34, -5, 0, 1), n.rng(s, 1.0, -2.0)), n.rng(stage, -2, 9)), M("MULTIPLY", n.rng(am, .2, .7), .34)))          # streaks the last wave left behind
    # chop: Gerstner sum
    pos = n("GeometryNodeInputPosition").outputs[0]
    xyz = n("SeparateXYZ", Vector=pos)
    rng = np.random.default_rng(seed)
    gz = gx = gy = None
    for i in range(11):
        L = [23, 15.5, 11.2, 8.3, 6.1, 4.6, 3.5, 2.7, 2.05, 1.6, 1.2][i]
        k = 2 * math.pi / L
        a = math.radians(115 + rng.normal(0, 32 + 3 * i))
        A_ = .0085 * L * chop * rng.uniform(.8, 1.25)
        om = round(math.sqrt(9.81 * k) * 60 / (2 * math.pi)) * 2 * math.pi / 1800          # whole cycles per film
        ph = M("ADD", M("ADD", M("MULTIPLY", xyz.outputs[0], k * math.cos(a)), M("MULTIPLY", xyz.outputs[1], k * math.sin(a))), M("SUBTRACT", rng.uniform(0, 6.28), M("MULTIPLY", fr, om)))
        z_, qs_ = M("MULTIPLY", M("COSINE", ph), A_), M("MULTIPLY", M("SINE", ph), -A_ * .75)
        gz = z_ if gz is None else M("ADD", gz, z_)
        x_, y_ = M("MULTIPLY", qs_, math.cos(a)), M("MULTIPLY", qs_, math.sin(a))
        gx = x_ if gx is None else M("ADD", gx, x_)
        gy = y_ if gy is None else M("ADD", gy, y_)
    if lip: dx = M("ADD", dx, sh)
    X = M("ADD", M("MULTIPLY", dx, nx), M("MULTIPLY", gx, calm))
    Y = M("ADD", M("MULTIPLY", dx, ny), M("MULTIPLY", gy, calm))
    Z = M("ADD", dz, M("MULTIPLY", gz, calm))
    # swash film on the sand
    sw = M("SUBTRACT", M("DIVIDE", M("SUBTRACT", sec, t0), T), 0)
    sw = M("FRACT", M("ADD", M("ADD", sw, ofs), M("MULTIPLY", M("SINE", M("MULTIPLY", ofs, 21.0)), .10)))
    ex = M("SUBTRACT", 1.0, M("POWER", M("ABSOLUTE", M("SUBTRACT", M("MULTIPLY", M("POWER", sw, .72), 2), 1)), 2.0))   # fast up, slow back
    run = M("ADD", runup[0], M("MULTIPLY", ex, runup[1]))
    run = M("ADD", run, M("MULTIPLY", M("SINE", M("MULTIPLY", ofs, 63.0)), 1.6))
    ins = M("SUBTRACT", run, sd)                                                                     # metres inside the wet edge
    film = M("ADD", bz, M("MULTIPLY", n.rng(ins, 0, 3.0, -.05, .055, "SMOOTHSTEP"), 1))
    film = M("ADD", film, M("MULTIPLY", n.rng(ins, 0, 14, 0, .10), 1))
    onb = n.rng(sd, -1.5, 1.5)
    z0 = M("ADD", Z, 0)
    zb = n.mixf(n.m("GREATER_THAN", ins, 0.0), M("SUBTRACT", bz, .22), M("MAXIMUM", film, M("SUBTRACT", M("MULTIPLY", Z, .5), M("MULTIPLY", sd, .02))))
    rock = n.rng(bz, 1.5, 1.9)                                                                        # steep rock: the sea stays level and washes against it
    zb = n.mixf(rock, zb, M("MULTIPLY", Z, .5))
    zz = n.mixf(onb, M("MAXIMUM", z0, M("ADD", bz, .03)), zb)
    edge = M("MULTIPLY", n.rng(ins, 0, .5), n.rng(ins, 3.2, .8))
    foam = M("MAXIMUM", foam, M("MULTIPLY", M("MULTIPLY", edge, n.rng(sd, -6, 0)), n.rng(ex, .05, .4, .35, 1.0)))
    foam = M("MAXIMUM", foam, M("MULTIPLY", M("MULTIPLY", n.rng(sd, -22, -4, 0, .27), n.rng(q_.outputs[0], .40, .56, .15, 1.0)), n.rng(ins, 0, 3)))
    if lump:                                                          # broken water is a heap of lumps, not a smooth sheet
        if fine: lump = M("MULTIPLY", lump, M("SUBTRACT", 1.0, M("MULTIPLY", at("fine"), .62)))          # beside the lens a lump of 1.6 m looks like ice
        d_ = n("CombineXYZ", X=M("SUBTRACT", xyz.outputs[0], M("MULTIPLY", M("MULTIPLY", sec, nx), 3.2)), Y=M("SUBTRACT", xyz.outputs[1], M("MULTIPLY", M("MULTIPLY", sec, ny), 3.2)), Z=M("MULTIPLY", zz, .8)).outputs[0]
        l1 = n("TexNoise", {"noise_dimensions": "4D"}, Vector=d_, W=M("MULTIPLY", sec, .8), Scale=.62, Detail=2.0, Roughness=.55).outputs[0]
        l2 = n("TexNoise", {"noise_dimensions": "4D"}, Vector=d_, W=M("MULTIPLY", sec, 1.7), Scale=2.1, Detail=1.0, Roughness=.5).outputs[0]
        lp_ = M("ADD", M("MULTIPLY", n.m("ABSOLUTE", M("SUBTRACT", l1, .5)), 2.3), M("MULTIPLY", M("SUBTRACT", l2, .42), .6))          # folded noise: round heads, sharp creases
        lp_ = M("MULTIPLY", M("MULTIPLY", lp_, lump), M("MULTIPLY", n.rng(foam, .30, .85), n.rng(am, .25, .8)))
        X, Y, zz = M("ADD", X, M("MULTIPLY", M("MULTIPLY", lp_, nx), .55)), M("ADD", Y, M("MULTIPLY", M("MULTIPLY", lp_, ny), .55)), M("ADD", zz, M("MULTIPLY", lp_, .85))
    if spray:
        up = M("MULTIPLY", M("MULTIPLY", M("ADD", .9, M("MULTIPLY", M("POWER", r3, 2.2), 5.2)), n.rng(foam, .4, .95, .35, 1)), M("MINIMUM", am, 1.2))
        fly = M("SUBTRACT", M("MULTIPLY", up, age), M("MULTIPLY", M("MULTIPLY", age, age), 4.4)); fw = M("MULTIPLY", age, M("ADD", 1.6, M("MULTIPLY", M("SUBTRACT", r1, .35), 6.0))); sd_ = M("MULTIPLY", age, M("MULTIPLY", M("SUBTRACT", r2, .5), 3.0))
        ps = n("CombineXYZ", X=M("ADD", M("ADD", xyz.outputs[0], X), M("SUBTRACT", M("MULTIPLY", fw, nx), M("MULTIPLY", sd_, ny))), Y=M("ADD", M("ADD", xyz.outputs[1], Y), M("ADD", M("MULTIPLY", fw, ny), M("MULTIPLY", sd_, nx))), Z=M("ADD", M("ADD", zz, fly), .03))
        keep = M("MULTIPLY", n.rng(foam, .52, .80), n.rng(am, .30, .55)); sz = M("MULTIPLY", M("MULTIPLY", at("size"), keep), M("MULTIPLY", n.rng(ph_, 0, .10, .3, 1), n.rng(ph_, 1.0, .72)))
        sp = n("GeometryNodeSetPosition", Geometry=gi.outputs[0], Position=ps.outputs[0])
        mp = n("GeometryNodeMeshToPoints", Mesh=sp.outputs[0], Radius=sz); ip = n("GeometryNodeSetMaterial", Geometry=mp.outputs[0], Material=spray)          # one point cloud; drops that are not flying have radius 0
        g.links.new(ip.outputs[0], go.inputs[0]); return g
    pos2 = n("CombineXYZ", X=M("ADD", xyz.outputs[0], M("MULTIPLY", X, top)), Y=M("ADD", xyz.outputs[1], M("MULTIPLY", Y, top)),
             Z=n.mixf(top, xyz.outputs[2], zz))
    if lump: pos2 = n("GeometryNodeBlurAttribute", {"data_type": "FLOAT_VECTOR"}, Value=pos2.outputs[0], Iterations=7, Weight=M("MULTIPLY", M("MULTIPLY", n.rng(foam, .25, .70), top), .85))          # broken water: rounds off the shards where the mesh is folded
    if lump:                                                          # then small round heads on top of it, no finer than the mesh can carry
        l3 = n("TexNoise", {"noise_dimensions": "4D"}, Vector=d_, W=M("MULTIPLY", sec, 1.9), Scale=1.7, Detail=1.0, Roughness=.5).outputs[0]; l3 = M("MULTIPLY", M("MULTIPLY", M("SUBTRACT", M("MULTIPLY", n.m("ABSOLUTE", M("SUBTRACT", l3, .5)), 3.0), .22), M("MULTIPLY", lump, .75)), M("MULTIPLY", M("MULTIPLY", n.rng(foam, .35, .85), n.rng(am, .25, .8)), top))
        pos2 = n("VectorMath", {"operation": "ADD"}, i0=pos2.outputs[0], i1=n("CombineXYZ", X=M("MULTIPLY", M("MULTIPLY", l3, nx), .6), Y=M("MULTIPLY", M("MULTIPLY", l3, ny), .6), Z=M("MULTIPLY", l3, .8)).outputs[0])
    sp = n("GeometryNodeSetPosition", Geometry=gi.outputs[0], Position=pos2.outputs[0])
    st = n("GeometryNodeStoreNamedAttribute", {"data_type": "FLOAT", "domain": "POINT"}, Geometry=sp.outputs[0], Name="foam", Value=M("MULTIPLY", foam, top))
    st2 = n("GeometryNodeStoreNamedAttribute", {"data_type": "FLOAT", "domain": "POINT"}, Geometry=st.outputs[0], Name="film", Value=n.rng(M("SUBTRACT", zz, bz), .02, .9))
    g.links.new(broken_water(n, st2.outputs[0], fine, froth=froth) if fine else st2.outputs[0], go.inputs[0])
    return g


def water_material(name, absorb, glow, rough=.03, bump=.10, ripple=1.0, foamcol=(.86, .88, .88), caustic=True, density=1.0, clear_top=.22, foam_glow=0.0, city=None):
    """Sea water: real refraction, absorption + in-scatter glow in the volume (noise free, no scattering), foam, sun reaches the bed.
    absorb = 1/m per channel, glow = colour the water turns to at depth."""
    m, n = A.material(name)
    co = n("TexCoord").outputs["Object"]
    fr = frame_value(n)
    t = n.m("MULTIPLY", fr, 1 / 30.0)
    rip = n("TexNoise", {"noise_dimensions": "4D"}, Vector=n("Mapping", Vector=co, Scale=(1, 1.35, .3)).outputs[0], W=n.m("MULTIPLY", t, .42), Scale=1.15 * ripple, Detail=5, Roughness=.62)
    rip2 = n("TexNoise", {"noise_dimensions": "4D"}, Vector=co, W=n.m("MULTIPLY", t, 1.1), Scale=6.5 * ripple, Detail=3, Roughness=.55)
    h = n.m("ADD", n.m("MULTIPLY", rip.outputs[0], .22), n.m("MULTIPLY", rip2.outputs[0], .035))
    wall = n.rng(n.attr("wall").outputs[2], .4, .6)
    bp = n("Bump", Strength=n.mixf(wall, bump * 4, 0.0), Distance=.35, Height=h)
    fo = n.m("MULTIPLY", n.attr("foam").outputs[2], n.m("SUBTRACT", 1.0, wall))
    def warp(sc_, amt):                                               # push the pattern about by metres, so no cell edge stays straight
        w_ = n("TexNoise", {"noise_dimensions": "4D"}, Vector=co, W=n.m("MULTIPLY", t, .25), Scale=sc_, Detail=4, Roughness=.6).outputs[1]
        d_ = n("VectorMath", {"operation": "SCALE"}, i0=n("VectorMath", {"operation": "SUBTRACT"}, i0=w_, i1=(.5, .5, .5)).outputs[0]); n.put(d_, "Scale", amt)
        return n("VectorMath", {"operation": "ADD"}, i0=co, i1=d_.outputs[0]).outputs[0]
    lace = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=warp(.55, 2.6), Scale=.85)
    lace2 = n("TexVoronoi", {"feature": "DISTANCE_TO_EDGE"}, Vector=warp(1.9, .8), Scale=3.1)
    fn = n.noise(co, .55, 6, .7)
    lv = n.rng(n.noise(co, .33, 5, .65), .36, .66)                  # threads swell and vanish
    lc = n.m("MAXIMUM", n.m("MULTIPLY", n.rng(lace.outputs[0], .16, .0), lv), n.m("MULTIPLY", n.rng(lace2.outputs[0], .12, 0), n.m("SUBTRACT", 1.05, lv)))
    f = n.m("ADD", n.m("MULTIPLY", fo, 1.55), n.m("SUBTRACT", n.m("MULTIPLY", n.m("ADD", fn.outputs[0], n.m("MULTIPLY", lc, .55)), .9), .92))
    f = n.m("MULTIPLY", n.rng(f, .0, .42, 0, 1, "SMOOTHSTEP"), n.rng(fo, .01, .10))
    bw = warp(5.0, .16); bub = n("TexVoronoi", Vector=bw, Scale=11.0, Randomness=1.0).outputs[0]; bu2 = n("TexVoronoi", Vector=bw, Scale=31.0).outputs[0]; gr = n.noise(co, 24, 4, .8).outputs[0]
    grain = n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", 1.0, bub), .34), n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", 1.0, bu2), .22), n.m("MULTIPLY", gr, .44)))          # bubbles of 9 and 3 cm and fine froth
    fb = n("Bump", Strength=1.0, Distance=.40, Height=n.m("ADD", n.m("MULTIPLY", grain, .30), n.m("ADD", n.m("MULTIPLY", n.noise(co, 7, 8, .80).outputs[0], .42), n.m("ADD", n.m("MULTIPLY", fn.outputs[0], 1.0), n.m("MULTIPLY", n.noise(co, 1.7, 4, .6).outputs[0], .7)))))
    fz = n.m("ADD", n.m("MULTIPLY", n("TexNoise", Vector=warp(.9, 1.1), Scale=1.3, Detail=9.0, Roughness=.72).outputs[0], .62), n.m("MULTIPLY", n("TexNoise", Vector=co, Scale=9.0, Detail=6.0, Roughness=.75).outputs[0], .38))
    fcol = n.mix(n.rng(fz, .36, .47), tuple(a * b for a, b in zip(foamcol, (.30, .60, .66) if foam_glow > .3 else (.60, .78, .82))), tuple(min(.95, a * 1.09) for a in foamcol))
    fcol = n.mix(1.0, fcol, n.ramp(grain, [(.30, (.46, .66, .70) if foam_glow > .3 else (.62, .75, .78)), (.39, (.86, .94, .95)), (.48, (1.04, 1.04, 1.04)), (.66, (1.12, 1.10, 1.09))]), "MULTIPLY")          # froth: blue-green water shows between the heads of foam
    foam = n("BsdfPrincipled", Base_Color=fcol, Roughness=.75 if foam_glow > .3 else 1.0, Normal=fb.outputs[0])
    foam.inputs["Subsurface Weight"].default_value = 0.0
    if foam_glow:                                                     # foam is bubbles: sun from behind comes through it
        foam = n("MixShader", i0=foam_glow, i1=foam, i2=n("BsdfTranslucent", Color=n.mix(.6, (*[min(1, v * 1.12) for v in foamcol],), fcol), Normal=fb.outputs[0]))
        foam = n("MixShader", i0=n.m("MULTIPLY", n("LightPath").outputs["Is Shadow Ray"], .62), i1=foam, i2=n("BsdfTransparent", Color=(.80, .90, .92, 1)))
    if 0 < foam_glow <= .3: foam = n("AddShader", i0=foam, i1=n("Emission", Color=n.mix(1.0, fcol, (.86, .92, .93), "MULTIPLY"), Strength=n.m("MULTIPLY", n.m("MULTIPLY", A.day_value(n, name[:2], 0.0), fo), n.m("MULTIPLY", n("LightPath").outputs["Is Camera Ray"], .11))))
    glass = n("BsdfPrincipled", Base_Color=(1, 1, 1, 1), Roughness=rough, Normal=bp.outputs[0])
    glass.inputs["IOR"].default_value = 1.333
    glass.inputs["Transmission Weight"].default_value = 1.0
    lp = n("LightPath")
    if caustic:
        cv = n("TexVoronoi", {"feature": "SMOOTH_F1", "voronoi_dimensions": "4D"}, Vector=n.mix(.25, co, n.noise(co, .35, 2).outputs[1]), W=n.m("MULTIPLY", t, .55), Scale=.55, Smoothness=.6)
        ca = n.m("POWER", n.rng(cv.outputs[0], .15, .85), 2.4)
        tr = n("BsdfTransparent", Color=n("CombineColor", Red=n.rng(ca, 0, 1, .42, 2.3), Green=n.rng(ca, 0, 1, .5, 2.4), Blue=n.rng(ca, 0, 1, .55, 2.4)).outputs[0])
    else:
        tr = n("BsdfTransparent", Color=(.86, .92, .94, 1))
    vis = n.m("MAXIMUM", lp.outputs["Is Shadow Ray"], n.m("MULTIPLY", lp.outputs["Is Diffuse Ray"], 1.0))
    rf = n("BsdfRefraction", Color=(1, 1, 1, 1), Roughness=0.0, IOR=1.333, Normal=bp.outputs[0])     # the cut wall: clear like aquarium glass, a hint of reflection
    glass = n("MixShader", i0=n.m("MAXIMUM", wall, clear_top), i1=glass, i2=rf)
    w = n("MixShader", i0=vis, i1=glass, i2=tr)
    s = n("MixShader", i0=f, i1=w, i2=foam)
    if city:                                                          # list of (y from, y to, metres out[, x from]): the lamps of the shore stand in the dark water as broken golden columns. Only at night
        al_, sd_, xy_ = n.attr("al").outputs[2], n.attr("sd").outputs[2], n("SeparateXYZ", Vector=co); on_ = 0.0
        for y0, y1, out, *x0 in city: on_ = n.m("MAXIMUM", on_, n.m("MULTIPLY", n.m("MULTIPLY", n.m("MULTIPLY", n.rng(xy_.outputs[1], y0, y0 + 40), n.rng(xy_.outputs[1], y1, y1 - 40)), n.rng(xy_.outputs[0], x0[0], x0[0] + 30) if x0 else 1.0), n.m("POWER", n.rng(sd_, -out, -2), 1.7)))
        vv = lambda k, q, s_: n("TexNoise", {"noise_dimensions": "3D"}, Vector=n("CombineXYZ", X=n.m("MULTIPLY", al_, k), Y=n.m("MULTIPLY", sd_, q), Z=n.m("MULTIPLY", t, s_)).outputs[0], Scale=1.0, Detail=2.0, Roughness=.6)
        col_ = n.rng(vv(.30, .004, 0.0).outputs[0], .50, .66); brk = n.rng(vv(.9, .75, .9).outputs[0], .47, .60); hue = n.ramp(vv(.11, .002, 0.0).outputs[0], [(.36, (1.0, .52, .18)), (.52, (1.0, .66, .32)), (.62, (1.0, .84, .62)), (.68, (.55, .85, .62))])
        s = n("AddShader", i0=s, i1=n("Emission", Color=hue, Strength=n.m("MULTIPLY", n.m("MULTIPLY", n.m("MULTIPLY", col_, brk), on_), n.m("MULTIPLY", n.m("MULTIPLY", n.m("SUBTRACT", 1.0, wall), A.night_value(n, name[:2])), 1.1))))
    o = A.out(n, s)
    ab = n("VolumeAbsorption", Color=(0, 0, 0, 1), Density=0.0)
    mx = max(absorb)
    ab.inputs["Color"].default_value = (*[1 - a / mx for a in absorb], 1)
    ab.inputs["Density"].default_value = mx * density
    em = n("Emission", Color=(*[g * a / mx for g, a in zip(glow, absorb)], 1), Strength=n.m("MULTIPLY", A.day_value(n, name[:2], .035), mx * density))      # the glow is faked daylight: it fades at night
    n.put(o, "Volume", n("AddShader", i0=ab, i1=em))
    m.volume_intersection_method = "FAST" if hasattr(m, "volume_intersection_method") else None
    m["frame_driver"] = True
    return m


def sea(cc, coll, mat, r, u, sd_fn, bed_fn, calm_fn, amp_fn, stage_fn, ofs_fn, T=10.0, t0=0.0, table=None, chop=1.0, margin=26.0, runup=(5.0, 13.0), seed=3, base_depth=1.2, zmax=1.9, lump=0.0, spray=None, hero=None, coarse=0, lip=0.0, fine=None):
    """Closed water body on the wedge grid (r, u). sd_fn(x,y) > 0 on land. Top follows surf GN, bottom hides under the seabed."""
    rr, uu = np.meshgrid(r, u, indexing="ij")
    a = uu * HALF
    x, y = rr * np.sin(a), rr * np.cos(a)
    sd, al, nx, ny = sd_fn(x, y)
    bz = bed_fn(x, y)
    q = _quads(len(r), len(u), False)                                # normals must point out of the water, refraction and volume depend on it
    keep = (sd.ravel()[q] < margin).any(1) & (bz.ravel()[q].min(1) < zmax)
    q = q[keep]
    used = np.unique(q)
    idx = np.full(rr.size, -1); idx[used] = np.arange(len(used))
    q = idx[q]
    k = len(used)
    X, Y, SD, BZ = (v.ravel()[used] for v in (x, y, sd, bz))
    top = np.stack([X, Y, 0 * X], 1)
    bot = np.stack([X, Y, np.minimum(BZ, 0) - base_depth], 1)
    e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]])
    key = np.sort(e, 1); ky = key[:, 0].astype(np.int64) * k + key[:, 1]
    un, first, cnt = np.unique(ky, return_index=True, return_counts=True)
    b = e[first[cnt == 1]]
    # side walls get rows so the cut face can carry its own foam and film attributes
    rows = 6
    acc = A.Acc(["tau", "spd", "stage", "amp", "sd", "bz", "nx", "ny", "calm", "ofs", "top", "wall", "al", "fine"])
    tau, spd = travel_time(SD)
    at = dict(tau=-tau * 0 + tau, spd=spd, stage=stage_fn(X, Y, SD, al.ravel()[used]), amp=amp_fn(X, Y, SD, al.ravel()[used]), sd=SD, bz=BZ,
              nx=nx.ravel()[used], ny=ny.ravel()[used], calm=calm_fn(X, Y, SD), ofs=ofs_fn(al.ravel()[used]), al=al.ravel()[used])          # fine = (function(x, y, sd, al) -> 0..1, (first frame, last frame)): see broken_water
    acc.add(top, q, 0, top=1.0, fine=fine[0](X, Y, SD, al.ravel()[used]) if fine else 0, **at)
    qb = q
    if coarse:                                                       # the bottom hides in the seabed: one square there for coarse x coarse squares of the top
        m_ = keep.reshape(len(r) - 1, len(u) - 1); a_, b_ = m_.shape[0] // coarse, m_.shape[1] // coarse; bl = m_[:a_ * coarse, :b_ * coarse].reshape(a_, coarse, b_, coarse).all((1, 3)); open_ = m_.copy(); open_[:a_ * coarse, :b_ * coarse] &= ~np.repeat(np.repeat(bl, coarse, 0), coarse, 1); q0 = _quads(len(r), len(u), False)
        o_ = np.array([[0, 0], [0, 1], [1, 1], [1, 0]]); i0, j0 = np.nonzero(bl); big = np.stack([(i0 + o[0]) * coarse * len(u) + (j0 + o[1]) * coarse for o in o_], 1); qb = idx[np.concatenate([q0[open_.ravel()], big])]
    acc.add(bot, qb[:, ::-1], 0, top=0.0, sd=SD, bz=BZ)
    w = len(b)                                                       # walls own their vertices, so the shader knows them and the rim stays crisp
    for o in (b[:, 0], b[:, 1]): acc.add(top[o], np.zeros((0, 4), int), 0, top=1.0, wall=1.0, **{k_: v_[o] for k_, v_ in at.items()})
    for o in (b[:, 0], b[:, 1]): acc.add(bot[o], np.zeros((0, 4), int), 0, top=0.0, wall=1.0, sd=SD[o], bz=BZ[o])
    i_ = np.arange(w) + 2 * k
    acc.f.append((np.stack([i_ + w, i_, i_ + 2 * w, i_ + 3 * w], 1), 0, False))
    ob = acc.build(cc + "_sea", [mat], coll)
    md = ob.modifiers.new("surf", "NODES")
    fm = None
    if fine:          # matt white, no shine; a little sun comes through
        fm, n = A.material(cc + "_froth"); A.out(n, n("AddShader", i0=n("MixShader", i0=.46, i1=n("BsdfDiffuse", Color=(.93, .94, .94, 1), Roughness=1.0), i2=n("BsdfTranslucent", Color=(.95, .97, .97, 1))), i1=n("Emission", Color=(.80, .88, .90, 1), Strength=n.m("MULTIPLY", A.day_value(n, cc, 0.0), .13))))          # light that goes round many times between the bubbles, by day only; ob.data.materials.append(fm)
    md.node_group = sea_group(cc, table, T, t0, seed, chop, runup, lump, hero=hero, lip=lip, fine=fine[1] if fine else None, froth=fm)
    if spray:                                                        # (n points, x range, y range, collection): drops thrown off the breaking crest
        sc_ = spray[3]; rg = np.random.default_rng(seed + 90); L_ = [spray[:3], *spray[4:]]          # further (n points, x range, y range[, size]) after the collection: denser places
        ks = np.concatenate([np.full(q[0], q[3] if len(q) > 3 else 1.0) for q in L_])
        X, Y = (np.concatenate([rg.uniform(*q[i], q[0]) for q in L_]) for i in (1, 2)); SD, AL, NX, NY = sd_fn(X, Y); am = amp_fn(X, Y, SD, AL); kp = (am > .3) & (SD < -4) & (np.hypot(X, Y) < 1195)
        X, Y, SD, AL, NX, NY, am, ks = (v[kp] for v in (X, Y, SD, AL, NX, NY, am, ks)); tau, spd = travel_time(SD); k_ = len(X)
        at = dict(tau=tau, spd=spd, stage=stage_fn(X, Y, SD, AL), amp=am, sd=SD, bz=bed_fn(X, Y), nx=NX, ny=NY, calm=calm_fn(X, Y, SD), ofs=ofs_fn(AL), al=AL, top=np.ones(k_), r1=rg.random(k_), r2=rg.random(k_), r3=rg.random(k_),
                  size=(.011 + .055 * rg.random(k_) ** 4) * ks)
        me = bpy.data.meshes.new(cc + "_surfspray"); me.vertices.add(k_); me.vertices.foreach_set("co", np.stack([X, Y, 0 * X], 1).astype(np.float32).ravel())
        for nm_, v_ in at.items(): me.attributes.new(nm_, "FLOAT", "POINT").data.foreach_set("value", np.broadcast_to(v_, (k_,)).astype(np.float32))
        so = bpy.data.objects.new(cc + "_surfspray", me); sc_.objects.link(so); mt, n = A.material(cc + "_surfspray")
        A.out(n, n("MixShader", i0=.5, i1=n("BsdfDiffuse", Color=(.88, .91, .92, 1)), i2=n("BsdfTranslucent", Color=(.92, .95, .96, 1))))
        so.data.materials.append(mt); so.modifiers.new("spray", "NODES").node_group = sea_group(cc, table, T, t0, seed, chop, runup, lump, spray=mt, hero=hero); print(f"[{cc}] spray: {k_} drops")
    return ob
