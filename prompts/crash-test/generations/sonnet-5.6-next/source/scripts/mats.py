"""All materials, built as procedural node trees."""
import math
import bpy
from common import LANE_S, LANE_T, BARRIER_S, BARRIER_T, BAR_HALF_S, BAR_HALF_T

_C = {}


class NT:
    def __init__(self, name):
        m = bpy.data.materials.new(name)
        try:
            m.use_nodes = True
        except Exception:
            pass
        self.m = m
        self.t = m.node_tree
        self.t.nodes.clear()
        self.out = self.n("ShaderNodeOutputMaterial")
        self.b = self.n("ShaderNodeBsdfPrincipled")
        self.l(self.b.outputs[0], self.out.inputs["Surface"])
        self._coord = None

    def n(self, kind, **props):
        nd = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(nd, k, v)
        return nd

    def l(self, a, b):
        self.t.links.new(a, b)

    def set(self, sock, v):
        if hasattr(v, "is_linked"):
            self.l(v, sock)
        else:
            sock.default_value = v

    def P(self, **kw):
        names = dict(color="Base Color", metal="Metallic", rough="Roughness", ior="IOR", spec="Specular IOR Level",
                     trans="Transmission Weight", coat="Coat Weight", coat_rough="Coat Roughness", coat_ior="Coat IOR",
                     coat_tint="Coat Tint", emit="Emission Color", emit_s="Emission Strength", normal="Normal",
                     coat_normal="Coat Normal", alpha="Alpha", aniso="Anisotropic", sheen="Sheen Weight",
                     sss="Subsurface Weight", film="Thin Film Thickness", film_ior="Thin Film IOR")
        for k, v in kw.items():
            if k in ("color", "emit", "coat_tint") and not hasattr(v, "is_linked") and len(v) == 3:
                v = (*v, 1)
            self.set(self.b.inputs[names[k]], v)
        return self

    # coordinates
    def co(self):
        if self._coord is None:
            self._coord = self.n("ShaderNodeTexCoord").outputs["Object"]
        return self._coord

    def attr(self, name):
        a = self.n("ShaderNodeAttribute", attribute_name=name)
        return a

    def sep(self, v):
        s = self.n("ShaderNodeSeparateXYZ")
        self.l(v, s.inputs[0])
        return s.outputs[0], s.outputs[1], s.outputs[2]

    def vec(self, x, y, z):
        c = self.n("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)):
            self.set(c.inputs[i], v)
        return c.outputs[0]

    def scaled(self, v, s):
        m = self.n("ShaderNodeVectorMath", operation="MULTIPLY")
        self.l(v, m.inputs[0])
        m.inputs[1].default_value = s
        return m.outputs[0]

    def noise(self, scale, detail=2.0, rough=0.55, v=None, dist=0.0):
        nd = self.n("ShaderNodeTexNoise")
        self.l(v if v is not None else self.co(), nd.inputs["Vector"])
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Detail"].default_value = detail
        nd.inputs["Roughness"].default_value = rough
        nd.inputs["Distortion"].default_value = dist
        return nd.outputs[0]

    def noise_col(self, scale, detail=1.0, v=None):
        nd = self.n("ShaderNodeTexNoise")
        self.l(v if v is not None else self.co(), nd.inputs["Vector"])
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Detail"].default_value = detail
        return nd.outputs[1]

    def voronoi(self, scale, feature="F1", v=None, output=0, rand=1.0):
        nd = self.n("ShaderNodeTexVoronoi", feature=feature)
        self.l(v if v is not None else self.co(), nd.inputs["Vector"])
        nd.inputs["Scale"].default_value = scale
        nd.inputs["Randomness"].default_value = rand
        return nd.outputs[output]

    def math(self, op, a, b=0.5, c=None, clamp=False):
        nd = self.n("ShaderNodeMath", operation=op, use_clamp=clamp)
        self.set(nd.inputs[0], a)
        self.set(nd.inputs[1], b)
        if c is not None:
            self.set(nd.inputs[2], c)
        return nd.outputs[0]

    def add(self, a, b):
        return self.math("ADD", a, b)

    def sub(self, a, b):
        return self.math("SUBTRACT", a, b)

    def mul(self, a, b):
        return self.math("MULTIPLY", a, b)

    def lt(self, a, b):
        return self.math("LESS_THAN", a, b)

    def gt(self, a, b):
        return self.math("GREATER_THAN", a, b)

    def band(self, v, lo, hi):
        return self.mul(self.gt(v, lo), self.lt(v, hi))

    def near(self, v, c, half):
        return self.lt(self.math("ABSOLUTE", self.sub(v, c)), half)

    def umax(self, *a):
        r = a[0]
        for x in a[1:]:
            r = self.math("MAXIMUM", r, x)
        return r

    def mrange(self, v, a, b, c, d, smooth=False):
        nd = self.n("ShaderNodeMapRange")
        if smooth:
            nd.interpolation_type = "SMOOTHSTEP"
        self.set(nd.inputs[0], v)
        for i, x in enumerate((a, b, c, d)):
            self.set(nd.inputs[1 + i], x)
        return nd.outputs[0]

    def mixc(self, fac, a, b):
        nd = self.n("ShaderNodeMix", data_type="RGBA")
        self.set(nd.inputs[0], fac)
        for sock, v in ((nd.inputs[6], a), (nd.inputs[7], b)):
            if not hasattr(v, "is_linked") and len(v) == 3:
                v = (*v, 1)
            self.set(sock, v)
        return nd.outputs[2]

    def ramp(self, fac, stops, interp="LINEAR"):
        nd = self.n("ShaderNodeValToRGB")
        cr = nd.color_ramp
        cr.interpolation = interp
        while len(cr.elements) > 1:
            cr.elements.remove(cr.elements[-1])
        for i, (p, c) in enumerate(stops):
            e = cr.elements[0] if i == 0 else cr.elements.new(p)
            e.position = p
            e.color = (*c, 1) if len(c) == 3 else c
        self.set(nd.inputs[0], fac)
        return nd.outputs[0]

    def bump(self, h, strength=0.3, dist=0.001, normal=None):
        nd = self.n("ShaderNodeBump")
        nd.inputs["Strength"].default_value = strength
        nd.inputs["Distance"].default_value = dist
        self.set(nd.inputs["Height"], h)
        if normal is not None:
            self.l(normal, nd.inputs["Normal"])
        return nd.outputs[0]


def cached(fn):
    def w(name, *a, **k):
        if name in _C:
            return _C[name]
        m = fn(name, *a, **k)
        _C[name] = m
        return m
    return w


# ---------------------------------------------------------------- families
@cached
def car_paint(name, color, edge, flake=0.35, metal=0.72, rough=0.34):
    t = NT(name)
    lw = t.n("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.35
    col = t.mixc(lw.outputs["Facing"], color, edge)
    # metallic flakes: random tilt of the base-coat normal only; clear coat stays mirror smooth
    vc = t.voronoi(1400.0, output=1)
    sub = t.n("ShaderNodeVectorMath", operation="SUBTRACT")
    t.l(vc, sub.inputs[0])
    sub.inputs[1].default_value = (0.5, 0.5, 0.5)
    sc = t.n("ShaderNodeVectorMath", operation="SCALE")
    t.l(sub.outputs[0], sc.inputs[0])
    sc.inputs["Scale"].default_value = flake
    geo = t.n("ShaderNodeNewGeometry")
    addn = t.n("ShaderNodeVectorMath", operation="ADD")
    t.l(geo.outputs["Normal"], addn.inputs[0])
    t.l(sc.outputs[0], addn.inputs[1])
    nrm = t.n("ShaderNodeVectorMath", operation="NORMALIZE")
    t.l(addn.outputs[0], nrm.inputs[0])
    t.P(color=col, metal=metal, rough=rough, normal=nrm.outputs[0], coat=1.0, coat_rough=0.025, coat_ior=1.52)
    return t.m


@cached
def metal(name, color, rough=0.3, var=0.08, nscale=18.0, bumps=0.0, bscale=300.0, metallic=1.0, aniso=0.0, tint2=None):
    t = NT(name)
    r = t.mrange(t.noise(nscale, 3.0, 0.6), 0.3, 0.75, max(0.02, rough - var), rough + var)
    col = (*color, 1)
    if tint2 is not None:
        col = t.mixc(t.mrange(t.noise(nscale * 0.45, 4.0, 0.65), 0.4, 0.66, 0.0, 1.0), color, tint2)
    t.P(color=col, metal=metallic, rough=r)
    if bumps > 0:
        t.P(normal=t.bump(t.noise(bscale, 2.0, 0.6), bumps, 0.0012))
    if aniso:
        t.P(aniso=aniso)
    return t.m


@cached
def heat_metal(name, base=(0.52, 0.47, 0.40)):
    """Heat-tinted stainless exhaust tube."""
    t = NT(name)
    f = t.add(t.noise(5.0, 2.0, 0.5), t.mul(t.sub(t.noise(23.0, 2.0), 0.5), 0.25))
    col = t.ramp(t.mrange(f, 0.35, 0.75, 0.0, 1.0), [(0.0, base), (0.28, (0.55, 0.36, 0.14)), (0.48, (0.38, 0.14, 0.09)),
                                                     (0.64, (0.14, 0.09, 0.28)), (0.80, (0.10, 0.22, 0.42)), (1.0, (0.36, 0.36, 0.38))])
    t.P(color=col, metal=1.0, rough=t.mrange(t.noise(40.0, 2.0), 0.3, 0.7, 0.2, 0.42))
    return t.m


@cached
def plastic(name, color, rough=0.45, bumps=0.0, bscale=700.0, spec=0.45, coat=0.0):
    t = NT(name)
    t.P(color=color, rough=t.mrange(t.noise(9.0, 3.0), 0.35, 0.7, max(0.03, rough - 0.07), rough + 0.07), spec=spec)
    if bumps > 0:
        t.P(normal=t.bump(t.noise(bscale, 1.0), bumps, 0.0006))
    if coat:
        t.P(coat=coat, coat_rough=0.08)
    return t.m


@cached
def rubber(name, color=(0.014, 0.014, 0.015), rough=0.62):
    t = NT(name)
    t.P(color=t.mixc(t.mrange(t.noise(7.0, 4.0, 0.7), 0.4, 0.65, 0, 1), color, tuple(c * 1.9 for c in color)),
        rough=t.mrange(t.noise(22.0, 3.0), 0.35, 0.7, rough - 0.08, rough + 0.1), spec=0.35,
        normal=t.bump(t.noise(420.0, 2.0), 0.18, 0.0006))
    return t.m


@cached
def glass(name, tint=(0.82, 0.9, 0.88), rough=0.0, ior=1.45):
    t = NT(name)
    t.P(color=tint, rough=rough, ior=ior, trans=1.0)
    lp = t.n("ShaderNodeLightPath")
    tr = t.n("ShaderNodeBsdfTransparent")
    tr.inputs[0].default_value = (*[0.55 + 0.45 * c for c in tint], 1)
    mix = t.n("ShaderNodeMixShader")
    t.l(lp.outputs["Is Shadow Ray"], mix.inputs[0])
    t.l(t.b.outputs[0], mix.inputs[1])
    t.l(tr.outputs[0], mix.inputs[2])
    t.l(mix.outputs[0], t.out.inputs["Surface"])
    return t.m


@cached
def thin_glass(name, tint=(0.62, 0.74, 0.72), refl=1.0):
    """Window glazing: transparent with fresnel reflections, no refraction offset (cheap and clean)."""
    t = NT(name)
    t.t.nodes.remove(t.b)
    tr = t.n("ShaderNodeBsdfTransparent")
    tr.inputs[0].default_value = (*tint, 1)
    gl = t.n("ShaderNodeBsdfGlossy")
    gl.inputs["Color"].default_value = (refl, refl, refl, 1)
    gl.inputs["Roughness"].default_value = 0.012
    fr = t.n("ShaderNodeFresnel")
    fr.inputs["IOR"].default_value = 1.55
    lp = t.n("ShaderNodeLightPath")
    fac = t.math("MULTIPLY", t.mrange(fr.outputs[0], 0.0, 1.0, 0.035, 1.0), t.sub(1.0, lp.outputs["Is Shadow Ray"]))
    mix = t.n("ShaderNodeMixShader")
    t.l(fac, mix.inputs[0])
    t.l(tr.outputs[0], mix.inputs[1])
    t.l(gl.outputs[0], mix.inputs[2])
    t.l(mix.outputs[0], t.out.inputs["Surface"])
    return t.m


@cached
def milky(name, color):
    """Frosted moulded plastic, only slightly see-through."""
    t = NT(name)
    t.P(color=color, rough=0.42, trans=0.28, ior=1.35, spec=0.4)
    return t.m


@cached
def emit(name, color, strength):
    t = NT(name)
    t.P(color=(0.02, 0.02, 0.02), emit=color, emit_s=strength, rough=0.4)
    return t.m


@cached
def leather(name, color=(0.018, 0.016, 0.015), rough=0.48):
    t = NT(name)
    h = t.voronoi(230.0, "DISTANCE_TO_EDGE")
    t.P(color=color, rough=t.mrange(t.noise(12.0, 2.0), 0.3, 0.7, rough - 0.08, rough + 0.08), spec=0.4,
        normal=t.bump(t.mrange(h, 0.0, 0.12, 0.0, 1.0), 0.25, 0.0008))
    return t.m


@cached
def liquid(name, color, rough=0.03, trans=0.85, emit_s=0.0):
    t = NT(name)
    t.P(color=color, rough=rough, trans=trans, ior=1.36)
    if emit_s:
        t.P(emit=color, emit_s=emit_s)
    return t.m


# ---------------------------------------------------------------- scene materials
def _floor_marks(t, X, Y):
    """Return (yellow_mask, black_mask, white_mask) for lane markings in world coords."""
    yellow, black, white = [], [], []
    # outer lane edges: solid yellow
    for y in (LANE_S + 2.05, LANE_T - 2.05):
        yellow.append(t.near(Y, y, 0.075))
    # centre divider: yellow dashes (make speed readable)
    dash = t.lt(t.math("FRACT", t.mul(X, 1 / 2.4)), 0.55)
    yellow.append(t.mul(t.near(Y, 0.0, 0.07), dash))
    # thin white guide lines each side of the divider
    for y in (0.32, -0.32):
        white.append(t.near(Y, y, 0.022))
    # hazard ladder along both outer edges: alternating blocks
    blk = t.math("MODULO", t.math("FLOOR", t.mul(X, 1 / 0.8)), 2.0)
    for y in (LANE_S + 2.45, LANE_T - 2.45):
        band = t.mul(t.near(Y, y, 0.2), t.band(X, -14.0, 130.0))
        yellow.append(t.mul(band, t.lt(blk, 0.5)))
        black.append(t.mul(band, t.gt(blk, 0.5)))
    # start line: yellow/black chequer
    cx = t.math("FLOOR", t.mul(X, 1 / 0.22))
    cy = t.math("FLOOR", t.mul(Y, 1 / 0.22))
    chk = t.math("MODULO", t.math("ABSOLUTE", t.add(cx, cy)), 2.0)
    sl = t.mul(t.band(X, 0.12, 0.56), t.lt(t.math("ABSOLUTE", Y), 4.2))
    yellow.append(t.mul(sl, t.lt(chk, 0.5)))
    black.append(t.mul(sl, t.gt(chk, 0.5)))
    # metre ticks across each lane every 5 m
    tick = t.lt(t.math("FRACT", t.mul(t.add(X, 0.04), 1 / 5.0)), 0.016)
    for ly in (LANE_S, LANE_T):
        edge = t.gt(t.math("ABSOLUTE", t.sub(Y, ly)), 1.35)
        white.append(t.mul(tick, t.mul(edge, t.mul(t.near(Y, ly, 1.85), t.band(X, 4.0, 96.0)))))
    # warning chevrons on the approach; the impact zone itself is a plain dark pad with a yellow border
    for ly, bx in ((LANE_S, BARRIER_S), (LANE_T, BARRIER_T)):
        zone = t.mul(t.band(X, bx - 11.0, bx - 7.0), t.near(Y, ly, 1.8))
        s = t.math("FRACT", t.mul(t.add(X, t.math("ABSOLUTE", t.sub(Y, ly))), 1 / 0.9))
        frame = t.gt(t.math("ABSOLUTE", t.sub(Y, ly)), 1.68)
        chev = t.lt(s, 0.5)
        yellow.append(t.mul(zone, t.umax(frame, chev)))
        black.append(t.mul(zone, t.mul(t.sub(1.0, chev), t.sub(1.0, frame))))
        pad = t.band(X, bx - 6.8, bx + 0.2)
        yellow.append(t.mul(pad, t.near(Y, ly - 1.76, 0.05)))
        yellow.append(t.mul(pad, t.near(Y, ly + 1.76, 0.05)))
        yellow.append(t.mul(t.near(X, bx - 6.8, 0.06), t.near(Y, ly, 1.8)))
    # ladder of short cross ticks hugging each lane: they smear into speed lines from a moving camera
    rung = t.lt(t.math("FRACT", t.mul(X, 1 / 1.15)), 0.075)
    for ly, bx in ((LANE_S, BARRIER_S), (LANE_T, BARRIER_T)):
        for off in (-1.52, 1.52):
            white.append(t.mul(rung, t.mul(t.near(Y, ly + off, 0.17), t.band(X, 3.0, bx - 11.5))))
    return t.umax(*yellow), t.umax(*black), t.umax(*white)


@cached
def floor(name):
    t = NT(name)
    co = t.co()
    X, Y, Z = t.sep(co)
    big = t.noise(0.22, 5.0, 0.62)
    mid = t.noise(1.7, 6.0, 0.68, dist=0.6)
    fine = t.noise(34.0, 3.0, 0.7)
    base = t.mixc(t.mrange(big, 0.36, 0.66, 0.0, 1.0), (0.068, 0.070, 0.072), (0.150, 0.148, 0.142))
    base = t.mixc(t.mrange(mid, 0.44, 0.72, 0.0, 0.75), base, (0.062, 0.062, 0.063))
    speck = t.lt(t.voronoi(95.0), 0.17)
    base = t.mixc(t.mul(speck, 0.6), base, (0.27, 0.26, 0.24))
    # slab joints
    joint = t.umax(t.lt(t.math("ABSOLUTE", t.sub(t.math("FRACT", t.mul(t.add(X, 1.3), 1 / 6.0)), 0.5)), 0.0009),
                   t.near(Y, 5.9, 0.006), t.near(Y, -5.9, 0.006))
    base = t.mixc(joint, base, (0.012, 0.012, 0.012))
    # matte dark pads under both impact points: debris reads cleanly against them
    pads = t.umax(*[t.mul(t.band(X, bx_ - 6.8, bx_ + 0.2), t.near(Y, ly_, 1.76)) for ly_, bx_ in ((LANE_S, BARRIER_S), (LANE_T, BARRIER_T))])
    base = t.mixc(t.mul(pads, 0.72), base, (0.026, 0.027, 0.029))
    # markings with wear
    yel, blk, wht = _floor_marks(t, X, Y)
    wear = t.mrange(t.noise(6.5, 8.0, 0.78), 0.56, 0.68, 1.0, 0.15)
    base = t.mixc(t.mul(blk, wear), base, (0.011, 0.011, 0.011))
    base = t.mixc(t.mul(yel, wear), base, (0.78, 0.47, 0.012))
    base = t.mixc(t.mul(wht, wear), base, (0.62, 0.62, 0.60))
    # old tyre rubber: launch marks and general traffic
    streak = t.noise(2.2, 5.0, 0.7, v=t.scaled(co, (0.25, 14.0, 1.0)))
    marks = []
    for ly, half in ((LANE_S, 0.80), (LANE_T, 0.98)):
        for s in (-1, 1):
            m = t.mul(t.near(Y, ly + s * half, 0.15), t.mrange(X, -4.0, 20.0, 1.0, 0.0, True))
            marks.append(t.mul(m, t.gt(X, -5.0)))
    rub = t.mul(t.umax(*marks), t.mrange(streak, 0.42, 0.62, 0.0, 0.92))
    haze = t.mul(t.mrange(t.noise(0.9, 6.0, 0.7, v=t.scaled(co, (0.12, 1.0, 1.0))), 0.55, 0.75, 0.0, 0.5), t.lt(t.math("ABSOLUTE", Y), 3.8))
    base = t.mixc(t.umax(rub, haze), base, (0.014, 0.0135, 0.013))
    # polished: broad glossy variation, scuffs
    rough = t.mrange(t.noise(0.55, 7.0, 0.72, dist=1.2), 0.34, 0.7, 0.085, 0.34)
    rough = t.add(rough, t.mul(t.umax(yel, blk, wht), 0.07))
    rough = t.add(rough, t.mul(joint, 0.4))
    h = t.add(t.mul(fine, 0.25), t.mul(mid, 0.5))
    h = t.sub(h, t.mul(joint, 3.0))
    t.P(color=base, rough=rough, spec=0.55, normal=t.bump(h, 0.12, 0.0022))
    return t.m


@cached
def barrier_concrete(name, bx, ly, half):
    """Cast barrier concrete; painted targets are evaluated from the 'rest' attribute so they stay on flying chunks."""
    t = NT(name)
    rest = t.attr("rest").outputs["Vector"]
    X, Y, Z = t.sep(rest)
    front = t.attr("front").outputs["Fac"]
    big = t.noise(0.9, 6.0, 0.66, v=rest)
    mid = t.noise(6.0, 6.0, 0.72, v=rest)
    col = t.mixc(t.mrange(big, 0.36, 0.66, 0, 1), (0.235, 0.225, 0.208), (0.40, 0.385, 0.355))
    col = t.mixc(t.mrange(mid, 0.48, 0.72, 0, 0.7), col, (0.155, 0.148, 0.137))
    streak = t.noise(3.0, 4.0, 0.7, v=t.scaled(rest, (1.0, 5.0, 0.35)))
    col = t.mixc(t.mrange(streak, 0.52, 0.72, 0, 0.55), col, (0.12, 0.11, 0.095))
    pores = t.voronoi(55.0, v=rest)
    poremask = t.mul(t.lt(pores, 0.17), t.gt(t.noise(7.0, 2.0, v=rest), 0.5))
    col = t.mixc(poremask, col, (0.07, 0.068, 0.064))
    # painted decals on the impact face
    yy = t.sub(Y, ly)
    paint_y = []
    paint_k = []
    paint_w = []
    # chequer band along the top
    cy = t.math("FLOOR", t.mul(t.add(yy, 10.0), 1 / 0.155))
    cz = t.math("FLOOR", t.mul(t.sub(Z, 1.40), 1 / 0.155))
    chk = t.math("MODULO", t.math("ABSOLUTE", t.add(cy, cz)), 2.0)
    band = t.mul(t.band(Z, 1.40, 1.71), t.lt(t.math("ABSOLUTE", yy), half - 0.06))
    paint_w.append(t.mul(band, t.lt(chk, 0.5)))
    paint_k.append(t.mul(band, t.gt(chk, 0.5)))
    # hazard stripes at the foot
    hz = t.mul(t.band(Z, 0.02, 0.2), t.lt(t.math("ABSOLUTE", yy), half - 0.02))
    hs = t.lt(t.math("FRACT", t.mul(t.add(yy, Z), 1 / 0.3)), 0.5)
    paint_y.append(t.mul(hz, hs))
    paint_k.append(t.mul(hz, t.sub(1.0, hs)))
    # quadrant crash targets
    o1, o2 = half - 0.43, (half - 0.43) * 0.50
    for oy, oz, R in ((-o1, 0.92, 0.255), (o1, 0.92, 0.255), (0.0, 1.14, 0.19), (-o2, 0.50, 0.135), (o2, 0.50, 0.135)):
        dy = t.sub(yy, oy)
        dz = t.sub(Z, oz)
        r = t.math("SQRT", t.add(t.mul(dy, dy), t.mul(dz, dz)))
        inside = t.lt(r, R)
        quad = t.math("ABSOLUTE", t.sub(t.gt(dy, 0.0), t.gt(dz, 0.0)))
        paint_y.append(t.mul(inside, quad))
        paint_k.append(t.mul(inside, t.sub(1.0, quad)))
        paint_k.append(t.band(r, R + 0.022, R + 0.045))
        paint_w.append(t.band(r, R, R + 0.022))
    wear = t.mul(t.mrange(t.noise(11.0, 7.0, 0.8, v=rest), 0.58, 0.68, 1.0, 0.2), front)
    col = t.mixc(t.mul(t.umax(*paint_w), wear), col, (0.72, 0.72, 0.68))
    col = t.mixc(t.mul(t.umax(*paint_y), wear), col, (0.82, 0.50, 0.010))
    col = t.mixc(t.mul(t.umax(*paint_k), wear), col, (0.012, 0.012, 0.012))
    # cracks radiating from the impact, revealed by a keyframed radius
    val = t.n("ShaderNodeValue")
    val.name = "crack_radius"
    val.outputs[0].default_value = 0.0
    ydev = t.sub(Y, ly)
    zdev = t.sub(Z, 0.85)
    rr = t.math("SQRT", t.add(t.mul(ydev, ydev), t.mul(zdev, zdev)))
    warp = t.n("ShaderNodeVectorMath", operation="ADD")
    t.l(rest, warp.inputs[0])
    wsc = t.n("ShaderNodeVectorMath", operation="SCALE")
    t.l(t.noise_col(5.0, 3.0, v=rest), wsc.inputs[0])
    wsc.inputs["Scale"].default_value = 0.22
    t.l(wsc.outputs[0], warp.inputs[1])
    wob = t.sub(t.noise(2.6, 4.0, 0.62, v=rest), 0.5)
    wob2 = t.sub(t.noise(9.0, 3.0, 0.6, v=rest), 0.5)
    theta = t.math("ARCTAN2", zdev, ydev)
    reach = t.math("MAXIMUM", val.outputs[0], 0.01)
    layers = []
    for n_arms, phase, w0, lo, hi, twist in ((7.0, 0.13, 0.013, 0.05, 1.0, 1.7), (13.0, 0.57, 0.0065, 0.28, 0.78, 2.6), (23.0, 0.31, 0.0038, 0.12, 0.50, 3.4)):
        ang = t.add(t.mul(theta, n_arms / 6.2831853), t.add(t.mul(wob, twist), t.add(t.mul(wob2, 0.45), phase)))
        off = t.math("ABSOLUTE", t.sub(t.math("FRACT", ang), 0.5))
        arc = t.mul(off, t.mul(rr, 6.2831853 / n_arms))             # distance to the nearest arm, in metres
        width = t.mul(w0, t.math("MAXIMUM", t.sub(1.0, t.math("DIVIDE", rr, t.mul(reach, hi))), 0.0))
        layers.append(t.mul(t.lt(arc, width), t.gt(rr, t.mul(reach, lo))))
    core = t.mul(t.lt(t.voronoi(7.5, "DISTANCE_TO_EDGE", v=warp.outputs[0]), 0.024), t.lt(rr, t.mul(val.outputs[0], 0.22)))
    # one ring of spalling around the strike
    ring_r = t.math("ABSOLUTE", t.sub(t.add(rr, t.mul(wob, 0.22)), t.mul(reach, 0.34)))
    ringc = t.mul(t.lt(ring_r, 0.0045), t.gt(t.noise(3.3, 2.0, v=rest), 0.47))
    crack = t.umax(core, ringc, *layers)
    crack = t.mul(crack, t.lt(rr, val.outputs[0]))
    col = t.mixc(crack, col, (0.018, 0.016, 0.014))
    h = t.add(t.mul(mid, 0.6), t.mul(t.mrange(pores, 0.0, 0.22, -1.0, 0.0), poremask))
    h = t.sub(h, t.mul(crack, 2.5))
    t.P(color=col, rough=t.mrange(big, 0.3, 0.7, 0.68, 0.86), spec=0.35, normal=t.bump(h, 0.55, 0.006))
    return t.m


@cached
def concrete_broken(name):
    """Fresh fracture surface: grey matrix with pebbles of aggregate."""
    t = NT(name)
    rest = t.attr("rest").outputs["Vector"]
    stones = t.voronoi(24.0, v=rest, output=1)
    sx, sy, sz = t.sep(stones)
    edge = t.voronoi(24.0, "DISTANCE_TO_EDGE", v=rest)
    stone_col = t.ramp(sx, [(0.0, (0.10, 0.085, 0.07)), (0.35, (0.24, 0.21, 0.17)), (0.7, (0.36, 0.33, 0.29)), (1.0, (0.16, 0.155, 0.15))])
    matrix = t.mixc(t.noise(30.0, 4.0, 0.7, v=rest), (0.27, 0.25, 0.22), (0.46, 0.43, 0.38))
    is_stone = t.mul(t.gt(edge, 0.09), t.gt(sy, 0.35))
    col = t.mixc(is_stone, matrix, stone_col)
    h = t.add(t.mul(t.mrange(edge, 0.05, 0.22, 0.0, 1.0), t.mul(is_stone, 1.0)), t.mul(t.noise(38.0, 5.0, 0.75, v=rest), 1.1))
    t.P(color=col, rough=0.9, spec=0.25, normal=t.bump(h, 0.85, 0.009))
    return t.m


@cached
def wall_panel(name, color=(0.045, 0.05, 0.056)):
    t = NT(name)
    co = t.co()
    X, Y, Z = t.sep(co)
    n = t.noise(0.35, 5.0, 0.65)
    col = t.mixc(t.mrange(n, 0.35, 0.68, 0, 1), color, tuple(c * 1.55 for c in color))
    t.P(color=col, rough=t.mrange(t.noise(2.0, 4.0), 0.35, 0.65, 0.42, 0.65), metal=0.35)
    return t.m


# ---------------------------------------------------------------- palette
def M(key):
    if key in _C:
        return _C[key]
    have = bpy.data.materials.get(key)
    if have is not None:                # reuse what the saved scene already contains
        _C[key] = have
        return have
    f = {
        # vehicle paint
        "paint_sedan": lambda k: car_paint(k, (0.36, 0.004, 0.010), (0.055, 0.0005, 0.004), 0.11, 0.74, 0.28),
        "paint_truck": lambda k: car_paint(k, (0.016, 0.085, 0.245), (0.003, 0.012, 0.052), 0.12, 0.74, 0.28),
        "primer": lambda k: plastic(k, (0.030, 0.031, 0.033), 0.55, 0.05),
        "chrome": lambda k: metal(k, (0.80, 0.81, 0.83), 0.07, 0.035),
        "satin_chrome": lambda k: metal(k, (0.62, 0.63, 0.65), 0.22, 0.06),
        "alu_machined": lambda k: metal(k, (0.66, 0.66, 0.66), 0.27, 0.09, 55.0, 0.04, 500.0),
        "alu_cast": lambda k: metal(k, (0.43, 0.43, 0.425), 0.46, 0.10, 14.0, 0.34, 190.0, 1.0, 0.0, (0.30, 0.295, 0.285)),
        "alu_dark": lambda k: metal(k, (0.19, 0.19, 0.19), 0.50, 0.10, 16.0, 0.28, 210.0),
        "mag_black": lambda k: metal(k, (0.030, 0.030, 0.033), 0.34, 0.07, 22.0, 0.05, 300.0, 0.8),
        "cast_iron": lambda k: metal(k, (0.085, 0.080, 0.076), 0.56, 0.10, 11.0, 0.42, 170.0, 0.85, 0.0, (0.052, 0.045, 0.040)),
        "iron_rust": lambda k: metal(k, (0.105, 0.052, 0.030), 0.72, 0.12, 20.0, 0.45, 150.0, 0.65, 0.0, (0.24, 0.105, 0.040)),
        "steel": lambda k: metal(k, (0.36, 0.36, 0.37), 0.28, 0.12, 30.0),
        "steel_dark": lambda k: metal(k, (0.12, 0.12, 0.125), 0.40, 0.12, 24.0, 0.06, 380.0),
        "steel_oily": lambda k: metal(k, (0.17, 0.145, 0.11), 0.19, 0.12, 17.0, 0.0, 300.0, 1.0, 0.0, (0.31, 0.30, 0.29)),
        "zinc": lambda k: metal(k, (0.46, 0.47, 0.44), 0.36, 0.12, 38.0),
        "gold_zinc": lambda k: metal(k, (0.55, 0.40, 0.14), 0.30, 0.1, 40.0),
        "copper": lambda k: metal(k, (0.76, 0.35, 0.18), 0.27, 0.1, 40.0),
        "brass": lambda k: metal(k, (0.70, 0.52, 0.22), 0.28, 0.08, 40.0),
        "rotor": lambda k: metal(k, (0.28, 0.275, 0.265), 0.30, 0.15, 12.0, 0.04, 260.0, 1.0, 0.0, (0.17, 0.145, 0.125)),
        "header": lambda k: heat_metal(k),
        "frame_black": lambda k: plastic(k, (0.024, 0.025, 0.027), 0.40, 0.06, 500.0, 0.5, 0.2),
        "block_paint": lambda k: metal(k, (0.060, 0.064, 0.070), 0.46, 0.08, 18.0, 0.38, 200.0, 0.75),
        "diesel_red": lambda k: metal(k, (0.19, 0.020, 0.012), 0.40, 0.08, 18.0, 0.30, 200.0, 0.35),
        "cover_red": lambda k: metal(k, (0.30, 0.008, 0.006), 0.36, 0.07, 18.0, 0.32, 260.0, 0.45),
        "plenum_black": lambda k: plastic(k, (0.026, 0.027, 0.030), 0.32, 0.14, 650.0),
        "plastic_black": lambda k: plastic(k, (0.022, 0.022, 0.024), 0.42, 0.10, 800.0),
        "plastic_gloss": lambda k: plastic(k, (0.008, 0.008, 0.009), 0.09, 0.0, 800.0, 0.5, 0.5),
        "plastic_grey": lambda k: plastic(k, (0.085, 0.088, 0.092), 0.50, 0.10),
        "plastic_blue": lambda k: plastic(k, (0.012, 0.075, 0.38), 0.30),
        "plastic_yellow": lambda k: plastic(k, (0.75, 0.46, 0.012), 0.32),
        "plastic_red": lambda k: plastic(k, (0.42, 0.012, 0.008), 0.30),
        "plastic_white": lambda k: plastic(k, (0.62, 0.62, 0.59), 0.34),
        "ceramic": lambda k: plastic(k, (0.78, 0.76, 0.70), 0.18),
        "reservoir": lambda k: milky(k, (0.44, 0.45, 0.41)),
        "paper_filter": lambda k: plastic(k, (0.66, 0.50, 0.22), 0.80, 0.2, 400.0),
        "battery": lambda k: plastic(k, (0.022, 0.023, 0.026), 0.36, 0.05),
        "label": lambda k: plastic(k, (0.60, 0.60, 0.56), 0.45),
        "rubber": lambda k: rubber(k),
        "hose": lambda k: rubber(k, (0.017, 0.017, 0.018), 0.48),
        "belt": lambda k: rubber(k, (0.012, 0.012, 0.012), 0.56),
        "silicone_blue": lambda k: plastic(k, (0.010, 0.060, 0.30), 0.40, 0.2, 520.0),
        "wire_red": lambda k: plastic(k, (0.34, 0.010, 0.006), 0.36),
        "wire_orange": lambda k: plastic(k, (0.65, 0.17, 0.008), 0.36),
        "tire": lambda k: rubber(k, (0.0125, 0.0125, 0.013), 0.66),
        "caliper": lambda k: metal(k, (0.62, 0.34, 0.012), 0.26, 0.05, 30.0, 0.05, 300.0, 0.35),
        "caliper_dark": lambda k: metal(k, (0.10, 0.10, 0.11), 0.34, 0.06, 30.0, 0.1, 300.0, 0.8),
        "rim_sedan": lambda k: metal(k, (0.20, 0.205, 0.215), 0.25, 0.05, 30.0),
        "rim_face": lambda k: metal(k, (0.72, 0.73, 0.75), 0.17, 0.04, 55.0),
        "rim_truck": lambda k: metal(k, (0.66, 0.67, 0.69), 0.20, 0.07, 30.0),
        "glass_win": lambda k: thin_glass(k, (0.66, 0.76, 0.74)),
        "glass_side": lambda k: thin_glass(k, (0.47, 0.56, 0.56)),
        "glass_shard": lambda k: glass(k, (0.80, 0.95, 0.90), 0.02, 1.5),
        "glass_held": lambda k: glass(k, (0.70, 0.80, 0.78), 0.085, 1.5),
        "glass_crack": lambda k: plastic(k, (0.62, 0.68, 0.70), 0.35, 0.0),
        "glass_clear": lambda k: thin_glass(k, (0.93, 0.95, 0.95)),
        "glass_lamp": lambda k: glass(k, (0.97, 0.98, 1.0), 0.015, 1.45),
        "lens_red": lambda k: glass(k, (0.55, 0.004, 0.004), 0.07, 1.45),
        "lens_amber": lambda k: glass(k, (0.85, 0.35, 0.01), 0.07, 1.45),
        "lamp_white": lambda k: emit(k, (1.0, 0.95, 0.88), 13.0),
        "lamp_proj": lambda k: emit(k, (0.92, 0.95, 1.0), 26.0),
        "lamp_red": lambda k: emit(k, (1.0, 0.02, 0.01), 2.6),
        "lamp_amber": lambda k: emit(k, (1.0, 0.38, 0.02), 5.0),
        "screen": lambda k: emit(k, (0.07, 0.30, 0.55), 1.4),
        "mirror": lambda k: metal(k, (0.85, 0.87, 0.9), 0.015, 0.005),
        "mesh_black": lambda k: plastic(k, (0.006, 0.006, 0.007), 0.38),
        "leather": lambda k: leather(k),
        "leather_tan": lambda k: leather(k, (0.20, 0.095, 0.040), 0.52),
        "dash": lambda k: leather(k, (0.012, 0.012, 0.013), 0.55),
        "carpet": lambda k: plastic(k, (0.010, 0.010, 0.011), 0.92, 0.5, 260.0, 0.15),
        "fins": lambda k: metal(k, (0.50, 0.51, 0.52), 0.42, 0.10, 40.0),
        "fins_black": lambda k: metal(k, (0.085, 0.087, 0.092), 0.46, 0.10, 40.0),
        "gasket": lambda k: plastic(k, (0.11, 0.062, 0.035), 0.7, 0.1),
        "coolant": lambda k: liquid(k, (0.30, 0.66, 0.24), 0.02, 0.95),
        "coolant_res": lambda k: liquid(k, (0.10, 0.19, 0.085), 0.30, 0.15),
        "oil": lambda k: liquid(k, (0.045, 0.019, 0.004), 0.06, 0.25),
        "wall": lambda k: wall_panel(k),
        "wall_light": lambda k: wall_panel(k, (0.12, 0.125, 0.13)),
        "truss": lambda k: metal(k, (0.052, 0.056, 0.062), 0.45, 0.1, 3.0, 0.0, 200.0, 0.7),
        "safety_yellow": lambda k: plastic(k, (0.80, 0.46, 0.006), 0.36, 0.04),
        "safety_black": lambda k: plastic(k, (0.010, 0.010, 0.010), 0.38, 0.04),
        "equip_grey": lambda k: plastic(k, (0.10, 0.11, 0.12), 0.40, 0.05),
        "paint_floor_white": lambda k: plastic(k, (0.70, 0.70, 0.67), 0.30),
        "ceil_lamp": lambda k: emit(k, (0.96, 0.98, 1.0), 6.0),
        "soft_lamp": lambda k: emit(k, (1.0, 0.97, 0.93), 4.0),
        "window_warm": lambda k: emit(k, (1.0, 0.72, 0.42), 0.9),
        "spark": lambda k: emit(k, (1.0, 0.46, 0.08), 60.0),
        "spark_hot": lambda k: emit(k, (1.0, 0.80, 0.45), 110.0),
        "floor": lambda k: floor(k),
        "barrier_s": lambda k: barrier_concrete(k, BARRIER_S, LANE_S, BAR_HALF_S),
        "barrier_t": lambda k: barrier_concrete(k, BARRIER_T, LANE_T, BAR_HALF_T),
        "concrete_broken": lambda k: concrete_broken(k),
        "grit": lambda k: plastic(k, (0.165, 0.150, 0.128), 0.88, 0.4, 90.0, 0.2),
    }
    if key not in f:
        raise KeyError("unknown material " + key)
    m = f[key](key)
    _C[key] = m
    return m
