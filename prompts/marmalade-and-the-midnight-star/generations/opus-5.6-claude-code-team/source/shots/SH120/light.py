"""08. SH120 light. Waltz round the great tree, and the tree is the light: one key out of its axis, so every dancer has a light side towards it, a blue side away from it and a shadow on the snow. It stands still while the lens goes round.
Second: soft pools of colour under real strings of bulbs, a warm middle, houses that glow from their own bulbs. Everything that fills the shadows is low (the manager: "washed out"; measured, the sky dome alone was a third of the light in the dark tenth of the picture).
Levels are brightness on white (lib/dp_light.py)."""
import json
import math
from pathlib import Path

import numpy as np

from core import world as W
from lib import dp, dp_light as L, fx_front, hero_path as hp, stage

UP = np.array((0, 0, 1.0))


def pools(r, k, keep):
    """Wide soft pools (00: the small ones looked like stage lights). At each house two, one in the colour of its own wire (05) and a cool one, that run into each other; round the tree every 24 degrees.
    keep: points where no red or pink may fall (10: at f2424 a red pool lit his whole head)."""
    path = Path(__file__).resolve().parents[2] / "assets" / "05" / "bulbs.json"
    ring = {}
    for x in json.loads(path.read_text())["lines"]:                # one wire of each house: the one nearest to the square
        d = math.hypot(*x["middle"][:2])
        if x["house"].startswith("ring") and d < 31 and (x["house"] not in ring or d < math.hypot(*ring[x["house"]]["middle"][:2])):
            ring[x["house"]] = x
    todo = []
    for i, x in enumerate(sorted(ring.values(), key=lambda x: math.atan2(x["middle"][0], -x["middle"][1]))):
        m = np.array(x["middle"]) * (1, 1, 0)
        n = -m / np.linalg.norm(m)
        t = np.array((-n[1], n[0], 0))
        todo += [(m + n * 2.4 + t * s * 1.6, c, 3.6, 1.8) for s, c in ((-1, x["colour"]), (1, ("teal", "blue")[i % 2]))]
    q = W.tree_radius(1.8) + 1.3
    todo += [(np.array((q * math.sin(a), -q * math.cos(a), 0)), ("pink", "gold", "blue", "teal", "red")[i % 5], 2.2, 1.4) for i, a in enumerate(np.radians(np.arange(0, 360, 24)))]
    for p, hue, d, size in todo:
        if r.near(p, 40.0):
            if hue in ("red", "pink") and np.linalg.norm(keep[:, :2] - p[:2], axis=1).min() < 3.5:
                hue = "gold"
            o = r.lamp(f"pool_{hue}", "AREA", L.HUES.get(hue, hue), 0.0, at=p + UP * d, to=p, size=size, spread=128, glossy=False)
            o.visible_camera = False
            r.lit(o, "ENV_village", k * WEIGHT.get(hue, 1.0) * math.pi ** 2 * d * d, min(0.995, max(0.001, float(fx_front.village_lit_at(p[0], p[1])))))


def middle(r, k, colour):
    """The dance floor: twelve warm lamps in a ring under the strings, each goes down when the lens comes near it. So the ground at the lens stays cool and a step darker, and the middle is the warm place."""
    for i in range(12):
        t = math.radians(30 * i)
        x, y = 14.5 * math.sin(t), -14.5 * math.cos(t)
        d = np.hypot(r.cam[:, 0] - x, r.cam[:, 1] - y)
        r.lamp(f"floor{i}", "AREA", colour, k * math.pi ** 2 * 4.5 ** 2 * dp.ramp(d, NEAR[0], NEAR[1]), at=(x, y, 4.5), to=(x, y, 0.0), size=1.6, spread=100, glossy=False).visible_camera = False


def tree_key(r, k, snow, people, houses):
    """The great tree as one lamp: in its axis, 14 m up, the boughs shade nothing of it. Straight down with a soft edge: strong on the ring of the dancers (10 m from the axis), two thirds of that at 12 m, two fifths where the lens goes (13 m).
    It never moves and never changes (00: nothing may swim). Three lamps in one place: nearly white on the snow (gold makes sand of it), warmer on the animals, little on the houses, so that the dancers stand off them."""
    who = [i for i in r.objs if i.startswith(("CHR_", "CRD_"))]
    homes = [i for i in HOUSES if i in r.objs]
    for tag, level, colour, only in (("snow", k, snow, None), ("people", KEY_ON_PEOPLE, people, who), ("houses", k * houses, snow, homes)):
        o = r.lamp(f"treekey_{tag}", "SPOT", colour, level * 4 * math.pi ** 2 * 17.2 ** 2, at=(0, 0, 14.0), to=(0, 0, 0), size=1.3, glossy=False)
        o.data.spot_size, o.data.spot_blend = math.radians(104), 1.0
        if only:
            r.link(o, only, "EDGE")                                # not LINK: 07's breath would join and be a white patch before a face
        else:
            o.light_linking.receiver_collection = r.all_but(["PRP_greattree", *homes, *who])
        o.light_linking.blocker_collection = r.all_but("PRP_greattree")


