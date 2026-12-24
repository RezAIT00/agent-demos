"""02 LOOKDEV: every material of the film.

    from lib import mat_lib
    m = mat_lib.get("snow_cap")                                   shared and cached: same name + same parameters = same material
    m = mat_lib.get("wood_painted", color="#B8262E", snow=0.6)    parameters are listed below and in mat_lib.describe()
    m = mat_lib.get("bulb_emissive", color="#FFB45A", control=c)  c = your CTRL_ empty: reads wave, dark, glow and the point attribute lit_at
    mat_lib.prep(ob)                                              once per posed (skinned or shape-keyed) mesh, then use coords="rest"

PARAMETERS EVERY MATERIAL TAKES
    color     '#RRGGBB', the main colour. Give the colour you want to see in white light; do not darken it for night
    coords    object (default: real metres in the object's own space), rest (metres before posing: for characters), uv, generated (0..1), world
    size      1 = real-world size of the pattern. 0.3 for a toy, 3 for something giant
    seed      another patch of the same pattern
    vary      0..1, every object or instance gets its own shade
    snow      0..1, snow lies on what faces up (roofs, branches, beams, ledges)
    tint_attr name of a colour attribute (linear RGB, point or face) that replaces `color`, so that many parts share one material: tint_attr="tint".
              Wear, grain and stains stay on top. A mesh without the attribute falls back to `color`. candy_stripe: it is the colour of the stripes
LIGHTS (window_glow, bulb_emissive, flame, star_core, stardust, ice_crystal ...)
    strength  emission at full power
    control   your CTRL_ empty. Properties wave, dark, glow, on, flame, flicker are used when it has them
    lit       attribute with 0..1 distance from the star, default "lit_at" when control has `wave`. lit_kind "GEOMETRY" (point or face
              attribute) or "INSTANCER" (attribute on instances from geometry nodes, or an object property)
    prop      name of a property read from the instancing empty or the object, e.g. prop="on" for PRP_lamp

CYCLES. Light is real here: glass and ice refract, snow, noses and icing scatter light inside, windows light the snow in front of them. The film renders
without caustics, so all clear materials let light through to what is inside or behind them; you need no holes and no shadow tricks. Give clear things
a closed mesh with outward normals. Hollow glass (globe, bulb, bottle): one wall and thickness=0.004, or two walls and thickness=0.

The look can improve at any time without rebuilding assets: refresh() rebuilds every library material in a file from its stored parameters, and
lib/grade.py calls it when a shot is assembled. If you change nodes yourself, take a private copy first: mat_lib.fork(m, "PRP_x_mine").
"""
import hashlib
import inspect
import json
from types import SimpleNamespace

import bpy
from mathutils import Vector

from core.meshkit import srgb
from lib.mat_nodes import PI2, G, S

COMMON = dict(color=None, tint_attr=None, coords="object", size=1.0, seed=0.0, vary=0.0, snow=0.0, control=None, lit=None, lit_kind="GEOMETRY", prop=None, strength=None)
LIB = {}


def material(view="#808080", **defaults):
    """Registers a builder. The function's name is the material's name, its docstring the description."""
    def deco(fn):
        LIB[fn.__name__] = SimpleNamespace(fn=fn, defaults={**COMMON, **defaults}, own=defaults, view=view)
        return fn
    return deco


# ================================================================== public
def get(name, **params):
    if name not in LIB:
        import difflib
        raise KeyError(f"no material '{name}'. Close: {', '.join(difflib.get_close_matches(name, LIB, 4)) or ', '.join(LIB)}")
    e = LIB[name]
    bad = set(params) - set(e.defaults)
    if bad:
        raise TypeError(f"{name} has no parameter {', '.join(sorted(bad))}. It takes: {', '.join(e.defaults)}")
    params = {k: v for k, v in params.items() if v != e.defaults[k]}
    stored = {k: ({"object": v.name} if isinstance(v, bpy.types.Object) else list(v) if isinstance(v, tuple) else v) for k, v in params.items()}
    text = json.dumps(stored, sort_keys=True)
    key = f"{name}|{text}"
    label = f"MAT_{name}" + (f"_{hashlib.sha1(text.encode()).hexdigest()[:6]}" if stored else "")
    m = bpy.data.materials.get(label)
    if m is None or m.get("film_key") != key:
        m = bpy.data.materials.new(label)
        m["film_mat"], m["film_params"], m["film_key"] = name, text, key
        _build(m, name, params)
    return m


def describe(name=None):
    """What there is, with all parameters."""
    if name:
        e = LIB[name]
        return f"{name}: {inspect.getdoc(e.fn)}\n    " + ", ".join(f"{k}={v!r}" for k, v in e.own.items())
    return "\n".join(describe(n) for n in LIB)


def prep(*objects):
    """For meshes that get posed: keeps the unposed position of every point, so that patterns stick to the surface (coords="rest")."""
    for ob in objects:
        ob.add_rest_position_attribute = True


