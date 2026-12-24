"""Materials that only SET_windowsill has: flame of the candle, the card Pip drew, the night behind the front window, its frost. They stand here and not in mats05.py, so that a change
does not make the village out of date. make() puts them where mats05.get() looks first, under the kinds candleflame, card, nightsky, sillfrost."""
import math

import bpy

import floor05
import mats05
from core import world as W
from lib import mat_lib
from lib.mat_nodes import G

CARD = floor05.TEX / "pipcard_v1.png"
VER = "4"


def _flame(g):
    """One tongue, h 0 at the wick .. 1 at the tip in uv: blue at its foot, a clear hollow round the wick, gold in the middle, orange at the edge. It only adds light, so it has no hard rim."""
    _, h, _ = g.xyz(g.coords("uv"))
    f = g.facing(None, 0.5)                                                       # 0 in the middle, 1 at the silhouette
    body = g.ramp(h, [(0.0, "#2440FF"), (0.16, "#5A48C8"), (0.30, "#FF9A2E"), (0.52, "#FFD27A"), (0.78, "#FFE3A0"), (1.0, "#FFB040")])
    power = g.ramp(h, [(0.0, 0.10), (0.14, 0.12), (0.30, 0.42), (0.50, 1.0), (0.80, 0.95), (1.0, 0.45)])
    soft = g.step(f, 0.97, 0.45)
    c = g.mix(g.step(f, 0.35, 0.85) * g.step(h, 0.25, 0.45), body, "#FF8420")
    e = g.emission(c, g.xyz(power)[0] * soft * 7.5 * mats05.flicker(g, 0.8))
    g.output(g.addsh(g.mixsh(soft * 0.75 * g.step(h, 0.25, 0.5), g.transparent((1, 1, 1, 1)), g.transparent((0.25, 0.18, 0.10, 1.0))), e))


def _card(g):
    im = bpy.data.images.load(str(CARD), check_existing=True)
    n = g.add("ShaderNodeTexImage", image=im, interpolation="Cubic", extension="EXTEND")
    g.put(n.inputs["Vector"], g.coords("uv"))
    P = mat_lib.SimpleNamespace(**{**mat_lib.COMMON, "vary": 0.0})
    c = mat_lib.S(g, n.outputs["Color"])
    v = g.coords("object")
    wax = g.step(g.lum(c), 0.86, 0.66)                                            # the crayon shines a little, the paper does not
    mat_lib.surface(g, P, c, g.lerp(wax, 0.88, 0.48), g.noise(v, 900.0, 3.0, 0.7) * 0.00025 + wax * 0.00012, spec=0.3)


def _night(g):
    """What the front window shows, seen only in his eyes and in the glass: a blue night, lighter towards the hills, stars, and the full moon with its halo."""
    v = g.coords("object")
    x, y, z = g.xyz(v)
    sky = g.ramp(g.map(z, -1.0, 7.0), [(0.0, "#5C8CF0"), (0.35, "#3557C8"), (1.0, "#1B2A80")])
    d = g.length(g.vec(x + 4.9, 0.0, z - 5.6))                                    # from his eye: in the middle of the upper left pane, beside the soft lamp of 08
    moon = g.step(d, 0.72, 0.66)
    # The moon is for his pupil only. Mirrored in the globe it stood over the village as a white sliver, half behind the bar of the window (f3087, f3104): where the line of sight goes through the globe
    # there is only the halo. The line runs from here along Incoming; its distance from the middle of the globe tells globe (under 0.16 m) from eye (above it and behind)
    I = g.norm(g.geo("Incoming"))
    w = g.vsub(tuple(W.GLOBE_CENTRE), g.geo("Position"))
    past = g.length(g.vsub(w, g.vscale(I, g.dot(w, I))))
    moon = moon * g.step(past, W.GLOBE_RADIUS + 0.01, W.GLOBE_RADIUS + 0.03)
    face = g.lerp(g.noise(v, 1.6, 3.0, 0.6), 0.72, 1.15)
    halo = g.math("POWER", g.clamp(1.0 - d / 4.5), 2.5)
    e = g.vadd(g.vscale(sky, 0.95), g.vscale((0.50, 0.68, 1.0), halo * 0.9))
    e = g.mix(moon, e, g.vscale((0.92, 0.96, 1.0), face * 5.0))
    g.output(g.principled(Base_Color=(0, 0, 0, 1), Roughness=1.0, Emission_Color=e, Emission_Strength=1.0).outputs[0])


