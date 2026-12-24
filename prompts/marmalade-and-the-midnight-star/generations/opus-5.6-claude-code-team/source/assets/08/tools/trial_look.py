"""08. Trial lamps for the colour round (more colour): the sky as light from five sides, coloured pools under the strings, rims. All white with level 1.0; mix.py gives level and colour (recipes_look.py).
    python tools/bl.py --gpu --label look-SH010 assets/08/tools/relight.py --blend build/shots/SH010.blend -- 318,150 $PWD/build/08_look trial=assets/08/tools/trial_look.py"""
import math

import numpy as np

from core import anim, world as W
from lib import dp_light as L, stage

HUES = ("red", "teal", "pink", "green")                            # one light group per colour
SUNS = {"top": (0, 89), "n": (0, 32), "e": (90, 38), "s": (180, 38), "w": (270, 38)}


def turn_aurora(world, degrees):
    """Put the heart of the aurora at this compass direction (0 north, 90 east). Stars, moon and gradient stay: only its two march groups get a turned direction."""
    t, a = world.node_tree, math.radians(degrees)
    done = {}
    for n in [n for n in t.nodes if n.type == "GROUP" and n.node_tree and n.node_tree.name.split(".")[0].endswith(("aurora_step", "curtain_step"))]:
        x, y = n.inputs[0].links[0].from_socket, n.inputs[1].links[0].from_socket
        key = (x.node.name, x.identifier, y.node.name, y.identifier)
        if key not in done:
            out = []
            for p, q in ((math.cos(a), -math.sin(a)), (math.sin(a), math.cos(a))):
                m = t.nodes.new("ShaderNodeMath")
                m.operation = "MULTIPLY"
                t.links.new(x, m.inputs[0])
                m.inputs[1].default_value = p
                k = t.nodes.new("ShaderNodeMath")
                k.operation = "MULTIPLY_ADD"
                t.links.new(y, k.inputs[0])
                k.inputs[1].default_value = q
                t.links.new(m.outputs[0], k.inputs[2])
                out.append(k.outputs[0])
            done[key] = out
        for i in (0, 1):
            t.links.new(done[key][i], n.inputs[i])
    return len(done)


def pools(sid):
    """(place, hue, distance at which level 1 is reached)"""
    out = []
    if sid == "SH010":
        for i, y in enumerate(np.arange(-90.5, -24, 4.4)):
            out.append(((-2.3 if i % 2 else 2.3, y, 4.3), HUES[i % 4], 4.3))
    if sid in ("SH020", "SH120", "SH010"):                          # round the foot of the tree
        for i, a in enumerate(np.arange(0, 360, 30)):
            r = W.tree_radius(1.8) + 1.4
            out.append(((r * math.sin(math.radians(a)), -r * math.cos(math.radians(a)), 1.9), HUES[(i * 3) % 4], 2.4))
    if sid in ("SH120", "SH020"):                                   # in front of the houses and stalls round the square
        for i, a in enumerate(np.arange(7.5, 360, 15)):
            if abs((a + 180) % 360 - 180) > 12:
                out.append(((22.6 * math.sin(math.radians(a)), -22.6 * math.cos(math.radians(a)), 4.2), HUES[i % 4], 3.2))
    if sid == "SH140":
        m, p, yaw = stage.ridge()
        m, p = np.array(m), np.array(p)
        e = (p - m) / np.linalg.norm(p - m) * (1, 1, 0)
        for i, k in enumerate((-3.4, -2.2, -1.2, 1.6, 2.6, 3.8)):
            out.append((tuple((m + p) / 2 + e * k + (0, 0, 0.10)), HUES[i % 4], 0.8))
    return out


def lamps(r, P, F, off=()):
    sid = r.shot.id
    for n, (az, el) in SUNS.items():
        a, e = math.radians(az), math.radians(el)
        d = np.array((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
        r.lamp(f"t_sky_{n}", "SUN", "#FFFFFF", math.pi, at=d * 100, to=(0, 0, 0), angle=150 if n == "top" else 90, glossy=False)
    for p, hue, d in pools(sid):                                    # a cone straight down makes a pool of its own; round lamps mix to white on the snow (seen in the first mixes)
        r.lamp(f"t_pool_{hue}", "AREA", "#FFFFFF", math.pi ** 2 * d * d * 0.35, at=p, to=(p[0], p[1], p[2] - 1), size=0.5, spread=62, glossy=False)
    if sid in ("SH010", "SH120", "SH020"):                          # the bulbs at the eaves wash the walls: small lamps close to the upper storeys, both sides of the street
        for i, y in enumerate(np.arange(-88.0, -26, 5.5)):
            for x, q in ((-3.7, i), (3.7, i + 2)):
                r.lamp(f"t_wall_{HUES[q % 4]}", "POINT", "#FFFFFF", 4 * math.pi ** 2 * 1.8 ** 2, at=(x, y, 6.6), size=0.4, glossy=False)
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    right = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)
    up = np.array((0, 0, 1.0))
    area = lambda n, at, to, d, size, only: r.lamp(n, "AREA", "#FFFFFF", math.pi ** 2 * d * d, at=at, to=to, size=size, only=only, glossy=False)
    crowd = [i for i in r.objs if i.startswith("CRD_")]
    if sid == "SH020":                                              # the four behind him
        q = P + (0.0, 5.5, 0.0)
        for s, n in ((-1, "l"), (1, "r")):
            area(f"t_back_{n}", q - b * 3.6 + right * s * 4.6 + up * 2.2, q, 6.2, 1.5, crowd)
        area("t_back_front", q + b * 6.0 - right * 3.0 + up * 3.0, q, 7.3, 3.0, crowd)
    if sid == "SH120":                                              # the dancers, wherever the lens looks
        q = r.cam * (1, 1, 0) - b * 7.0 + up * 0.6
        for s, n in ((-1, "l"), (1, "r")):
            area(f"t_back_{n}", q - b * 6.5 + right * s * 5.0 + up * 3.2, q, 8.8, 2.0, crowd)
        area("t_back_front", q + b * 7.5 + up * 2.4, q, 7.9, 2.5, crowd)
    if sid == "SH010":
        q = r.cam * (1, 1, 0) - b * 5.0 + up * 0.6
        for s, n in ((-1, "l"), (1, "r")):
            area(f"t_back_{n}", q - b * 5.0 + right * s * 3.0 + up * 3.4, q, 6.7, 1.5, crowd + ["CHR_hazel"])
    if sid == "SH140":
        turn_aurora(r.scene.world, 125.0)                           # the heart of the aurora from north to 125 degrees (south-east by east)
        anim.ctrl("ENV_sky", "aurora", [(r.shot.first, 2.0), (r.shot.last, 2.0)], "LINEAR")
        s, p, _ = stage.ridge()
        mid = (np.array(s) + np.array(p)) / 2 + (0, 0, 0.62)
        both = ("CHR_marmalade", "CHR_pip")
        q = np.repeat(mid[None], len(F), 0)
        for s_, n in ((-1, "l"), (1, "r")):
            area(f"t_back_{n}", q - b * 2.0 + right * s_ * 1.6 + up * 1.1, q, 2.8, 0.7, both)
