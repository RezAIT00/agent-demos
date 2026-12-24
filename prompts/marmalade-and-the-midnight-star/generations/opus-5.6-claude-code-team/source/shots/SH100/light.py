"""02. SH100 light, the ignition (08 until 22 Dec, 18:14). The star burns, he does not: star, flash and comet leave him and his nest alone, he has a key of his own from the side of the star, two stops under it.
Twenty frames of violet-blue sky, then 07's wave wakes the village and the aurora erupts. Levels are brightness on white (lib/dp_light.py). Mixed offline: review/lookdev/dev/mixoff.py, assets/02/light/r_SH100.py."""
import math

import bpy
import numpy as np

from core import anim
from core import world as W
from lib import dark_act as D, dp_light as L, fx_front, hero_path as hp
from lib.fx_lib import star_level
from lib.sky import rich

SPARED = "L8_LINK_not_him_nest"                                  # shots/SH100/fx.py puts this collection on LGT_FX_flash and LGT_FX_comet


def parts(r):
    """(everything but him and his nest, the nest alone). The excluded ones sit in a sub-collection, as in 08's all_but: whoever adds a copy or a flake later cannot turn the list round."""
    him = [o for o in r.objs["CHR_marmalade"].children_recursive if o.type in ("MESH", "CURVES", "CURVE")]
    nest = [o for o in bpy.data.objects if o.name.startswith("PRP_greattree_nest") and o.type == "MESH"]
    c, out, n = (bpy.data.collections.new(x) for x in (SPARED, "L8_OUT_him_nest", "L8_LINK_nest"))
    for o in him + nest:
        out.objects.link(o)
    c.children.link(out)
    c.collection_children[0].light_linking.link_state = "EXCLUDE"
    for o in nest:
        n.objects.link(o)
    return c, n


def sky(r, I):
    """The sky brighter than in the dark act for the length of the flash, or it goes black beside the star; aurora: a breath of SH090's, then it erupts on 07's cue (f1893)."""
    t, w = r.scene.world.node_tree, I((1825, 1.45), (1830, 1.6), (1838, 1.7), (1862, 1.35), (1900, 1.0))
    # what the sky gives as LIGHT goes down while the aurora that we see goes up: at full strength it alone makes day of the valley (00, 21:41; f1950 ground 134 of 255 with nothing else on).
    # It has two ways to the snow: rays that a surface throws out ("Is Diffuse Ray", the third background of lib/sky.py) and rays that Cycles aims at the sky by itself. Those carry no kind at all and get the
    # background of the mirrors, so that one is dimmed as well, except for glossy and transmitted rays: the ice keeps its aurora.
    k = I((1850, 1.0), (1885, 0.70), (1915, 0.25), (1950, 0.12))
    outer = next(l.to_node for l in t.links if l.to_node.type == "MIX_SHADER" and l.from_node.type == "LIGHT_PATH" and l.from_socket.name == "Is Diffuse Ray")
    inner = outer.inputs[1].links[0].from_node
    light, mirror, seen = outer.inputs[2].links[0].from_node, inner.inputs[1].links[0].from_node, inner.inputs[2].links[0].from_node
    assert {n.type for n in (light, mirror, seen)} == {"BACKGROUND"}, "lib/sky.py has changed its three backgrounds"
    for n, v in ((light, w * k), (seen, w)):
        anim.bake(t, f'nodes["{n.name}"].inputs[1].default_value', 0, r.shot.first, v)
    path, kind, dim = t.nodes.new("ShaderNodeLightPath"), t.nodes.new("ShaderNodeMath"), t.nodes.new("ShaderNodeMix")
    kind.operation, dim.data_type = "MAXIMUM", "FLOAT"
    t.links.new(path.outputs["Is Glossy Ray"], kind.inputs[0])
    t.links.new(path.outputs["Is Transmission Ray"], kind.inputs[1])
    t.links.new(kind.outputs[0], dim.inputs[0])
    t.links.new(dim.outputs[0], mirror.inputs[1])
    for q, v in ((2, w * k), (3, w)):
        anim.bake(t, f'nodes["{dim.name}"].inputs[{q}].default_value', 0, r.shot.first, v)
    rich(r.scene.world, 1.0, hem=1.0)                                       # curtains in green, teal, violet and rose
    D.aurora(r, (1825, 0.25), (1850, 0.35), (1892, 0.9), (1920, 2.0))