def _frost(g):
    """uv 0..1 over one pane. Ferns of ice grow in from the corners; the moon stands behind them, so they are lighter than the night and not darker."""
    x, y, _ = g.xyz(g.coords("uv"))
    cx, cy = 0.5 - abs(x - 0.5), 0.5 - abs(y - 0.5)
    n = g.noise(g.vec(x, y, 0.0), 6.0, 5.0, 0.62, 1.2)
    fern = 1.0 - abs(g.noise(g.vec(x * 1.4, y, 2.0), 13.0, 6.0, 0.7, 2.2) - 0.5) * 7.0
    fine = 1.0 - abs(g.noise(g.vec(x, y * 1.3, 5.0), 34.0, 5.0, 0.7, 2.6) - 0.5) * 6.0
    reach = g.math("POWER", cx * cx + cy * cy, 0.5) + g.min(cx, cy) * 0.9
    ice = g.step(reach + (n - 0.5) * 0.34 - g.max(fern, -0.4) * 0.10, 0.33, 0.12)
    mirror = g.mixsh(mat_lib.pane_fresnel(g), g.transparent((0.96, 0.98, 1.0, 1.0)), g.shader("ShaderNodeBsdfGlossy", Color=(1, 1, 1, 1), Roughness=0.03))
    glow = g.emission("#A9CBFF", 0.30 + g.max(fern, 0.0) * 0.80 + g.max(fine, 0.0) * 0.40)      # not more: the globe mirrors the whole window, and with bright panes its bars stand as a dark cross over the village (f3104)
    white = g.addsh(g.mixsh(0.5, g.shader("ShaderNodeBsdfDiffuse", Color="#E6F0FF"), g.shader("ShaderNodeBsdfTranslucent", Color="#DCEBFF")), glow)
    g.output(g.mixsh(ice * 0.90, mirror, white))


def make():
    for kind, fn in dict(candleflame=_flame, card=_card, nightsky=_night, sillfrost=_frost).items():
        key = f"V05_{kind}_g"
        m = bpy.data.materials.get(key)
        if m is None:
            m = bpy.data.materials.new(key)
            m["film_key"] = f"05|{key}|sill{VER}"
            fn(G(m.node_tree))
            m.cycles.emission_sampling = "NONE"


def flame(E, at, tall=0.060, wide=0.0092):
    """The candle flame, an object of its own at the wick: it breathes and leans with the same formula as the light it throws."""
    from kit05 import B, A
    import numpy as np
    b = B()
    h = np.linspace(0, 1, 30)
    prof = np.sin(np.pi * h ** 0.62) ** 0.9 * (1 - 0.28 * h)                       # a drop, fullest a third of the way up, with a long tip
    prof = np.maximum(prof / prof.max(), 0.012) * wide
    t = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    P = A([np.stack([r * np.cos(t), r * np.sin(t), 0 * t + z * tall], 1) for r, z in zip(prof, h)])
    b.loft(P, ("candleflame", None), caps=False, smooth_=True, uv=np.concatenate([np.stack([0 * t, 0 * t + z], 1) for z in h]))
    ob = E.put(b, "candleflame", origin=at)
    ob.visible_shadow = ob.visible_diffuse = False
    for path, i, ex in (("scale", 2, "1+.9*(" + mats05.FLICKER.format(1.0) + "-1)"), ("rotation_euler", 0, ".07*sin(frame*.083+1.1)+.05*sin(frame*.217+.4)"), ("rotation_euler", 1, ".09*sin(frame*.061+2.3)+.05*sin(frame*.271+.9)")):
        d = ob.driver_add(path, i).driver
        d.type, d.expression = "SCRIPTED", ex
    return ob
