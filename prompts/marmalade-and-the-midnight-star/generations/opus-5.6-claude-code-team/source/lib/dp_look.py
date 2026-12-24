"""08. The colour of phase C, found in SH120 (C3, 22 Dec): white snow in the light, blue-violet snow in the shade, one key, one rim. For the light.py of a shot, on top of lib/dp_light.py; the levels are those of assets/08/tools/recipes_c.py.
    skylight(r, .2)            the dome of the sky as a light on things goes down to a fifth; what one sees of it stays
    blue_shade(r, .4)          five very soft suns of saturated blue in its place: the shade turns blue-violet (displayed 1.2 to 1.35 of red) with hardly any light of its own
    him(r, track, .6, 2.2, .15)  warm key, cool rim from the other side, small fill from the lens, warm rim from the side of the key; only `who` receives them
    great_tree(r, 1.8, .16)    the great tree as one lamp in its axis, white on snow and people, a little on the houses
    from_above(r, .4, .34)     the village as in SH010: white snow round the houses, soft white roofs, walls that keep their paint
    lantern(r, head, .3, .5)   his lantern when it burns the coat: less of it on the world, a soft warm lamp on fur and face instead"""
import math

import bpy
import numpy as np

from lib import dp_light as L

A = np.array
UP = A((0, 0, 1.0))
SHADE = {"top": (0.21, "#3A5CFF"), "north": (0.04, "#3FD8D0"), "east": (0.08, "#3A7BFF"), "south": (0.09, "#3A5CFF"), "west": (0.10, "#6450FF")}


def skylight(r, k):
    t = r.scene.world.node_tree
    N, K = t.nodes.new, t.links.new
    out = next(n for n in t.nodes if n.type == "OUTPUT_WORLD" and n.is_active_output)
    src = out.inputs["Surface"].links[0].from_socket
    lp, mix, last = N("ShaderNodeLightPath"), N("ShaderNodeMixShader"), None
    for name in ("Is Camera Ray", "Is Glossy Ray", "Is Transmission Ray", None):
        m = N("ShaderNodeMath")
        m.operation = "MAXIMUM"
        m.inputs[0].default_value = m.inputs[1].default_value = k
        if last is not None:
            K(last, m.inputs[0])
        if name:
            K(lp.outputs[name], m.inputs[1])
        last = m.outputs[0]
    K(last, mix.inputs[0])
    K(src, mix.inputs[2])
    K(mix.outputs[0], out.inputs["Surface"])


def blue_shade(r, m, fade=None):
    r.sky_fill(m, **{k: v[0] for k, v in SHADE.items()}, colours=tuple(v[1] for v in SHADE.values()), fade=fade)


def _put(r, name, who, P, off, colour, level, size, side, fade):
    if np.max(level) <= 0:
        return
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    s = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1) * side
    g = np.ones(r.n) if fade is None else np.asarray(fade, float)
    r.lamp(name, "AREA", colour, level * math.pi ** 2 * float(np.dot(off, off)) * g, at=P + b * off[0] + s * off[1] + UP * off[2], to=P, size=size, only=who, glossy=False)


def him(r, track, key, rim, fill, warm=0.0, who="CHR_marmalade", side=1, key_colour="#FFCF96", rim_colour="#6FA8FF", fill_colour="#FFD2A0", warm_colour="#FFC46A", fade=None):
    P = np.broadcast_to(np.asarray(track, float), (r.n, 3))
    tag = (who if isinstance(who, str) else who[0]).split("_", 1)[-1]
    for name, off, c, level, size in (("key_c", (1.5, 2.0, 1.3), key_colour, key, 1.1), ("fill_c", (2.0, -0.3, 0.3), fill_colour, fill, 0.8), ("rim_c", (-1.6, -1.5, 1.1), rim_colour, rim, 0.5), ("rim_w", (-1.6, 1.5, 1.1), warm_colour, warm, 0.5)):
        _put(r, f"{name}_{tag}", who, P, A(off), c, level, size, side, fade)


def friends(r, track, who, key, rim, key_colour="#FFD2A0", rim_colour="#6FA8FF", side=1, fade=None):
    """A group near him with one wide lamp from each side. track: his head"""
    who = [i for i in who if i in r.objs]
    if who:
        P = np.broadcast_to(np.asarray(track, float), (r.n, 3))
        _put(r, "key_friends", who, P, A((3.0, 3.6, 2.4)), key_colour, key, 2.0, side, fade)
        _put(r, "rim_friends", who, P, A((-3.0, -3.0, 2.2)), rim_colour, rim, 1.0, side, fade)