def night_returns(dawn, F, lag=12, left=0.11, soft=21.0):
    """A place is white in the light of the wave for about `lag` frames, then its ground settles back to night within ten more (`left` of the light stays): star, tree, windows and strings lead again (00, 21:41)."""
    t = dawn.data.node_tree
    em = next(n for n in t.nodes if n.type == "EMISSION")
    was, new = em.inputs["Strength"].links[0].from_socket, t.nodes.new
    v, lp, sub, m, mul = new("ShaderNodeValue"), new("ShaderNodeLightPath"), new("ShaderNodeMath"), new("ShaderNodeMapRange"), new("ShaderNodeMath")
    v.name, sub.operation, m.interpolation_type, mul.operation = "inner", "SUBTRACT", "SMOOTHSTEP", "MULTIPLY"
    t.links.new(lp.outputs["Ray Length"], sub.inputs[0])
    t.links.new(v.outputs[0], sub.inputs[1])
    t.links.new(sub.outputs[0], m.inputs["Value"])
    for name, x in (("From Min", -soft), ("From Max", 0.0), ("To Min", left), ("To Max", 1.0)):
        m.inputs[name].default_value = x
    t.links.new(was, mul.inputs[0])
    t.links.new(m.outputs["Result"], mul.inputs[1])
    t.links.new(mul.outputs[0], em.inputs["Strength"])
    anim.bake(t, 'nodes["inner"].outputs[0].default_value', 0, int(F[0]), np.hypot([fx_front.WAVE.radius(f - lag) for f in F], dawn.location.z))


