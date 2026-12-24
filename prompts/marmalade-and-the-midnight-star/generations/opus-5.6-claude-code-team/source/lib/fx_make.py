"""07. The effects toolbox used by shots/SH###/fx.py. Everything is a pure function of the frame number: seeded, no simulation, no cache, any frame renders alone.

    from lib.fx_make import Fx
    def apply(shot, scene, objs):
        fx = Fx(shot, scene, objs)
        fx.states()                 star, wave, dark, glow, street lamps, lantern flame and door for this shot (contract section 6)
        fx.snow()                   falling snow in depths, wrapped round scene.camera
        fx.chimneys(); fx.train_steam(); fx.steps(); fx.breaths()
        fx.particles("sparks", P, V, born, life, size, fx.dust(), drag=2, accel=(0, 0, -3))
"""
import json
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

from core import anim, cues
from core import meshkit as mk
from core import world as W
from lib import fx_lib as L
from lib import fx_sizes as Z
from lib import fx_snow as S
from lib import mat_lib
from lib.fx_nodes import Graph, Shade as _Sh, X, attach

ROOT = Path(__file__).resolve().parent.parent
A = lambda v: np.array(v, float)
FPS = 24.0
FIRST, LAST = -400, 3400
CANDY = ("#FF2F6E", "#FFB400", "#12C9B0", "#4FA8FF", "#8E4DFF", "#FF6B4A", "#7BE8B4", "#FFF4E4")       # raspberry, gold yellow, teal, powder blue, plum, coral, mint, cream (contract section 7)
BULBS = ("#FF4A7D", "#FFB040", "#2FE0C0", "#4C9BFF", "#9A5CFF")                       # what coloured strings throw on a flake
FLAKE_GLOW = 0.12                                                                   # the hero flake's own light while it lies on white fur (SH010 from f446, SH020)


# ================================================================== weather: one film-long clock for snow, smoke and breath
def _weather():
    """Arrays over the whole film: metres fallen, metres drifted east and north, turbulence, gold."""
    f = np.arange(FIRST, LAST + 1, dtype=float)
    P = lambda pts: np.interp(f, [p[0] for p in pts], [p[1] for p in pts])
    k = np.ones(9) / 9
    soft = lambda a: np.convolve(np.pad(a, 4, mode="edge"), k, "valid")
    hold = soft(P([(1180, 0), (1240, 1), (1824, 1), (1829, 0)]))                       # the world holds its breath
    v = 0.85 - 0.52 * hold + P([(1826, 0), (1834, -2.3), (1868, -1.7), (1925, -0.35), (1990, 0.0)])          # up for a moment when the star comes back
    n = lambda s, seed: np.array([L._noise(x, seed, s) for x in f])
    gx = (0.55 * n(150, 1) + 0.30 * n(61, 2) + 0.22) * (1 - 0.88 * hold)
    gy = (0.40 * n(170, 3) + 0.26 * n(53, 4)) * (1 - 0.88 * hold)
    turb = 1 - 0.75 * hold + P([(1825, 0), (1835, 1.6), (1960, 0.4), (2100, 0)])
    gold = P([(1826, 0), (1850, 1.0), (2016, 0.75), (2208, 0.45), (2700, 0.30), (3216, 0.25)])
    return dict(f=f, fall=np.cumsum(v) / FPS, x=np.cumsum(gx) / FPS, y=np.cumsum(gy) / FPS, turb=turb, gold=gold)


_W = {}


def weather(key, f):
    if not _W:
        _W.update(_weather())
    return np.interp(f, _W["f"], _W[key])


# ================================================================== materials
def _new(name):
    m = bpy.data.materials.get(name)
    if m:
        return m, None
    m = bpy.data.materials.new(name)
    m["film_key"] = f"07:{name}"
    m.node_tree.nodes.clear()
    return m, _Sh(m.node_tree)


def pick(s, x, colors):
    """One of the colours, chosen by a number 0..1, without shades in between."""
    n = s.new("ValToRGB")
    e = n.color_ramp
    e.interpolation = "CONSTANT"
    while len(e.elements) > 1:
        e.elements.remove(e.elements[-1])
    e.elements[0].position, e.elements[0].color = 0.0, mk.srgb(colors[0])
    for i, c in enumerate(colors[1:], 1):
        e.elements.new(i / len(colors)).color = mk.srgb(c)
    s.put(n.inputs[0], x)
    return n.outputs[0]


def own(s, name):
    """A number stored on a point: the same name works for round grains (geometry) and for pieces that hang on points (instancer); the other of the two reads 0."""
    return s.math("MAXIMUM", s.attr(name), s.attr(name, "INSTANCER"))


def dust(name="FX_dust", hot="#FFE4A8", color="#FFC24E", cool="#FFA02E", strength=60.0):
    """Glowing grains. Point attributes: fade 0..1 (brightness), ember 1..0 (hot, colour, cool). Never call an attribute heat, flame, density, temperature or velocity: Cycles keeps these names
    for smoke and reads 0 on points; until 22 Dec every spark of the film was therefore as orange and as dim as on its last frame."""
    m, s = _new(name)
    if s:
        h = s.attr("ember")
        c = s.mixc(s.ramp(h, 0.45, 0.95), s.mixc(s.ramp(h, 0.0, 0.45), cool, color), hot)
        s.out(s.node("Emission", Color=c, Strength=s.math("MULTIPLY", s.math("MULTIPLY", s.attr("fade"), s.ramp(h, 0.0, 0.8, 0.24, 0.70)), strength)))
        m.cycles.emission_sampling = "NONE"                       # thousands of tiny emitters: LGT_FX_ lights do the lighting
        m.diffuse_color = mk.srgb(color)
    return m


def snowflake(name="FX_snow", glow=0.035):
    """A flake lit by whatever is around it. Numbers on its point: gold 0..1 turns it into falling light; candy 0..1 lays the light of a coloured bulb on it (hue says which);
    flash 0..1: it lies just right and throws the light back."""
    m, s = _new(name)
    if s:
        g, k = own(s, "gold"), own(s, "candy")
        bulb = s.mixc(0.30, pick(s, own(s, "hue"), BULBS), "#FFFFFF")                 # snow in coloured light, not a coloured dot
        col = s.mixc(s.math("MULTIPLY", k, 0.55), s.mixc(g, "#EAF1FF", "#FFE6B8"), bulb)
        a = s.mixs(0.5, s.node("BsdfDiffuse", Color=col), s.node("BsdfTranslucent", Color=col))
        e = s.node("Emission", Color=s.mixc(s.math("MULTIPLY", k, 0.9), s.mixc(g, "#A9C2FF", "#FFCF80"), bulb),
                   Strength=s.math("ADD", s.math("ADD", s.math("MULTIPLY", g, 1.1), s.math("MULTIPLY", k, 0.55)), glow))
        f = s.node("Emission", Color=s.mixc(0.35, "#FFFFFF", bulb), Strength=s.math("MULTIPLY", own(s, "flash"), 9.0))
        n, n2 = s.new("AddShader"), s.new("AddShader")
        s.K.new(a, n.inputs[0])
        s.K.new(e, n.inputs[1])
        s.K.new(n.outputs[0], n2.inputs[0])
        s.K.new(f, n2.inputs[1])
        s.out(n2.outputs[0])
        m.cycles.emission_sampling = "NONE"
        m.diffuse_color = mk.srgb("#EAF1FF")
    return m


def puff(name="FX_puff", color="#E9EDF6", opacity=0.55, glow=0.02, warm=0.0, lumps=1.7, torn=1.25, crease=0.30, soft=False, near=(0.25, 1.30), shade=None, under=None, sky=None):
    """Balls of steam, smoke, breath and thrown-up powder that look like billows: every ball carries smaller balls (cells whose own round shape is used for the light), so it has a light side,
    a shadow side and creases, and its edge is torn into shreds. Point attribute fade 0..1: it does not grow paler, it is eaten away from the edge. The pattern belongs to the ball and flies
    with it. lumps: billows across a ball; torn: how ragged the edge; crease: how dark between the billows;
    soft: rounded swellings without creases, for balls that fill the picture; near: metres from the lens between which a ball comes to its full thickness; shade: colour of the creases instead of a darker `color`;
    under: (colour, strength[, from, to]) of the windows that light a young ball from below (from, to: how young, 1 = new born); sky: (colour, second colour, strength) of the aurora on its upper side, in slow patches."""
    m, s = _new(name)
    if s:
        V = lambda op, a, b=None, out=0, **kw: s.vec(op, a, b, out)
        info, geo = s.new("PointInfo"), s.new("NewGeometry")
        l = V("NORMALIZE", V("SUBTRACT", geo.outputs["Position"], info.outputs["Position"]))
        c = s.math("MAXIMUM", V("DOT_PRODUCT", l, geo.outputs["Incoming"], out=1), 0.0)                # 1 in the middle of the ball as the lens sees it, 0 at its rim
        cb = s.new("CombineXYZ")
        for i, k in enumerate((61.0, 37.0, 83.0)):
            s.K.new(s.math("MULTIPLY", info.outputs["Random"], k), cb.inputs[i])
        q = V("ADD", l, cb.outputs[0])

        def cells(scale):
            v = s.new("TexVoronoi")
            v.feature = "F1"
            v.inputs["Scale"].default_value = scale
            s.K.new(q, v.inputs["Vector"])
            return V("SCALE", V("SUBTRACT", q, v.outputs["Position"]), scale), v.outputs["Distance"]
        if soft:
            w = s.new("TexNoise")
            w.inputs["Scale"].default_value, w.inputs["Detail"].default_value, w.inputs["Roughness"].default_value = lumps * 0.9, 2.0, 0.55
            s.K.new(q, w.inputs["Vector"])
            d1 = V("SCALE", V("SUBTRACT", w.outputs["Color"], (0.5, 0.5, 0.5)), 4.2)
            d2, r1 = d1, s.math("MULTIPLY", s.math("SUBTRACT", 1.0, w.outputs[0]), 1.25)
            r2 = r1
        else:
            d1, r1 = cells(lumps)
            d2, r2 = cells(lumps * 2.7)
        n = V("NORMALIZE", V("ADD", V("ADD", V("SCALE", l, 0.85), V("SCALE", d1, 0.62)), V("SCALE", d2, 0.20)))
        dark = s.math("SUBTRACT", 1.0, s.math("ADD", s.math("MULTIPLY", s.ramp(r1, 0.40, 1.0), crease), s.math("MULTIPLY", s.ramp(r2, 0.40, 1.0), crease * 0.30)))
        t = s.new("TexNoise")
        t.inputs["Scale"].default_value, t.inputs["Detail"].default_value, t.inputs["Roughness"].default_value = 1.7, 4.0, 0.62
        s.K.new(q, t.inputs["Vector"])
        edge = s.math("ADD", c, s.math("MULTIPLY", s.math("SUBTRACT", t.outputs[0], 0.5), torn * 1.6))
        edge = s.math("SUBTRACT", s.math("SUBTRACT", edge, s.math("MULTIPLY", r1, 0.28)), s.math("MULTIPLY", s.math("SUBTRACT", 1.0, s.attr("fade")), 0.80))
        a = s.math("MULTIPLY", s.math("MULTIPLY", s.ramp(edge, 0.02, 0.62), s.ramp(s.attr("fade"), 0.0, 0.25)), s.math("MULTIPLY", s.ramp(c, 0.0, 0.30), opacity), clamp=True)
        a = s.math("MULTIPLY", a, s.math("SUBTRACT", 1.0, geo.outputs["Backfacing"]))
        a = s.math("MULTIPLY", a, s.ramp(s.new("CameraData").outputs["View Distance"], *near))        # a ball that touches the lens is only a flat grey: it thins out, the next one behind it shows
        col = s.mixc(dark, shade or s.tint(color, 0.45), color)
        sh = s.mixs(0.30, s.node("BsdfDiffuse", Color=col, Normal=n), s.node("BsdfTranslucent", Color=col, Normal=n))
        ad = s.new("AddShader")
        s.K.new(sh, ad.inputs[0])
        s.K.new(s.node("Emission", Color="#FFB45A" if warm else "#9DB2E8", Strength=s.math("MULTIPLY", dark, glow + warm)), ad.inputs[1])
        body = ad.outputs[0]
        if under or sky:
            up = s.new("SeparateXYZ")
            s.K.new(V("NORMALIZE", V("ADD", V("SCALE", l, 1.0), V("SCALE", n, 0.45))), up.inputs[0])          # by the ball, hardly by its small billows: else the colours lie on it as spots
            up = up.outputs[2]
            for light in (under, sky):
                if not light:
                    continue
                if light is under:                                                  # strongest just above the house, gone after a few metres
                    c, k = mk.srgb(light[0]), s.math("MULTIPLY", s.ramp(up, 0.35, -0.75), s.ramp(s.attr("ember"), *(light[2:] or (0.70, 0.98))))
                else:
                    w = s.new("TexNoise")
                    w.inputs["Scale"].default_value, w.inputs["Detail"].default_value = 0.16, 0.0
                    s.K.new(info.outputs["Position"], w.inputs["Vector"])
                    c, k = s.mixc(s.ramp(w.outputs[0], 0.42, 0.58), light[0], light[1]), s.ramp(up, -0.10, 0.85)
                q = s.new("AddShader")
                s.K.new(body, q.inputs[0])
                s.K.new(s.node("Emission", Color=c, Strength=s.math("MULTIPLY", s.math("MULTIPLY", k, dark), light[1 if light is under else -1])), q.inputs[1])
                body = q.outputs[0]
        s.out(s.mixs(a, s.node("BsdfTransparent"), body))
        m.cycles.emission_sampling = "NONE"
        m.diffuse_color = mk.srgb(color, 0.4)
    return m


def powder(name="FX_powder"):
    """Grains of snow thrown into the air."""
    return snowflake(name)


