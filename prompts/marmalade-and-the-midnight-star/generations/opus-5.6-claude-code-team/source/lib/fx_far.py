"""07. The Great Tree seen from far away (SH100 from f1896, SH150 from f3022, SH160). Its 3,000 bulbs are then smaller than a pixel and mix to a pale or violet grey, so large ones take over.

    from lib import fx_far
    fx_far.tree(fx, objs, (1896, 1910), glow=((1889, 1.2), (1905, 2.0)))

Only the shots that use this file become stale when it changes."""
import math

import bpy
import numpy as np

from core import anim
from core import meshkit as mk
from core import world as W
from lib import fx_make as M
from lib.fx_nodes import Graph, attach

A = M.A
UP = (0, 1, 1, 0)
# colour, strength (AgX: gold and green turn pale sooner than red and blue), how often
BULBS = (("red", "#FF1414", 3.2, 1), ("gold", "#FFA000", 2.2, 1), ("green", "#00C853", 2.4, 1), ("blue", "#1F4DFF", 4.0, 1), ("pink", "#FF2C96", 2.8, 1))
GLOBE = (("gold", "#FFA81C", 2.6, 2), ("red", "#FF1E14", 3.2, 1), ("blue", "#2C6BFF", 3.6, 1), ("green", "#0CCB5A", 2.4, 1))          # the lights of the small tree in the snow globe (assets/07/mini_village.py): every second to third one is gold


def tree(fx, objs, when, glow, n=96, px=2.7, band=1.5, bulbs=BULBS, seed=1905, gain=1.0, quiet=None, beads=1):
    """n large bulbs light up on the outline of the tree, each px pixels in radius (picture 1920 wide) whatever the distance, and the garland becomes a band of gold. They grow out of nothing over
    `when` = (first, last frame), and go again if `when` has two frames more (first, last of the fall); neighbours differ in colour, and nobody but the lens sees them. Meanwhile 06's small bulbs step back (`feast`).
    gain: for a tree out of focus, where a disc of light is wider than its bulb and so much weaker. quiet = (z0, z1, share): between these heights the lights have only this share of their light, for letters
    in front of them. It is done with their size: out of focus that is the same.
    beads: only every so many-th point of the garland shines: a chain of lights in place of a band (out of focus the band was a thick yellow ribbon, SH160 `07r`)."""
    F = fx.F
    c = objs.get("CTRL_PRP_greattree")
    if c is not None:                                                               # the tree alone, houses and forest stay as they are
        fx.bake(c, '["glow"]', np.interp(F, [q[0] for q in glow], [q[1] for q in glow]))
        if "feast" in c.keys():                                                     # 06: small bulbs 28 %, dark teal needles, white only at the tips: a ground for the large ones
            fx.bake(c, '["feast"]', np.interp(F, when, UP[:len(when)]))
    r = np.random.default_rng(seed)
    G = np.array([W.garland_point(u) for u in np.linspace(0.02, 0.97, 420)])
    z = 24.0 - 21.6 * np.sqrt((np.arange(n) + 0.5) / n)                             # evenly over the skin of the cone
    a = np.arange(n) * 2.399963 + r.normal(0, 0.12, n)
    q = np.array([W.tree_radius(v) for v in z]) + 0.25
    P = np.stack([q * np.sin(a), -q * np.cos(a), z], 1)
    P = P[np.linalg.norm(P[:, None] - G[None], axis=2).min(1) > 0.75]               # none on the garland
    D = np.linalg.norm(P[:, None] - P[None], axis=2)
    hue = np.full(len(P), -1)
    for i in range(len(P)):                                                         # each takes the colour its neighbours have least
        near = np.argsort(D[i])[1:7]
        hue[i] = min(range(len(bulbs)), key=lambda k: ((hue[near] == k).sum() / bulbs[k][3], (hue == k).sum() / bulbs[k][3]))
    eye = np.array([fx.cam(int(f)).translation for f in F])
    pixel = np.linalg.norm(eye - A((0, 0, 12)), axis=1) * 36.0 / (np.array([fx.cam.lens(int(f)) for f in F]) * 1920)          # metres at the tree
    grow = pixel * np.interp(F, when, UP[:len(when)])
    out = G * (1, 1, 0) / np.linalg.norm(G[:, :2], axis=1)[:, None]
    soft = lambda at: 1.0 if quiet is None else 1 - (1 - math.sqrt(quiet[2])) * np.interp(at[:, 2], [quiet[0] - 1.2, quiet[0], quiet[1], quiet[1] + 1.2], [0, 1, 1, 0])
    for name, at, size, colour, strength in [(k, P[hue == i], px, col, st) for i, (k, col, st, _) in enumerate(bulbs)] + [("band", (G + out * 0.30 + A((0, 0, 0.25)))[::beads], band, "#FFB428", 2.0)]:
        m, s = M._new(f"FX_far_{name}")
        if s:
            s.out(s.node("Emission", Color=colour, Strength=strength * gain))
            m.cycles.emission_sampling = "NONE"
            m.diffuse_color = mk.srgb(colour)
        k = len(at)
        ob = fx.add(bpy.data.objects.new(f"FX_far_{name}", M.cloud_mesh(f"FX_far_{name}", at, size=size * (r.uniform(0.85, 1.15, k) if name != "band" else np.ones(k)) * soft(at))))
        g = Graph(f"FX_far_{name}")
        v, key = g.prop("metres")
        g.out(g.material(g.points(g.geo, g.pos(), g.attr("size") * v), m))
        md = attach(ob, g.t)
        anim.bake(ob, f'modifiers["{md.name}"].properties.inputs.{key}.value', 0, fx.a, grow)
        fx.hide_unless(ob, grow > 0)
        fx.airy(ob)


def lit(fx, objs, colour, level, at, when):
    """A lamp for the tree alone. level is brightness on white, as in lib/dp_light.py."""
    root = objs.get("PRP_greattree")
    if root is None:
        return
    c = bpy.data.collections.new("FX_only_greattree")
    for ob in (root, *root.children_recursive):
        if ob.type in ("MESH", "CURVES", "CURVE"):
            c.objects.link(ob)
    l = fx.light("tree_warm", colour, 2.0, shadow=False)
    l.location = at
    fx.bake(l.data, "energy", level * 4 * np.pi ** 2 * float(np.sum((A(at) - A((0, 0, 11))) ** 2)) * np.interp(fx.F, when, UP[:len(when)]))
    l.light_linking.receiver_collection = c