def great_tree(r, k, houses, colour="#FFF6EC", angle=116):
    """It hangs in the axis, 14 m up, and the boughs shade nothing of it: strong on the ring round the tree, soft towards the houses. It never moves (00: nothing may swim). It goes out with the lights of the tree."""
    homes = [i for i in ("ENV_village", "ENV_clocktower") if i in r.objs]
    for tag, level in (("snow", k), ("houses", k * houses)):
        o = r.lamp(f"treekey_{tag}", "SPOT", colour, 0.0, at=(0, 0, 14.0), to=(0, 0, 0), size=1.3, glossy=False)
        o.data.spot_size, o.data.spot_blend = math.radians(angle), 1.0
        if tag == "houses":
            r.link(o, homes, "EDGE")
        else:
            o.light_linking.receiver_collection = r.all_but(["PRP_greattree", *homes])
        o.light_linking.blocker_collection = r.all_but("PRP_greattree")
        r.lit(o, "PRP_greattree", level * 4 * math.pi ** 2 * 17.2 ** 2, 0.5)


HOMES = ("ENV_village", "ENV_mainstreet", "ENV_square", "ENV_gate", "ENV_clocktower", "ENV_bakery")
CLOTH = ("coat", "scarf", "hat", "fuzz_coat", "fuzz_hat", "fuzz_scarf")


def from_above(r, snow, roofs, colour="#F6FFF2", roof_colour="#F8FAF6", fade=None):
    """The light of the opening over the village (`valley` in shots/SH010/light.py, accepted 22 Dec, 22:35). snow: a wide lamp high over the shore, on the ground and not on the houses. roofs: a steep sun from the south on the houses alone,
    the slopes that look at us get six sevenths of it and the walls a quarter."""
    homes, g = [i for i in HOMES if i in r.objs], np.ones(r.n) if fade is None else np.asarray(fade, float)
    if snow:
        o = r.lamp("above_snow", "SPOT", colour, snow * 4 * math.pi ** 2 * 80.0 ** 2 * g, at=(0, -45, 80), to=(0, -45, 0), size=6.0, glossy=False)
        o.data.spot_size, o.data.spot_blend = math.radians(100), 1.0
        o.light_linking.receiver_collection = r.all_but([i for i in ("PRP_greattree", "ENV_clouds") if i in r.objs] + homes)
    if roofs and homes:
        r.lamp("above_roofs", "SUN", roof_colour, roofs * math.pi * g, at=(0, -26, 97), to=(0, 0, 0), angle=12.0, only=homes, glossy=False)


def lantern(r, track, world, face, low=0.0, on_world=0.0, who="CHR_marmalade", colour="#FFB870"):
    """The flame stands a hand's breadth from coat and glove and burns them (green goes neon). world: share of its own light that is left. on_world: watts of the lamp that does its work on everything but him. face, low: soft lamps on everything of him but the cloth, one 0.9 m from the face on the side of
    the lantern, one from below for muzzle, chin and paws."""
    from lib import hero_path as hp
    c = r.objs.get("CTRL_PRP_handlantern")
    if c is not None and "world" in c:
        c["world"] = float(world)
    if on_world:                                                    # what the flame does on ice, snow and on the others, without him
        o = r.lamp("lan_world", "POINT", "#FFB054", on_world, at=np.asarray(hp.track("lantern", r.shot.first, r.shot.last, 2)), size=0.05, glossy=False)
        o.light_linking.receiver_collection = r.all_but([who, "PRP_handlantern"])
        o.light_linking.blocker_collection = r.all_but([who, "PRP_handlantern"])
    P = np.broadcast_to(np.asarray(track, float), (r.n, 3))
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    v = np.asarray(hp.track("lantern", r.shot.first, r.shot.last, 6)) - P
    v /= np.maximum(np.linalg.norm(v, axis=1), 0.05)[:, None]
    fur = bpy.data.collections.new(f"L8_FUR_{who}")
    root = r.objs[who]
    for ob in (root, *root.children_recursive):
        if ob.type in ("MESH", "CURVES", "CURVE") and not ob.name.split(".")[0].removeprefix(who + "_") in CLOTH:
            fur.objects.link(ob)
    for name, level, off, size in (("lan_face", face, v * 0.9 + b * 0.55, 0.45), ("lan_low", low, b * 1.0 - UP * 0.75, 0.7)):
        if np.max(level) > 0:
            o = r.lamp(name, "AREA", colour, level * math.pi ** 2 * (off ** 2).sum(1), at=P + off, to=P, size=size, glossy=False)
            o.light_linking.receiver_collection = fur