def disc(name="FX_disc"):
    """A light far out of focus, on a card of half width 1.7 discs: an even round disc with a slightly brighter rim and a faint glow round it. Point attributes: corner (-1.7..1.7, both
    ways), level, tint 0 gold, 0.5 orange, 1 teal."""
    m, s = _new(name)
    if s:
        x = s.new("SeparateXYZ")
        s.K.new(s.attr("corner", out="Vector"), x.inputs[0])
        r = s.math("SQRT", s.math("ADD", s.math("MULTIPLY", x.outputs[0], x.outputs[0]), s.math("MULTIPLY", x.outputs[1], x.outputs[1])))
        body = s.math("MULTIPLY", s.ramp(r, 1.0, 0.93), s.math("ADD", 0.72, s.math("MULTIPLY", s.math("POWER", r, 5.0), 0.45)))
        halo = s.math("MULTIPLY", s.ramp(r, 1.7, 0.7), 0.13)
        t = s.attr("tint")
        c = s.mixc(s.ramp(t, 0.5, 1.0), s.mixc(s.ramp(t, 0.0, 0.5), (1.0, 0.43, 0.050, 1), (1.0, 0.21, 0.025, 1)), (0.04, 0.80, 0.60, 1))
        ad = s.new("AddShader")
        s.K.new(s.node("BsdfTransparent"), ad.inputs[0])
        s.K.new(s.node("Emission", Color=c, Strength=s.math("MULTIPLY", s.math("ADD", body, halo), s.attr("level"))), ad.inputs[1])
        s.out(ad.outputs[0])
        m.cycles.emission_sampling = "NONE"
        m.diffuse_color = mk.srgb("#FFC36B", 0.3)
    return m


def glowball(name, color="#FFD98A", strength=4.0, prop="level", fall=9.0):
    """A soft ball of light seen from outside: bright in the middle, nothing at the rim; fall: how fast it fades outwards (3 even, 9 soft, 20 a point with a halo).
    Reads the object property `level`."""
    m, s = _new(name)
    if s:
        lw = s.new("LayerWeight")
        lw.inputs["Blend"].default_value = 0.5
        core = s.math("POWER", s.math("SUBTRACT", 1.0, lw.outputs["Facing"]), fall)
        lv = s.attr(prop, "OBJECT")
        geo = s.new("NewGeometry")
        k = s.math("MULTIPLY", s.math("MULTIPLY", core, lv), s.math("SUBTRACT", 1.0, geo.outputs["Backfacing"]))
        ad = s.new("AddShader")
        s.K.new(s.node("BsdfTransparent"), ad.inputs[0])
        s.K.new(s.node("Emission", Color=color, Strength=s.math("MULTIPLY", k, strength)), ad.inputs[1])
        s.out(ad.outputs[0])
        m.cycles.emission_sampling = "NONE"
        m.diffuse_color = mk.srgb(color)
    return m


def glint(name="FX_glint", tint="#DCE8FF", hot="#FFF6DC"):
    """The Midnight Star seen from afar, on a card of half width 1: five fine rays that repeat its points, five short ones between them, a hot core, a soft halo.
    Object properties: level (brightness), halo (share of the soft part)."""
    m, s = _new(name)
    if s:
        x = s.new("SeparateXYZ")
        s.K.new(s.new("TexCoord").outputs["Object"], x.inputs[0])
        u, w = x.outputs[0], x.outputs[1]
        r = s.math("SQRT", s.math("ADD", s.math("MULTIPLY", u, u), s.math("MULTIPLY", w, w)))
        turn = s.math("DIVIDE", s.math("ARCTAN2", u, w), 2 * math.pi / 5)             # 0 at the top point, 1 at the next one
        rim = s.math("POWER", s.math("SUBTRACT", 1.0, r, clamp=True), 1.6)            # nothing is left at the edge of the card

        def rays(shift, width, reach):
            q = s.math("ADD", turn, 0.5 + shift)
            d = s.math("MULTIPLY", s.math("ABSOLUTE", s.math("SUBTRACT", s.math("SUBTRACT", q, s.math("FLOOR", q)), 0.5)), 2 * math.pi / 5)
            off = s.math("DIVIDE", s.math("MULTIPLY", r, s.math("SINE", d)), s.math("ADD", s.math("MULTIPLY", s.math("SUBTRACT", 1.0, r, clamp=True), width), 0.002))
            return s.math("MULTIPLY", s.math("EXPONENT", s.math("MULTIPLY", s.math("MULTIPLY", off, off), -1.0)), s.math("EXPONENT", s.math("MULTIPLY", r, -1.0 / reach)))

        ray = s.math("ADD", s.math("MULTIPLY", rays(0.0, 0.020, 0.26), 7.0), s.math("MULTIPLY", rays(0.5, 0.012, 0.11), 3.0))
        core = s.math("MULTIPLY", s.math("EXPONENT", s.math("MULTIPLY", s.math("MULTIPLY", r, r), -420.0)), 16.0)
        halo = s.math("MULTIPLY", s.math("EXPONENT", s.math("MULTIPLY", r, -5.0)), s.attr("halo", "OBJECT"))
        k = lambda v: s.math("MULTIPLY", s.math("MULTIPLY", v, rim), s.attr("level", "OBJECT"))
        a1, a2 = s.new("AddShader"), s.new("AddShader")
        s.K.new(s.node("BsdfTransparent"), a1.inputs[0])
        s.K.new(s.node("Emission", Color=hot, Strength=k(s.math("ADD", core, ray))), a1.inputs[1])
        s.K.new(a1.outputs[0], a2.inputs[0])
        s.K.new(s.node("Emission", Color=tint, Strength=k(halo)), a2.inputs[1])
        s.out(a2.outputs[0])
        m.cycles.emission_sampling = "NONE"
        m.diffuse_color = mk.srgb(hot, 0.2)
    return m


def front_sheet(name, ctrl, prop, tail, color="#FFC75A", hot="#FFF3CF", strength=5.0, lead=0.004, ragged=0.35, level=None):
    """Light that lies on a surface and runs along it. Point attributes: lit_at (when the front arrives, 0..1) and side 0..1 (1 = faded edge). tail: how far
    behind the front it glows, in the same units. ragged: how uneven the front is, as a share of tail. level: a second property of ctrl that dims the whole sheet."""
    m, s = _new(name)
    if s:
        v = s.new("Value")
        mk.drive_value(v.outputs[0], "default_value", ctrl, prop)
        d = s.math("SUBTRACT", v.outputs[0], s.attr("lit_at"))
        n = s.new("TexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 0.45, 4.0
        tc = s.new("TexCoord")
        s.K.new(tc.outputs["Object"], n.inputs["Vector"])
        d = s.math("ADD", d, s.math("MULTIPLY", s.math("SUBTRACT", n.outputs[0], 0.5), tail * ragged))
        body = s.math("POWER", s.ramp(d, tail, 0.0), 2.0)
        k = s.math("MULTIPLY", s.math("MULTIPLY", body, s.ramp(d, 0.0, lead)), s.ramp(s.attr("side"), 1.0, 0.25))
        if level:
            q = s.new("Value")
            mk.drive_value(q.outputs[0], "default_value", ctrl, level)
            strength = s.math("MULTIPLY", q.outputs[0], strength)
        ad = s.new("AddShader")
        s.K.new(s.node("BsdfTransparent"), ad.inputs[0])
        s.K.new(s.node("Emission", Color=s.mixc(s.math("POWER", k, 2.0), color, hot), Strength=s.math("MULTIPLY", k, strength)), ad.inputs[1])
        s.out(ad.outputs[0])
        m.cycles.emission_sampling = "NONE"
        m.diffuse_color = mk.srgb(color, 0.3)
    return m


# ================================================================== the cameras of a shot, read from their curves
def look_at(eye, target):
    m = (Vector(target) - Vector(eye)).to_track_quat("-Z", "Y").to_matrix().to_4x4()
    m.translation = Vector(eye)
    return m


class Cam:
    """scene.camera at any frame without evaluating the scene, when it is keyed simply (dp.apply or anim.camera); otherwise the scene is stepped."""

    def __init__(self, scene):
        self.sc, self.ob = scene, scene.camera
        self.track = next((c for c in self.ob.constraints if c.type == "TRACK_TO" and c.target and not c.target.constraints and not c.target.parent), None)
        self.easy = self.ob.parent is None and all(c == self.track for c in self.ob.constraints)
        self.memo = {}

    def __call__(self, f):
        if f not in self.memo:
            o = self.ob
            if self.easy:
                loc = Vector(anim.evaluate(o, "location", f, 3, o.location))
                if self.track:
                    m = look_at(loc, anim.evaluate(self.track.target, "location", f, 3, self.track.target.location))
                else:
                    if o.rotation_mode == "QUATERNION":
                        q = Quaternion(anim.evaluate(o, "rotation_quaternion", f, 4, o.rotation_quaternion)).normalized()
                    else:
                        q = Euler(anim.evaluate(o, "rotation_euler", f, 3, o.rotation_euler), o.rotation_mode).to_quaternion()
                    m = Matrix.LocRotScale(loc, q, None)
            else:
                keep = self.sc.frame_current
                self.sc.frame_set(int(f), subframe=f - int(f))
                m = o.matrix_world.copy()
                self.sc.frame_set(keep)
            self.memo[f] = m
        return self.memo[f]

    def lens(self, f):
        return anim.evaluate(self.ob.data, "lens", f, 1, self.ob.data.lens)

    def focus(self, f):
        return anim.evaluate(self.ob.data, "dof.focus_distance", f, 1, self.ob.data.dof.focus_distance)

    def at(self, f, x, y, depth):
        """World point at x, y (0..1 of the frame, origin bottom left) and `depth` metres in front of the lens."""
        k = depth * 36.0 / self.lens(f)
        return self(f) @ Vector(((x - 0.5) * k, (y - 0.5) * k * 804 / 1920, -depth))


# ================================================================== shapes
def cloud_mesh(name, P, **attrs):
    """A mesh of loose points with attributes, the seed of a particle system."""
    P = np.asarray(P, "f").reshape(-1, 3)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(P))
    me.vertices.foreach_set("co", P.ravel())
    for k, v in attrs.items():
        v = np.asarray(v, "f")
        vec = v.ndim == 2
        a = me.attributes.new(k, "FLOAT_VECTOR" if vec else "FLOAT", "POINT")
        a.data.foreach_set("vector" if vec else "value", (np.broadcast_to(v, P.shape) if vec else np.broadcast_to(v, (len(P),))).astype("f").ravel())
    me.update()
    return me


def sphere_dirs(n, rng, up=None):
    """n random directions; up: smallest z."""
    z = rng.uniform(-1 if up is None else up, 1, n)
    a = rng.uniform(0, 2 * math.pi, n)
    r = np.sqrt(1 - z * z)
    return np.stack([r * np.cos(a), r * np.sin(a), z], 1)


def star_path(n, R, r, turn=0.0):
    a = np.arange(2 * n) * math.pi / n + turn
    q = np.where(np.arange(2 * n) % 2 == 0, R, r)
    return np.stack([q * np.sin(a), q * np.cos(a)], 1)