def apply(shot, scene, objs):
    F = np.array(list(shot.frames), float)
    I = lambda *k: np.interp(F, [q[0] for q in k], [q[1] for q in k])
    r = L.Rig(shot, scene, objs)
    r.base(star=0, tree=1.6, windows=1.6, lamps=1.9, reach=120.0, lift=0.0)
    dawn = r.dawn(level=0.92)
    dawn.data.color = L.srgb("#FFF1DE")[:3]           # behind the golden edge (07's wave lamps) lies clean white: painted houses, coloured shingles and snow show their own colours
    night_returns(dawn, F)
    v = r.lamp("village", "SPOT", "#FFF1E2", 0.42 * 4 * math.pi ** 2 * 121.0 ** 2 * I((1902, 0), (1924, 1), (1944, 0.12), (1985, 0.35)), at=(0, -130, 58), to=(0, -24, 0), size=5.0, glossy=False)      # low from our side: more for the roofs and house fronts that look at us than for the ground, or their snow stays mauve
    v.data.spot_size, v.data.spot_blend, v.visible_camera = math.radians(66), 1.0, False
    sky(r, I)
    r.sky_fill(1.0, 0.12, 0.05, 0.08, 0.12, 0.14, colours=("#8C7CFF", "#3FD8D0", "#4CC8E8", "#B8A8FF", "#9A62FF"), fade=I((1825, 0.40), (1834, 0.45), (1850, 1.0), (1890, 1.0), (1915, 0.6), (1945, 0.35)))

    anim.bake(bpy.data.objects["L8_moon"].data, "energy", 0, shot.first, bpy.data.objects["L8_moon"].data.energy * I((1890, 1.0), (1945, 1.6), (1985, 2.0)))
    # ---- the great tree is the hero of the wide picture: its light on the snow round its foot, gold in the middle, rose and teal at the sides
    foot = I((1889, 0), (1898, 1))
    for name, colour, level, at, d in (("gold", "#FFB050", 0.95, (0, -2.0, 5.0), 11.0), ("rose", "#FF4F86", 0.65, (-9.5, -5.0, 3.0), 6.0), ("teal", "#28D8C8", 0.60, (9.5, -5.0, 3.0), 6.0)):
        o = r.lamp("foot_" + name, "POINT", colour, level * 4 * math.pi ** 2 * d * d * foot, at=at, size=1.5, shadow=False, glossy=False)
        D.lamps.aim_only(o)                                    # shadowless: only aimed at, never met by chance (01)
        o.light_linking.receiver_collection = r.all_but("PRP_greattree")

    # ---- the star burns: everything gets it but him and his nest
    spared, nest = parts(r)
    star = r.star(1.4, 0.0)
    star.data.driver_remove("energy")
    anim.bake(star.data, "energy", 0, shot.first, 620 * 1.4 * r.act["star"] * np.array([star_level(f) for f in shot.frames]) * I((1825, 0.08), (1828, 0.10), (1834, 0.30), (1850, 1.0)))         # its gold on blue firs is grey-brown: they stay blue until the picture has its colours
    for o in (star, bpy.data.objects["PRP_star_core"]):
        o.light_linking.receiver_collection = spared

    # ---- 07's rays are white needles until f1828, then they break into colours and leave a little of them on snow and firs, f1828 to 1842
    c, x = r.back[0] * (1, 1, 0), r.right[0] * (1, 1, 0)
    c, x = -c / np.linalg.norm(c), x / np.linalg.norm(x)
    for name, colour, across, level in (("rose", "#FF4F9A", -0.75, 0.16), ("violet", "#8A48FF", -0.10, 0.20), ("teal", "#1FD8C4", 0.55, 0.14)):
        o = r.lamp("ray_" + name, "SPOT", colour, level * 4 * math.pi ** 2 * 80.0 ** 2 * I((1826, 0), (1830, 1), (1835, 0.9), (1843, 0)), at=W.STAR, to=np.array(W.STAR) * (1, 1, 0) + (c + x * across) * 85, size=1.0, glossy=False)
        o.data.spot_size, o.data.spot_blend = math.radians(48), 1.0
        o.light_linking.receiver_collection = spared

    # ---- he
    P = hp.track("head", shot.first, shot.last, 5)
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    s = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)             # right of the picture
    d = np.array(W.STAR) - P
    d /= np.linalg.norm(d, axis=1)[:, None]
    up = np.array((0, 0, 1.0))
    on = I((1825, 1.20), (1827, 1.35), (1831, 1.15), (1840, 1.15), (1860, 1.25))       # through the brightest frames his eyes and mouth must read

    def add(name, colour, level, off, size, to=(0, 0, 0), only="CHR_marmalade"):
        D = np.linalg.norm(off, axis=1)
        o = r.lamp("him_" + name, "AREA", colour, level * math.pi ** 2 * D * D, at=P + off, to=P + np.array(to), size=size, only=only if isinstance(only, str) else None, glossy=False)
        if not isinstance(only, str):
            o.light_linking.receiver_collection = only
    key, moon = d * 1.7 + b * 1.1 + up * 0.35, -b * 1.5 + s * 1.5 + up * 0.9
    add("key", "#FFE6C4", 0.90 * on, key, 1.1)
    add("side", "#FFC46A", 1.60 * on, d * 1.9 + b * 0.1 + up * 0.3, 0.8)                                 # straight from the star: the gold edge
    add("snow", "#F4EEFF", 0.15 * on, b * 1.3 - up * 0.95, 1.8)
    add("front", "#FFE6D0", 0.42 * on, b * 2.6 + s * 0.4 + up * 0.4, 2.2)                                 # his far side and the tail keep their orange
    add("moon", "#6F9CFF", I((1825, 3.0), (1846, 3.5), (1853, 6.0)), moon, 0.5)                          # along back and tail when he throws the lantern up
    add("top", "#FFD9A8", 4.0 * on, -b * 1.4 + up * 1.9, 0.7)
    add("nest", "#FFD9A0", 0.40 * on, key, 1.1, (0, 0, -0.5), nest)
    add("nestmoon", "#7FA2FF", 1.2 * np.ones(len(F)), moon, 1.0, (0, 0, -0.5), nest)