def snow_grains(ob, per_cm2=14.0, r=(0.0008, 0.0021), seed=0, **look):
    """A cloud of round grains on the skin of a piece of snow (its mesh in quads): grainy rim, soft face, tiny fires. Its child, so it moves, scales and hides with it. The grains cast no shadow and send
    no light on: that is what grains cost most. They join every collection of `ob`, also lamp groups, so call it last. look: parameters of snow_close."""
    import numpy as np
    me = ob.data
    n, nv = len(me.polygons), len(me.vertices)
    area, quad, P, N = np.empty(n, "f"), np.empty(n * 4, "i"), np.empty(nv * 3, "f"), np.empty(nv * 3, "f")
    me.polygons.foreach_get("area", area)
    me.polygons.foreach_get("vertices", quad)
    me.vertices.foreach_get("co", P)
    me.vertices.foreach_get("normal", N)
    P, N, Q = P.reshape(-1, 3), N.reshape(-1, 3), quad.reshape(-1, 4)
    rg = np.random.default_rng(seed)
    k = rg.choice(n, int(area.sum() * 1e4 * per_cm2), p=area / area.sum())
    a, b = rg.random((2, len(k), 1))
    mix = lambda X: (X[Q[k, 0]] * (1 - a) + X[Q[k, 1]] * a) * (1 - b) + (X[Q[k, 3]] * (1 - a) + X[Q[k, 2]] * a) * b
    R = r[0] + (r[1] - r[0]) * rg.random(len(k)) ** 2.2
    out = R * rg.uniform(-0.4, 1.0, len(k)) + 0.004 * (rg.random(len(k)) < 0.04) * rg.random(len(k))
    pc = bpy.data.pointclouds.new(ob.name + "_grains")
    pc.resize(len(k))
    pc.points.foreach_set("co", (mix(P) + mix(N) * out[:, None]).astype("f").ravel())
    pc.points.foreach_set("radius", R.astype("f"))
    pc.attributes.new("skin", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", mix(N).astype("f").ravel())
    pc.materials.append(get("snow_close", grains=True, **look))
    o = bpy.data.objects.new(ob.name + "_grains", pc)
    for c in bpy.data.collections:
        if ob.name in c.objects:
            c.objects.link(o)
    o.parent = ob
    d = o.driver_add("hide_render").driver                                             # hiding the parent does not hide a child
    q = d.variables.new()
    q.name, q.targets[0].id, q.targets[0].data_path = "v", ob, "hide_render"
    d.type, d.expression = "SCRIPTED", "v"
    o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = False
    return o


def fork(m, name):
    """A private copy that refresh() leaves alone."""
    c = m.copy()
    c.name = name
    for k in ("film_mat", "film_params", "film_key", "film_ver"):
        if k in c:
            del c[k]
    return c


def refresh():
    """Bring all library materials in this file up to date with this source. Returns how many were rebuilt."""
    n = 0
    for m in list(bpy.data.materials):
        name = m.get("film_mat")
        if name not in LIB or m.get("film_ver") == _version(name):
            continue
        p = {}
        for k, v in json.loads(m["film_params"]).items():
            if isinstance(v, dict) and "object" in v:
                v = bpy.data.objects.get(v["object"])
                if v is None:
                    print(f"[film] WARNING material {m.name}: its control object is gone")
            if k in LIB[name].defaults:
                p[k] = v
        _build(m, name, p)
        n += 1
    return n


# ================================================================== machinery
_SRC = {}


def _version(name):
    if not _SRC:
        from lib import mat_nodes
        _SRC["common"] = inspect.getsource(mat_nodes) + "".join(inspect.getsource(f) for f in HELPERS)
    return hashlib.sha1((_SRC["common"] + inspect.getsource(LIB[name].fn)).encode()).hexdigest()[:12]


def _build(m, name, params):
    e = LIB[name]
    P = SimpleNamespace(**{**e.defaults, **params})
    g = G(m.node_tree)
    g.m = m
    m.displacement_method = "BUMP"
    m.cycles.emission_sampling = "AUTO"
    m.diffuse_color = srgb(P.color or e.own.get("color") or e.view)
    m.roughness = 0.6
    e.fn(g, P)
    m["film_ver"] = _version(name)


def coords(g, P, spread=0.0):
    return g.coords(P.coords, P.size, P.seed, spread)


def base(g, P, color=None):
    """The main colour: P.color, or the attribute P.tint_attr where the mesh has it (alpha is 0 where it is missing)."""
    color = g.tint(color or P.color, 1.0)
    if not P.tint_attr:
        return color
    return g.mix(g.attr(P.tint_attr, "Alpha"), color, g.attr(P.tint_attr, "Color"))


def near(g, a, b):
    """1 closer than a metres, 0 beyond b. For things that cost time and cannot be seen from far away."""
    return g.step(g.camera() / g.object_scale(), b, a)


def wall(g, P):
    """Flat pattern coordinates in metres: uv when asked for, otherwise chosen from the way the face looks."""
    v = coords(g, P)
    return v if P.coords == "uv" else g.box(v)


def snow_overlay(g, amount, scale=1.0):
    """0..1 mask of snow lying on faces that look up."""
    nz = g.xyz(g.geo("Normal"))[2]
    p = g.coords("object")
    n = g.noise(p, 3.0 * scale, 3.0, 0.6) - 0.5
    lo = 0.95 - 0.55 * amount
    return g.step(nz + n * 0.55, lo, lo + 0.16) * min(1.0, 0.4 + amount)


def surface(g, P, color, rough=0.6, height=None, normal=None, metal=0.0, coat=0.0, coat_rough=0.08, coat_normal=None, sheen=0.0, sheen_rough=0.45,
            sheen_tint=None, sss=0.0, sss_radius=(1.0, 0.35, 0.2), sss_scale=0.01, spec=0.5, emit=None, emit_strength=None, bump=1.0, output=True, **more):
    """Principled with the options every material shares: per-object shade, snow on top, a bump in metres."""
    if P.vary:
        r = g.oinfo("Random")
        r2 = g.fract(r * 7.13)
        color = g.hsv(color, g.map(r2, 0, 1, 0.5 - 0.03 * P.vary, 0.5 + 0.03 * P.vary), g.map(r, 0, 1, 1 - 0.25 * P.vary, 1 + 0.15 * P.vary), g.map(r2, 0, 1, 1 - 0.35 * P.vary, 1 + 0.25 * P.vary))
    if P.snow:
        k = snow_overlay(g, P.snow)
        color = g.mix(k, color, "#EAF1FF")
        rough = g.lerp(k, rough, 0.9)
        if metal:
            metal = g.lerp(k, metal, 0.0)
        if coat:
            coat = g.lerp(k, coat, 0.0)
        sheen = g.lerp(k, sheen, 0.3) if sheen else 0.0
        h2 = g.noise(g.coords("object"), 26.0, 3.0, 0.65) * 0.004 + k * 0.012
        height = h2 if height is None else g.lerp(k, height, h2)
    if height is not None:
        normal = g.bump(height, bump, 1.0, normal)
    if isinstance(sss, S) or sss:
        sss_scale = g.object_scale() * sss_scale
    p = g.principled(Base_Color=color, Roughness=rough, Metallic=metal, Coat_Weight=coat, Coat_Roughness=coat_rough, Coat_Normal=coat_normal, Sheen_Weight=sheen,
                     Sheen_Roughness=sheen_rough, Sheen_Tint=sheen_tint if sheen_tint is not None else (color if isinstance(sheen, S) or sheen else None), Subsurface_Weight=sss,
                     Subsurface_Radius=sss_radius if isinstance(sss, S) or sss else None, Subsurface_Scale=sss_scale, Specular_IOR_Level=spec, Emission_Color=emit,
                     Emission_Strength=emit_strength, Normal=normal, **more)
    if output:
        g.output(p.outputs[0])
    return p.outputs[0]


def signal(g, P, soft=0.04):
    """The light level 0..1 (times glow) that the control asks for at this point, or None when there is no control."""
    c, out = P.control, None

    def times(a):
        return a if out is None else out * a
    if c is not None:
        have = c.keys()
        if "wave" in have:
            at = g.attr(P.lit or "lit_at", "Fac", P.lit_kind)
            wave, dark = g.driven(c, "wave", 1.0 + soft), g.driven(c, "dark", 1.0 + 2 * soft, -soft) if "dark" in have else None
            out = g.step(wave - at, 0.0, soft)
            if dark is not None:
                out = times(g.step(at - dark, 0.0, soft))
        for k in ("on", "flame"):
            if k in have:
                out = times(g.driven(c, k))
        if "glow" in have:
            out = times(g.driven(c, "glow"))
        if "flicker" in have:
            f = g.noise(None, 1.0, 1.0, 0.5, dims="1D", w=g.time(9.0))
            out = times(1.0 - g.driven(c, "flicker") * g.step(f, 0.42, 0.62) * 0.92)
    if P.prop:
        out = times(g.attr(P.prop, "Fac", "INSTANCER"))
    return out


def glints(g, vec, cell=0.005, amount=0.35, spread=0.85):
    """Sparse sparkles that stay on the surface and come and go with view and light. Returns (weight, normal) for the coat of a Principled.
    Every sparkle is a round dot as the lens sees it, about four pixels of the final picture across at any distance and on any slope: smaller or flatter ones blink when the
    camera moves (review/lookdev/dev/glinttest.py measures it). cell: closest they stand near the lens, in metres; farther away they thin out in steps that fade into each other."""
    d = g.camera() / g.object_scale()
    lod = g.max(g.math("LOGARITHM", g.max(d * (0.0060 / cell), 0.001), 2.0), 0.0)
    l0 = g.floor(lod)
    f = lod - l0
    r = d * 0.0011
    I = g.norm(g.to_object(g.geo("Incoming")))
    H = g.norm(g.vadd(I, (0.25, -0.2, 0.75)))
    N, V, rw = g.geo("True Normal"), g.geo("Incoming"), g.camera() * 0.0011

    def to_world(v):
        n = g.add("ShaderNodeVectorTransform", vector_type="VECTOR", convert_from="OBJECT", convert_to="WORLD")
        g.put(n.inputs[0], v)
        return g.out(n)
    parts, fire, tone = [], 0.0, 0.0
    for i, w in ((0, 1.0 - f), (1, f)):
        scale = (1.0 / cell) / g.math("POWER", 2.0, l0 + float(i))
        _, col, pos = g.voronoi(vec, scale, rand=0.7, out=("Distance", "Color", "Position"))
        o = g.vsub(vec, pos)
        side = g.length(g.vsub(o, g.vscale(I, g.dot(o, I))))                          # distance from the sparkle as the lens sees it
        cr, cg, cb = g.xyz(col)
        hit = (g.fract(cr * 17.3 + cb * 5.1) < amount) * g.step(side, r * 1.5, r * 0.3) * w
        nrm = g.vsub(g.vscale(col, 2.0), (1.0, 1.0, 1.0))
        parts.append((hit, nrm))
        q = to_world(o)                                                               # metres of the world: round also on a print that is stretched
        q = g.vsub(q, g.vscale(N, g.dot(q, N)))                                        # and pressed onto the surface: on a flat floor nearly every crystal lies just above or below it, out of the line of sight
        near_it = g.math("POWER", g.step(g.length(g.vsub(q, g.vscale(V, g.dot(q, V)))), rw * 1.15, 0.0), 2.0)
        now = g.step(g.dot(g.norm(nrm), H), 0.925, 0.955) * near_it * w                 # this crystal stands half way between the lens and one fixed direction: it flashes
        tone = g.lerp(now > fire, tone, g.fract(cr * 7.3 + cg * 3.1))
        fire = g.max(fire, now)
    glow = g.fract(tone * 57.7)
    g.fire = fire * near(g, 25.0, 60.0) * (0.18 + glow * glow * 0.82) * g.lerp(g.step(g.noise(vec, 0.9, 3.0, 0.6), 0.40, 0.60), 0.15, 1.0), tone          # few bright, many faint, in patches, none in the wide valley; for sparkle()
    (h0, n0), (h1, n1) = parts
    pick = h1 > h0
    n = g.add("ShaderNodeMix", data_type="VECTOR")
    g.put(n.inputs[0], pick)
    g.put(n.inputs[4], n0)
    g.put(n.inputs[5], n1)
    nrm = g.norm(g.vadd(g.geo("Normal"), g.vscale(S(g, n.outputs[1]), spread)))
    return g.max(h0, h1), nrm


def sparkle(g, shader, w, n, rough=0.22, strength=0.45, cover=1.0):
    """Adds the sparkles to a snow shader and ends the material. Added, not coated: a coat would leave a dark speck where a sparkle is not lit. cover: 0 where no snow lies.
    On top come the fires of glints(): crystals that flash by themselves, ice white, teal, rose and gold, seen from 2 to 30 m, and that wander when the lens moves (colour round, 22 Dec: more detail). They light
    nothing and bring no noise. How bright: the scene's property `snow_fire`, set per shot by lib/grade.py."""
    if n is not None and getattr(g, "fire", None):
        f, tone = g.fire
        c = g.mix(g.step(tone, 0.55, 0.57), "#E2EEFF", "#7FE8FF")
        c = g.mix(g.step(tone, 0.72, 0.74), c, "#FFB4DC")
        c = g.mix(g.step(tone, 0.87, 0.89), c, "#FFDFA0")
        shader = g.addsh(shader, g.emission(c, f * cover * g.lightpath("Is Camera Ray") * g.attr("snow_fire", "Fac", "VIEW_LAYER")))
    if n is None:
        g.output(shader)
        return
    s = g.shader("ShaderNodeBsdfAnisotropic", Color=g.tint("#FFFFFF", w * strength), Roughness=rough, Normal=n)
    g.output(g.addsh(shader, s))


def thin_film(g, normal=None, lo=1.2, hi=3.4, shift=0.0):
    """Rainbow colours of a thin film: a colour that runs through the spectrum with the viewing angle."""
    c = 1.0 - g.facing(normal, 0.5)
    ph = g.map(c, 0, 1, hi, lo, clamp=False) + shift
    return g.rgb(*[g.cos(ph * PI2 + k) * 0.5 + 0.5 for k in (0.0, 2.1, 4.2)])


def snow_parts(g, P, v, kind):
    """Colour, roughness, height of snow. Fresh ("ground"), "packed" or "cap". Big soft forms; grains only where the lens is within a metre or two, or snow turns into sand."""
    big, mid = g.noise(v, 0.75, 2.0, 0.5), g.noise(v, 4.2, 2.0, 0.5)
    close = near(g, 0.7, 2.6)
    lump = g.noise(v, 19.0, 2.0, 0.5)
    grain = (g.noise(v, 170.0, 2.0, 0.6) - 0.5) * close
    base = g.mix(g.step(big, 0.3, 0.7), P.color or "#E6EFFF", "#F6F9FF")
    # crumbs and dents, blue in the hollows (the sky in the shade): without them snow at 3 to 20 m is a smooth board
    much, room = 0.5 if kind == "packed" else 1.0, near(g, 6.0, 20.0)
    crumbs, dents = g.noise(v, 34.0, 4.0, 0.70), g.step(g.noise(v, 9.0, 3.0, 0.6), 0.42, 0.60)
    base = g.mix(g.step(dents, 0.8, 0.0) * near(g, 25.0, 60.0) * (0.10 * much), base, "#A9C0F4")
    base = g.mix(room * g.step(crumbs, 0.50, 0.32) * (0.24 * much), base, "#A3B9F0")
    loose = room * crumbs * g.lerp(dents, 0.30, 1.0) * (0.011 * much) + near(g, 3.0, 9.0) * g.noise(v, 120.0, 2.0, 0.6) * (0.004 * much)
    if kind == "packed":
        tread = g.noise(v, 7.0, 2.0, 0.6, 0.6)
        base = g.mix(g.step(tread, 0.35, 0.65) * 0.40, base, "#CBDAF3")
        return base, g.lerp(g.step(tread, 0.45, 0.7), 0.85, 0.55), mid * 0.020 + tread * 0.024 + lump * 0.0040 + grain * 0.0016 + loose
    far = 0.055 if kind == "ground" else 0.030
    return base, 0.92, big * far + mid * (0.036 if kind == "ground" else 0.020) + lump * g.map(close, 0, 1, 0.0040, 0.0120) + g.noise(v, 62.0, 2.0, 0.6) * close * 0.0042 + grain * 0.0030 + loose


def knit(g, u, v, rib=False):
    """Stockinette stitches from stitch coordinates. Returns height 0..1 and a mask that is dark between the yarns."""
    if rib:
        k = g.fract(u * 0.5) * 2.0
        purl = g.step(abs(k - 1.0), 0.35, 0.62)
    x = g.fract(u) * 2.0 - 1.0
    ax = abs(x)
    c = ax * 2.0 - 1.0                                          # -1..1 across one leg of the V
    a = g.fract(v - ax * 0.62)
    l = a * 2.0 - 1.0                                           # -1..1 along it
    body = g.clamp(1.0 - c * c) * g.clamp(1.0 - l * l * l * l * 0.85)
    h = g.sqrt(body)
    ply = g.sin((a * 1.6 + c * 0.55) * (PI2 * 1.5)) * 0.07 * h
    h = h + ply
    if rib:
        h = h * g.lerp(purl, 1.0, 0.45)
    return h, g.step(h, 0.05, 0.75)


def pane_fresnel(g, normal=None):
    """How much a thin pane mirrors, the same from both sides (the Fresnel node goes black on back faces)."""
    c = g.facing(normal, 0.5)
    c2 = c * c
    return g.clamp(c2 * c2 * c * 0.9 + 0.075)


def interior(g, x, y, rnd, curtain="#C8543A", size=(0.9, 1.1), color="#FFB45A"):
    """The room behind a window, as an emission colour. x, y: 0..1 over the pane. rnd: 0..1, which room this is. size: pane in metres.
    Four layers at real depths (curtains, things on the sill, a little tree or a lamp in the room, the back wall), so the room moves when the camera passes."""
    N, I = g.geo("Normal"), g.geo("Incoming")
    T = g.norm(g.vmath("CROSS_PRODUCT", (0.0, 0.0, 1.0), N))
    deep = g.max(g.dot(I, N), 0.18)
    su, sv = g.dot(I, T) * -1.0 / deep / size[0], g.xyz(I)[2] * -1.0 / deep / size[1]

    def at(d):
        return x + su * d, y + sv * d
    r2, r3 = g.fract(rnd * 7.31), g.fract(rnd * 23.7)
    # back wall, 1.7 m away: light falls off round the lamp, a dark door or cupboard, two pictures
    bx, by = at(1.7)
    lx, ly = r2 * 0.9 + 0.05, 0.72
    dist = g.length(g.vec(bx - lx, (by - ly) * 1.1, 0.0))
    wall = g.ramp(dist * 0.55, [(0.0, "#FFE3A6"), (0.16, "#FFC06A"), (0.45, "#E8853A"), (1.0, "#7A3216")])
    paper = g.step(abs(g.fract(bx * 5.0) - 0.5), 0.10, 0.06) * 0.14
    wall = g.mix(paper, wall, "#A24A22")
    frame = lambda cx, cy, w, h: g.step(g.max(abs(bx - cx) / w, abs(by - cy) / h), 1.03, 0.97)
    wall = g.mix(g.max(frame(lx + 0.62, 0.62, 0.17, 0.15), frame(lx - 0.55, 0.70, 0.12, 0.18)) * 0.75, wall, "#6B2C16")
    cup = g.step(abs(g.fract(bx * 0.42 + r3) - 0.5), 0.17, 0.165) * (by < 0.62)
    wall = g.mix(cup * 0.8, wall, "#59230F")
    wall = g.mix(g.step(by, -0.02, -0.05) * 0.85, wall, "#4A1C0D")
    # in the room, 0.8 m away: a small Christmas tree in some rooms, a hanging lamp in others
    mx, my = at(0.8)
    tx = mx - (r3 * 0.7 + 0.15)
    tier = g.fract(my * 4.2)
    tree = g.step(abs(tx) - (0.92 - my) * 0.26 - (0.5 - tier) * 0.06, 0.012, -0.012) * (my < 0.90)
    lights = g.voronoi(g.vec(mx, my, 0.0), 15.0, dims="2D")
    treec = g.mix(g.step(lights, 0.20, 0.10), "#2C2A12", "#FFE6A0")
    room = g.mix(tree * (rnd > 0.55), wall, treec)
    shade = g.step(abs(tx) - 0.05 - (0.90 - my) * 0.5, 0.012, -0.012) * g.step(my, 0.70, 0.715) * g.step(my, 0.90, 0.885)
    room = g.mix(shade * (rnd < 0.55), room, "#FFF0C4")
    # on the sill, 0.12 m away: a pot with a plant, or a candle bridge
    sx, sy = at(0.12)
    px = sx - (0.30 + r2 * 0.40)
    pot = g.step(abs(px) - 0.055 - sy * 0.22, 0.006, -0.006) * (sy < 0.13)
    leaf = g.step(g.length(g.vec(px, (sy - 0.24) * 1.0, 0.0)) + (g.noise(g.vec(sx, sy, r3 * 9.0), 26.0, 1.0) - 0.5) * 0.09, 0.125, 0.105)
    room = g.mix(g.max(pot, leaf) * (r3 > 0.45) * 0.9, room, "#3B1A0B")
    # curtains, right behind the glass
    cx, cy = at(0.04)
    half = abs(cx - 0.5)
    gather = 0.31 + 0.10 * g.step(abs(cy - 0.30), 0.0, 0.5)
    fold = g.sin(cx * 62.0 + g.sin(cy * 5.0 + rnd * 9.0) * 1.3) * 0.5 + 0.5
    cur = g.max(g.step(half, gather, gather + 0.012), g.step(cy + g.sin(cx * 40.0) * 0.012, 0.86, 0.875))
    cb = g.tint(curtain, 1.0) if not isinstance(curtain, S) else curtain
    drape = g.mix(1.0, g.mix(0.55, wall, "#FFC27A"), g.mix(fold, g.hsv(cb, 0.49, 1.1, 0.45), g.hsv(cb, 0.505, 0.95, 1.35)), "MULTIPLY")
    room = g.mix(cur * 0.96, room, drape)
    return g.mix(1.0, room, g.mix(0.35, (1, 1, 1, 1), color), "MULTIPLY")


HELPERS = (coords, base, near, wall, snow_overlay, surface, signal, glints, thin_film, pane_fresnel, interior, snow_parts, knit, _build)


# ================================================================== snow and ice
@material("#DCE8FB", glint=0.09, sss=0.65)
def snow_ground(g, P):
    """Fresh snow for terrain. glint 0..1: how many sparkles. sss: light inside the snow (fades out by itself beyond 40 m)."""
    v = coords(g, P)
    c, r, h = snow_parts(g, P, v, "ground")
    w, n = glints(g, v, 0.006, P.glint) if P.glint else (0.0, None)
    sparkle(g, surface(g, P, c, r, h, spec=0.15, sheen=0.18, sheen_rough=0.6, sss=near(g, 15, 40) * P.sss if P.sss else 0.0, sss_radius=(0.22, 0.45, 1.0), sss_scale=0.14, output=False), w, n)


@material("#C9D8F0", glint=0.05, sss=0.5)
def snow_packed(g, P):
    """Trodden snow: streets, the square, paths."""
    v = coords(g, P)
    c, r, h = snow_parts(g, P, v, "packed")
    w, n = glints(g, v, 0.006, P.glint) if P.glint else (0.0, None)
    sparkle(g, surface(g, P, c, r, h, spec=0.35, sss=near(g, 15, 40) * P.sss if P.sss else 0.0, sss_radius=(0.25, 0.5, 1.0), sss_scale=0.06, output=False), w, n)


@material("#E6EFFF", glint=0.08, sss=0.6)
def snow_cap(g, P):
    """Thick soft snow lying on roofs, ledges, hats and branches. Glows a little inside."""
    v = coords(g, P)
    c, r, h = snow_parts(g, P, v, "cap")
    w, n = glints(g, v, 0.004, P.glint) if P.glint else (0.0, None)
    sparkle(g, surface(g, P, c, r, h, spec=0.15, sheen=0.18, sheen_rough=0.6, sss=near(g, 15, 40) * P.sss if P.sss else 0.0, sss_radius=(0.22, 0.45, 1.0), sss_scale=0.06 * P.size, output=False), w, n)


@material("#F2F7FF", grains=False, glow=0.22, cool=1.0, soft=0.5, wrap=0.3, fires=0.012)
def snow_close(g, P):
    """Fresh snow a few metres from the lens on something that moves (on a face, a hat, a mitten), without light under its skin, which costs 18 s a frame there. Use it together with snow_grains(ob).
    glow: light of its own, cold and only in the hollows; cool: takes the yellow of the lamps back out, or the snow turns to cream; wrap: how far light runs round into the shade.
    grains: for the cloud of grains (snow_grains does that): soft = how much a grain is lit like the skin below it, fires = share of the grains that flash when they lie right."""
    v = g.coords("object")
    white, dim = g.mix(P.cool, "#FFFFFF", "#D6E6FF"), g.mix(P.cool, "#F0F5FF", "#CFE0FC")
    lump = g.noise(v, 55.0, 2.0, 0.55)
    if P.grains:
        rnd = S(g, g.add("ShaderNodePointInfo").outputs["Random"])
        base_ = g.mix(g.step(rnd, 0.0, 0.22), g.mix(P.cool, "#C9D8F6", "#A9C4F4"), white)          # one grain in ten is seen on its shaded side
        w = g.add("ShaderNodeVectorTransform", vector_type="NORMAL", convert_from="OBJECT", convert_to="WORLD")
        g.put(w.inputs[0], g.attr("skin", "Vector"))
        n = g.norm(g.vadd(g.vscale(g.geo("Normal"), 1.0 - P.soft), g.vscale(S(g, w.outputs[0]), P.soft)))
        hollow = 0.55 + g.step(lump, 0.62, 0.38) * 0.45
    else:
        n = g.bump(lump * 0.006, 1.0, 1.0)
        hollow = 1.0 - g.step(g.geo("Pointiness"), 0.44, 0.56) * 0.45
        base_ = g.mix(hollow, white, dim)
    n = g.norm(g.vadd(n, g.vscale(g.geo("Incoming"), P.wrap)))
    s = g.addsh(g.shader("ShaderNodeBsdfDiffuse", Color=base_, Roughness=0.6, Normal=n), g.emission("#CFE0FF", hollow * P.glow))
    if P.grains and P.fires:                                                         # emission, not a mirror: no noise, so it costs nothing
        a, b, c = (g.fract(rnd * k) * 2.0 - 1.0 for k in (97.3, 311.7, 773.1))
        H = g.norm(g.vadd(g.to_object(g.geo("Incoming")), (0.25, -0.2, 0.75)))
        fire = (g.fract(rnd * 53.9) < P.fires * 12.0) * g.step(abs(g.dot(g.norm(g.vec(a, b, c)), H)), 0.93, 0.985)
        s = g.addsh(s, g.emission(g.mix(g.fract(rnd * 19.1), "#DCEBFF", "#FFF1D8"), fire * 4.0))
    g.output(s)
    g.m.cycles.emission_sampling = "NONE"


@material("#2C6E86", color="#1E5C74", deep="#0B2E42", scratches=1.0, dusting=0.35, rough=0.04)
def ice_lake(g, P):
    """Lake ice seen from above: cracks and bubbles that lie deeper than the surface, skate scratches, a dusting of snow. Mirrors the sky."""
    v = coords(g, P)
    ix, iy, iz = g.xyz(g.geo("Incoming"))

    def deeper(d):
        k = g.min(d / g.max(iz, 0.12), d * 6.0)
        return g.vsub(v, g.vec(ix * k, iy * k, 0.0))
    big = g.noise(v, 0.16, 3.0, 0.55, 0.4)
    base_ = g.mix(g.step(big, 0.30, 0.72), P.deep, P.color)
    d1, d2 = deeper(0.10), deeper(0.34)

    def cracks(p, scale, width, wob, keep):
        """Long fractures: a sharp bright line with a pale sheet hanging down from it, broken off here and there."""
        w = g.vadd(p, g.vscale(g.noise(p, 0.6, 4.0, 0.6, out="Color"), wob))
        e = g.voronoi(w, scale, "DISTANCE_TO_EDGE", dims="2D")
        part = g.step(g.noise(p, scale * 1.6, 2.0), keep, keep + 0.12)
        return (g.step(e, width, 0.0) + g.step(e, width * 7.0, 0.0) * 0.22) * part
    c1, c2 = cracks(d1, 0.17, 0.0045, 0.9, 0.40), cracks(d2, 0.42, 0.010, 0.7, 0.47) * 0.35
    close = near(g, 25, 80)                                                            # from the air only the long cracks and the snow remain, or the lake looks like scales
    c1, c2 = c1 * g.map(close, 0, 1, 0.45, 1.0), c2 * close
    veil = g.noise(d2, 0.7, 5.0, 0.62, 1.4)
    base_ = g.mix(g.step(veil, 0.50, 0.82) * 0.40, base_, "#7FBBD0")
    bd, bc = g.voronoi(d1, 7.0, out=("Distance", "Color"), dims="2D")
    br, bg_, _ = g.xyz(bc)
    size = g.map(bg_, 0, 1, 0.10, 0.34)
    ring = g.step(bd, size, size * 0.8) * g.map(bd / size, 0.4, 1.0, 0.35, 1.0)                 # flat frozen bubbles with a bright rim, in swarms
    bubble = close * ring * (br > 0.62) * g.step(g.noise(v, 0.45, 2.0), 0.52, 0.64)
    base_ = g.mix(g.clamp(c1 * 0.85 + c2 + bubble * 0.6), base_, "#D3EEF8")
    out_rough, height = g.lerp(g.step(big, 0.45, 0.7), P.rough, P.rough + 0.05), g.noise(v, 0.9, 1.0) * 0.004
    if P.scratches:
        marks = None
        for s, w in ((0.055, 1.0), (0.11, 0.7)):                                   # rings round far-away random centres: long arcs, like skate tracks
            dd = g.voronoi(g.vadd(v, (s * 90, 3.1, 0.0)), s, dims="2D")
            line = g.step(abs(g.fract(dd * (w * 34.0)) - 0.5), 0.022, 0.004)
            line = line * g.step(g.noise(g.vadd(v, (9.0 * s, 0, 0)), 0.55, 2.0), 0.50, 0.60)
            marks = line if marks is None else g.max(marks, line)
        marks = marks * P.scratches * g.map(close, 0, 1, 0.3, 1.0)
        base_ = g.mix(marks * 0.5, base_, "#E6F6FF")
        out_rough = g.lerp(marks, out_rough, 0.45)
        height = height - marks * 0.0012
    if P.dusting:
        n = g.noise(v, 0.33, 6.0, 0.62, 0.8)
        k = g.step(n, 0.66 - 0.16 * P.dusting, 0.80 - 0.16 * P.dusting) * g.map(g.noise(v, 14.0, 3.0), 0.3, 0.6, 0.25, 1.0)
        base_, out_rough = g.mix(k, base_, "#E4EDFF"), g.lerp(k, out_rough, 0.85)
        height = height + k * 0.004
    surface(g, P, base_, out_rough, height, spec=0.8)


@material("#CFEFFF", color="#E8F6FF", rainbow=0.6, glow=0.0, rough=0.03)
def ice_crystal(g, P):
    """The hero snowflake, icicles, small gems: refracts what is behind it, splits it into colours, thin-film colour in its reflections.
    rainbow 0..1. glow: light of its own, only for magic. Looks best with something bright behind it."""
    v = coords(g, P)
    n = g.bump(g.noise(v, 90.0, 2.0, 0.6) * (0.0004 * P.size), 0.6)
    film = thin_film(g, n)
    glassy = lambda col, ior: g.shader("ShaderNodeBsdfRefraction", Color=col, Roughness=P.rough, IOR=ior, Normal=n)
    clear = glassy(P.color, 1.31)
    if P.rainbow:                                                                      # red bends less than blue; only where the camera ray enters, which costs almost nothing
        r, gg, b = srgb(P.color)[:3]
        k = 0.05 * P.rainbow
        split = g.addsh(g.addsh(glassy((r, 0, 0, 1), 1.31 - k), glassy((0, gg, 0, 1), 1.31)), glassy((0, 0, b, 1), 1.31 + k))
        clear = g.mixsh(g.lightpath("Transmission Depth") < 0.5, clear, split)
    shine = g.shader("ShaderNodeBsdfGlossy", Color=g.mix(P.rainbow, (1, 1, 1, 1), g.tint(film, 1.7)), Roughness=P.rough, Normal=n)
    out = g.mixsh(g.clamp(g.fresnel(1.31, n) * (1.0 + P.rainbow) + 0.02 * P.rainbow), clear, shine)
    if P.glow:
        s = signal(g, P)
        k = (g.facing(n, 0.35) * 0.5 + 0.35) * P.glow
        out = g.addsh(out, g.emission(g.mix(0.5, "#BFE6FF", film), k if s is None else k * s))
    g.output(g.lets_light_in(out, P.color))


@material("#EAF6FF", color="#EAF6FF", tint=1.0)
def glass_clear(g, P, frost=0.0):
    """Thin flat panes: lantern glass, shop windows. See-through with reflections; a thin pane bends nothing."""
    _pane(g, P, 0.03, 0.0)


@material("#DCEBFA", color="#E4F0FF", frost=0.75, strength=0.0)
def glass_frosted(g, P):
    """Panes with ice ferns growing in from uneven patches. They catch the light of whatever is behind them. strength: extra glow, normally 0."""
    _pane(g, P, 0.12, P.frost)


@material("#EAF6FF", color="#F2FAFF", ior=1.45, thickness=0.0)
def glass_solid(g, P):
    """Glass that bends what is behind it: lenses, bottles, drops. The mesh is the glass. thickness > 0: the mesh is the single wall of a hollow thing
    (snow globe, light bulb), which reflects but does not turn the picture upside down."""
    if P.thickness:                                                                    # see-through, not refracting: only so do the passes of the grade (whose fur is this?) reach through the glass
        r0, c = ((P.ior - 1.0) / (P.ior + 1.0)) ** 2, g.facing(None, 0.5)
        r = c * c * c * c * c * (1.0 - r0) + r0
        g.output(g.mixsh(g.clamp(r * 2.0 / (r + 1.0)), g.transparent(P.color), g.shader("ShaderNodeBsdfGlossy", Color=(1, 1, 1, 1), Roughness=0.0)))
        return
    p = g.principled(Base_Color=P.color, Roughness=0.0, Transmission_Weight=1.0, IOR=P.ior)
    g.output(g.lets_light_in(p.outputs[0], P.color))


def _pane(g, P, rough, frost):
    v = coords(g, P)
    n = g.bump(g.noise(v, 6.0, 1.0) * 0.004, 0.4)
    sh = g.mixsh(pane_fresnel(g, n), g.transparent(P.color), g.shader("ShaderNodeBsdfGlossy", Color=(1, 1, 1, 1), Roughness=rough, Normal=n))
    if frost:
        q = g.vadd(v, g.vscale(g.noise(v, 7.0, 3.0, 0.6, out="Color"), 0.10))
        n1, n2 = g.noise(q, 9.0, 8.0, 0.66, 1.6), g.noise(q, 27.0, 5.0, 0.7, 2.2)
        fern = g.max(1.0 - abs(n1 - 0.5) * 16.0, 0.8 - abs(n2 - 0.5) * 9.0)                  # feathers: thin crests that branch
        grow = g.noise(v, 5.0, 3.0, 0.6)
        body = g.step(grow, 0.66 - 0.28 * frost, 0.86 - 0.28 * frost)
        k = g.clamp(g.step(fern, 0.0, 0.9) * g.step(grow, 0.50 - 0.28 * frost, 0.66 - 0.28 * frost) * 0.85 + body * 0.45)
        s = signal(g, P)
        ice = g.principled(Base_Color="#EAF4FF", Roughness=0.35, Normal=g.bump(g.max(fern, 0.0) * 0.0012, 0.8),
                           Emission_Color="#FFC070", Emission_Strength=(P.strength if s is None else s * P.strength) if P.strength else 0.0).outputs[0]
        ice = g.mixsh(0.55, ice, g.shader("ShaderNodeBsdfTranslucent", Color="#EAF4FF"))
        sh = g.mixsh(k * 0.9, sh, ice)
    g.output(sh)


HELPERS += (_pane,)


# ================================================================== the body
@material("#E8862E", color="#E8862E", tip=None, root=None, mode="strand", attr=None, rough=0.5, glow=0.5, normal_attr="sn", soft=0.65, vary=0.35, sheen=0.5, clump="clump")
def fur(g, P):
    """mode "strand": hair curves (lib/fur.py) and particle hair. "skin": the body under it, same colour. "fuzz": short fur without strands (crowd, far away).
    color: middle of the strand; root and tip are derived unless given. attr or tint_attr: a colour attribute (per strand, or on the mesh) used instead of color.
    glow 0..1: how much light passes through the strands from behind (rims), 0.5 is right for warm fur, 0.7 for white. rough: width of the shine.
    Half of a strand is real hair, half is a dyed fibre: real hair alone turns white when the light stands behind it, because it lets nearly everything through."""
    P.tint_attr = P.tint_attr or P.attr
    base_ = g.hsv(base(g, P), 0.488, 0.98, 1.13)                                     # the grade keeps this colour in warm light (g.own)
    root = P.root or g.hsv(base_, 0.497, 1.04, 0.58)
    tip = P.tip or g.hsv(base_, 0.504, 0.84, 1.36)
    if P.mode == "strand":
        hi = g.once("ShaderNodeHairInfo")
        t, rnd = S(g, hi.outputs["Intercept"]), S(g, hi.outputs["Random"])
        r2 = g.fract(rnd * 13.7)
        c = g.mix(g.step(t, 0.0, 0.5), root, base_)
        c = g.mix(g.step(t, 0.45, 1.0) * 0.75, c, tip)
        c = g.hsv(c, g.map(r2, 0, 1, 0.5 - 0.012 * P.vary, 0.5 + 0.012 * P.vary), g.map(rnd, 0, 1, 1 + 0.06 * P.vary, 1 - 0.12 * P.vary), g.map(rnd, 0, 1, 1 - 0.35 * P.vary, 1 + 0.25 * P.vary))
        deep = g.mix(0.35, c, g.mix(1.0, c, c, "MULTIPLY"))                          # what comes through a strand has crossed the dye twice
        h = g.add("ShaderNodeBsdfHairPrincipled", model="CHIANG", parametrization="COLOR")
        g.set(h, Color=deep, Roughness=P.rough, Radial_Roughness=0.75, Coat=0.0, IOR=1.55, Random_Roughness=0.2)
        body = g.shader("ShaderNodeBsdfDiffuse", Color=c)
        thru = g.add("ShaderNodeBsdfHair", component="Transmission")
        g.set(thru, Color=c, RoughnessU=0.35, RoughnessV=0.8, Offset=0.0)
        shine = g.add("ShaderNodeBsdfHair", component="Reflection")
        g.set(shine, Color=g.mix(0.5, (1, 1, 1, 1), c), RoughnessU=0.30, RoughnessV=1.0, Offset=-0.05)
        dyed = g.mixsh(0.14, g.mixsh(0.35, body, thru.outputs[0]), shine.outputs[0])
        g.output(g.mixsh(P.glow, dyed, h.outputs[0]))
        g.own(c)
        return
    v = coords(g, P)
    if P.mode == "skin":
        tuft = g.noise(v, 42.0, 2.0, 0.6, 0.8)
        surface(g, P, g.mix(g.step(tuft, 0.3, 0.7), root, g.hsv(base_, 0.5, 1.0, 0.8)), 0.9, None, spec=0.05)
        g.own(base_)
        return
    n = g.add("ShaderNodeGamma")                                                      # light that bounces between strands makes a coat darker and deeper than a flat surface of the same colour
    g.put(n.inputs[0], base_)
    n.inputs[1].default_value = 1.28
    r_, g_, b_ = g.xyz(base_)
    base_ = g.tint(g.out(n), g.min(g.min(r_, g_), b_) * 0.28 + 0.74)                  # measured against real strands under three lights (review/lookdev/dev/fuzzmatch.py)
    tip = P.tip or g.hsv(base_, 0.504, 0.84, 1.36)
    warp = g.vadd(v, g.vscale(g.vsub(g.noise(v, 9.0, 1.0, out="Color"), (0.5, 0.5, 0.5)), 0.035))
    streak = g.noise(g.vmul(warp, (1.0, 1.0, 0.14)), 420.0, 3.0, 0.7)               # strands lie downwards
    tuft = g.noise(g.vmul(warp, (1.0, 1.0, 0.45)), 60.0, 2.0, 0.6, 0.6)
    c = g.mix(g.step(tuft * 0.4 + streak * 0.6, 0.36, 0.64), g.hsv(base_, 0.497, 1.05, 0.55), g.hsv(base_, 0.504, 0.94, 1.22))
    c = g.mix(g.facing(None, 0.30) * 0.6, c, tip)
    surface(g, P, c, 0.85, streak * 0.0016 + tuft * 0.0030, spec=0.08, sheen=0.8, sheen_rough=0.4, sheen_tint=tip)
    g.own(c)


@material("#E58A94", color="#E58A94", wet=0.8, sss=0.45)
def skin_nose(g, P):
    """Noses, paw pads, inner ears, tongues: soft, translucent, a little leathery. wet 0..1."""
    v = coords(g, P)
    e = g.voronoi(g.vadd(v, g.vscale(g.noise(v, 300.0, 2.0, out="Color"), 0.0012)), 560.0 / P.size, "DISTANCE_TO_EDGE")
    tone = g.noise(v, 26.0, 3.0, 0.6)
    b = base(g, P)
    c = g.mix(g.step(tone, 0.3, 0.7), g.hsv(b, 0.49, 1.15, 0.80), b)
    c = g.mix(g.step(e, 0.10, 0.0) * 0.35, c, g.hsv(b, 0.485, 1.2, 0.55))
    surface(g, P, c, g.map(tone, 0.3, 0.7, 0.50, 0.38), g.step(e, 0.0, 0.22) * 0.00022, coat=0.75 * P.wet, coat_rough=0.12, spec=0.4,
            sss=P.sss, sss_radius=(1.0, 0.32, 0.22), sss_scale=0.010 * P.size)
    g.own(c)


@material("#2FA55A", color="#2FA55A", inner="#D8D25A", rim="#0A2A1C", sclera="#FBF4EA", pupil=0.42, iris=0.62, glow=0.0, coords="uv")
def eye_iris(g, P):
    """The whole eyeball under the cornea. uv (0.5, 0.5) is the centre of the pupil, 0.5 away from it is the edge of the painted disc.
    iris, pupil: their radius as a part of that disc and of the iris. Everything outside the iris is the white of the eye."""
    x, y, _ = g.xyz(g.coords("uv", 1.0) if P.coords == "uv" else coords(g, P))
    x, y = (x - 0.5) * 2.0, (y - 0.5) * 2.0
    r = g.sqrt(x * x + y * y)
    a = g.atan2(y, x)
    q = r / P.iris
    ring = g.vec(g.cos(a) * 5.0, g.sin(a) * 5.0, q * 0.9)
    fib = g.noise(ring, 2.6, 4.0, 0.7, 0.3)
    fib2 = g.noise(ring, 7.0, 2.0, 0.6)
    c = g.mix(g.step(fib, 0.32, 0.70), g.hsv(g.tint(P.color, 1.0), 0.49, 1.15, 0.45), g.hsv(g.tint(P.color, 1.0), 0.505, 0.95, 1.55))
    burst = g.step(q + (fib2 - 0.5) * 0.5, 0.86, P.pupil * 0.9)
    c = g.mix(burst * 0.75, c, P.inner)
    c = g.mix(g.step(q, 0.78, 1.0), c, P.rim)
    lift = g.step(y * -1.0 + (fib - 0.5) * 0.25, -0.35 * P.iris, 0.75 * P.iris)          # light gathers low, opposite a high key
    c = g.tint(c, g.map(lift, 0, 1, 0.62, 1.9))
    c = g.mix(g.step(q, P.pupil + 0.035, P.pupil - 0.02), c, "#050507")
    white = g.mix(g.step(r, 0.8, 1.6), P.sclera, "#E9C9BE")
    out = g.step(q, 0.965, 1.035)
    col = g.mix(out, c, white)
    p = g.principled(Base_Color=col, Roughness=0.35, Specular_IOR_Level=0.2, Emission_Color=col if P.glow else None, Emission_Strength=g.lerp(out, P.glow, P.glow * 0.35) if P.glow else 0.0,
                     Normal=g.bump(fib * 0.0006 * P.size, 0.5, 1.0))
    g.output(p.outputs[0])
    g.own(col)


@material("#2DBB63", color="#2DBB63", inner="#FFD75A", rim="#03251A", glow=0.01, burst=0.46)
def eye_iris_deep(g, P):
    """A sunken iris as real geometry (03's threads, for every colour): threads from the pupil to the rim, a ragged warm burst round the pupil, dark rim, shade under the upper lid, a pool of light low down.
    Needs the point attributes ir_x, ir_y (direction seen from the front, y up) and ir_q (0 at the pupil, 1 at the rim); 03's `eye()` in mm_face.py makes them. burst: how far the inner colour reaches."""
    x, y, q = (g.attr(a) for a in ("ir_x", "ir_y", "ir_q"))
    at = lambda n, along: g.vec(x * n, y * n, q * along)
    fine, mid, big = g.noise(at(15.0, 0.55), 2.0, 3.0, 0.65, 0.25), g.noise(at(5.5, 0.7), 2.0, 3.0, 0.6, 0.5), g.noise(at(2.0, 0.8), 1.6, 2.0, 0.5)
    col = g.tint(P.color, 1.0)
    c = g.mix(g.step(mid, 0.30, 0.70), g.hsv(col, 0.51, 1.10, 0.42), col)
    c = g.mix(g.step(fine, 0.50, 0.74) * 0.75, c, g.hsv(col, 0.45, 0.80, 1.75))                # light threads
    c = g.mix(g.step(fine, 0.46, 0.30) * 0.60, c, g.hsv(col, 0.51, 1.15, 0.24))                # and the gaps between them
    sun = g.step(q + (mid - 0.5) * 0.55 + (fine - 0.5) * 0.40, P.burst, P.burst * 0.22)
    c = g.mix(sun * 0.90, c, g.mix(g.step(fine, 0.35, 0.65), g.hsv(g.tint(P.inner, 1.0), 0.47, 1.05, 0.62), P.inner))
    c = g.mix(g.step(abs(q - (0.44 + (big - 0.5) * 0.20)), 0.055, 0.0) * 0.35, c, g.hsv(col, 0.51, 1.1, 0.32))      # the fold where the two zones meet
    pool = g.step(y * -1.0 + (mid - 0.5) * 0.7, 0.05, 0.95) * g.step(q, 0.10, 0.45) * g.step(q, 1.0, 0.72)
    c = g.mix(pool * 0.75, c, g.mix(g.step(fine, 0.3, 0.7), g.hsv(col, 0.48, 0.80, 1.45), g.hsv(col, 0.43, 0.65, 2.1)))
    c = g.tint(c, g.map(g.step(y + (q - 1.0) * 0.4, 0.0, 0.95), 0, 1, 1.12, 0.42))            # shade of the lid
    c = g.mix(g.step(q + (mid - 0.5) * 0.10, 0.76, 1.0), c, P.rim)
    c = g.mix(g.step(q, 0.075, 0.0), c, "#0A0705")
    p = g.principled(Base_Color=c, Roughness=0.42, Specular_IOR_Level=0.25, Emission_Color=c, Emission_Strength=P.glow, Normal=g.bump(fine * 0.0010 * P.size + mid * 0.0016 * P.size, 0.8, 1.0))
    g.output(p.outputs[0])
    g.own(c)


@material("#FBF4EA", color="#FBF4EA", wet=1.0, glow=0.01, reach=0.010)
def eye_white(g, P):
    """The white of the eye (tint_attr="tint" for a painted one): soft like porcelain, a film of water over it, shade under the lids and a bright wet line where lid and ball meet, without any geometry for it.
    reach: how far from the lid that is, in metres on a hero eye (radius 0.117); use size=0.35 for small heads."""
    c = base(g, P)
    ao = g.add("ShaderNodeAmbientOcclusion", samples=8)
    ao.inputs["Distance"].default_value = P.reach * P.size * 2.2
    near = 1.0 - S(g, ao.outputs["AO"])
    c = g.mix(g.step(near, 0.04, 0.62) * 0.75, c, g.hsv(c, 0.485, 2.6, 0.50))
    water = g.step(near, 0.30, 0.72) * (0.0016 * P.size)                                # the water climbs up the lid: a hollow curve that catches every lamp
    p = g.principled(Base_Color=c, Roughness=0.38, Specular_IOR_Level=0.3, Subsurface_Weight=0.25, Subsurface_Radius=(1.0, 0.5, 0.35), Subsurface_Scale=0.012 * P.size, Coat_Weight=P.wet, Coat_Roughness=0.05,
                     Coat_Normal=g.bump(water, 1.0), Emission_Color=c, Emission_Strength=P.glow)
    g.output(p.outputs[0])
    g.own(c)


@material("#FFFFFF", gain=4.0, rest=0.06, soft=0.45)
def eye_glint(g, P):
    """The catchlight of both casts, painted on a small disc that hovers over the cornea: white that throws back only the light that really falls on the eye, with a soft edge, brighter in the middle. The second,
    small one is half as strong, so that there is one main light. In the dark a faint soft point is left (rest).
    Point attributes: `tint` as agreed (1 in the middle of the large point, 0.55 at 0.6 of its radius, 0 at its edge and on the whole small one) and `glint` = 1 in the middle, 0 at the edge, on both."""
    n = g.add("ShaderNodeAttribute")
    n.attribute_name = "glint"
    t = g.attr("tint")
    r = g.lerp(S(g, n.outputs["Alpha"]), g.max(t, 0.5), S(g, n.outputs["Fac"]))         # meshes without `glint` keep hard small ones
    main = g.step(t, 0.0, 0.12)
    a = g.step(r, 0.0, P.soft) * g.map(main, 0, 1, 0.55, 1.0)
    a = g.lerp(g.step(r, 0.12, 0.0), a, 0.0)
    light = g.shader("ShaderNodeBsdfDiffuse", Color=g.tint((1.0, 1.0, 1.0, 1.0), g.map(r, 0.0, 0.8, 0.45, 1.0) * P.gain))
    both = g.addsh(light, g.emission((1.0, 1.0, 1.0, 1.0), t * P.rest))
    g.output(g.mixsh(g.no_shadow(a), g.transparent(), both))
    g.own((1.0, 1.0, 1.0, 1.0))                                                         # white paint for the colour hold: cream by a flame, not salmon


@material("#F4FAFF", gloss=1.0)
def eye_cornea(g, P):
    """The clear bulge over the iris, also tears and wet lid lines: reflections on a see-through skin. The depth comes from the sunken iris under it. It does not refract, or the grade could not see whose iris
    this is and the green would turn olive by a flame. gloss: strength of the reflections."""
    c = g.facing(None, 0.5)
    r = g.clamp((c * c * c * c * c * 0.975 + 0.025) * P.gloss)
    g.output(g.mixsh(r, g.transparent(), g.shader("ShaderNodeBsdfGlossy", Color=(1, 1, 1, 1), Roughness=0.0)))


# ================================================================== cloth
@material("#C8262E", color="#C8262E", color2=None, stripe=0, stitches=(40, 40), coords="uv", rib=False, depth=0.004, fuzz=0.7, displace=False, unit=0.012, lift=1.0)
def knit_wool(g, P):
    """Chunky knitted wool. With uv: stitches = how many across u and along v in one uv unit. Other coords: one stitch is `unit` metres.
    color2 + stripe: bands of so many rows. rib: cuffs. depth: height of the yarn in metres. displace=True: real displacement for close-ups
    (needs about 8 vertices per stitch). lift 0..1: paler yarn tops and a pale fuzzy rim, so that the stitches can still be read in dim light."""
    if P.coords == "uv":
        x, y, _ = g.xyz(g.coords("uv"))
        u, v = x * float(P.stitches[0]), y * float(P.stitches[1])
        d3 = g.vec(u * 0.012, v * 0.012, 0.0)
    else:
        d3 = coords(g, P)
        x, y, z = g.xyz(g.box(d3))
        u, v = x / P.unit, y / (P.unit * 0.85)
    h, k = knit(g, u, v, P.rib)
    base_ = base(g, P)
    if P.color2 and P.stripe:
        row = g.floor(v) / float(P.stripe)
        base_ = g.mix(g.fract(row * 0.5) > 0.499, base_, P.color2)
    cell = g.white(g.vec(g.floor(u), g.floor(v), 0.0))
    fibre = g.noise(g.vec(u * 2.0, v * 9.0, 0.0), 2.0, 3.0, 0.7)
    c = g.hsv(base_, 0.5, 1.0, g.map(cell, 0, 1, 0.86, 1.14))
    c = g.mix(k, g.hsv(base_, 0.485, 1.2, 0.22), c)
    c = g.mix(g.step(fibre, 0.5, 0.8) * 0.25, c, g.hsv(base_, 0.51, 0.8, 1.5))
    height = (h + (fibre - 0.5) * 0.18) * (P.depth * P.size)
    sheen = dict(sheen=P.fuzz, sheen_rough=0.4, sheen_tint=g.hsv(base_, 0.51, 0.75, 1.5))
    if P.lift:
        c = g.mix(g.step(h, 0.55, 0.98) * (0.45 * P.lift), c, g.hsv(base_, 0.503, 1.01, 1.9))                     # light catches on the crown of every yarn. Brighter, not paler: a pale red no longer counts as red for the colour hold
        rim = g.step(g.facing(None, 0.5), 0.35, 0.90) * g.step(fibre, 0.25, 0.65)
        c = g.mix(rim * (0.40 * P.lift), c, g.hsv(base_, 0.503, 1.0, 2.1))
    if P.displace:
        g.m.displacement_method = "BOTH"
        s = surface(g, P, c, 0.88, None, spec=0.12, output=False, **sheen)
        n = g.add("ShaderNodeDisplacement")
        g.set(n, Height=height, Midlevel=0.0, Scale=1.0)
        g.output(s, displacement=n.outputs[0])
    else:
        surface(g, P, c, 0.88, height, spec=0.12, **sheen)


@material("#1F4A33", color="#1F4A33", coords="object", fuzz=0.6)
def felt_cloth(g, P):
    """Thick felt and duffel wool: coats, mittens, hats, aprons (fuzz=0.15 for linen)."""
    v = coords(g, P)
    f1, f2 = g.noise(v, 320.0, 4.0, 0.75, 1.5), g.noise(v, 26.0, 3.0, 0.6)
    b = base(g, P)
    c = g.mix(g.step(f2, 0.25, 0.75), g.hsv(b, 0.49, 1.08, 0.72), g.hsv(b, 0.505, 0.95, 1.12))
    c = g.mix(g.step(f1, 0.56, 0.78) * 0.4, c, g.hsv(b, 0.51, 0.7, 1.9))
    surface(g, P, c, 0.92, f1 * 0.0012 + f2 * 0.002, spec=0.1, sheen=P.fuzz, sheen_rough=0.5, sheen_tint=g.hsv(b, 0.51, 0.7, 1.7))


@material("#A8322C", color="#A8322C", color2="#1F3A2C", line="#F0D9A0", check=0.09, coords="object")
def plaid(g, P):
    """Woven tartan. check: size of one repeat in metres (in uv units with coords="uv")."""
    v = coords(g, P)
    x, y, _ = g.xyz(v if P.coords == "uv" else g.box(v))
    u, w = x / P.check, y / P.check
    twill = g.step(g.fract((u + w) * 14.0), 0.35, 0.65)

    def sett(t):
        f = g.fract(t)
        a = g.mix(g.step(abs(f - 0.5), 0.27, 0.25), P.color, P.color2)
        a = g.mix(g.step(abs(f - 0.5), 0.025, 0.015), a, P.line)
        return g.mix(g.step(abs(g.fract(f + 0.5) - 0.5), 0.045, 0.035), a, g.hsv(g.tint(P.color2, 1.0), 0.5, 1.1, 0.4))
    c = g.mix(twill * 0.5 + 0.25, sett(u), sett(w))
    f = g.noise(v, 300.0, 2.0, 0.7)
    c = g.tint(c, g.map(f, 0.25, 0.75, 0.75, 1.2))
    surface(g, P, c, 0.85, twill * 0.0006 + f * 0.0008, spec=0.15, sheen=0.45, sheen_rough=0.45)


@material("#D8343A", color="#D8343A", coords="object", weave=0.6)
def ribbon_satin(g, P):
    """Satin ribbon: a long soft highlight that slides over the folds."""
    v = coords(g, P)
    n = g.bump(g.noise(g.vmul(v, (1.0, 1.0, 1.0)), 9.0, 2.0) * 0.004 + g.noise(v, 420.0, 1.0) * (0.0004 * P.weave), 0.8, 1.0)
    b = base(g, P)
    f = g.facing(None, 0.45)
    c = g.mix(f, g.hsv(b, 0.505, 1.0, 1.15), g.hsv(b, 0.49, 1.15, 0.5))
    surface(g, P, c, 0.33, normal=n, spec=0.7, Anisotropic=0.7, sheen=0.35, sheen_rough=0.3, sheen_tint=g.hsv(b, 0.51, 0.6, 2.0))


# ================================================================== wood, stone, buildings
def _grain(g, v, axis=2, tight=1.0):
    """Rings and pores of a plank that runs along `axis`. Returns (ring tone, pores)."""
    stretch = [1.0, 1.0, 1.0]
    stretch[axis] = 0.06
    q = g.vmul(v, tuple(stretch))
    w = g.noise(q, 5.0 * tight, 3.0, 0.55, 0.6)
    ring = g.pingpong(w * 9.0, 0.5) * 2.0
    pores = g.noise(q, 160.0 * tight, 2.0, 0.6)
    return ring, pores


@material("#A9743F", color="#A9743F", axis=2, polish=0.15)
def wood_raw(g, P):
    """Bare or lightly oiled wood. axis: 0 x, 1 y, 2 z, the way the grain runs. polish: varnish 0..1 (violin 1)."""
    v = coords(g, P, 0.2)
    ring, pores = _grain(g, v, P.axis)
    b = base(g, P)
    c = g.mix(ring, g.hsv(b, 0.49, 1.1, 0.62), g.hsv(b, 0.505, 0.95, 1.2))
    c = g.mix(g.step(pores, 0.52, 0.36) * 0.55, c, g.hsv(b, 0.48, 1.15, 0.3))
    surface(g, P, c, g.lerp(ring, 0.72 - 0.35 * P.polish, 0.58 - 0.35 * P.polish), ring * 0.0008 + pores * 0.0012, coat=P.polish, coat_rough=0.12, spec=0.35)


@material("#B8262E", color="#B8262E", wood="#8A6038", axis=2, wear=0.35, gloss=0.35)
def wood_painted(g, P):
    """Painted wood: brush marks, grain showing through, bare patches. wear 0..1."""
    v = coords(g, P, 0.2)
    ring, pores = _grain(g, v, P.axis)
    b = base(g, P)
    tone = g.noise(v, 3.0, 3.0, 0.6)
    c = g.mix(g.step(tone, 0.25, 0.75), g.hsv(b, 0.49, 1.05, 0.78), g.hsv(b, 0.505, 0.96, 1.12))
    c = g.mix(ring * 0.18, c, g.hsv(b, 0.49, 1.1, 0.6))
    chip = g.noise(v, 14.0, 5.0, 0.68, 0.4) + (pores - 0.5) * 0.25
    k = g.step(chip, 0.86 - 0.28 * P.wear, 0.885 - 0.28 * P.wear) if P.wear else 0.0
    if P.wear:
        c = g.mix(k, c, g.mix(ring, g.hsv(g.tint(P.wood, 1.0), 0.5, 1.0, 0.6), P.wood))
    r = g.map(tone, 0.3, 0.7, 0.55 - 0.25 * P.gloss, 0.68 - 0.25 * P.gloss)
    surface(g, P, c, g.lerp(k, r, 0.85) if P.wear else r, ring * 0.0006 + pores * 0.0010 - (k * 0.0014 if P.wear else 0.0), coat=g.lerp(k, P.gloss, 0.0) if P.wear else P.gloss, coat_rough=0.18, spec=0.4)


@material("#5A3A24", color="#5A3A24", axis=2)
def timber_beam(g, P):
    """Dark hewn beams of the half-timbered houses: adze marks, long cracks."""
    v = coords(g, P, 0.3)
    ring, pores = _grain(g, v, P.axis, 0.7)
    st = [1.0, 1.0, 1.0]
    st[P.axis] = 0.10
    crack = g.step(g.noise(g.vmul(v, tuple(st)), 11.0, 3.0, 0.6, 0.5), 0.40, 0.33)
    hew = g.voronoi(g.vmul(v, tuple(1.0 if s == 1.0 else 0.5 for s in st)), 8.0, "SMOOTH_F1", smooth=0.6)
    b = base(g, P)
    c = g.mix(ring, g.hsv(b, 0.49, 1.05, 0.7), g.hsv(b, 0.505, 0.95, 1.35))
    c = g.mix(crack * 0.85, c, "#120A06")
    surface(g, P, c, 0.78, hew * 0.010 + pores * 0.0015 - crack * 0.006, spec=0.3)


@material("#EAD9BC", color="#EAD9BC", stain=0.5)
def plaster(g, P):
    """Lime plaster on house walls: trowel marks, soft stains, warm patches."""
    v = coords(g, P, 0.4)
    x, y, z = g.xyz(v)
    big, mid, fine = g.noise(v, 0.9, 4.0, 0.6), g.noise(v, 7.0, 3.0, 0.6, 0.8), g.noise(v, 90.0, 2.0, 0.6)
    b = base(g, P)
    c = g.mix(g.step(big, 0.3, 0.7), g.hsv(b, 0.49, 1.15, 0.80), g.hsv(b, 0.505, 0.9, 1.05))
    drip = g.noise(g.vec(x * 5.0, y * 5.0, z * 0.5), 1.0, 3.0, 0.6)
    c = g.mix(g.step(drip, 0.56, 0.8) * 0.5 * P.stain, c, g.hsv(b, 0.48, 1.3, 0.5))
    surface(g, P, c, g.map(mid, 0.3, 0.7, 0.8, 0.93), mid * 0.012 + fine * 0.0016, spec=0.25)


@material("#A4553C", color="#A4553C", mortar="#A89A86", brick=(0.24, 0.085), gap=0.012)
def brick(g, P):
    """Hand-made bricks with sunk mortar. brick: length and height in metres."""
    v = coords(g, P)
    q = wall(g, P)
    q = g.vadd(q, g.vscale(g.vsub(g.noise(q, 7.0, 3.0, 0.65, out="Color"), (0.5, 0.5, 0.5)), 0.026))
    n = g.add("ShaderNodeTexBrick", offset=0.5, squash=1.0)
    g.set(n, Vector=q, Color1=(0, 0, 0, 1), Color2=(1, 1, 1, 1), Mortar=(0.5, 0.5, 0.5, 1), Scale=1.0, Mortar_Size=P.gap, Mortar_Smooth=0.55, Bias=0.0, Brick_Width=P.brick[0], Row_Height=P.brick[1])
    tone, m = g.lum(S(g, n.outputs[0])), S(g, n.outputs[1])
    f, big = g.noise(v, 55.0, 4.0, 0.7), g.noise(v, 1.3, 3.0, 0.6)
    b = base(g, P)
    c = g.hsv(b, g.map(tone, 0, 1, 0.480, 0.518), g.map(tone, 0, 1, 1.12, 0.78), g.map(tone, 0, 1, 0.45, 1.45))
    c = g.tint(c, g.map(f, 0.25, 0.75, 0.62, 1.25))
    c = g.mix(m, c, g.tint(P.mortar, g.map(f, 0.3, 0.7, 0.7, 1.1)))
    c = g.mix(g.step(big, 0.50, 0.75) * 0.45, c, g.hsv(b, 0.49, 0.7, 0.35))                     # soot and damp
    surface(g, P, c, g.lerp(m, 0.78, 0.95), (1.0 - m) * 0.013 + f * 0.004, spec=0.3)


@material("#7E8597", color="#7F838F", stone=0.16, gapsnow=0.7)
def stone_cobble(g, P):
    """Rounded cobbles, or rough stone walls and piers with a larger `stone` (metres). gapsnow: snow packed between the stones, 0..1.
    The tops lie at the surface, the gaps go down."""
    q = wall(g, P)
    q = g.vadd(q, g.vscale(g.noise(q, 1.2 / P.stone, 2.0, out="Color"), P.stone * 0.22))
    e = g.voronoi(q, 1.0 / P.stone, "DISTANCE_TO_EDGE", dims="2D", rand=0.72)
    d, col = g.voronoi(q, 1.0 / P.stone, out=("Distance", "Color"), dims="2D", rand=0.72)
    tone, tone2, _ = g.xyz(col)
    v = coords(g, P)
    f, grit = g.noise(v, 30.0, 4.0, 0.65), g.noise(v, 190.0, 2.0, 0.7)
    shape = g.min(e * 1.5, 0.66 - d) + (f - 0.5) * 0.05                                  # an edge distance with round corners
    b = base(g, P)
    c = g.hsv(b, g.map(tone, 0, 1, 0.47, 0.53), g.map(tone2, 0, 1, 0.4, 1.5), g.map(tone, 0, 1, 0.42, 1.15))
    c = g.tint(c, g.map(f * 0.6 + grit * 0.4, 0.3, 0.7, 0.62, 1.25))
    k = g.step(shape, 0.035, 0.11)
    level = 0.16 * P.gapsnow + (g.noise(v, 2.2, 3.0) - 0.5) * 0.34 * P.gapsnow                # snow fills the gaps to an uneven height and spills over low stones
    snow = g.step(shape - (tone2 - 0.5) * 0.10, level + 0.05, level) if P.gapsnow else 0.0
    c = g.mix(k, "#17171D", c)
    c = g.mix(snow, c, g.mix(f, "#C5D5F0", "#E9F1FF")) if P.gapsnow else c
    dome = g.sqrt(g.map(shape, 0.02, 0.42, 0.0, 1.0)) * (P.stone * 0.26)
    h = dome + f * 0.004 + grit * 0.0012
    if P.gapsnow:
        h = g.lerp(snow, h, g.max(dome, P.stone * 0.10) + f * 0.004)
    surface(g, P, c, g.lerp(snow, g.map(f, 0.3, 0.7, 0.42, 0.70), 0.9) if P.gapsnow else g.map(f, 0.3, 0.7, 0.42, 0.70), h, spec=0.45)


@material("#6E3B38", color="#6E3B38", shingle=(0.22, 0.20), round=0.6, coords="object")
def roof_shingle(g, P):
    """Wooden or clay shingles in overlapping rows. shingle: width and visible height in metres. Rows follow z (object) or v (uv). round: 0 square ends, 1 fish scales."""
    q = wall(g, P)
    x, y, _ = g.xyz(q)
    u, v = x / P.shingle[0], y / P.shingle[1]
    row = g.floor(v)
    fy = g.fract(v)
    fx = g.fract(u + g.fract(row * 0.5)) * 2.0 - 1.0
    edge = (1.0 - g.sqrt(1.0 - fx * fx * 0.96)) * (0.62 * P.round)                    # height of the rounded lower end at this place
    below = fy < edge
    r2 = row - below
    u2 = u + g.fract(r2 * 0.5)
    fx2 = g.fract(u2) * 2.0 - 1.0
    fy2 = fy + below
    tone = g.white(g.vec(g.floor(u2), r2, 0.5))
    vv = coords(g, P)
    f = g.noise(g.vmul(vv, (1.0, 1.0, 0.25)) if P.coords != "uv" else g.vmul(q, (8.0, 1.6, 1.0)), 50.0 if P.coords != "uv" else 6.0, 3.0, 0.6)
    b = base(g, P)
    c = g.hsv(b, g.map(tone, 0, 1, 0.485, 0.515), 1.0, g.map(tone, 0, 1, 0.6, 1.35))
    c = g.tint(c, g.map(f, 0.25, 0.75, 0.72, 1.18))
    side = g.step(abs(fx2), 1.0, 0.90)
    shade = g.step(fy2, 1.05 + 0.4 * P.round, 0.55)                                    # dark under the lip of the row above
    c = g.tint(c, g.min(side * 0.65 + 0.35, shade * 0.6 + 0.4))
    h = (1.0 - fy2) * 0.022 + side * 0.004 + f * 0.003 + tone * 0.004
    surface(g, P, c, 0.72, h, spec=0.35)


@material("#FFB45A", color="#FFB45A", curtain="#C8543A", strength=3.0, coords="uv", frost=0.5, panes=(1, 1), pane=(0.9, 1.1))
def window_glow(g, P):
    """A lit window (uv 0..1 over the window) with a real room behind it: the back wall, a tree or a lamp, a plant on the sill and the curtains shift
    against each other when the camera passes. Lights the snow outside. Reads the control's wave, dark, glow. panes: how many repeats. pane: size in metres.
    For your own window shader use mat_lib.interior(g, x, y, rnd, ...)."""
    x, y, _ = g.xyz(g.coords("uv") if P.coords == "uv" else coords(g, P))
    if tuple(P.panes) != (1, 1):
        x, y = x * float(P.panes[0]), y * float(P.panes[1])
    r = g.fract(g.oinfo("Random") * 7.7 + g.white(g.vec(g.floor(x), g.floor(y), 0.3 + P.seed)))
    if tuple(P.panes) != (1, 1):
        x, y = g.fract(x), g.fract(y)
    room = interior(g, x, y, r, P.curtain, P.pane, P.color)
    s = signal(g, P)
    level = P.strength if s is None else s * P.strength
    ice = 0.0
    if P.frost:
        v3 = g.vec(x, y * 1.2, r * 9.0)
        corner = g.max(abs(x - 0.5), abs(y - 0.5)) * 2.0
        fern = 1.0 - abs(g.noise(v3, 8.0, 7.0, 0.66, 1.4) - 0.5) * 9.0
        ice = g.step(corner + g.max(fern, -0.6) * 0.28, 1.28 - 0.45 * P.frost, 1.55 - 0.45 * P.frost)
        room = g.mix(ice * 0.7, room, "#FFCF96")
    p = g.principled(Base_Color=g.mix(ice, "#0A0D18", "#C9DCF5") if P.frost else "#0A0D18", Roughness=g.lerp(ice, 0.06, 0.6) if P.frost else 0.06, Emission_Color=room, Emission_Strength=level)
    g.output(p.outputs[0])


# ================================================================== metal
@material("#D9A441", color="#D9A441", tarnish=0.35, rough=0.22)
def metal_brass(g, P):
    """Brass, copper and gold: bells, tuba, lantern frame, buttons. tarnish 0..1."""
    v = coords(g, P, 0.3)
    n1, n2 = g.noise(v, 18.0, 4.0, 0.65, 0.5), g.noise(v, 140.0, 2.0, 0.6)
    b = base(g, P)
    k = g.step(n1, 0.5, 0.75) * P.tarnish
    c = g.mix(k, b, g.hsv(b, 0.48, 1.15, 0.32))
    surface(g, P, c, g.lerp(k, g.map(n2, 0.3, 0.7, P.rough * 0.8, P.rough * 1.3), 0.55), n1 * 0.0006, metal=1.0, coat=0.15, coat_rough=0.1)


@material("#B3262C", color="#B3262C", wear=0.3, gloss=0.8)
def metal_painted(g, P):
    """Enamel on metal: locomotive, sleigh runners, toys. Chips show bare metal."""
    v = coords(g, P, 0.3)
    n1, n2 = g.noise(v, 6.0, 3.0, 0.6), g.noise(v, 22.0, 5.0, 0.7, 0.3)
    b = base(g, P)
    c = g.mix(g.step(n1, 0.25, 0.75), g.hsv(b, 0.49, 1.05, 0.8), g.hsv(b, 0.505, 0.97, 1.08))
    k = g.step(n2, 0.80 - 0.18 * P.wear, 0.82 - 0.18 * P.wear) if P.wear else 0.0
    if P.wear:
        c = g.mix(k, c, "#6B6F7A")
    r = g.map(n1, 0.3, 0.7, 0.42 - 0.2 * P.gloss, 0.54 - 0.2 * P.gloss)
    surface(g, P, c, g.lerp(k, r, 0.5) if P.wear else r, n1 * 0.002 - (k * 0.0005 if P.wear else 0.0), metal=k, coat=g.lerp(k, P.gloss, 0.0) if P.wear else P.gloss, coat_rough=0.07)


@material("#2B2D35", color="#2B2D35", rust=0.2)
def metal_iron(g, P):
    """Dark wrought iron: lamp posts, hinges, rails, stove."""
    v = coords(g, P, 0.3)
    ham, f = g.voronoi(v, 38.0, "SMOOTH_F1", smooth=0.8), g.noise(v, 60.0, 4.0, 0.7)
    b = base(g, P)
    c = g.mix(g.step(f, 0.3, 0.7), g.hsv(b, 0.5, 1.0, 0.7), g.hsv(b, 0.5, 0.9, 1.6))
    k = g.step(g.noise(v, 9.0, 4.0, 0.7), 0.80 - 0.3 * P.rust, 0.95 - 0.3 * P.rust) if P.rust else 0.0
    if P.rust:
        c = g.mix(k * 0.8, c, "#5A2E1A")
    surface(g, P, c, g.lerp(k, g.map(f, 0.3, 0.7, 0.38, 0.58), 0.85) if P.rust else 0.48, ham * 0.004 + f * 0.0008, metal=g.lerp(k, 0.85, 0.1) if P.rust else 0.85, spec=0.5)


# ================================================================== sweets and presents
@material("#F6F0EA", color="#F8F2EC", color2="#CE1F2E", pitch=0.11, turns=1, thin=True, coords="object", axis=2)
def candy_stripe(g, P):
    """Glossy sugar with red spiral stripes. object: spiral round `axis`, one turn per `pitch` metres. uv: u round the cane, v along it (pitch in uv units)."""
    v = coords(g, P)
    if P.coords == "uv":
        x, y, _ = g.xyz(v)
        t = x * float(P.turns) + y / P.pitch
    else:
        c3 = g.xyz(v)
        z, x, y = c3[P.axis], c3[(P.axis + 1) % 3], c3[(P.axis + 2) % 3]
        t = g.atan2(y, x) / PI2 * float(P.turns) + z / P.pitch
    f = g.fract(t)
    k = g.step(abs(f - 0.5), 0.215, 0.195)
    if P.thin:
        k = g.max(k, g.step(abs(g.fract(f + 0.5) - 0.5), 0.045, 0.03) * 0.85)
    n = g.noise(v, 30.0 / P.size, 3.0)
    c = g.mix(k, g.mix(n, P.color, "#FFE9E0"), g.hsv(base(g, P, P.color2), 0.5, 1.0, g.map(n, 0.3, 0.7, 0.8, 1.15)))
    surface(g, P, c, 0.28, n * 0.0015 - k * 0.0006, coat=0.9, coat_rough=0.06, sss=0.25, sss_radius=(1.0, 0.45, 0.35), sss_scale=0.012 * P.size, spec=0.5)


@material("#A9642F", color="#A9642F", crumb=1.0)
def gingerbread(g, P):
    """Baked gingerbread: darker rim and craters, sugar crystals."""
    v = coords(g, P, 0.5)
    n1, n2 = g.noise(v, 22.0, 4.0, 0.65), g.noise(v, 130.0, 3.0, 0.7)
    pit = g.step(g.voronoi(v, 75.0), 0.28, 0.12) * g.step(g.noise(v, 30.0, 1.0), 0.5, 0.6)
    b = base(g, P)
    c = g.mix(g.step(n1, 0.28, 0.72), g.hsv(b, 0.485, 1.08, 0.62), g.hsv(b, 0.505, 0.95, 1.2))
    c = g.mix(pit * 0.7, c, g.hsv(b, 0.48, 1.1, 0.35))
    sug, col = g.voronoi(v, 330.0, out=("Distance", "Color"))
    s = g.step(sug, 0.3, 0.2) * (g.xyz(col)[0] > 0.9) * P.crumb
    c = g.mix(s, c, "#FFF3E0")
    surface(g, P, c, g.lerp(s, 0.78, 0.3), (n1 * 0.004 + n2 * 0.0014 - pit * 0.003) * P.crumb, spec=0.3, sss=0.12, sss_scale=0.006)


@material("#FFFDF7", color="#FFFBF2")
def icing(g, P):
    """Royal icing and cream: smooth, thick, softly shining."""
    v = coords(g, P)
    n = g.noise(v, 28.0, 2.0)
    b = base(g, P)
    c = g.mix(g.step(n, 0.3, 0.7), g.hsv(b, 0.5, 1.6, 0.92), b)
    surface(g, P, c, g.map(n, 0.3, 0.7, 0.30, 0.45), n * 0.002, coat=0.35, coat_rough=0.2, sss=0.35, sss_radius=(1.0, 0.7, 0.5), sss_scale=0.01 * P.size, spec=0.45)


@material("#2E7D5B", color="#2E7D5B", color2="#F4E3B8", pattern="stars", cell=0.06, foil=0.0, coords="object")
def paper_gift(g, P):
    """Wrapping paper. pattern: stars, dots, stripes, flakes, trees, plain. cell: size of one motif in metres. foil 0..1: shiny color2."""
    q = wall(g, P)
    v = coords(g, P)
    x, y, _ = g.xyz(q)
    u, w = x / P.cell, y / P.cell
    row = g.floor(w)
    fx, fy = g.fract(u + g.fract(row * 0.5)) * 2.0 - 1.0, g.fract(w) * 2.0 - 1.0
    r, a = g.sqrt(fx * fx + fy * fy), g.atan2(fx, fy)
    if P.pattern == "stars":
        k = g.step(r * (1.0 + g.pingpong(a * (5 / PI2), 0.5) * 2.4), 0.60, 0.55)
    elif P.pattern == "dots":
        k = g.step(r, 0.46, 0.42)
    elif P.pattern == "stripes":
        s = g.fract(u * 0.5)
        k = g.max(g.step(abs(s - 0.5), 0.17, 0.155), g.step(abs(g.fract(s + 0.5) - 0.5), 0.04, 0.03))
    elif P.pattern == "flakes":
        arm = g.pingpong(a * (6 / PI2), 0.5) * r
        k = g.max(g.step(arm, 0.05, 0.03) * g.step(r, 0.78, 0.74), g.step(abs(r - 0.42 - arm * 0.9), 0.06, 0.04))
    elif P.pattern == "trees":
        t = fy * 0.5 + 0.5
        k = g.step(abs(fx) - g.fract(t * 3.0 - 0.3) * -0.10 - (0.80 - t) * 0.62, 0.02, -0.02) * g.step(t, 0.10, 0.13) * g.step(t, 0.86, 0.84)
    else:
        k = g.value(0.0)
    crease = g.pingpong(g.noise(v, 3.2, 2.0, 0.5, 0.8) * 3.0, 0.5)
    b = base(g, P)
    c = g.mix(k, g.tint(b, g.map(g.noise(v, 90.0, 2.0), 0.3, 0.7, 0.88, 1.08)), P.color2)
    surface(g, P, c, g.lerp(k, 0.42, 0.42 - 0.22 * P.foil), crease * 0.0022 + g.noise(v, 380.0, 1.0) * 0.00012, coat=0.3, coat_rough=0.18, spec=0.4, metal=k * P.foil if P.foil else 0.0)


# ================================================================== the tree
@material("#C8202C", color="#C8202C", color2="#F6E2B0", pattern="plain", rough=0.06, glow=0.0, lift=3.2, soft=0.34, dust=1.0)
def ornament_glass(g, P):
    """Mirrored glass baubles. pattern: plain, band, stripes, snow (frosted top), glitter. Patterns use the object's own z (bauble centre at the origin).
    A deep colour alone goes black in a dark square, so: the mirror is lifted to a clear jewel tone (lift, at most), a second soft mirror gathers the lamps to a glow on the side that faces them (soft), and the
    clear glass on top throws the bulbs back in their own colours. dust: a breath of dust and frost where nothing falls off."""
    v = g.coords("generated")
    x, y, z = g.xyz(v)
    ang = g.atan2(y - 0.5, x - 0.5)
    b = base(g, P)
    k = None
    if P.pattern == "band":
        wob = g.pingpong(ang * (10 / PI2), 0.5) * 0.10
        k = g.max(g.step(abs(z - 0.5), 0.135, 0.125) * g.step(abs(z - 0.45 - wob), 0.035, 0.028), g.max(g.step(abs(z - 0.635), 0.013, 0.008), g.step(abs(z - 0.365), 0.013, 0.008)))
    elif P.pattern == "stripes":
        k = g.step(abs(g.fract(ang * (7 / PI2) + z * 0.8) - 0.5), 0.2, 0.18)
    elif P.pattern == "snow":
        k = g.step(z + (g.noise(v, 9.0, 4.0, 0.6) - 0.5) * 0.3, 0.62, 0.72)
    elif P.pattern == "glitter":
        k = g.step(z + (g.noise(v, 5.0, 3.0) - 0.5) * 0.35, 0.62, 0.40)
    br, bg, bb = g.xyz(b)
    jewel = g.tint(b, g.min(0.92 / g.max(g.max(br, g.max(bg, bb)), 0.02), P.lift))           # never over 1, or gold turns yellow
    c = g.mix(g.facing(None, 0.4), jewel, g.mix(0.28, jewel, "#FFFFFF"))
    rough, cn = P.rough, None
    if k is not None:
        c = g.mix(k, c, P.color2)
        rough = g.lerp(k, P.rough, 0.42)
        d, col = g.voronoi(v, 55.0, out=("Distance", "Color"))
        cn = g.norm(g.vadd(g.geo("Normal"), g.vscale(g.vsub(col, (0.5, 0.5, 0.5)), k * 1.1)))
    glow = dict(emit=b, emit_strength=P.glow) if P.glow else {}
    up = g.xyz(g.geo("Normal"))[2]
    film = g.step(up + (g.noise(v, 7.0, 4.0, 0.65) - 0.5) * 0.9, 0.10, 1.05) * P.dust
    frost = g.step(up + (g.noise(v, 24.0, 3.0, 0.7) - 0.5) * 0.24, 0.86, 0.965) * P.dust
    s = surface(g, P, c, rough + film * 0.14, normal=cn, metal=0.92, coat=1.0, coat_rough=film * 0.10 + 0.03, Coat_IOR=2.2, **glow, Thin_Film_Thickness=320.0, Thin_Film_IOR=1.4, output=False)
    s = g.mixsh(P.soft, s, g.shader("ShaderNodeBsdfAnisotropic", Color=c, Roughness=0.52))
    g.output(g.mixsh(g.clamp(film * 0.10 + frost * 0.80), s, g.shader("ShaderNodeBsdfDiffuse", Color="#E9F0FF", Roughness=0.8)))


@material("#FFB45A", color="#FFB45A", colors=None, strength=9.0, twinkle=0.25, unlit=0.12)
def bulb_emissive(g, P):
    """Fairy lights and glowing caps. colors: a list, one is picked per light (from lit_at, or per object). Off, it is dark coloured glass. twinkle 0..1.
    A hot core in a coloured skin: the colour stays readable. The bulbs light what is around them."""
    s = signal(g, P)
    at = g.attr(P.lit or "lit_at", "Fac", P.lit_kind)
    rnd = g.white(w=at * 913.7 + g.oinfo("Random") * 57.0)
    c = g.pick(rnd, P.colors) if P.colors else base(g, P)
    core = g.step(g.facing(None, 0.5), 0.75, 0.0)
    level = g.lerp(core * core, 0.16, 1.0) * P.strength
    if P.twinkle:
        level = level * (1.0 - P.twinkle * (g.sin(g.time(PI2 * 0.55) + rnd * 40.0) * 0.5 + 0.5))
    if s is not None:
        level = level * s
    hot = g.mix(core * 0.45, g.hsv(c, 0.5, 1.15, 1.0), g.hsv(c, 0.5, 0.65, 1.25))
    p = g.principled(Base_Color=g.tint(c, P.unlit * 3.0), Roughness=0.12, Coat_Weight=0.8, Coat_Roughness=0.05, Emission_Color=hot, Emission_Strength=level)
    g.output(p.outputs[0])


@material("#1F5A3C", color="#1F5A3C", tip="#5E9C5A", tip_attr=None, vary=0.5, translucent=0.2)
def pine_needle(g, P):
    """Needles on boughs, as strips, cards or curves. tip_attr: point attribute 0 at the twig, 1 at the point of the needle. Use snow=0.5 for frosted boughs."""
    v = coords(g, P, 0.3)
    n = g.noise(v, 6.0, 2.0)
    b = base(g, P)
    c = g.mix(g.step(n, 0.3, 0.7), g.hsv(b, 0.52, 1.1, 0.55), g.hsv(b, 0.49, 1.0, 1.25))
    c = g.mix((g.attr(P.tip_attr) if P.tip_attr else g.facing(None, 0.3)) * 0.5, c, P.tip)
    s = surface(g, P, c, 0.5, spec=0.35, sheen=0.3, sheen_rough=0.4, sheen_tint="#9FC8A0", output=False)
    tr = g.shader("ShaderNodeBsdfTranslucent", Color=g.hsv(b, 0.47, 1.1, 1.5))
    g.output(g.mixsh(P.translucent, s, tr))


@material("#5B4030", color="#5B4030", axis=2)
def bark(g, P):
    """Trunks and branches: broken plates and deep cracks running along `axis`."""
    v = coords(g, P)
    st = [1.0, 1.0, 1.0]
    st[P.axis] = 0.24
    q = g.vmul(v, tuple(st))
    q = g.vadd(q, g.vscale(g.vsub(g.noise(q, 6.0, 4.0, 0.65, out="Color"), (0.5, 0.5, 0.5)), 0.085))
    e, e2 = g.voronoi(q, 15.0, "DISTANCE_TO_EDGE"), g.voronoi(q, 41.0, "DISTANCE_TO_EDGE")
    f = g.noise(v, 70.0, 4.0, 0.7)
    tone = g.xyz(g.voronoi(q, 15.0, out="Color"))[0]
    b = base(g, P)
    k = g.step(e, 0.015, 0.16)
    plate = g.mix(g.clamp(tone * 0.5 + f * 0.7 - 0.1), g.hsv(b, 0.49, 1.05, 0.55), g.hsv(b, 0.512, 0.72, 1.75))
    c = g.mix(k, g.hsv(b, 0.475, 1.1, 0.10), plate)
    c = g.mix(g.step(e2, 0.10, 0.0) * 0.5 * k, c, g.hsv(b, 0.48, 1.1, 0.25))
    surface(g, P, c, 0.88, (g.sqrt(k) * 0.024 + g.step(e2, 0.0, 0.2) * 0.005 + f * 0.004) * P.size, spec=0.2)


# ================================================================== light and air
@material("#FF8A2A", color="#FF8A2A", core="#FFE9A8", base="#3A5CFF", strength=7.0, flicker=0.35)
def flame(g, P):
    """A flame shape (point up, any size; uses the 0..1 bounding box). Bright core, orange edge, blue foot, licks upward."""
    g.m.cycles.emission_sampling = "NONE"                                              # far too small to light anything: a lamp stands inside
    v = g.coords("generated")
    x, y, z = g.xyz(v)
    t = g.time(1.0)
    lick = g.noise(g.vec(x * 2.0, y * 2.0, z * 1.6 - t * 2.4), 2.2, 2.0)
    f = 1.0 - g.facing(None, 0.5)
    heat = g.clamp(f * 1.20 - z * 0.42 + (lick - 0.5) * 0.8 * P.flicker * 2.0)
    c = g.ramp(heat, [(0.0, "#D8320A"), (0.30, P.color), (0.66, "#FFB23C"), (0.95, P.core)])
    c = g.mix(g.step(z, 0.22, 0.02) * 0.8, c, P.base)
    s = signal(g, P)
    level = (heat * heat * 0.9 + 0.10) * P.strength
    if P.flicker:
        level = level * (1.0 - P.flicker * 0.45 * g.noise(None, 1.0, 2.0, dims="1D", w=t * 5.0))
    on = g.value(1.0) if s is None else g.step(s, 0.0, 0.08)
    if s is not None:
        level = level * s
    a = g.step(heat, 0.02, 0.35) * g.map(z, 0.0, 0.12, 0.45, 1.0) * on
    g.output(g.mixsh(g.no_shadow(a), g.transparent(), g.emission(c, level)))


@material("#FFD36B", color="#FF9A1E", core="#FFDC8A", strength=1.5)
def star_core(g, P):
    """The Midnight Star: faceted golden glass, lit from inside. With control=CTRL_PRP_star it reads glow (0..10), flicker and crack."""
    v = coords(g, P)
    f = 1.0 - g.facing(None, 0.5)
    vein = g.noise(v, 5.0, 3.0, 0.6, 1.0)
    s = signal(g, P)
    nz = g.dot(g.geo("Normal"), (0.35, -0.55, 0.76)) * 0.5 + 0.5                        # every facet its own shade, or the star is one flat blaze
    c = g.mix(g.clamp(f * 0.5 + nz * 0.55 + (vein - 0.5) * 0.7 - 0.15), P.color, P.core)
    level = g.map(f, 0, 1, 0.4, 1.0) * g.map(nz, 0, 1, 0.35, 1.35) * P.strength * g.map(vein, 0.3, 0.7, 0.7, 1.25)
    crack = 0.0
    if P.control is not None and "crack" in P.control.keys():
        e = g.voronoi(g.vadd(v, g.vscale(g.noise(v, 4.0, 2.0, out="Color"), 0.25)), 2.6, "DISTANCE_TO_EDGE")
        crack = g.step(e, 0.045, 0.0) * g.driven(P.control, "crack")
        level = level * (1.0 - crack * 0.8)
    if s is not None:
        level = level * s * 0.4
    gold = g.mix(g.step(vein, 0.3, 0.7), "#8A6A2A", "#D9B45A")
    gold = g.mix(crack, gold, "#1A1208") if P.control is not None else gold
    p = g.principled(Base_Color=gold, Roughness=0.16, Metallic=0.35, Coat_Weight=1.0, Coat_Roughness=0.04, Emission_Color=c, Emission_Strength=level, Thin_Film_Thickness=380.0, Thin_Film_IOR=1.5)
    g.output(p.outputs[0])


@material("#FFE2A0", color="#FFC65A", strength=7.0, twinkle=0.8, soft=True)
def stardust(g, P):
    """Glowing dust: tiny spheres or camera-facing discs (generated coordinates). Every grain twinkles on its own clock."""
    r = g.oinfo("Random")
    s = signal(g, P)
    tw = g.sin(g.time(PI2 * 1.6) * g.map(r, 0, 1, 0.6, 1.5) + r * 71.0) * 0.5 + 0.5
    level = P.strength * (1.0 - P.twinkle * tw * tw)
    if s is not None:
        level = level * s
    c = g.mix(g.fract(r * 9.1) * 0.6, P.color, "#FFF0C8")
    e = g.emission(g.mix(g.facing(None, 0.5), g.mix(0.5, c, "#FFF6E0"), g.hsv(c, 0.485, 1.15, 0.45)), level)              # hot in the middle, gold at the edge
    g.m.cycles.emission_sampling = "NONE"
    a = g.step(g.facing(None, 0.5), 0.95, 0.35) if P.soft else g.value(1.0)
    g.output(g.mixsh(g.no_shadow(a), g.transparent(), e))


@material("#C6CCE4", color="#E4E6F4", under="#FFB877", shade="#5563A0", mode="card", density=0.05, glow=0.35)
def cloud(g, P):
    """mode "card": soft puffs on camera-facing discs or low blobs (cheap). "volume": a real volume for a closed mesh; density per metre. under: light of the village from below."""
    v = coords(g, P)
    if P.mode == "volume":
        d = g.step(g.noise(v, 0.035, 5.0, 0.6), 0.44, 0.62) * P.density
        z = g.xyz(g.coords("generated"))[2]
        n = g.add("ShaderNodeVolumePrincipled")
        g.set(n, Color=P.color, Density=d, Anisotropy=0.35, Emission_Color=g.mix(z, P.under, P.shade), Emission_Strength=d * P.glow)
        g.output(volume=n.outputs[0])
        return
    n1 = g.noise(g.coords(P.coords, P.size, P.seed, 1.0), 0.13, 5.0, 0.62, 0.5)
    nz = g.xyz(g.geo("Normal"))[2]
    edge = g.facing(None, 0.5)
    a = g.step(1.0 - edge + (n1 - 0.5) * 2.2, 0.25, 1.15)
    lit = g.mix(g.step(nz + (n1 - 0.5) * 0.8, -0.6, 0.5), P.under, P.shade)
    p = g.principled(Base_Color=P.color, Roughness=1.0, Specular_IOR_Level=0.0, Emission_Color=lit, Emission_Strength=P.glow)
    g.output(g.mixsh(a * 0.72, g.transparent(), p.outputs[0]))


@material("#DDE2F0", color="#E9EBF4", mode="card", opacity=0.6, density=1.2, rise=0.35)
def smoke(g, P):
    """Steam and chimney smoke. "card": puffs on spheres or discs, soft at the edge. "volume": for a closed mesh. The object property `fade` (0..1, default none) is read with prop="fade"."""
    v = coords(g, P)
    t = g.time(P.rise)
    x, y, z = g.xyz(g.coords(P.coords, P.size, P.seed, 1.0))
    n = g.noise(g.vec(x, y, z - t), 2.4, 4.0, 0.6, 0.5)
    fade = g.attr(P.prop, "Fac", "INSTANCER") if P.prop else 1.0
    if P.mode == "volume":
        d = g.step(n, 0.42, 0.7) * P.density * fade
        q = g.add("ShaderNodeVolumePrincipled")
        g.set(q, Color=P.color, Density=d, Anisotropy=0.2)
        g.output(volume=q.outputs[0])
        return
    a = g.step(1.0 - g.facing(None, 0.5) + (n - 0.5) * 1.3, 0.25, 1.05) * P.opacity * fade
    p = g.principled(Base_Color=P.color, Roughness=1.0, Specular_IOR_Level=0.0)
    tr = g.shader("ShaderNodeBsdfTranslucent", Color=P.color)
    g.output(g.mixsh(a, g.transparent(), g.mixsh(0.4, p.outputs[0], tr)))


# the near side of the real moon, painted from its geography. Seas: right, up, half width, half height, how dark
SEAS = ((-0.24, 0.52, 0.34, 0.28, 0.9), (0.27, 0.46, 0.21, 0.19, 1.0), (0.50, 0.14, 0.27, 0.21, 1.0), (0.80, 0.29, 0.09, 0.14, 1.0), (0.74, -0.12, 0.13, 0.20, 0.8), (0.52, -0.27, 0.11, 0.10, 0.8),
        (-0.68, 0.24, 0.22, 0.42, 0.8), (-0.46, 0.02, 0.24, 0.18, 0.7), (-0.28, -0.32, 0.24, 0.19, 0.8), (-0.58, -0.40, 0.12, 0.12, 0.9), (0.02, 0.83, 0.34, 0.05, 0.6), (0.07, 0.22, 0.09, 0.07, 0.6))
# craters: right, up, radius on the disc, depth. Larger than the real ones, few enough to count
CRATERS = ((-0.13, -0.66, 0.085, 1.0), (-0.33, 0.17, 0.070, 1.0), (0.17, -0.20, 0.080, 0.9), (0.36, -0.58, 0.095, 0.9), (-0.62, 0.36, 0.045, 0.8),
           (-0.42, -0.66, 0.060, 0.7), (0.16, 0.68, 0.055, 0.7), (0.56, 0.52, 0.050, 0.7))
RAYS = ((-0.13, -0.66, 0.75), (-0.33, 0.17, 0.34))                                    # young craters with bright rays: right, up, reach


def moon_veil(g, x, y):
    """0..1: long thin clouds in front of the moon. x, y in radii of the moon, right and up."""
    t = g.time(0.012)
    warp = g.noise(g.vec(x * 0.5 - t, y * 1.2, 2.0), 1.2, 3.0, 0.55) - 0.5
    n = g.noise(g.vec(x * 0.42 - t * 2.0, y * 2.1 + warp * 1.5 + x * 0.35, 7.3), 1.0, 5.0, 0.58)
    return g.step(n, 0.47, 0.72)


@material("#F4F0E0", strength=2.0, face=(0.0, -1.0, 0.0))
def moon(g, P):
    """The storybook moon on a sphere: the seas of the real near side (SEAS) in two cool greys, a few large soft craters with a light and a dark side, a wide soft shadow at the lower right, thin clouds
    drifting in front (moon_veil). face: towards the valley. Reads control["moon"] when there is one."""
    f = Vector(P.face).normalized()
    right = Vector((0, 0, 1)).cross(f).normalized()
    up = right.cross(f)
    up = up if up.z > 0 else -up
    n = g.norm(g.vsub(g.coords("generated"), (0.5, 0.5, 0.5)))
    x0, y0 = g.dot(n, tuple(right)), g.dot(n, tuple(up))
    wx, wy, _ = g.xyz(g.noise(n, 3.0, 2.0, 0.5, out="Color"))
    x, y = x0 + (wx - 0.5) * 0.05, y0 + (wy - 0.5) * 0.05                            # no crater is a perfect circle
    vx, vy, vz = g.xyz(g.noise(n, 2.6, 5.0, 0.58, out="Color"))
    sx, sy = x0 + (vx - 0.5) * 0.30, y0 + (vy - 0.5) * 0.30                          # frayed shores
    sea = 0.0
    for cx, cy, rx, ry, dark in SEAS:
        dx, dy = (sx - cx) * (1.0 / rx), (sy - cy) * (1.0 / ry)
        sea = g.max(g.step(g.sqrt(dx * dx + dy * dy), 1.18, 0.66) * dark, sea)
    deep = sea * g.step(vz, 0.42, 0.62)
    c = g.mix(g.step(g.noise(n, 9.0, 4.0, 0.55), 0.30, 0.72) * 0.35, "#FFF9EC", "#F0E6D8")
    c = g.mix(sea * 0.95, c, "#A3AECF")
    c = g.mix(deep * 0.80, c, "#7D8CB9")
    # relief: a height in radii of the moon, read by the bump, lit from the upper left
    h = (g.noise(n, 4.0, 3.0, 0.50) - 0.5) * 0.030 * (1.0 - sea * 0.8) - sea * 0.003
    for cx, cy, r, deepness in CRATERS:
        dx, dy = (x - cx) * (1.0 / r), (y - cy) * (1.0 / r)
        d = g.sqrt(dx * dx + dy * dy)
        bowl, rim = g.step(d, 1.05, 0.25), g.step(d, 0.55, 1.0) * g.step(d, 1.75, 1.0)
        h = h + (rim * 0.50 - bowl) * (r * 0.30 * deepness)
        c = g.mix(rim * 0.45, g.mix(bowl * 0.45, c, "#A9B2D0"), "#FFFCF2")
    for cx, cy, reach in RAYS:
        dx, dy = x - cx, y - cy
        d = g.sqrt(dx * dx + dy * dy)
        ray = g.step(g.noise(g.vec(dx / (d + 0.02), dy / (d + 0.02), cx), 3.5, 2.0, 0.6), 0.48, 0.68) * g.step(d, reach, 0.10)
        c = g.mix(ray * 0.50, c, "#FFFCF2")
    L = (right * -0.36 + up * 0.32 + f * 0.876).normalized()
    N = g.bump(h, 1.0, 1.0)
    day = g.step(g.dot(N, tuple(L)), 0.02, 0.86)                                     # wide and soft: only the lower right edge lies in the night
    c = g.mix(1.0, c, g.mix(day, "#7488D0", "#FFF0D6"), "MULTIPLY")
    level = P.strength * g.lerp(day, 0.26, 1.0)
    # a thin veil of cloud drifts across; the same cloud goes on in the glow round the moon (lib/sky.py)
    v = moon_veil(g, x0, y0)
    c, level = g.mix(v * 0.55, c, "#93A6DE"), level * (1.0 - v * 0.40)
    if P.control is not None:
        on = g.driven(P.control, "moon")
        level = level * on
    g.m.cycles.emission_sampling = "NONE"                                              # 08's moon lamp lights the valley
    out = g.emission(c, level)
    g.output(out if P.control is None else g.mixsh(g.step(on, 0.0, 0.04), g.transparent(), out))          # no black disc when the moon is off


NAMES = list(LIB)


def hold(m):
    """Let the grade protect the colours of a material that does not come from this library (needs a Principled node). lib/grade.py does this for everything on a CHR_ object."""
    t = m.node_tree
    if t is None or any(n.bl_idname == "ShaderNodeOutputAOV" for n in t.nodes):
        return False
    p = next((n for n in t.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"), None)
    if p is None or p.inputs["Transmission Weight"].default_value > 0.5 or p.inputs["Metallic"].default_value > 0.5:
        return False
    s = p.inputs["Base Color"]
    G(t, clear=False).own(s.links[0].from_socket if s.is_linked else tuple(s.default_value))
    return True


def veil(m):
    """Mist, breath, glints, anything see-through in front of a character: tells the grade how much it covers, so that white mist before a green coat stays white. lib/grade.py does this for everything on
    an FX_ object. Needs a Mix Shader with a Transparent BSDF as the last node before the output."""
    t = m.node_tree
    if t is None or any(n.bl_idname == "ShaderNodeOutputAOV" for n in t.nodes):
        return False
    out = next((n for n in t.nodes if n.bl_idname == "ShaderNodeOutputMaterial" and n.is_active_output), None)
    mix = out.inputs["Surface"].links[0].from_node if out and out.inputs["Surface"].is_linked else None
    if mix is None or mix.bl_idname != "ShaderNodeMixShader":
        return False
    clear = [bool(i.is_linked and i.links[0].from_node.bl_idname == "ShaderNodeBsdfTransparent") for i in mix.inputs[1:3]]
    if clear[0] == clear[1]:
        return False
    g = G(t, clear=False)
    k = S(g, mix.inputs[0].links[0].from_socket) if mix.inputs[0].is_linked else g.value(mix.inputs[0].default_value)
    n = g.add("ShaderNodeOutputAOV")
    n.aov_name = "own"
    g.put(n.inputs["Value"], k * -1.0 if clear[0] else k - 1.0)
    return True


def frost_ribs(m, little=0.12, much=0.55, scale=70.0, keep=0.6, rough=0.16, fires=0.8, cell=0.0045, bright=2.2):
    """Makes a flat ice crystal readable (07's hero flake): white frost in patches on every slanted face, that is on spines and rims, while the flat panels between them stay clear; the ice itself calmer.
    For a material that mixes ice (first) and frost with a Diffuse BSDF (second); the crystal lies in its own XZ plane. little, much: frost in and between the patches. keep: how much of the old frost stays.
    fires 0..1: small patches in pure spectral colours, as cut ice throws them: each one belongs to a place on the crystal, runs through the rainbow while the crystal turns and goes out again. cell: how close
    they stand (metres on the crystal at size 1). bright: how strong they throw back the light that falls on them (over 1: ice gathers light, paint cannot)."""
    t = m.node_tree
    g = G(t, clear=False)
    for n in t.nodes:
        if n.bl_idname == "ShaderNodeBsdfRefraction":
            for l in list(n.inputs["Roughness"].links):
                t.links.remove(l)
            n.inputs["Roughness"].default_value = rough
        elif n.bl_idname == "ShaderNodeBump":
            n.inputs["Strength"].default_value = 0.12
    frost = next(n for n in t.nodes if n.bl_idname == "ShaderNodeBsdfDiffuse").outputs[0].links[0].to_node
    both = frost.outputs[0].links[0].to_node
    tr = g.add("ShaderNodeVectorTransform", vector_type="NORMAL", convert_from="WORLD", convert_to="OBJECT")
    g.put(tr.inputs[0], g.geo("True Normal"))
    slope = g.step(1.0 - abs(g.xyz(g.out(tr))[1]), 0.01, 0.22)
    tc = g.add("ShaderNodeTexCoord")
    patch = g.step(g.noise(g.out(tc, "Object"), scale, 3.0, 0.5), 0.36, 0.62) * (much - little) + little
    old = S(g, both.inputs[0].links[0].from_socket)
    g.put(both.inputs[0], g.max(old * keep, slope * patch))
    if fires:
        x = g.out(tc, "Object")
        away = g.camera() / g.object_scale() * 0.0011 / cell                              # about 1 where a fire is as small as a pixel: there larger ones take over, and farther out there are none, or they blink
        parts = []
        for c, near_ in ((cell, g.step(away, 1.0, 0.4)), (cell * 3.2, g.step(away, 0.4, 1.0) * g.step(away, 5.0, 2.5))):
            _, col, pos = g.voronoi(x, 1.0 / c, rand=0.9, out=("Distance", "Color", "Position"))
            ra, rb, rc = g.xyz(col)
            big = c * (0.22 + 0.30 * rc)
            spot = g.step(g.length(g.vsub(x, pos)), big * 1.25, big * 0.35) * near_
            turn = g.dot(g.norm(g.vadd(g.geo("Normal"), g.vscale(g.vsub(g.vscale(col, 2.0), (1.0, 1.0, 1.0)), 0.6))), g.geo("Incoming"))
            parts.append((spot * g.step(g.sin(turn * 9.0 + ra * PI2), -0.35, 0.55), g.fract(turn * 1.7 + rb)))
        (s0, h0), (s1, h1) = parts
        hue = g.ramp(g.lerp(s1 > s0, h0, h1), [(0.0, "#FF2A4A"), (0.13, "#FF7A1E"), (0.27, "#FFC93A"), (0.38, "#F4FFF0"), (0.48, "#2FF0C0"), (0.62, "#2A8CFF"), (0.78, "#7A3CFF"), (0.90, "#F03CE0"), (1.0, "#FF2A4A")])      # without yellow green
        glow = g.mixsh(0.5, g.shader("ShaderNodeBsdfDiffuse", Color=g.tint(hue, bright)), g.shader("ShaderNodeBsdfTranslucent", Color=g.tint(hue, bright)))
        after = [l.to_socket for l in both.outputs[0].links]
        last = g.mixsh(g.max(s0, s1) * g.max(slope, 0.55) * fires, both.outputs[0], glow)
        for q in after:
            t.links.new(last, q)
    return m