def along(path, n, closed=True):
    """n evenly spaced points on a polyline."""
    p = np.asarray(path, float)
    if closed:
        p = np.vstack([p, p[:1]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    u = np.linspace(0, s[-1], n, endpoint=not closed)
    return np.stack([np.interp(u, s, p[:, i]) for i in range(p.shape[1])], 1)


# ================================================================== the toolbox
class Fx:
    def __init__(self, shot, scene, objs):
        self.shot, self.scene, self.objs = shot, scene, objs
        self.a, self.b = shot.first, shot.last
        self.F = np.arange(self.a, self.b + 1)
        self.cam = Cam(scene)
        self.col = bpy.data.collections.new(f"FX_{shot.id}")
        scene.collection.children.link(self.col)
        self.rng = np.random.default_rng(shot.first)
        self.dust, self.puff, self.snowmat = dust, puff, snowflake

    def flake_glow(self, v, prop="glow"):
        """The hero flake's own faint cool light, one value or one per frame of the shot. prop="clear" takes its frost away instead."""
        fl = self.objs.get("PRP_snowflake")
        for o in [] if fl is None else [q for q in fl.children_recursive if q.type == "MESH"]:
            o[prop] = 0.0
            self.bake(o, f'["{prop}"]', np.broadcast_to(A(v), (len(self.F),)))

    # ---- small things
    def add(self, ob, soft=True):
        self.col.objects.link(ob)
        if soft:
            ob["film_soft"] = True
        return ob

    def empty(self, name, **props):
        e = self.add(bpy.data.objects.new(f"FX_{name}", None))
        e.empty_display_size = 0.2
        for k, v in props.items():
            e[k] = float(v)
        return e

    def light(self, name, color="#FFC66A", size=0.3, kind="POINT", shadow=True):
        l = bpy.data.lights.new(f"LGT_FX_{name}", kind)
        l.color, l.energy, l.use_shadow = mk.srgb(color)[:3], 0.0, shadow
        setattr(l, "angle" if kind == "SUN" else "shadow_soft_size", size)
        return self.add(bpy.data.objects.new(l.name, l))

    def bake(self, target, path, values, first=None):
        """Numbers (or rows of numbers) for every frame of the shot."""
        v = np.asarray(values, float)
        for i in range(1 if v.ndim == 1 else v.shape[1]):
            anim.bake(target, path, i, first if first is not None else self.a, v if v.ndim == 1 else v[:, i])

    def has(self, *names):
        return all(n in self.objs for n in names)

    def inside(self, first, last):
        return first <= self.b and last >= self.a

    def cue(self, frame, name, pos=(0, 0, 0), strength=1.0, **kw):
        if self.a <= frame <= self.b:
            cues.add(frame, name, pos=pos, strength=strength, **kw)

    def kit(self, name):
        return mk.Kit(f"FX_{name}")

    def ball(self, name, r, mat, at=(0, 0, 0), seg=40):
        k = self.kit(name)
        k.mats.append(mat)
        k.ellipsoid("ball", (0, 0, 0), (r, r, r), 0, seg=seg, rings=seg // 2)
        ob = k.object(f"FX_{name}", self.col, True)
        ob["film_soft"], ob.location = True, at
        ob.visible_shadow = False
        return ob

    def sheet(self, name, V, F, lit_at, side, mat, at=(0, 0, 0)):
        """A surface of light for front_sheet materials: when the front arrives (lit_at) and how close to its edge (side) are stored on every point."""
        me = bpy.data.meshes.new(f"FX_{name}")
        me.from_pydata(np.asarray(V, float).tolist(), [], F)
        for k, v in (("lit_at", lit_at), ("side", side)):
            me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.asarray(v, "f"))
        me.shade_smooth()
        me.materials.append(mat)
        ob = self.add(bpy.data.objects.new(f"FX_{name}", me))
        ob.location, ob.visible_shadow = at, False
        return ob

    # ------------------------------------------------------------------ light states of contract section 6
    def states(self):
        F, objs, s = self.F, self.objs, self.shot
        if "CTRL_PRP_star" in objs:
            st = np.array([L.star_state(f) for f in F])
            for i, p in enumerate(("glow", "flicker", "crack")):
                self.bake(objs["CTRL_PRP_star"], f'["{p}"]', st[:, i])
            if s.set != "windowsill":
                self.star_glint()
        for aid in ("PRP_greattree", "ENV_village", "ENV_forest"):
            c = objs.get(f"CTRL_{aid}")
            if c is None:
                continue
            wave, dark = np.ones(len(F)), np.zeros(len(F))
            for i, f in enumerate(F):
                if 1201 <= f <= 1296:
                    dark[i] = L.DARK.controls(f)[aid]
                elif 1297 <= f <= 1824:
                    wave[i] = 0.0
                elif 1825 <= f <= 2016:
                    wave[i] = L.WAVE.controls(f)[aid]
            self.bake(c, '["wave"]', wave)
            self.bake(c, '["dark"]', dark)
            if "glow" in c:
                self.bake(c, '["glow"]', np.where(F < 1825, 1.0, 1.2))
        for lm in W.lamp_positions():
            c = objs.get(f"CTRL_{lm.id}")
            if c is not None:
                self.bake(c, '["on"]', [1.0 if s.set == "windowsill" else L.lamp_on(lm, f) for f in F])
        if "CTRL_PRP_handlantern" in objs:
            self._lantern(objs["CTRL_PRP_handlantern"])

    def star_glint(self, at=None, k=1.0):
        """The star rules the valley: from the reveal it is 10 pixels of 1920, so its glow keeps its size in the picture and steps back when the lens comes near.
        Silver-white and cool gold until it dies on f1201, warm gold and stronger after the wave of f1825. at, k: place (one, or one for every frame) and scale of the star inside the globe."""
        at = A(W.STAR if at is None else at)
        F, old = self.F, self.b <= 1296
        lv = np.array([L.star_level(f) for f in F])
        if lv.max() <= 0.01:
            return
        eye = np.array([self.cam(int(f)).translation for f in F])
        to = eye - at
        dist = np.linalg.norm(to, axis=1)
        wide = dist * 36.0 / np.array([self.cam.lens(int(f)) for f in F])              # metres across the picture at the star
        px = 1.6 * k / wide * 1920
        half = np.maximum(1.9 * k, wide * (0.060 if old else 0.075))
        near = np.interp(px, [20, 90, 260, 480], [1, 0.45, 0.12, 0])
        close = np.interp(px, [90, 260, 560, 900], [0, 1, 1, 0.2]) * (k == 1.0)          # from any side a light with a glow round it, not a gold ornament
        half = half + 1.5 * close
        me = bpy.data.meshes.new("FX_star_glint")
        me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
        me.materials.append(glint("FX_glint_silver") if old else glint("FX_glint_gold", "#FFB65A", "#FFE3A6"))
        ob = self.add(bpy.data.objects.new("FX_star_glint", me))
        for q in ("shadow", "diffuse", "glossy", "transmission", "volume_scatter"):
            setattr(ob, f"visible_{q}", False)
        ob.visible_transmission = k < 1                                             # in the globe it is seen through the glass
        ob.cycles.use_motion_blur = False                                           # a card that always faces the lens; what blurs it is the camera
        ob["level"] = 0.0
        ob.rotation_mode = "QUATERNION"
        qs = [self.cam(int(f)).to_quaternion() for f in F]
        for i in range(1, len(qs)):
            if qs[i].dot(qs[i - 1]) < 0:
                qs[i].negate()
        self.bake(ob, "location", at + to / dist[:, None] * np.minimum(1.0 * k, dist * 0.2)[:, None])
        self.bake(ob, "rotation_quaternion", np.array(qs))
        self.bake(ob, "scale", np.stack([half] * 3, 1))
        shimmer = 1 + 0.07 * np.sin(F * 0.83) * np.sin(F * 0.31 + 1.0)
        gain, ring = getattr(self, "glint_gain", (1.0, 1.0))                         # a shot may hold it back while other lights do its work (SH100)
        self.bake(ob, '["level"]', lv / 5.0 * np.maximum(near, 0.30 * close) * shimmer * gain)
        ob["halo"] = 1.0
        self.bake(ob, '["halo"]', ((0.55 if old else 0.9) + 1.9 * close) * ring)

    def _lantern(self, c):
        F = self.F
        fl = np.array([flame_level(f) for f in F])
        self.bake(c, '["flame"]', fl)
        self.bake(c, '["door"]', [door_level(f) for f in F])
        for k, seed in (("lean_x", 21), ("lean_y", 22)):
            if k not in c or anim.fcurve(c, f'["{k}"]', create=False):          # hero.py has the lead where it keys them
                continue
            self.bake(c, f'["{k}"]', [0.16 * L._noise(f, seed, 9) + 0.10 * L._noise(f, seed + 5, 3.5) + (-0.35 if k == "lean_y" else 0.0) * lean_kick(f) for f in F])
        if self.inside(1201, 1201):
            self.cue(1203, "flame_duck", W.MARMALADE_MARK, 0.3)
        if self.inside(1585, 1601):
            self.cue(1587, "flame_shrink", self.hero_pos(1587), 0.3)
            self.cue(1601, "flame_flare", self.hero_pos(1601), 0.4)

    # ------------------------------------------------------------------ particles
    def particles(self, name, P, V, born, life, size, mat, drag=1.5, accel=(0.0, 0.0, 0.0), turb=0.0, freq=0.6, grow=(1.0, 1.0), fade=(0.06, 0.6), floor=None, min_px=0.0,
                  twinkle=0.0, wind=0.0, warm=0.0, pieces=None):
        """One system. P start (m), V start velocity (m/s), born (frame), life (frames), size (radius, m): one value or one per grain.
        drag 1/s, accel m/s2, turb: metres of wandering, freq: how fast it wanders (Hz). grow: size at birth and at death as factors. fade: share of the life for fading in, and
        where fading out starts. floor: height(s) it cannot sink below. min_px: never smaller than this many pixels (radius). wind: how much of the film's wind it takes.
        warm: how long the hot colour lasts (0 = heat falls straight through life). pieces: a collection of meshes of radius 1 that tumble instead of round grains."""
        P = np.asarray(P, float).reshape(-1, 3)
        n = len(P)
        if n == 0:
            return None
        rng = np.random.default_rng(abs(hash_text(name)) % 2 ** 31)
        full = lambda v: np.broadcast_to(np.asarray(v, float), (n,))
        me = cloud_mesh(f"FX_{name}", P, vel=np.broadcast_to(np.asarray(V, float), (n, 3)), born=full(born), life=full(life), size=full(size), seed=rng.random(n),
                        floor=full(-1e4 if floor is None else floor))
        ob = self.add(bpy.data.objects.new(f"FX_{name}", me))
        g = Graph(f"FX_{name}")
        f, seed = g.frame(), g.attr("seed")
        t = g.max((f - g.attr("born")) / FPS, 0.0)
        a = (f - g.attr("born")) / g.attr("life")
        e = g.exp(t * -drag)
        k = (1.0 - e) / drag
        p = g.pos() + g.attr("vel", "FLOAT_VECTOR") * k
        acc = A(accel)
        if np.any(acc):
            p = p + g.xyz(*acc) * ((t - k) / drag)
        if turb:
            w = 2 * math.pi * freq
            s1, s2, s3 = seed * 40.0, seed * 71.3, seed * 97.1
            r = g.min(t, 1.5) * (turb / 1.5)
            wob = g.xyz(g.sin(t * w + s1) + g.sin(t * (w * 1.7) + s2) * 0.5, g.cos(t * (w * 0.9) + s2) + g.sin(t * (w * 1.6) + s3) * 0.5, g.sin(t * (w * 1.1) + s3) * 0.7)
            p = p + wob * r
        if wind:
            i0 = self.a - 200
            wx, wy = (weather(q, np.arange(i0, self.b + 2)) for q in "xy")
            gx, kx = g.prop("wind_x")
            gy, ky = g.prop("wind_y")
            # wind since birth = film clock now - film clock at birth
            for q, v in (("w0x", np.interp(full(born), np.arange(i0, self.b + 2), wx)), ("w0y", np.interp(full(born), np.arange(i0, self.b + 2), wy))):
                at = me.attributes.new(q, "FLOAT", "POINT")
                at.data.foreach_set("value", v.astype("f"))
            alive = t * 0.0 + g.step(t, 0.0, 0.3)
            p = p + g.xyz(gx - g.attr("w0x"), gy - g.attr("w0y"), 0.0) * (alive * wind)
        if floor is not None:
            x, y, zz = g.sep(p)
            p = g.xyz(x, y, g.max(zz, g.attr("floor")))
        shape = g.step(a, 0.0, max(fade[0], 1e-4)) * g.step(a, 1.0, fade[1])
        rad = g.attr("size") * g.mix(1.0 - g.exp(a * -3.0), grow[0], grow[1] * 1.05)
        if min_px:
            cam = g.object(self.scene.camera)
            d = g.length(g.op("SUBTRACT", p, X(g, cam.outputs["Location"], True)))
            rad = g.max(rad, d * (min_px / (1920 * self._lens() / 36.0)))
        bright = shape
        if mat.name.startswith("FX_puff"):
            rad = rad * g.step(a, 0.0, 0.02) * (a < 1.0)
        else:
            rad = rad * g.sqrt(shape)
        if twinkle:
            tw = g.sin(t * (9.0 + 14.0 * seed) + seed * 71.0) * 0.5 + 0.5
            bright = bright * (1.0 - tw * tw * twinkle)
        rad = rad * (f > g.attr("born"))
        geo = g.points(g.geo, p, rad if pieces is None else 0.001)
        geo = g.store(geo, "fade", bright)
        geo = g.store(geo, "ember", g.step(a, 1.0, warm) if warm else 1.0 - g.min(g.max(a, 0.0), 1.0))
        geo = g.store(geo, "gold", 0.0)
        if pieces is None:
            geo = g.material(geo, mat)
        else:                                                                       # gone pieces stay as specks of no size, so that motion blur finds the same number on every frame
            geo = g.store(g.store(geo, "hue", g.fract(seed * 191.7)), "foil", g.fract(seed * 83.9))                # colours of paper (lib/fx_air.py)
            col = g.new("GeometryNodeCollectionInfo", transform_space="ORIGINAL")
            col.inputs["Collection"].default_value = pieces
            col.inputs["Separate Children"].default_value = col.inputs["Reset Children"].default_value = True
            w1, w2, w3 = (g.fract(seed * q) for q in (17.31, 53.7, 131.9))
            rot = g.xyz(w1 * 6.28 + t * (w2 - 0.5) * 16.0, w2 * 6.28 + t * (w3 - 0.5) * 13.0, w3 * 6.28 + t * (w1 - 0.5) * 14.0)
            geo = g.instance(geo, col.outputs[0], g.max(rad, 1e-6), rot, True, g.floor(g.fract(seed * 311.7) * (len(pieces.objects) - 0.001)))
        g.out(geo)
        m = attach(ob, g.t)
        if wind:
            for key, q in ((kx, "x"), (ky, "y")):
                anim.bake(ob, f'modifiers["{m.name}"].properties.inputs.{key}.value', 0, self.a, weather(q, self.F))
        me.materials.append(mat)
        blow = float(np.hypot(np.gradient(weather("x", self.F)), np.gradient(weather("y", self.F))).max()) * FPS * wind if wind and len(self.F) > 1 else 0.0
        self.only_when_seen(ob, P, np.broadcast_to(np.asarray(V, float), (n, 3)), full(born), full(life), full(size) * max(grow), drag, acc, blow + turb * 5.0 * freq)
        return self.airy(ob)

    def only_when_seen(self, ob, P, V, born, life, size, drag, acc, blow):
        """01 measured (22 Dec): effects as large as the valley doubled the time of a frame, because every ray asks each moving system for its grains. So a system is out of the render while
        none of its grains is alive near the picture (half a picture of margin, for what the ice mirrors), and it moves inside the shutter only if one could see that: more than 1.5 pixels
        and more than a quarter of the grain."""
        F = self.F
        seen, moves = np.zeros(len(F), bool), 0.0
        for i in range(0, len(F), 2):
            f = F[i]
            on = np.nonzero((born <= f + 2) & (born + life >= f - 1))[0]
            if len(on) == 0:
                continue
            t = np.maximum((f - born[on]) / FPS, 0.0)[:, None]
            e = np.exp(-drag * t)
            k = (1 - e) / drag
            M4 = np.array(self.cam(int(f)).inverted())
            p = (P[on] + V[on] * k + acc * ((t - k) / drag)) @ M4[:3, :3].T + M4[:3, 3]
            z, r = np.maximum(-p[:, 2], 0.05), size[on] + 1.0 + blow * t[:, 0]
            half = 18.0 / self.cam.lens(int(f))
            seen[i:i + 2] = bool(np.any((-p[:, 2] > -r) & (np.abs(p[:, 0]) < 1.5 * half * z + r) & (np.abs(p[:, 1]) < 1.5 * half * z + r)))
            px = 960.0 / half / z
            go = (np.linalg.norm(V[on] * e + acc * k, axis=1) + blow) / (2 * FPS) * px
            see = (-p[:, 2] > 0.05) & (np.abs(p[:, 0]) < half * z) & (np.abs(p[:, 1]) < half * z)
            if see.any():
                moves = max(moves, float(np.mean(go[see] > np.maximum(1.5, 0.25 * size[on][see] * px[see]))))
        self.hide_unless(ob, seen)
        if moves < 0.05:
            ob.cycles.use_motion_blur = False
        ob["film_seen"], ob["film_moves"] = int(seen.sum()), moves

    def hide_unless(self, ob, seen):
        """Keys the object in and out of the render; two frames early and late, so that the shutter never opens on a system that is not there yet."""
        w = np.convolve(np.asarray(seen, float), np.ones(5), "same")[:len(self.F)] > 0
        if w.all():
            return
        for i in range(len(w)):
            if i == 0 or w[i] != w[i - 1]:
                anim.show(ob, int(self.F[i]), bool(w[i]), children=False)

    def _lens(self):
        return float(np.median([self.cam.lens(f) for f in (self.a, (self.a + self.b) // 2, self.b)]))

    # ------------------------------------------------------------------ falling snow
    LAYERS = {"near": dict(n=150, box=2.6, r=0.0050, mesh=True, near=(0.16, 0.45)), "mid": dict(n=1500, box=9.0, r=0.0075, mesh=True, near=(0.8, 1.6)),
              "far": dict(n=7000, box=34.0, r=0.0115, mesh=False, near=(3.0, 6.0)), "deep": dict(n=16000, box=130.0, r=0.028, mesh=False, near=(12.0, 24.0)),
              "vast": dict(n=16000, box=520.0, r=0.11, mesh=False, near=(50.0, 100.0))}

    def snow(self, layers=("near", "mid", "far", "deep"), amount=1.0, clear=0.0, gold=1.0, speed=1.0, top=None, floor=-0.7, show=None, size=1.0, candy=0.0, sparkle=0.35, share=0.5, kind="snow", table=None, pieces=None, spin=1.0, mat=None):
        """Snow in several depths. Each layer is a box of flakes that is carried by the wind and wrapped round the camera, so it never ends, never pops and keeps still in
        the world while the camera flies through it. clear: keep a cone round the line of sight free up to the focus distance (tangent of the half angle), for faces.
        show: [(frame, 0..1)] to fade it in and out, for all layers or {layer: list}; a layer that shows nothing is out of the render. amount: a factor, or {layer: factor}.
        candy: how strongly some flakes (share) carry the light of coloured bulbs, one value or one per frame (1 for sharp flakes, 5 and more where they are out of focus); sparkle: how many flash. kind, table, pieces, spin, mat: something else that falls (confetti)."""
        F = self.F
        cam = self.scene.camera
        flakes = pieces or self._flake_meshes()
        mat = mat or snowflake()
        out = []
        for li, name in enumerate(layers):
            d = (table or self.LAYERS)[name]
            k = amount.get(name, 1.0) if isinstance(amount, dict) else amount
            when = show.get(name) if isinstance(show, dict) else show
            when = None if when is None else np.interp(F, [q[0] for q in when], [q[1] for q in when])
            n = int(d["n"] * k)
            if n < 1:
                continue
            box = d["box"]
            rng = np.random.default_rng(4000 + self.shot.first + 97 * li + (0 if kind == "snow" else 5077))
            P0, q1, q2, q3 = rng.random((n, 3)) * box, rng.random(n), rng.random(n), rng.random(n)
            if kind != "snow" and d["mesh"] and d["near"][0] < 4:                                       # whatever would pass before a face near the lens is left out
                got = [q[self._off_faces(P0, q1, q2, q3, box, speed, when)] for q in [np.column_stack([P0, q1, q2, q3])]]
                for _ in range(5):                                                   # as many again until the layer is as dense as planned
                    if sum(map(len, got)) >= n:
                        break
                    more = np.column_stack([rng.random((n, 3)) * box, rng.random((n, 3))])
                    got.append(more[self._off_faces(more[:, :3], *more[:, 3:].T, box, speed, when)])
                got = np.concatenate(got)[:n]
                print(f"[fx] {kind}_{name}: {len(got)} of {n} pieces, none before a near face")
                P0, q1, q2, q3 = got[:, :3], got[:, 3], got[:, 4], got[:, 5]
            me = cloud_mesh(f"FX_{kind}_{name}", P0, r1=q1, r2=q2, r3=q3)
            ob = self.add(bpy.data.objects.new(f"FX_{kind}_{name}", me))
            g = Graph(f"FX_{kind}_{name}")
            (fall, kf), (wx, kx), (wy, ky), (tb, kt), (gd, kg), (sh, ks), (foc, ko), (cy, kc) = (g.prop(q) for q in ("fall", "wind_x", "wind_y", "turb", "gold", "show", "focus", "candy"))
            r1, r2, r3 = (g.attr(q) for q in ("r1", "r2", "r3"))
            t = g.frame() / FPS
            info = g.object(cam)
            cpos = X(g, info.outputs["Location"], True)
            fwd = g.to_world(info.outputs["Transform"], (0.0, 0.0, -1.0), direction=True)
            carry = g.xyz(wx, wy, -fall) * (0.72 + r1 * 0.56)
            am = 0.035 * box ** 0.45
            wob = g.xyz(g.sin(t * (1.1 + r2 * 1.3) + r3 * 44.0), g.cos(t * (0.9 + r3 * 1.2) + r2 * 57.0), g.sin(t * (1.7 + r1) + r2 * 31.0) * 0.4) * (tb * am)
            centre = cpos + fwd * (box * 0.40)
            q = (g.pos() + carry + wob - centre) / box
            q = q - g.op("FLOOR", q + (0.5, 0.5, 0.5))
            p = centre + q * box
            qx, qy, qz = g.sep(g.op("ABSOLUTE", q))
            edge = g.step(g.max(g.max(qx, qy), qz), 0.5, 0.40)
            l = g.to_local(info.outputs["Transform"], p)
            lx, ly, lz = g.sep(l)
            depth = -lz
            vis = edge * g.step(depth, d["near"][0], d["near"][1]) * sh
            if clear:
                ang = g.sqrt(lx * lx + ly * ly) / g.max(depth, 0.01)
                vis = vis * g.max(g.step(ang, clear * 0.75, clear * 1.25), g.step(depth, foc * 0.92, foc * 1.05))
            x, y, z = g.sep(p)
            vis = vis * (z > floor)
            if top is not None:
                vis = vis * g.step(z, top, top - 4.0)
            rad = vis * (0.55 + r2 * r2 * 0.95) * (d["r"] * size)

            def tell(geo):                                                           # what the material wants to know of each flake
                geo = g.store(geo, "gold", gd * (0.4 + 0.6 * r3))
                geo = g.store(geo, "candy", cy * (g.fract(r1 * 57.3) < share))
                geo = g.store(geo, "hue", g.fract(r2 * 191.7))
                geo = g.store(geo, "foil", g.fract(r1 * 83.9))
                return g.store(geo, "flash", (g.fract(r3 * 71.3) < sparkle) * g.step(g.sin(t * (2.2 + 3.1 * r1) + r2 * 71.0), 0.985, 0.999))
            if d["mesh"]:
                pts = g.points(g.geo, p, 0.01)
                pts = tell(pts)
                col = g.new("GeometryNodeCollectionInfo", transform_space="ORIGINAL")
                col.inputs["Collection"].default_value = flakes
                col.inputs["Separate Children"].default_value = col.inputs["Reset Children"].default_value = True
                rot = g.xyz(r1 * 6.28 + t * (r2 - 0.5) * (2.4 * spin), r2 * 6.28 + t * (r3 - 0.5) * (1.8 * spin), r3 * 6.28 + t * (r1 - 0.5) * (2.0 * spin))
                geo = g.instance(pts, col.outputs[0], g.max(rad, 1e-6), rot, True, g.floor(r3 * (len(flakes.objects) - 0.001)))
            else:
                geo = g.points(g.geo, p, rad)
                geo = g.material(tell(geo), mat)
            g.out(geo)
            m = attach(ob, g.t)
            gv = weather("gold", F) * gold
            for key, v in ((kf, weather("fall", F) * speed), (kx, weather("x", F)), (ky, weather("y", F)), (kt, weather("turb", F)), (kg, gv),
                           (ks, np.ones(len(F)) if when is None else when), (kc, np.broadcast_to(A(candy), (len(F),))), (ko, np.array([self.cam.focus(f) for f in F]) if clear else np.zeros(len(F)))):
                anim.bake(ob, f'modifiers["{m.name}"].properties.inputs.{key}.value', 0, self.a, v)
            me.materials.append(mat)
            v = np.hypot(np.gradient(weather("fall", F)) * speed, np.hypot(np.gradient(weather("x", F)), np.gradient(weather("y", F)))) * FPS + am * 1.5
            if np.quantile(v, 0.9) / (2 * FPS) * 1920 * self._lens() / 36.0 / (box * 0.4) < 7.0:          # pixels while the shutter is open, for a flake in the middle of the layer; only a storm needs it for the far ones
                ob.cycles.use_motion_blur = False
            if when is not None:
                self.hide_unless(ob, when > 0)
            out.append(self.airy(ob))
        return out

    def faces(self, f, reach=9.0):
        """[(middle, radius)] of the heads within `reach` metres of the lens on a frame, from the root curves (no frame change)."""
        out, eye = [], self.cam(int(f)).translation
        for o in self.scene.objects:
            if o.type != "ARMATURE" or "head" not in o.data.bones:
                continue
            b = o.data.bones["head"]
            m = anim.root_matrix(o, int(f))
            q = m @ ((b.head_local + b.tail_local) / 2)
            if (q - eye).length < reach:
                out.append((A(q), (b.tail_local - b.head_local).length * m.median_scale * 0.85))
        return out

    def before_face(self, q, f, more=0.03):
        """Which of the places q hide a face from the lens on frame f. more: metres of air round the face, for what is stirred by turbulence that q does not know."""
        if f not in self.__dict__.setdefault("_faces", {}):
            self._faces[f] = self.faces(f)
        eye, bad = A(self.cam(int(f)).translation), np.zeros(len(q), bool)
        for c, rad in self._faces[f]:
            d = np.linalg.norm(c - eye)
            u = (c - eye) / d
            along = (q - eye) @ u
            off = np.linalg.norm(q - eye - along[:, None] * u, axis=1)
            bad |= (along > 0.1) & (along < d + rad) & (off < rad * 1.15 * along / d + more)
        return bad

    def _off_faces(self, P0, r1, r2, r3, box, speed, when):
        """The path of the flakes in snow(), once more in numpy."""
        ok, am = np.ones(len(P0), bool), 0.035 * box ** 0.45
        for i in range(0, len(self.F), 2):
            f = int(self.F[i])
            if when is not None and when[i] <= 0:
                continue
            t, m = f / FPS, self.cam(f)
            carry = A([weather("x", f), weather("y", f), -weather("fall", f) * speed]) * (0.72 + r1 * 0.56)[:, None]
            wob = np.stack([np.sin(t * (1.1 + r2 * 1.3) + r3 * 44.0), np.cos(t * (0.9 + r3 * 1.2) + r2 * 57.0), np.sin(t * (1.7 + r1) + r2 * 31.0) * 0.4], 1) * (weather("turb", f) * am)
            centre = A(m.translation) + A(m.to_3x3() @ Vector((0, 0, -1))) * (box * 0.40)
            q = (P0 + carry + wob - centre) / box
            ok &= ~self.before_face(centre + (q - np.floor(q + 0.5)) * box, f)
        return ok

    def _flake_meshes(self):
        """Four small flakes of radius 1 for the near layers: two six-armed stars and two loose clumps."""
        c = bpy.data.collections.get("FX_flakes")
        if c:
            return c
        c = bpy.data.collections.new("FX_flakes")                   # not linked to the scene: only its instances are seen
        rng = np.random.default_rng(5)
        for i in range(4):
            k = self.kit(f"flake{i}")
            k.mats.append(snowflake())
            for j in range(1 if i < 2 else 4):
                M = np.array(Euler(rng.uniform(0, 6.28, 3)).to_matrix()) if i >= 2 else np.eye(3)
                o = rng.uniform(-0.35, 0.35, 3) if i >= 2 else np.zeros(3)
                s = 1.0 if i < 2 else 0.62
                V, Fc = [], []
                for a in range(6):
                    an = a * math.pi / 3
                    u, v = A((math.sin(an), 0, math.cos(an))), A((math.cos(an), 0, -math.sin(an)))
                    for q, ln, w in ((0.0, 1.0, 0.075), (0.45, 0.33, 0.055), (0.72, 0.20, 0.045)):
                        for sg in ((0,) if q == 0 else (-1, 1)):
                            d = u if sg == 0 else u * 0.5 + v * 0.866 * sg
                            e = np.cross(d, (0, 1, 0))
                            b = len(V)
                            V += [u * q, u * q + d * ln * 0.55 + e * w + A((0, 0.05, 0)), u * q + d * ln, u * q + d * ln * 0.55 - e * w + A((0, 0.05, 0)), u * q + d * ln * 0.5 - A((0, 0.05, 0))]
                            Fc += [(b, b + 1, b + 2, b + 3), (b, b + 4, b + 1), (b + 1, b + 4, b + 2), (b + 2, b + 4, b + 3), (b + 3, b + 4, b)]
                k.add("f", (np.array(V) * s) @ M.T + o, Fc, 0)
            me = k.mesh(f"FX_flake{i}", False)
            c.objects.link(bpy.data.objects.new(f"FX_flake{i}", me))
        return c

    # ------------------------------------------------------------------ snow that is thrown up
    def lump(self, name, half, seed=0, seg=28):
        """A lump of snow, half axes `half`, flat side down (-Z), uneven like something that fell there."""
        a, b = np.meshgrid(np.linspace(0, 2 * math.pi, seg, endpoint=False), np.linspace(0, math.pi, seg // 2 + 1))
        d = np.stack([np.sin(b) * np.cos(a), np.sin(b) * np.sin(a), np.cos(b)], -1)
        r = 1 + 0.10 * np.sin(3.1 * d[..., 0] + seed) * np.cos(2.7 * d[..., 1] - 2 * seed) + 0.06 * np.sin(6.3 * d[..., 1] + 5.1 * d[..., 2] + 3 * seed)
        V = d * r[..., None] * A(half)
        V[..., 2] = np.where(V[..., 2] < 0, V[..., 2] * 0.45, V[..., 2])
        m = seg // 2 + 1
        me = bpy.data.meshes.new(f"FX_{name}")
        me.from_pydata(V.reshape(-1, 3).tolist(), [], [(i * seg + j, (i + 1) * seg + j, (i + 1) * seg + (j + 1) % seg, i * seg + (j + 1) % seg) for i in range(m - 1) for j in range(seg)])
        me.shade_smooth()
        me.materials.append(mat_lib.get("snow_cap", size=0.25))
        return self.add(bpy.data.objects.new(f"FX_{name}", me))

    def hat_snow(self, rig, drop=None, k=(1.18, 1.35, 1.25)):
        """The snow that has collected on the hat (03's empty ATT_FX_hatsnow). drop: the frame on which it slides off. k: larger than 03's place for it: seen from above, when he is bent double,
        it must be a heap and not a white band over the brim (that looks like teeth)."""
        e = L.find_att(rig, "ATT_FX_hatsnow")
        if e is None:
            return None
        C, R = S.crumble(*S.heap(tuple(a * b for a, b in zip(e.get("half_axes", (0.11, 0.09, 0.036)), k)), 110, 1), 9)
        ob = self.add(bpy.data.objects.new("FX_hatsnow", S.solid("FX_hatsnow", C, R, h=0.0024, blend=0.005, rough=((0.0035, 0.016), (0.0020, 0.006)))))
        ob.parent = e
        if drop:
            anim.show(ob, self.a, True)
            anim.show(ob, drop, False)
        self.share_lamps(rig, [ob])
        mat_lib.snow_grains(ob, seed=99, **S.CLOSE)                                       # after share_lamps: the grains join the lamps of the piece
        return ob

    def snow_mask(self, rig, first, off):
        """What the hat drops stays on his face: a cap over brim and brow, a dab on the nose, crumbs on the cheeks, both eyes free. It slides down on `first`, sits after three frames,
        and leaves piece by piece; off: {piece: frame}. Every piece breaks into clumps of its own shape and place."""
        skin = S.Skin(rig, first + 5)
        out = []
        for i, (k, (C, R)) in enumerate(S.face_snow(skin).items()):
            f, o = off[k], C.mean(0)
            cheek = "cheek" in k
            ob = self.add(bpy.data.objects.new(f"FX_facesnow_{k}", S.solid(f"FX_facesnow_{k}", *S.crumble(C, R, i, 4 if cheek else 7), h=0.0022, blend=0.005, rough=((0.0012, 0.006),) if cheek else ((0.0035, 0.016), (0.0020, 0.006)), seed=i, about=o)))
            L._child(ob, rig, "head", skin.rest @ Matrix.Translation(o), self.a, None, "facesnow")
            at = (skin.rest @ Matrix.Translation(o)).translation
            turn = skin.rest.to_3x3()
            late = 1 if cheek else 0
            for q, (y, z, wide, tall) in enumerate(((-0.030, 0.085, 0.94, 1.12), (-0.012, 0.028, 0.97, 1.10), (0.0, -0.006, 1.05, 0.88), (0, 0.001, 0.99, 1.03), (0, 0, 1, 1))):
                anim.keys(ob, "location", [(first + late + q, at + turn @ Vector((0, y, z * (0.15 if cheek else 1))))], "LINEAR")
                anim.keys(ob, "scale", [(first + late + q, (wide, wide, tall))], "LINEAR")
            anim.show(ob, self.a, False)
            anim.show(ob, first + late, True)
            anim.show(ob, f, False)
            self._break(rig, skin, C, R, f)
            out.append(ob)
        self.share_lamps(rig, out)
        for i, ob in enumerate(out):
            mat_lib.snow_grains(ob, seed=i, **S.CLOSE)
        return out

    def lies_on(self, rig, name, skin, balls, on, off=None, bone="head", seed=0):
        """A thin layer of snow (S.dusting, S.crumbs) that rides on a bone from frame `on`; on `off` it comes loose and flies on with the speed it had."""
        C, R = balls
        if len(C) < 3:
            print(f"[film] note: no place for snow: {name}")
            return None
        o = C.mean(0)
        ob = self.add(bpy.data.objects.new(f"FX_lying_{name}", S.solid(f"FX_lying_{name}", *S.crumble(C, R, seed, 5), h=0.0024, blend=0.004, rough=((0.0014, 0.007), (0.0010, 0.004)), seed=seed, about=o)))
        L._child(ob, rig, bone, skin.rest @ Matrix.Translation(o), self.a, None, "lying")
        if on > self.a:
            anim.keys(ob, "scale", [(on, (0.90, 0.90, 0.25)), (on + 2, (1.0, 1.0, 0.8)), (on + 5, (1, 1, 1))], "LINEAR")
            anim.show(ob, self.a, False)
        anim.show(ob, on, True)
        if off:
            anim.show(ob, off, False)
            self._break(rig, skin, C, R, off, bone)
        self.share_lamps(rig, [ob])
        mat_lib.snow_grains(ob, seed=seed, **S.CLOSE)
        return ob

    def _break(self, rig, skin, C, R, f, bone="head"):
        """The balls of a piece of snow become clumps that fly on with the speed the head had there."""
        def at(q):
            self.scene.frame_set(q)
            m = rig.matrix_world @ rig.pose.bones[bone].matrix @ skin.rest
            return A([m @ Vector(c) for c in C])
        keep = self.scene.frame_current
        p0, p1 = at(f - 1), at(f)
        self.scene.frame_set(keep)
        r = np.random.default_rng(f)
        n = len(C)
        v = np.clip((p1 - p0) * FPS, -4, 4) * r.uniform(0.35, 0.8, (n, 1)) + r.normal(0, 0.35, (n, 3)) + A((0, -0.25, 0.35))
        self._pool("clump", p1, v, np.full(n, f - 0.01), 24 * r.uniform(0.7, 1.3, n), np.maximum(R, 0.006) * r.uniform(0.55, 1.05, n), W.ground_z(p1[0][0], p1[0][1]) + 0.004)

    def share_lamps(self, rig, obs):
        """08's lamps for a face reach only the meshes of that character. Snow on it must get the same light, or it is grey."""
        who = rig.name.replace("_RIG", "")
        for o in self.scene.objects:
            c = o.light_linking.receiver_collection if o.type == "LIGHT" else None
            if c is not None and any(q.name.startswith(who) for q in c.objects):
                for ob in obs:
                    if ob is not None and ob.name not in c.objects:
                        c.objects.link(ob)

    def out_of(self, word, obs):
        """These objects are not lit by the lamps whose name contains `word`. Snow in the air beside his lantern: warm light on white in a blue night gives pink crumbs (SH080 f1598)."""
        obs = [o for o in obs if o is not None]
        for l in [o for o in self.scene.objects if o.type == "LIGHT" and word in o.name.lower()]:
            c = l.light_linking.receiver_collection
            if c is None:
                c, sub = bpy.data.collections.new(f"FX_not_{word}"), bpy.data.collections.new(f"FX_out_{word}")
                c.children.link(sub)
                l.light_linking.receiver_collection = c
                c.collection_children[0].light_linking.link_state = "EXCLUDE"
            subs = [k for k, q in zip(c.children, c.collection_children) if q.light_linking.link_state == "EXCLUDE"]
            direct = [q for q in c.collection_objects if q.light_linking.link_state == "EXCLUDE"]
            to = subs[0] if subs else c if direct else None                          # a lamp that reaches only named things does not reach these anyway
            for ob in obs if to is not None else ():
                if ob.name not in to.objects:
                    to.objects.link(ob)
                if to is c:
                    next(q for i, q in enumerate(c.collection_objects) if c.objects[i] == ob).light_linking.link_state = "EXCLUDE"

    def snow_burst(self, name, frame, pos, n=60, power=1.0, radius=0.1, direction=(0, 0, 1), cone=0.7, life=26, size=0.008, puffs=True, floor=None, frames=2, cloud=1.0, hollow=0.0, hang=1.3, keep=None, dust=4):
        """Powder thrown up by a landing, a skate, a sneeze. power: speed in m/s; cloud: size and number of the soft puffs between the grains;
        hollow: half angle in the middle that stays free, for a crown of snow; hang: how long the soft puffs stay, as a share of life;
        keep(places, speeds): which grains there are at all, to leave a face free; dust: grains of dust for each lump (many fast ones blur into fog)."""
        r = np.random.default_rng(hash_text(name + str(frame)) % 2 ** 31)
        d = Vector(direction).normalized()
        q = np.array(d.to_track_quat("Z", "Y").to_matrix())
        z = r.uniform(math.cos(cone), math.cos(hollow), n)
        a = r.uniform(0, 2 * math.pi, n)
        v = np.stack([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z], 1) @ q.T * (power * r.uniform(0.35, 1.15, n))[:, None]
        p = A(pos) + r.normal(0, 1, (n, 3)) * radius * A((0.5, 0.5, 0.25))
        if keep is not None:
            q = keep(p, v)
            p, v, n = p[q], v[q], int(q.sum())
        fl = (W.ground_z(pos[0], pos[1]) if floor is None else floor) + 0.004
        self._pool(f"powder{dust}", p, v, frame + r.uniform(0, frames, n), life * r.uniform(0.6, 1.3, n), size * r.uniform(0.5, 1.5, n), fl)
        if puffs:
            m = min(max(3, int(n * cloud) // 12), 46)                                             # more than this overlap into a white wall
            i = r.integers(0, n, m)
            self._pool("cloud", p[i], v[i] * 0.55, frame + r.uniform(0, frames + 1, m), life * hang * r.uniform(0.7, 1.2, m), radius * cloud * r.uniform(0.7, 1.5, m), fl + radius * cloud * 0.3)

    def _pool(self, kind, p, v, born, life, size, floor):
        pool = self.__dict__.setdefault("pools", {}).setdefault("powder4" if kind == "powder" else kind, [])
        n = len(p)
        pool.append([np.asarray(p), np.asarray(v)] + [np.broadcast_to(np.asarray(q, float), (n,)) for q in (born, life, size, floor)])

    def finish(self):
        """Turn everything collected by snow_burst, steps and breaths into a few systems. Call it last."""
        for kind, lst in self.__dict__.get("pools", {}).items():
            P, V, b, l, s, fl = (np.concatenate([q[i] for q in lst]) for i in range(6))
            if kind.startswith("powder"):
                self.thrown(P, V, b, l, s, fl, name="powder" if kind == "powder4" else kind, dust=int(kind[6:]))
            elif kind == "clump":
                self.particles("clumps", P, V, b, l, s, S.clump_mat(), drag=1.1, accel=(0, 0, -8.5), fade=(0.0, 0.7), floor=fl, pieces=S.clumps())
            elif kind == "cloud":
                self.particles("powder_cloud", P, V, b, l, s, puff("FX_puff_snow", "#F1F5FF", 0.34, 0.05, torn=1.6, crease=0.15), drag=3.2, accel=(0, 0, -0.5), turb=0.05, grow=(0.8, 3.6), fade=(0.03, 0.08), floor=fl, wind=0.5)
            elif kind == "breath":
                dark = 1201 <= self.a <= 1824 or 1201 <= self.b <= 1824                      # in the dark act the only lamps are warm: white mist turns into brown smudges (SH090 f1824). A blue body takes the red out, a little light of its own keeps it blue-white
                mist = puff("FX_puff_breath_cold", "#86AEFF", 0.30, 0.34, shade="#4F78E0") if dark else puff("FX_puff_breath", "#EEF3FF", 0.22, 0.03)
                ob = self.particles("breath", P, V, b, l * (0.80 if dark else 1.0), s, mist, drag=3.0, accel=(0, 0, 0.25), turb=0.02, grow=(0.5, 3.0), fade=(0.10, 0.18), wind=0.4)
                for c in {o.light_linking.receiver_collection for o in self.scene.objects if o.type == "LIGHT"} - {None}:
                    if c.name.startswith("L8_LINK_CHR") and ob.name not in c.objects:      # 08's lamps for a face light its breath too, else it is a violet patch
                        c.objects.link(ob)

    @staticmethod
    def airy(ob):
        """Whatever flies is seen by the lens and by mirrors only. Its shadow and its share of the bounced light cannot be seen, but they made every ray of the frame search thousands of moving
        grains: a third of the time of a frame. (And the shadow of powder made a face grey.)"""
        if ob is not None:
            ob.visible_shadow = ob.visible_diffuse = False
        return ob

    def thrown(self, P, V, b, l, s, fl, name="powder", dust=4):
        """Snow in the air is never of one size: a few heavy clumps that fly far, flakes that tumble, and most of it dust that stops at once and hangs."""
        r = np.random.default_rng(len(P))
        n = len(P)
        u = r.random(n)
        big, fl_ = u < 0.16, (u >= 0.16) & (u < 0.40)
        k = lambda m, lo, hi, e: lo + (hi - lo) * r.random(int(m.sum())) ** e                 # many small, few large
        self.particles(f"{name}_clumps", P[big], V[big] * 1.12, b[big], l[big] * 1.15, s[big] * k(big, 0.55, 2.6, 3.0), S.clump_mat(), drag=1.0, accel=(0, 0, -8.5), fade=(0.0, 0.75), floor=fl[big], pieces=S.clumps())
        self.particles(f"{name}_flakes", P[fl_], V[fl_] * 0.95, b[fl_], l[fl_] * 1.2, s[fl_] * k(fl_, 0.5, 1.5, 2.0), snowflake(), drag=2.2, accel=(0, 0, -4.0), turb=0.06, fade=(0.0, 0.6), floor=fl[fl_], pieces=self._flake_meshes())
        m = np.repeat(np.nonzero(u >= 0.40)[0], dust)
        q = len(m)
        if not q:
            return
        self.particles(f"{name}_dust", P[m] + r.normal(0, 1, (q, 3)) * s[m][:, None] * 3, V[m] * r.uniform(0.55, 1.05, (q, 1)) + r.normal(0, 0.12, (q, 3)), b[m] + r.uniform(0, 1.0, q), l[m] * r.uniform(0.7, 1.4, q), s[m] * (0.10 + 0.26 * r.random(q) ** 2), snowflake(),
                       drag=3.4, accel=(0, 0, -2.2), turb=0.08, fade=(0.0, 0.35), floor=fl[m], min_px=0.35)

    STEPS = {"footstep_snow": (10, 0.7, 0.04), "heavy_step": (26, 1.0, 0.10), "heavy_run": (24, 1.4, 0.10), "land": (90, 2.2, 0.16), "jump": (26, 1.2, 0.08), "skate_push": (22, 1.7, 0.03),
             "skate": (16, 1.5, 0.03), "skate_stop": (110, 2.8, 0.08), "body_flop": (70, 2.0, 0.14), "snowball_hit": (60, 2.0, 0.05), "slip": (30, 1.2, 0.08), "pile_on": (60, 1.8, 0.14)}

    def steps(self, reach=45.0, most=220, skip=()):
        """A little snow for every step, push and landing that hero.py and ensemble.py have registered as a cue with a place. skip: frames that have an effect of their own."""
        n = 0
        for c in sorted(cues._list, key=lambda c: c["frame"]):
            k = next((v for q, v in self.STEPS.items() if c["name"] == q or c["name"].startswith(q)), None)
            if k is None or not any(c["pos"]) or n >= most or int(c["frame"]) in skip:
                continue
            f, p = c["frame"], Vector(c["pos"])
            m = self.cam(int(f)).inverted() @ p
            if -m.z < 0.3 or -m.z > reach or abs(m.x) > -m.z or abs(m.y) > -m.z:
                continue
            s = 0.4 + 0.6 * c["strength"]
            up = (0, 0, 1)
            z = W.ground_z(p.x, p.y)
            self.snow_burst(f"step{c['name']}", f, (p.x, p.y, max(p.z, z) + 0.01), int(k[0] * s) + 3, k[1] * s, k[2], up, 1.0, floor=min(p.z, z) if p.z > z + 0.3 else z)
            n += 1
        return n

    def breaths(self, plan, skip=()):
        """plan: {character id: [frames] or [(frame, strength)]}. Cues named breath_out with a place are added by themselves, but not on the frames in skip."""
        for c in list(cues._list):
            if c["name"] == "breath_out" and any(c["pos"]) and int(c["frame"]) not in skip:
                self._breath_at(c["frame"], A(c["pos"]), None, c["strength"])
        want = []
        for who, fr in plan.items():
            rig = self.objs.get(who) if isinstance(who, str) else who
            if rig is not None:
                want += [(int(f[0]) if hasattr(f, "__len__") else int(f), rig, f[1] if hasattr(f, "__len__") else 1.0) for f in fr]
        for f, rig, s in sorted(want, key=lambda w: w[0]):
            if self.a <= f <= self.b:
                p, d = mouth(rig, f)
                self._breath_at(f, p, d, s, rig.get("film_height", 1.0))

    def _breath_at(self, f, p, d, s=1.0, h=1.2):
        r = np.random.default_rng(int(f) * 31 + 7)
        n = 7
        d = A(d) if d is not None else A((0, -1, 0))
        k = (0.45 + 0.35 * h)
        v = d * 0.55 * k * r.uniform(0.6, 1.15, (n, 1)) + r.normal(0, 0.05, (n, 3)) + A((0, 0, -0.03))
        self._pool("breath", p + d * 0.02 * k + r.normal(0, 0.006, (n, 3)), v, f + np.linspace(0, 9, n), 30 * r.uniform(0.7, 1.2, n), 0.028 * k * (0.6 + 0.6 * s) * r.uniform(0.7, 1.2, n), -1e4)

    # ------------------------------------------------------------------ smoke and steam
    def chimney_places(self, most=40):
        """[(x, y, z, r)]: ATT_chimney_ empties of 05, else assets/05/chimneys.json, else guesses on the stand-in houses."""
        out = []
        for k, o in self.objs.items():
            if k.startswith("ATT_chimney_"):
                out.append((*o.matrix_world.translation, 0.16 if "bakery" not in k else 0.20))
        p = ROOT / "assets" / "05" / "chimneys.json"
        if not out and p.exists():
            out = [tuple(c[:4]) for c in json.loads(p.read_text("utf-8"))["chimneys"]]
        if not out:
            out = [(-9.6, -28.0, 9.0, 0.2)] + [(sx * (7.6 + (i % 3) * 0.5), -88 + 6.6 * i, 8.2 + 0.5 * (i % 2), 0.16) for i in range(9) for sx in (-1, 1)]
            out += [(28 * math.sin(a), 28 * -math.cos(a), 8.5, 0.16) for a in np.linspace(0.6, 5.7, 12)]
        out.sort(key=lambda c: abs(c[0] + 12) + abs(c[1] + 27) > 6)
        return out[:most]

    def chimneys(self, every=9, most=40, life=150, only=None):
        """Smoke in the colours of its place: gold from the windows below while it is young, aurora on its upper side. In the dark act only the moon."""
        pl = [c for c in self.chimney_places(most) if only is None or only(c)]
        r = np.random.default_rng(77)
        P, V, b, s = [], [], [], []
        for i, (x, y, z, rad) in enumerate(pl):
            o = (i * 5.7) % every
            for f in np.arange(math.floor((self.a - life - o) / every) * every + o, self.b + 1, every):
                P.append((x + r.normal(0, rad * 0.2), y + r.normal(0, rad * 0.2), z))
                V.append((r.normal(0, 0.05), r.normal(0, 0.05), r.uniform(0.75, 1.0)))
                b.append(f)
                s.append(rad * r.uniform(0.8, 1.1))
        if P:
            self.particles("chimney_smoke", P, V, b, life, s, puff("FX_puff_smoke_dark", "#C9CFE0", 0.60, 0.02, sky=("#4F7BD8", "#6A5BD0", 0.10)) if 1201 <= self.a <= 1824 else
                           puff("FX_puff_smoke", "#B4D2EC", 0.62, 0.03, shade="#4C6CC0", under=("#FFC94A", 0.62), sky=("#1FE0BC", "#6E74FF", 0.42)), drag=0.5, accel=(0, 0, 0.12), turb=0.16, freq=0.22, grow=(0.9, 5.2), fade=(0.04, 0.10), wind=0.9)

    def rail_dist(self, f):
        """`dist` of the train at any frame, also before and after the shot (it goes on at its first and last speed)."""
        c = self.objs["CTRL_PRP_train"]
        g = lambda q: anim.evaluate(c, '["dist"]', q, 1, c["dist"])
        if f < self.a:
            return g(self.a) + (f - self.a) * (g(self.a + 1) - g(self.a))
        if f > self.b:
            return g(self.b) + (f - self.b) * (g(self.b) - g(self.b - 1))
        return g(f)

    def train_steam(self, life=85, per=9):
        """One ball of steam from the chimney for each beat, wisps from the cylinders. It stays where it was blown into the air."""
        if "CTRL_PRP_train" not in self.objs:
            return
        F = np.arange(self.a - life, self.b + 1)
        d = np.array([self.rail_dist(int(f)) for f in F])
        if abs(d[-1] - d[0]) < 0.5:
            return
        r = np.random.default_rng(88)
        P, V, b, s, l = [], [], [], [], []
        low = [[], [], [], [], []]
        beats = list(L.train_chuffs(d, int(F[0])))
        for j, (f, m) in enumerate(beats[:-1]):                                      # between two beats it goes on breathing, so that the balls hang together as one plume
            f2, m2 = beats[j + 1]
            for u in (np.arange(6) + r.random(6)) / 6:
                q = L.train_point("loco", m + (m2 - m) * u, Z.STACK_TOP)
                yaw = L.train_pose(m)[1]
                P.append(q + r.normal(0, 0.06, 3))
                V.append(A((math.sin(yaw), -math.cos(yaw), 0)) * ((m2 - m) / max(f2 - f, 1) * FPS * 0.35) + A((r.normal(0, 0.5), r.normal(0, 0.5), r.uniform(2.4, 4.8))))
                b.append(f + (f2 - f) * u)
                s.append(0.13 + 0.17 * r.random() ** 1.3)
                l.append(life * r.uniform(0.45, 1.0))
        for f, m in beats:
            top = L.train_point("loco", m, Z.STACK_TOP)
            sp = (float(np.interp(f + 1, F, d)) - float(np.interp(f, F, d))) * FPS
            yaw = L.train_pose(m)[1]
            go = A((math.sin(yaw), -math.cos(yaw), 0)) * sp * 0.35
            for i in range(per):                                                    # one head and smaller billows round it, so that a beat is a cauliflower and not a string of pearls
                w = r.normal(0, 1, 3) * A((1, 1, 0.8))
                head = i < 2
                P.append(top + r.normal(0, 0.06, 3))
                V.append(go + A((0, 0, r.uniform(4.6, 5.4))) + w * (0.35 if head else 0.95))
                b.append(f + r.uniform(0, 1.2 if head else 2.5))
                s.append(r.uniform(0.30, 0.38) if head else 0.12 + 0.17 * r.random() ** 1.4)
                l.append(life * (r.uniform(0.9, 1.1) if head else r.uniform(0.45, 0.95)))
            for side in (-1, 1):
                q = L.train_point("loco", m, (Z.CYLINDER[0] * side, Z.CYLINDER[1], Z.CYLINDER[2]))
                left = A((math.cos(yaw), math.sin(yaw), 0)) * side
                for _ in range(5):                                                  # a hiss, not a billow: wide, thin, soon gone
                    low[0].append(q + r.normal(0, 0.05, 3))
                    low[1].append(go + left * r.uniform(0.8, 3.6) + A((0, 0, r.uniform(-0.1, 0.7))) + r.normal(0, 0.3, 3))
                    low[2].append(f + r.uniform(0, 4))
                    low[3].append(r.uniform(0.09, 0.19))
                    low[4].append(26 * r.uniform(0.5, 1.2))
        self.particles("train_hiss", low[0], low[1], low[2], low[4], low[3], puff("FX_puff_hiss", "#EEF1FA", 0.34, 0.03, torn=1.7, crease=0.15), drag=3.0, accel=(0, 0, 0.5), turb=0.12, grow=(0.6, 4.2), fade=(0.05, 0.12), wind=0.9)
        self.particles("train_steam", P, V, b, l, s, puff("FX_puff_steam", "#F6F8FF", 0.85, 0.05, crease=0.42, shade="#7F96EA", under=("#FF8A84", 0.30, 0.45, 0.97), sky=("#1FE0BC", "#8F78FF", 0.15)), drag=2.0, accel=(0, 0, 0.7), turb=0.22, freq=0.35, grow=(0.8, 4.0), fade=(0.02, 0.10), wind=0.9)

    def lens_wipe(self, first, last, name="lens_wipe", n=66, colour="#B4C6F8", peak=None, warm=0, engine=False):
        """Steam the camera flies through. Billows stand one and a half to four metres ahead of the lens, so that each is seen as a shape before it swallows the picture; thickest round `peak`.
        warm: 1 = a fire lights them from the right of the lens, -1 from the left, moon from the other side. The two lamps ride with the lens and reach nothing else.
        engine: the first billows shoot out of the engine's near cylinder instead of appearing in the air, where each one alone looks like a soap bubble."""
        r = np.random.default_rng(first)
        peak = (first + last) / 2 if peak is None else peak
        f = np.clip(r.normal(peak, (last - first) / 5.0, n), first, last - 1)
        d = r.uniform(1.6, 3.8, n)
        U = []                                                                      # direction of each: thick in drifts, with gaps between them (08: never more than two thirds of the picture, train and lake stay in sight)
        while len(U) < n:
            u, v = r.normal(0, 0.40), r.normal(0, 0.20)
            if math.sin(6.4 * u + 2.2 * v + 0.9) + math.sin(8.5 * v - 3.1 * u + 2.4) + 0.5 * math.sin(11.0 * u + 1.7) > 0.15:
                U.append((u, v))
        P = np.array([self.cam(float(q)) @ Vector((u * w, v * w, -w)) for (u, v), q, w in zip(U, f, d)])
        size = d * (0.085 + 0.105 * r.random(n) ** 1.4)                            # small enough that no single one fills the picture
        ride = np.array([(np.array(self.cam(min(float(q) + 1, self.b)).translation) - np.array(self.cam(float(q) - 1).translation)) * FPS / 2 for q in f]) * (0.62 / 0.84)          # the lens drags the steam along at 0.6 of its own speed, else it is a smear
        V = ride + r.normal(0, 0.25, (n, 3)) + A((0, 0, 0.3))
        S = P - V * 0.273                                                          # where each is born, 7 frames before the lens meets it
        if engine:
            for i, q in enumerate(f - 7):
                m = float(np.interp(q, [math.floor(q), math.floor(q) + 1], [self.rail_dist(math.floor(q)), self.rail_dist(math.floor(q) + 1)]))
                eye = np.array(self.cam(float(q)).translation)
                jet = min((L.train_point("loco", m, (Z.CYLINDER[0] * k, Z.CYLINDER[1], Z.CYLINDER[2])) for k in (-1, 1)), key=lambda w: np.linalg.norm(w - eye))
                S[i] += (jet + r.normal(0, 0.16, 3) - S[i]) * np.interp(q, [first - 6, first - 2], [0.92, 0.2])
            V = (P - S) / 0.273
        ob = self.particles(name, S, V, f - 7, 13, size, puff("FX_puff_wipe", colour, 0.88, 0.05, lumps=3.0, crease=0.95, soft=True, shade="#4258C4", near=(0.45, 2.0)), drag=0.5, turb=0.1, grow=(0.12, 1.35), fade=(0.06, 0.62))
        F = np.arange(max(self.a, first - 6), min(self.b, last + 6) + 1)
        k, thick = warm or 1, [first + 2, first + 5, last + 2, last + 5]               # colours come in only while the steam fills the whole picture, or it is one flat grey (00): gold from the train low on the near side, teal and rose from sky and village on the far side
        always, late = ([first - 6, first, last, last + 6], [0, 1, 1, 0]), (thick, [0, 1, 1, 0])
        for nm, col, at, e, (when, lv) in (("wipe_fire", "#FFCB74", (2.45 * k, -1.0, -2.6), 120.0 if warm else 0.0, ([first - 6, first, first + 2, first + 5, last + 6], [0, 1, 1, 0.25, 0])),
                                           ("wipe_moon", "#E4EEFF", (-2.2 * k, 2.4, -1.4), 420.0, ([first - 6, first, first + 2, first + 5, last, last + 6], [0, 1, 1, 0.38, 0.38, 0])),
                                           ("wipe_lamp", "#FFE3B4", (0.75 * k, 0.05, -2.9), 85.0 if warm else 0.0, always),
                                           ("wipe_white", "#F4F8FF", (0.05 * k, 0.35, -1.9), 34.0, late),
                                           ("wipe_gold", "#FFB52E", (-1.75 * k, -1.05, -2.1), 520.0 if warm else 0.0, late),
                                           ("wipe_teal", "#12D6C2", (1.75 * k, 1.15, -2.2), 400.0 if warm else 0.0, late),
                                           ("wipe_rose", "#FF4A90", (2.35 * k, 0.15, -2.6), 330.0 if warm else 0.0, late)):
            if not e:
                continue
            l = self.light(nm, col, 0.25, shadow=False)
            only = bpy.data.collections.new(f"FX_only_{name}_{nm}")
            only.objects.link(ob)
            l.light_linking.receiver_collection = only
            self.bake(l, "location", np.array([self.cam(int(q)) @ Vector(at) for q in F]), first=int(F[0]))
            self.bake(l.data, "energy", e * np.interp(F, when, lv), first=int(F[0]))

    def off_face(self, p, v, born, rig, frames, drag=1.6, g=-7.5, radius=0.55):
        """Which thrown grains stay out of the space between the lens and a character on these frames (same closed form as `powder`)."""
        keep = np.ones(len(p), bool)
        for f in frames:
            e = np.array(self.cam(int(f)).translation)
            h = np.array(anim.root_matrix(rig, int(f)).translation) + A((0, 0, 0.65))
            d = np.linalg.norm(h - e)
            u = (h - e) / d
            t = np.maximum(0, (f - born) / FPS)[:, None]
            k = (1 - np.exp(-drag * t)) / drag
            q = p + v * k + A((0, 0, g)) * (t - k) / drag - e
            along = q @ u
            side = np.linalg.norm(q - along[:, None] * u, axis=1)
            keep &= ~((t[:, 0] > 0) & (along > 0) & (along < d + 0.2) & (side < radius * np.clip(along / d, 0.15, 1)))
        return keep

    # ------------------------------------------------------------------ where people are
    def hero_pos(self, f):
        m = self.objs.get("CHR_marmalade")
        return tuple(anim.root_matrix(m, f).translation) if m else W.MARMALADE_MARK

    def sample(self, frames, fn):
        """fn() at each frame with the scene evaluated there. Slow (the whole scene moves), so only for a handful of frames."""
        keep, out = self.scene.frame_current, []
        for f in frames:
            self.scene.frame_set(int(f))
            out.append(fn())
        self.scene.frame_set(keep)
        return out

    def sparks(self, name, frame, pos, n=26, power=1.6, life=20, size=0.004, spread=0.4, color=None, frames=2):
        r = np.random.default_rng(hash_text(name) % 2 ** 31)
        v = sphere_dirs(n, r, -spread) * (power * r.uniform(0.3, 1.0, n))[:, None]
        return self.particles(name, np.tile(A(pos), (n, 1)), v, frame + r.uniform(0, frames, n), life * r.uniform(0.5, 1.2, n), size * r.uniform(0.6, 1.4, n), color or dust(), drag=2.4,
                              accel=(0, 0, -4.5), fade=(0.02, 0.35), min_px=0.5)


# ================================================================== the lantern
def flame_level(f):
    """`flame` of the hand lantern on any frame, with its small flicker."""
    P = lambda pts: float(np.interp(f, [p[0] for p in pts], [p[1] for p in pts]))
    k = P([(1200, 0.94), (1203, 0.42), (1211, 0.50), (1230, 0.90), (1296, 0.88), (1400, 0.84), (1409, 1.0), (1440, 0.95), (1583, 0.93), (1589, 0.36), (1599, 0.42), (1604, 1.0), (1622, 0.94),
           (1744, 0.94), (1757, 1.0), (1760, 0.85), (1761, 0.0), (1828, 0.0), (1831, 1.0), (1850, 0.94)])
    if k < 0.02:
        return 0.0
    return max(0.0, min(1.0, k + 0.05 * L._noise(f, 11, 5.0) + 0.03 * L._noise(f, 12, 2.0)))


def door_level(f):
    return float(np.interp(f, [1716, 1722, 1733, 1738, 1826, 1834, 1838, 1841], [0, 0.18, 1.0, 0.94, 0.94, 0.3, 0.06, 0.0]))


def lean_kick(f):
    return math.exp(-max(0, f - 1201) / 10) if 1201 <= f < 1260 else 0.0


# ================================================================== helpers for faces
def hash_text(s):
    h = 2166136261
    for ch in str(s):
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    return h


def mouth(rig, f):
    """(place, direction) of the breath of a character on a frame. ATT_FX_breath if the character has one, else in front of the jaw."""
    sc = bpy.context.scene
    if sc.frame_current != f:
        sc.frame_set(f)
    e = L.find_att(rig, "ATT_FX_breath")
    if e is not None:
        m = e.matrix_world
        return np.array(m.translation), np.array((m.to_3x3() @ Vector((0, -1, 0))).normalized())
    pb = rig.pose.bones.get("head")
    b = rig.data.bones
    j = b["jaw"].tail_local if "jaw" in b else pb.bone.tail_local
    h = rig.get("film_height", 1.0)
    m = rig.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted()
    return np.array(m @ Vector((j.x, j.y - 0.035 * h, j.z + 0.01 * h))), np.array((m.to_3x3() @ Vector((0, -1, -0.15))).normalized())


def breath(rig, frames, strength=1.0, where=None):
    """fx_lib.breath: clouds made at once, for modules other than fx.py."""
    sc = bpy.context.scene
    fx = Fx.__new__(Fx)
    fx.scene, fx.F, fx.a, fx.b = sc, np.arange(sc.frame_start, sc.frame_end + 1), sc.frame_start, sc.frame_end
    fx.col, fx.objs = sc.collection, {}
    fr = [int(f) for f in frames if sc.frame_start <= f <= sc.frame_end]
    if not fr:
        return None
    keep = sc.frame_current
    for f in sorted(fr):
        p, d = (A(where), None) if where is not None else mouth(rig, f)
        fx._breath_at(f, p, d, strength, rig.get("film_height", 1.0))
    sc.frame_set(keep)
    P, V, b, l, s, fl = (np.concatenate([q[i] for q in fx.pools["breath"]]) for i in range(6))
    return fx.particles(f"breath_{rig.name}", P, V, b, l, s, puff("FX_puff_breath", "#EEF3FF", 0.26, 0.03), drag=3.0, accel=(0, 0, 0.25), turb=0.02, grow=(0.5, 3.0), fade=(0.10, 0.18), wind=0.4)


# ================================================================== the snow globe: one storm, two sizes (SH150 at 1:1 round the village, SH150B at 1:1000 inside the glass)
JOIN = [(3062, 1.0), (3070, 1.7), (3076, 1.7), (3096, 1.0)]                      # flakes are largest round the hidden cut f3072/f3073, the same numbers in both halves


def globe_snow(fx, scale=1.0, centre=None, n=9000, show=None, size=0.30):
    """Snow that swirls inside the globe and settles down. In village metres it is the same storm in both halves of SH150: only scale and centre differ, so that the
    cut on f3073 matches flake for flake. centre: world place of the middle of the globe (village point (0, -60, 30))."""
    c0 = A(W.GLOBE_VILLAGE_POINT if centre is None else centre)
    f = np.arange(2900, 3340, dtype=float)
    spin = np.interp(f, [2900, 3010, 3060, 3073, 3120, 3216, 3340], [0.10, 0.12, 0.62, 0.70, 0.34, 0.12, 0.08])          # radians per second near the axis
    lift = np.interp(f, [2900, 3020, 3055, 3080, 3130, 3216, 3340], [-0.9, -0.9, 3.0, 2.2, -2.0, -2.6, -2.6])               # metres per second, village scale
    S, H = np.cumsum(spin) / FPS, np.cumsum(lift) / FPS
    R, z0 = W.GLOBE_RADIUS / W.GLOBE_SCALE * 0.975, -W.GLOBE_VILLAGE_POINT[2]
    r = np.random.default_rng(3073)
    rad = R * np.sqrt(r.random(n)) * 0.985
    me = cloud_mesh(f"FX_globe_snow_{fx.shot.id}", np.zeros((n, 3)), rad=rad, ang=r.uniform(0, 2 * math.pi, n), h=r.random(n), r1=r.random(n), r2=r.random(n), top=np.sqrt(np.maximum(0, R * R - rad * rad)))
    ob = fx.add(bpy.data.objects.new(me.name, me))
    g = Graph(me.name)
    (sp, ks), (hh, kh), (sh, kv) = g.prop("spin"), g.prop("lift"), g.prop("show")
    q, a0, h, r1, r2, top = (g.attr(k) for k in ("rad", "ang", "h", "r1", "r2", "top"))
    t = g.frame() / FPS
    an = a0 + sp * (1.25 - (q / R) * 0.65 + r1 * 0.35)
    low = g.max(-top, z0)
    span = top - low
    u = g.fract(h + hh * (0.7 + r2 * 0.6) / g.max(span, 6.0))
    z = low + span * u
    wob = am = 1.4
    x = g.sin(an) * q + g.sin(t * (0.7 + r1) + r2 * 40.0) * am
    y = -g.cos(an) * q + g.cos(t * (0.6 + r2) + r1 * 37.0) * am
    d = g.sqrt(x * x + y * y + z * z)
    vis = g.step(d, R, R * 0.96) * g.step(u, 0.0, 0.04) * g.step(u, 1.0, 0.96) * sh
    p = g.xyz(x * scale + c0[0], y * scale + c0[1], z * scale + c0[2])
    info = g.object(fx.scene.camera)
    near = g.length(g.op("SUBTRACT", p, X(g, info.outputs["Location"], True)))
    vis = vis * g.step(near, 1.5 * scale, 6.0 * scale)
    geo = g.points(g.geo, p, vis * (0.45 + r1 * r1 * 0.9) * (size * scale))
    geo = g.store(geo, "gold", 0.18)
    g.out(g.material(geo, snowflake()))
    m = attach(ob, g.t)
    for k, v in ((ks, np.interp(fx.F, f, S)), (kh, np.interp(fx.F, f, H)), (kv, np.ones(len(fx.F)) if show is None else np.interp(fx.F, [s[0] for s in show], [s[1] for s in show]))):
        anim.bake(ob, f'modifiers["{m.name}"].properties.inputs.{k}.value', 0, fx.a, v)
    me.materials.append(snowflake())
    if show is not None:
        fx.hide_unless(ob, np.interp(fx.F, [s[0] for s in show], [s[1] for s in show]) > 0)
    if np.interp(fx.F, f, spin).max() < 0.2:
        ob.cycles.use_motion_blur = False
    return ob


def glare(fx, depth, star=None):
    """A gleam of light that slides over the glass and hides the cut on f3073; the same path on the screen in both halves. star: its place (one, or one per frame of the shot): round it the white is
    brighter and golden, so that one falls out of light and not out of fog (00)."""
    F = np.arange(max(fx.a, 3056), min(fx.b, 3096) + 1)
    if len(F) < 2:
        return
    lv = np.interp(F, [3056, 3066, 3070, 3076, 3082, 3096], [0, 0.55, 1.0, 1.0, 0.5, 0])
    if star is not None:
        at, eye = np.broadcast_to(np.asarray(star, float), (len(fx.F), 3))[F - fx.a], np.array([A(fx.cam(int(f)).translation) for f in F])
        to = at - eye
        ob = fx.ball("glare_star", 1.0, glowball("FX_glare_star", "#FFBE5C", 1.5, fall=5.0), seg=32)
        fx.bake(ob, "location", eye + to / np.linalg.norm(to, axis=1)[:, None] * depth * 1.05, first=int(F[0]))
        fx.bake(ob, "scale", np.stack([np.array([0.42 * depth * 36.0 / fx.cam.lens(int(f)) for f in F])] * 3, 1), first=int(F[0]))
        ob["level"] = 0.0
        fx.bake(ob, '["level"]', np.interp(F, [3056, 3066, 3071, 3075, 3086], [0, 0.35, 1.0, 1.0, 0]), first=int(F[0]))
        anim.show(ob, fx.a, fx.a >= int(F[0]))
        anim.show(ob, int(F[0]), True)
        if F[-1] < fx.b:
            anim.show(ob, int(F[-1]) + 1, False)
    for i, (x0, x1, y0, y1, k) in enumerate(((0.18, 0.80, 0.80, 0.46, 0.75), (0.86, 0.34, 0.20, 0.62, 0.48))):
        ob = fx.ball(f"glare{i}", 1.0, glowball("FX_glare", "#E2ECFF", 0.95, fall=5.0), seg=32)
        t = (F - 3056) / 40.0
        fx.bake(ob, "location", np.array([fx.cam.at(int(f), x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, depth) for f, q in zip(F, t)]), first=int(F[0]))
        fx.bake(ob, "scale", np.stack([np.array([k * depth * 36.0 / fx.cam.lens(int(f)) for f in F]) * (0.6 + 0.5 * lv)] * 3, 1), first=int(F[0]))
        ob["level"] = 0.0
        fx.bake(ob, '["level"]', lv, first=int(F[0]))
        anim.show(ob, fx.a, fx.a >= int(F[0]))
        anim.show(ob, int(F[0]), True)
        if F[-1] < fx.b:
            anim.show(ob, int(F[-1]) + 1, False)


# ================================================================== fireworks
def shape_points(kind, n, r):
    """Points (x, z) of a picture about 1 across from the middle to its edge."""
    if kind == "star":
        p = np.vstack([along(star_path(5, 1.0, 0.44), int(n * 0.7)), along(star_path(5, 0.52, 0.23), n - int(n * 0.7))])
    elif kind == "snowflake":
        seg = []
        for i in range(6):
            a = i * math.pi / 3
            u = A((math.sin(a), math.cos(a)))
            seg.append((A((0, 0)), u))
            for q, ln in ((0.42, 0.30), (0.70, 0.24)):
                for s in (-1, 1):
                    b = a + s * math.pi / 3
                    seg.append((u * q, u * q + A((math.sin(b), math.cos(b))) * ln))
        ln = np.array([np.linalg.norm(b - a) for a, b in seg])
        c = np.maximum(3, (n * ln / ln.sum())).astype(int)
        p = np.vstack([a + (b - a) * np.linspace(0, 1, k)[:, None] for (a, b), k in zip(seg, c)])
    else:                                                          # a cat's paw: one big pad, four toes
        blobs = [((0.0, -0.42), (0.50, 0.38))] + [((x, z), (0.165, 0.235)) for x, z in ((-0.74, 0.12), (-0.27, 0.62), (0.27, 0.62), (0.74, 0.12))]          # a clear gap between the toes, or they run into one cloud (00)
        area = np.array([b[0] * b[1] + 0.05 for _, b in blobs])
        p = []
        for (c, b), k in zip(blobs, (n * area / area.sum()).astype(int)):
            a, q = np.linspace(0, 2 * math.pi, k, endpoint=False), np.where(np.arange(k) % 3 == 0, np.sqrt(r.random(k)) * 0.8, 1.0)
            p.append(A(c) + np.stack([b[0] * q * np.sin(a), b[1] * q * np.cos(a)], 1))
        p = np.vstack(p)
    return p


def firework(fx, frame, kind, pos, facing, size, colors, n=1500, rise=26, dot=1.0):
    """A rocket goes up for `rise` frames, bursts on `frame` into a picture that faces the point `facing`, hangs, and sinks as glowing dust."""
    r = np.random.default_rng(int(frame))
    pos, look = A(pos), Vector(A(facing) - A(pos)).normalized()
    M = np.array(look.to_track_quat("-Y", "Z").to_matrix())
    drag, k = 3.0, 1.0
    p2 = shape_points(kind, n, r) * size
    T = np.stack([p2[:, 0], r.normal(0, 0.03 * size, len(p2)), p2[:, 1]], 1) @ M.T
    q = p2 / size                                                  # the parts of the picture: pad and toes, heart and tips of the flake, outer and inner line of the star
    part = (((q[:, 0] / 0.53) ** 2 + ((q[:, 1] + 0.42) / 0.41) ** 2 > 1.0) if kind == "paw" else np.hypot(q[:, 0], q[:, 1]) > 0.60 if kind == "snowflake" else np.arange(len(q)) >= int(n * 0.7)).astype(int)
    v, b, l, s = r.uniform(0.96, 1.04, (len(p2), 1)), frame + r.uniform(0, 1.2, len(p2)), r.uniform(52, 84, len(p2)), size * 0.0085 * dot * r.uniform(0.7, 1.4, len(p2))
    for i in (0, 1):                                               # strength 7.5: brighter, and AgX turns the drawing white
        o = part == i
        fx.particles(f"fire_{kind}{i}", np.tile(pos, (o.sum(), 1)), T[o] * drag * v[o], b[o], l[o], s[o], dust(f"FX_fire_{kind}{i}", *colors[i], 7.5), drag=drag,
                     accel=(0, 0, -1.6 * size / 22), turb=0.02 * size, fade=(0.005, 0.42), min_px=0.8, twinkle=0.35)
    (hot, col, cool), mat = colors[0], dust(f"FX_fire_{kind}_spray", *colors[2], 9)
    m = 420                                                        # glitter all round, so that it is a firework first and a drawing second
    d = sphere_dirs(m, r)
    fx.particles(f"fire_{kind}_spray", np.tile(pos, (m, 1)), d * (size * drag * r.uniform(0.5, 1.35, m))[:, None], frame + r.uniform(0, 1.5, m), r.uniform(18, 50, m), size * 0.0055, mat, drag=drag, accel=(0, 0, -2.0 * size / 22), fade=(0.005, 0.3), min_px=0.6,
                 twinkle=0.7)
    m = 300
    u = r.random(m)
    st = pos + A((r.normal(0, 2.0), r.normal(0, 2.0), -1.9 * size - 8))
    way = lambda q: st + (pos - st) * (1 - (1 - q[:, None]) ** 1.7)
    fx.particles(f"fire_{kind}_trail", way(u) + r.normal(0, 0.01 * size, (m, 3)), A((0, 0, -1.2)) + r.normal(0, 0.5, (m, 3)), frame - rise + rise * u, r.uniform(8, 20, m), size * 0.0065 * r.uniform(0.6, 1.2, m), dust("FX_fire_trail", strength=16), drag=1.5,
                 accel=(0, 0, -2), fade=(0.01, 0.2), min_px=0.6, twinkle=0.5)
    l = fx.light(f"firework_{kind}", col, size * 0.25)
    l.location = pos + A(look) * size * 0.3
    t = fx.F - frame
    fx.bake(l.data, "energy", np.where(t < 0, 0.0, np.interp(t, [0, 1, 6, 30, 60], [0.5, 1.0, 0.75, 0.28, 0.0])) * 900 * size ** 2 * k)
    fx.cue(frame - rise, "firework_launch", tuple(st), 0.5)
    fx.cue(frame, "firework_burst", tuple(pos), 1.0, shape=kind)


# ================================================================== the title
def title(fx, text="Merry Christmas", first=3217, last=3264, width=0.80, y=0.50):
    """Gold stardust writes the words: a small comet runs along the strokes, the dust it sheds gathers into the line and stays there. No font: lib/fx_script.py.
    The camera of 08 drifts and keeps its focus on a plane in front of the lens, so the title is built in the camera's own axes and rides with it."""
    from lib.fx_script import strokes
    st, w = strokes(text, n=14, wide=1.17)
    cam, before = Matrix.Identity(4), set(fx.col.objects)
    world = lambda q: tuple(fx.cam(last) @ Vector(q))
    depth = fx.cam.focus(last) if fx.scene.camera.data.dof.use_dof else 2.5
    k = depth * 36.0 / fx.cam.lens(last)
    u = width * k / w
    lay = lambda q, z=0.0: np.array([cam @ Vector(((a - w / 2) * u, (b - 0.75) * u + (y - 0.5) * k * 804 / 1920, -depth + z)) for a, b in q])
    ln = [np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s, axis=0), axis=1))]) for s in st]
    gap = 0.9                                                      # the pen flies from stroke to stroke
    tot = sum(q[-1] for q in ln) + gap * (len(st) - 1)
    when, s0 = [], 0.0
    for q in ln:
        when.append(first + (last - first) * (s0 + q) / tot)
        s0 += q[-1] + gap
    r = np.random.default_rng(3217)
    P, V, b, l, s = [], [], [], [], []
    drag = 2.6

    def brush(q, a):
        """Half width of the stroke at each of its points: thick on the way down, thin on the way up, pointed at both ends, as a brush writes. An even width looked like a pipe cleaner."""
        dy = np.gradient(q[:, 1]) / np.maximum(np.linalg.norm(np.gradient(q, axis=0), axis=1), 1e-9)
        k = np.clip((0.35 - dy) / 1.2, 0, 1)
        k = np.convolve(np.pad(k * k * (3 - 2 * k), 4, mode="edge"), np.ones(9) / 9, mode="valid")
        end = np.minimum(1, np.minimum(a, a[-1] - a) / min(0.22, a[-1] / 2.2) * 0.85 + 0.15)
        return (0.30 + 1.25 * k) * end

    for q, a, t in zip(st, ln, when):
        n = max(60, int(1150 * a[-1]))
        fat = brush(q, a)
        d = np.sort(r.random(n)) * a[-1]
        c = np.stack([np.interp(d, a, q[:, 0]), np.interp(d, a, q[:, 1])], 1)
        p = lay(c) + r.normal(0, 0.023 * u, (n, 3)) * (np.interp(d, a, fat) * np.where(r.random(n) < 0.86, 1.0, r.uniform(1.8, 4.2, n)))[:, None]          # most lies in the stroke, some floats round it
        off = r.normal(0, 0.40 * u, (n, 3))
        P.append(p + off), V.append(-off * drag), b.append(np.interp(d, a, t) + r.uniform(-1, 2, n)), l.append(r.uniform(170, 700, n)), s.append(u * (0.0048 + 0.021 * r.random(n) ** 5))          # each grain cools at its own pace: that makes many golds
        # shed dust that does not stay
        m = n // 7
        i = r.integers(0, n, m)
        P.append(p[i]), V.append(r.normal(0, 0.8 * u, (m, 3)) + A(cam.to_3x3() @ Vector((0, -0.35 * u, 0)))), b.append(b[-1][i] + r.uniform(0, 3, m)), l.append(r.uniform(18, 60, m)), s.append(u * 0.013 * r.uniform(0.5, 1.4, m))
        line = lay(q, -0.004)                                       # a fine thread of light under the dust, so that every letter can be read
        up = A(cam.to_3x3() @ Vector((0, 0, 1)))
        T = np.gradient(line, axis=0)
        sd = np.cross(T, up)
        sd /= np.maximum(np.linalg.norm(sd, axis=1), 1e-9)[:, None]
        wd = u * 0.044 * fat[:, None]
        Vv = np.stack([line - sd * wd, line, line + sd * wd], 1).reshape(-1, 3)
        Fc = [(3 * i + j, 3 * i + j + 1, 3 * i + 4 + j, 3 * i + 3 + j) for i in range(len(line) - 1) for j in (0, 1)]
        c0 = fx.empty(f"title_{len(P)}", front=0.0)
        fx.bake(c0, '["front"]', (fx.F - first) / 100.0)
        fx.sheet(f"title_line_{len(P)}", Vv, Fc, np.repeat((t - first) / 100.0, 3), np.tile([1.0, 0.0, 1.0], len(line)), front_sheet(f"FX_title_{len(P)}", c0, "front", 60.0, color="#FFA21C", strength=1.2, lead=0.02, ragged=0.0))
        halo = line + A((0, 0, -0.03 * u))                          # a soft warm glow behind each stroke: it holds the grains together when the picture is small (a telephone)
        Vh = np.stack([halo - sd * wd * 3.6, halo, halo + sd * wd * 3.6], 1).reshape(-1, 3)
        fx.sheet(f"title_halo_{len(P)}", Vh, Fc, np.repeat((t - first) / 100.0, 3), np.tile([1.0, 0.0, 1.0], len(line)), front_sheet(f"FX_title_halo_{len(P)}", c0, "front", 60.0, color="#FF8E2C", hot="#FFA040", strength=0.42, lead=0.10, ragged=0.0))
    P, V = np.concatenate(P), np.concatenate(V)
    b, l, s = np.concatenate(b), np.concatenate(l), np.concatenate(s)
    g = r.random(len(b))                                           # most grains are gold; a few flash white, each for a moment; one in nine has the colour of an ornament
    for nm, o, big, mat, tw in (("dust", g >= 0.18, 1.0, dust("FX_dust_title", "#FFAE1E", "#FF9410", "#F06A04", 1.9), 0.75),
                                ("glints", g < 0.07, 1.25, dust("FX_dust_title_glint", "#FFF0D0", "#FFE3AE", "#FFD48A", 60.0), 0.97),
                                *((f"{q}", (g >= a) & (g < a + 0.037), 1.35, dust(f"FX_dust_title_{q}", c, c, c, 5.5), 0.80) for q, a, c in (("rose", 0.070, "#FF3E86"), ("mint", 0.107, "#1FDDB4"), ("ice", 0.144, "#3FA2FF")))):
        fx.particles(f"title_{nm}", P[o], V[o], b[o], l[o], s[o] * big, mat, drag=drag, turb=0.05 * u, freq=0.25, fade=(0.004, 0.9), twinkle=tw)
    # stars that flash up on the letters, one after the other
    mats = [glint("FX_glint_title", "#FFB65A", "#FFF3D8"), glint("FX_glint_title_rose", "#FF5FA2", "#FFD6E6"), glint("FX_glint_title_ice", "#4FC8FF", "#E2F8FF")]
    allp, allt = np.concatenate([lay(q, 0.06 * u) for q in st]), np.concatenate(when)
    for i in range(26):
        j = int((i * 0.618034 % 1) * len(allp))
        me = bpy.data.meshes.new(f"FX_title_star_{i}")
        me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
        me.materials.append(mats[(0, 0, 1, 0, 2)[i % 5]])
        o = fx.add(bpy.data.objects.new(f"FX_title_star_{i}", me))
        o.location, o.scale = allp[j] + r.normal(0, 0.03 * u, 3) * (1, 1, 0), (u * r.uniform(0.42, 1.05),) * 3
        o.visible_shadow = o.visible_diffuse = False
        t0, F_ = float(allt[j]), np.arange(first, fx.b + 1)
        lv = np.interp(F_, [t0, t0 + 2, t0 + 9], [0, 1.0, 0])                      # once as the pen passes, then again and again
        for q in np.arange(t0 + r.uniform(12, 40), fx.b, r.uniform(34, 52)):
            lv = np.maximum(lv, np.interp(F_, [q, q + 4, q + 12], [0, r.uniform(0.5, 0.9), 0]))
        o["level"], o["halo"] = 0.0, 0.5
        fx.bake(o, '["level"]', lv * 1.9, first=first)
    # the pen itself
    tt, pp = np.concatenate(when), np.concatenate([lay(q, 0.02) for q in st])
    F = np.arange(first, last + 5)
    pos = np.stack([np.interp(F, tt, pp[:, i]) for i in range(3)], 1)
    on = np.interp(F, [first, first + 1, last, last + 4], [0.4, 1, 1, 0])
    for nm, rad, mat in (("pen", 0.30, glowball("FX_pen", "#FFF2D0", 16.0, fall=16.0)), ("pen_glow", 1.3, glowball("FX_pen_glow", "#FFB850", 0.7, fall=4.0))):
        o = fx.ball(nm, 1.0, mat, seg=24)
        o["level"] = 1.0
        fx.bake(o, "location", pos, first=first)
        fx.bake(o, "scale", np.stack([np.maximum(1e-4, rad * u * on)] * 3, 1), first=first)
    for o in set(fx.col.objects) - before:
        o.parent = fx.scene.camera
    fx.cue(first, "title_write", world(pos[0]), 0.7, until=last)
    for i, t in enumerate(when):
        fx.cue(float(t[0]), "title_stroke", world(lay(st[i][:1])[0]), 0.35, step=i)
    fx.cue(last + 1, "title_done", world(pos[-1]), 0.8)