def skylight(r, k):
    """The dome of the sky as a light on things goes down to k; what one sees of it, also in glass and baubles, stays."""
    t = r.scene.world.node_tree
    out = next(n for n in t.nodes if n.type == "OUTPUT_WORLD" and n.is_active_output)
    src = out.inputs["Surface"].links[0].from_socket
    lp, mix = t.nodes.new("ShaderNodeLightPath"), t.nodes.new("ShaderNodeMixShader")
    last = None
    for name in ("Is Camera Ray", "Is Glossy Ray", "Is Transmission Ray"):
        if last is None:
            last = lp.outputs[name]
            continue
        m = t.nodes.new("ShaderNodeMath")
        m.operation = "MAXIMUM"
        t.links.new(last, m.inputs[0])
        t.links.new(lp.outputs[name], m.inputs[1])
        last = m.outputs[0]
    m = t.nodes.new("ShaderNodeMath")
    m.operation = "MAXIMUM"
    t.links.new(last, m.inputs[0])
    m.inputs[1].default_value = k
    t.links.new(m.outputs[0], mix.inputs[0])
    t.links.new(src, mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs["Surface"])


def pair(r, name, ids, at, key, rim, fill):
    """For the few whose faces must be read: a soft warm key from the side of the tree (right of the picture in the whole shot), a blue rim from the other side, a small warm fill from the lens at about a quarter of the key (00). Only they receive it."""
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    s = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)
    for n, c, k, p, d, size in (("key", "#FFCF96", key, b * 1.2 + s * 2.2 + UP * 1.4, 2.87, 1.0), ("rim", "#6FA8FF", rim, -b * 1.7 - s * 1.5 + UP * 1.1, 2.52, 0.6), ("fill", "#FFD2A0", fill, b * 1.8 + s * 0.35 + UP * 0.5, 1.9, 0.45)):
        r.lamp(f"{n}_{name}", "AREA", c, k * math.pi ** 2 * d * d, at=at + p, to=at, size=size, only=ids, glossy=False)          # not in their eyes: every animal carries its catchlight in the model


NEAR = (9.0, 15.0)                                                 # metres from the lens: below the first a floor lamp is off, from the second on it is full
HOUSES = ("ENV_village", "ENV_clocktower")
KEY, KEY_ON_PEOPLE, KEY_SNOW, KEY_PEOPLE, KEY_HOUSES = 2.05, 2.05, "#FFF6EC", "#FFE6CA", 0.105
WEIGHT = {"green": 0.6, "pink": 0.4, "blue": 0.4}                  # of a coloured pool: rose and blue took the white from the snow in the light (00)
SKYLIGHT = 0.08                                                    # the dome of the sky as a light on things
# top, north, east, south, west. A saturated blue: bulbs and windows leave a grey-mauve shade on roofs and snow (measured: blue 0.7 of red), this turns it blue-violet (displayed 1.2 to 1.35 of red) with hardly any light of its own (00)
SKY, SKY_COLOURS = (0.105, 0.02, 0.04, 0.045, 0.05), ("#3A5CFF", "#3FD8D0", "#3A7BFF", "#3A5CFF", "#6450FF")
WALLS, POOL, FLOOR = 0.40, 0.75, (0.41, "#FFBE74")
HERO, PIP, PAIR = (0.5, 2.5, 0.2), (0.6, 2.0, 0.2), (0.56, 2.0, 0.2)       # key, rim, fill


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    F = np.arange(a, b + 1)
    r = L.Rig(shot, scene, objs)
    r.base(star=0, tree=0.09, lamps=0.5, reach=30.0, moon=0.3)
    skylight(r, SKYLIGHT)
    tree_key(r, KEY, KEY_SNOW, KEY_PEOPLE, KEY_HOUSES)
    r.sky_fill(top=SKY[0], north=SKY[1], east=SKY[2], south=SKY[3], west=SKY[4], colours=SKY_COLOURS)
    r.bulbs(1.0, tree=False, square=False, walls=WALLS)
    r.dim(("square",), 0.16)
    hero = np.array([stage.waltz("hero", int(f)).pos for f in F])
    pools(r, POOL, hero)
    middle(r, *FLOOR)
    head = hp.track("head", a, b, 4)
    pair(r, "marmalade", "CHR_marmalade", head, *HERO)
    pair(r, "pip", "CHR_pip", head * (1, 1, 0) + (0, 0, 0.45), *PIP)
    for ids, name in ((("CRD_01", "CRD_08"), "cat_rabbit"), (("CHR_hazel", "CHR_penguin_B"), "hazel_B")):
        pair(r, name, ids, np.array([stage.waltz(name, int(f)).pos for f in F]) + (0, 0, 0.7), *PAIR)
    away = r.back * (1, 1, 0)
    away /= np.linalg.norm(away, axis=1)[:, None]
    r.behind([i for i in objs if i.startswith("CRD_")], r.cam * (1, 1, 0) - away * 7.0 + (0, 0, 0.6), left=3.6, right=3.6, front=0.29, colours=("#6FA8FF", "#FF8FC0", "#FFF0E0"), back=6.5, across=5.0, high=3.2, size=2.0)