# the aurora on the slopes, as in SH010: teal from the left, rose low from behind at the right (an edge, not the whole mountain), violet from the north; on the ground only blue and a little teal
SLOPES = {"far": {"top": (0.08, "#5A6CFF"), "north": (0.14, "#8A5CFF"), "rose": (0.42, "#FF6FC0"), "west": (0.17, "#2CE0C0")},
          "ground": {"top": (0.10, "#4A6CFF"), "north": (0.06, "#5A70FF"), "west": (0.07, "#2CE0C0"), "south": (0.03, "#4A6CFF")}}
WAY = {"top": (0, 89, 150), "north": (0, 32, 90), "east": (90, 38, 90), "south": (180, 38, 90), "west": (270, 38, 90), "rose": (58, 13, 24)}


def _sky_way(az, el):
    a, e = math.radians(az), math.radians(el)
    return A((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))) * 100


def air(r, top=0.35, lens=0.25):
    """Falling snow, smoke and steam live by the dome of the sky alone; when that goes down, flakes stand black before the aurora. Two soft suns that reach nothing that is an asset."""
    from core import lamps
    c = r.all_but(sorted(r.objs))
    for tag, level, way in (("top", top, (0, 0, 1.0)), ("lens", lens, (0.1, -1.0, 0.15))):
        o = r.lamp(f"vair_{tag}", "SUN", "#DCE8FF", level * math.pi, at=A(way) * 100, to=(0, 0, 0), angle=120.0, shadow=False, glossy=False)
        o.light_linking.receiver_collection = c
        lamps.aim_only(o)


def valley(r, dome=0.10, snow=0.62, houses=0.47, roofs=0.42, rim=1.5, moon=1.2, slopes=1.0):
    """The accepted light of the valley of SH010 (22 Dec) for another shot that looks over it: white snow round the houses, soft white roofs, painted walls, aurora on the slopes, bright flakes. Without the pools between the houses."""
    homes = [i for i in HOMES if i in r.objs]
    far = [i for i in ("ENV_mountains", "ENV_forest") if i in r.objs]
    has = lambda *k: [i for i in k if i in r.objs]
    skylight(r, dome)
    air(r)
    from_above(r, snow, roofs)
    if homes and houses:
        o = r.lamp("above_houses", "SPOT", "#F6FFF2", houses * 4 * math.pi ** 2 * 80.0 ** 2, at=(0, -45, 80), to=(0, -45, 0), size=6.0, only=homes, glossy=False)
        o.data.spot_size, o.data.spot_blend = math.radians(100), 1.0
    if far and rim:
        r.lamp("vrim", "SUN", "#DCE8FF", rim * math.pi, at=(35, 100, 32), to=(0, 0, 0), angle=1.5, only=far, glossy=False)
    r.lamp("vmoon", "SUN", L.MOON, moon * r.act["moon"], at=_sky_way(*r.act["moon_from"]), to=(0, 0, 0), angle=2.0, glossy=False)
    rest = r.all_but([*far, *has("PRP_greattree", "ENV_clouds"), *homes])                    # far first: all_but names its collection by the first 36 letters
    for part, sides in SLOPES.items():
        if part == "far" and not far:
            continue
        for side, (level, colour) in sides.items():
            az, el, soft = WAY[side]
            o = r.lamp(f"vsky_{part}_{side}", "SUN", colour, level * slopes * math.pi, at=_sky_way(az, el), to=(0, 0, 0), angle=soft, only=far if part == "far" else None, glossy=False)
            if part == "ground":
                o.light_linking.receiver_collection = rest


def star_key(r, snow, people, houses, at=(0, 0, 29.0), d=35.0, colour="#FFF6EC", on_people="#FFE6CA"):
    """The burning star as the key over the square, for places outside the light of great_tree(): nearly white on the snow (gold makes sand of it), a little warmer on the animals, little on the houses. Levels at d metres."""
    who = [i for i in r.objs if i.startswith(("CHR_", "CRD_"))]
    homes = [i for i in ("ENV_village", "ENV_clocktower") if i in r.objs]
    for tag, level, c, only in (("snow", snow, colour, None), ("people", people, on_people, who), ("houses", houses, colour, homes)):
        if level and (only is None or only):
            o = r.lamp(f"starkey_{tag}", "POINT", c, level * 4 * math.pi ** 2 * d ** 2, at=at, size=1.3, glossy=False)
            if only:
                r.link(o, only, "EDGE")
            else:
                o.light_linking.receiver_collection = r.all_but([*homes, "PRP_greattree", *who])
            o.light_linking.blocker_collection = r.all_but("PRP_greattree")
