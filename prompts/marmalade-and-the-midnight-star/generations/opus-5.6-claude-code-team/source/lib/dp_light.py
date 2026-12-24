"""08. The lamps of the film. Every shots/SH###/light.py is a few lines on top of this.

    from lib import dp_light as L
    r = L.Rig(shot, scene, objs)
    r.base()                                       sky, moon, star, tree, windows, street lamps: contract sections 6 and 7, at the level of the act
    r.hero(hp.track("head", a, b, 5), side=1)      Marmalade on hero fur: the recipe of SH020, start every shot with it
    r.people(["CRD_06"], place, 0.10)              half a stop for those behind him
    r.face("CHR_pip", track, key=0.35, rim=0.8, side=1)      a key and a rim that travel with somebody else (smooth fur, cloth)
    r.lamp("name", "AREA", "#FFB45A", 40, at=..., to=..., size=1.0)                              anything else; at and to are points or one row per frame

Levels are brightness on white, not watts: 0.18 is middle grey, 1.0 is bright. Watts follow from the distance, so a lamp may be moved without a new number.
Names: L8_<name>. Lamps of 07 are LGT_FX_*, the empties LGT_* belong to 05. Everything that must go on and off follows the controls (wave, dark, glow, on), never a
key of mine, so light and bulbs cannot disagree. Rims and catchlights reach only the character they are made for (light linking): no spill on the snow.
"""
import json
import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

from core import anim, world as W
from core.meshkit import drive_value, srgb
from core.shots import light_state
from lib import fx_front

GOLD, MOON, FLAME, STAR_GOLD, ROSE, BULB = "#FFB45A", "#8FB4FF", "#FF8A2A", "#FFD36B", "#FF8FB8", "#FFC476"
STAR_COOL = "#FFF3DE"                                              # the star before it dies (f1201): linear (1.0, 0.90, 0.74), silver-white; STAR_GOLD only after f1825 (orchestrator, 07)
HUES = {"red": "#FF2A3C", "teal": "#18E0C8", "pink": "#FF3FA0", "green": "#3CFF5A", "gold": "#FFC24A", "blue": "#3F7CFF"}      # light of the coloured bulbs
A = lambda v: np.array(v, float)
# levels by act. moon: sun strength; moon_from: (degrees from north towards east, height). The visible moon stands north-north-east, so for a lens that looks north it is a back light
ACTS = {
    "wonder": dict(moon=0.55, star=1.0, windows=1.0, tree=1.0, lamps=1.0, moon_from=(38, 38)),
    "trouble": dict(moon=0.95, star=1.0, windows=1.0, tree=1.0, lamps=1.0, moon_from=(30, 36)),
    "climb": dict(moon=1.15, star=1.0, windows=1.0, tree=1.0, lamps=1.0, moon_from=(24, 30)),
    "joy": dict(moon=0.40, star=1.5, windows=1.2, tree=1.2, lamps=1.1, moon_from=(38, 38)),
    "peace": dict(moon=0.45, star=1.2, windows=1.1, tree=1.1, lamps=1.0, moon_from=(38, 38)),
}


def _rows(v, n):
    v = np.asarray(v, float)
    return np.repeat(v[None], n, 0) if v.ndim == 1 else v


class Rig:
    def __init__(self, shot, scene, objs):
        self.shot, self.scene, self.objs, self.act = shot, scene, objs, ACTS[shot.act]
        self.n = shot.length
        self.col = bpy.data.collections.new(f"LIGHT_{shot.id}")
        scene.collection.children.link(self.col)
        cam = scene.camera
        ev = lambda path, k: np.array([[c.evaluate(f) for f in shot.frames] for c in [anim.fcurve(cam, path, i) for i in range(k)]]).T
        self.cam = ev("location", 3)
        q = ev("rotation_quaternion", 4)
        w, x, y, z = q.T
        self.back = np.stack([2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)], 1)          # +Z of the camera: from the scene to us
        self.right = np.stack([1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)], 1)
        self.up = np.cross(self.back, self.right)

    # ------------------------------------------------------------ one lamp
    def lamp(self, name, kind, colour, energy=0.0, at=(0, 0, 0), to=None, size=0.5, shadow=True, only=None, spread=None, angle=1.5, glossy=True):
        """energy: watts (SUN: strength), or [(frame, watts)], or one value per frame (array). only: asset ids that receive it."""
        l = bpy.data.lights.new(f"L8_{name}", kind)
        l.color, l.use_shadow = srgb(colour)[:3], shadow
        if kind == "SUN":
            l.angle = math.radians(angle)
        elif kind == "AREA":
            l.shape, l.size = "DISK", size
            if spread:
                l.spread = math.radians(spread)
        else:
            l.shadow_soft_size = size
        o = bpy.data.objects.new(l.name, l)
        self.col.objects.link(o)
        o.visible_glossy = glossy
        if isinstance(energy, np.ndarray):
            anim.bake(l, "energy", 0, self.shot.first, energy)
        elif isinstance(energy, (list, tuple)):
            anim.keys(l, "energy", energy)
        else:
            l.energy = energy
        at = np.asarray(at, float)
        moving = at.ndim == 2 or to is not None and np.ndim(to) == 2
        if not moving:
            o.location = at
            if to is not None:
                o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        else:
            P = _rows(at, self.n)
            for i in range(3):
                anim.bake(o, "location", i, self.shot.first, P[:, i])
            if to is not None:
                o.rotation_mode, last, Q = "QUATERNION", None, []
                for a, b in zip(P, _rows(to, self.n)):
                    q = Vector(b - a).to_track_quat("-Z", "Y")
                    if last is not None and q.dot(last) < 0:
                        q.negate()
                    last = q
                    Q.append(tuple(q))
                Q = np.array(Q)
                for i in range(4):
                    anim.bake(o, "rotation_quaternion", i, self.shot.first, Q[:, i])
        if only:
            self.link(o, only)
        return o

    def link(self, lamp, ids, tag="LINK"):
        """The lamp reaches only these assets. tag EDGE: 07 adds the breath to the collections L8_LINK_CHR*; in a strong edge light it became a white-hot patch on his muzzle (SH140 f2940)."""
        ids = [ids] if isinstance(ids, str) else list(ids)
        name = f"L8_{tag}_" + "_".join(ids)[:40]
        c = bpy.data.collections.get(name)
        if c is None:
            c = bpy.data.collections.new(name)
            for i in ids:
                root = self.objs.get(i)
                for ob in ([root, *root.children_recursive] if root else []):
                    if ob.type in ("MESH", "CURVES", "CURVE") and ob.name not in c.objects:
                        c.objects.link(ob)
        if len(c.objects):
            lamp.light_linking.receiver_collection = c

    def all_but(self, ids):
        """A collection for light_linking: everything except these assets. They are in a sub-collection that is excluded as a whole: 10's crowd copies join the collections of their originals as
        "include", and with a single included object a lamp reaches nothing else (SH120: the key on the snow was gone, 20:40)."""
        ids = [ids] if isinstance(ids, str) else list(ids)
        name = "L8_LINK_not_" + "_".join(ids)[:36]
        c = bpy.data.collections.get(name)
        if c is None:
            c, sub = bpy.data.collections.new(name), bpy.data.collections.new(f"L8_OUT_{'_'.join(ids)[:36]}")
            for i in ids:
                root = self.objs.get(i)
                for ob in ([root, *root.children_recursive] if root else []):
                    if ob.type in ("MESH", "CURVES", "CURVE") and ob.name not in sub.objects:
                        sub.objects.link(ob)
            c.children.link(sub)
            c.collection_children[0].light_linking.link_state = "EXCLUDE"
        return c

    # ------------------------------------------------------------ things that follow a control
    def lit(self, lamp, ctrl, watts, at):
        """watts while the front of the control has passed `at` (0..1) and the darkness has not."""
        c = self.objs.get(f"CTRL_{ctrl}")
        lamp.data["watts"] = float(watts)
        if c is None:
            lamp.data.energy = 0.0
            return
        d = lamp.data.driver_add("energy").driver
        d.type = "SCRIPTED"
        for n, p in (("w", "wave"), ("k", "dark"), ("g", "glow")):
            v = d.variables.new()
            v.name, v.type = n, "SINGLE_PROP"
            v.targets[0].id, v.targets[0].data_path = c, f'["{p}"]'
        s = 0.97 * at
        d.expression = f"{watts:.4g} * g * min(1, max(0, (w - {s:.4f}) * 30)) * min(1, max(0, 1 - (k - {s:.4f}) * 30))"

    def dim(self, names, values):
        """Lamps whose names begin with one of `names` get values (one per frame, 1 = as they are). Only in a shot in which the village is lit from its first to its last frame: the control is taken off them."""
        for o in self.col.objects:
            if o.type == "LIGHT" and o.name[3:].startswith(tuple(names)) and "watts" in o.data:
                o.data.driver_remove("energy")
                glow = np.array([light_state(f)["glow"] for f in self.shot.frames])
                anim.bake(o.data, "energy", 0, self.shot.first, o.data["watts"] * glow * np.asarray(values, float))

    def near(self, p, reach):
        """Does the lens ever come within `reach` metres of a place (and is it worth a lamp)?"""
        return float(np.linalg.norm(self.cam - A(p), axis=1).min()) < reach

    # ------------------------------------------------------------ the whole village
    def sky(self, k=1.0):
        if "CTRL_ENV_sky" in self.objs:
            F = sorted({self.shot.first, *range(self.shot.first, self.shot.last, 12), self.shot.last})
            anim.ctrl("ENV_sky", "aurora", [(f, light_state(f)["aurora"] * k) for f in F], "LINEAR")

    def moon(self, level=None, az=None, el=None, colour=MOON, angle=2.0):
        a, e = self.act["moon_from"]
        a, e = math.radians(a if az is None else az), math.radians(e if el is None else el)
        d = A((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
        return self.lamp("moon", "SUN", colour, self.act["moon"] if level is None else level, at=d * 100, to=(0, 0, 0), angle=angle)

    def star(self, k=1.0, lift=3.5):
        """The star as a lamp. lift: metres above it. At its own height the red garland round the tree top throws the whole west of the square into shadow (measured); 3.5 m
        higher the light clears it and still comes from the star for every eye. Use 0 in the shots up there."""
        c = self.objs.get("CTRL_PRP_star")
        if c is None:
            return None
        o = self.lamp("star", "POINT", STAR_COOL if self.shot.first < 1500 else STAR_GOLD, 0.0, at=A(W.STAR) + (0, 0, lift), size=1.05, glossy=False)          # larger than the star itself, so the star does not shade its own light
        drive_value(o.data, "energy", c, "glow", scale=620 * k * self.act["star"])
        return o

    def dawn(self, level=0.5, height=75.0, soft=26.0, radius=None, only_after=None):
        """The golden wave on real surfaces: a lamp high over the star that is equally bright at any distance, but only as far out as the front has come (07's WAVE).
        radius: metres per frame instead of the front, e.g. a constant 1000 for the valley after the ignition."""
        o = self.lamp("dawn", "POINT", STAR_GOLD, 1.0, at=(0, 0, height), size=3.0, glossy=False)
        F = np.array(list(self.shot.frames), float)
        R = np.array([fx_front.WAVE.radius(f) for f in F]) if radius is None else np.full(len(F), float(radius))
        reach = np.where(R > 0, np.hypot(R, height) + 4.0, 0.0)
        l = o.data
        l.use_nodes = True
        t = l.node_tree
        em = next(n for n in t.nodes if n.type == "EMISSION")
        lp, fo = t.nodes.new("ShaderNodeLightPath"), t.nodes.new("ShaderNodeLightFalloff")
        fo.inputs["Strength"].default_value = level * math.pi ** 2 * 4                                # constant falloff: the number is watts at one metre
        v = t.nodes.new("ShaderNodeValue")
        v.name = "reach"
        m = t.nodes.new("ShaderNodeMapRange")
        m.interpolation_type = "SMOOTHSTEP"
        sub = t.nodes.new("ShaderNodeMath")
        sub.operation = "SUBTRACT"
        t.links.new(v.outputs[0], sub.inputs[0])
        t.links.new(lp.outputs["Ray Length"], sub.inputs[1])
        t.links.new(sub.outputs[0], m.inputs["Value"])
        m.inputs["From Min"].default_value, m.inputs["From Max"].default_value = -2.0, soft
        mul = t.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        t.links.new(m.outputs["Result"], mul.inputs[0])
        t.links.new(fo.outputs["Constant"], mul.inputs[1])
        t.links.new(mul.outputs[0], em.inputs["Strength"])
        anim.bake(t, 'nodes["reach"].outputs[0].default_value', 0, self.shot.first, reach)
        return o

    def tree(self, k=1.0):
        """Eight soft lamps just outside the boughs: they do the work of a thousand bulbs on the snow, the square and everybody in it. Not on the tree: its needles glow by themselves (06), and both together are neon green."""
        if "CTRL_PRP_greattree" not in self.objs:
            return
        others = self.all_but("PRP_greattree")
        for i in range(8):
            u, an = (i + 0.5) / 8, i * 2.4
            z = 1.6 + 20.5 * u
            r = W.tree_radius(z) + 1.3
            p = (r * math.sin(an), -r * math.cos(an), z)
            o = self.lamp(f"tree{i}", "POINT", BULB, 0.0, at=p, size=0.9, glossy=False)
            o.light_linking.receiver_collection = others
            self.lit(o, "PRP_greattree", 190 * (1.2 - u) * k * self.act["tree"], float(fx_front.tree_lit_at(*p)))

    def windows(self, k=1.0, reach=45.0, most=26, strings=0.0):
        """05's light places (LGT_*), the nearest ones to the path of the lens. strings: the five gold lamps in the middle of the street; since the colour round they are out, they washed snow and houses in sand (see bulbs)."""
        L = [o for n, o in self.objs.items() if n.startswith("LGT_") and not n.startswith("LGT_FX") and "energy" in o and (strings or not n.startswith("LGT_strings"))]
        pos = {o.name: o.matrix_world.translation.copy() for o in L}
        dist = {o.name: float(np.linalg.norm(self.cam - A(pos[o.name]), axis=1).min()) for o in L}
        for o in sorted((o for o in L if dist[o.name] < reach), key=lambda o: dist[o.name])[:most]:
            l = self.lamp(o.name[4:], "POINT", "#FFFFFF", 0.0, at=pos[o.name], size=max(0.15, 0.5 * o["size"]), glossy=False)
            l.data.color = o.color[:3]
            self.lit(l, "ENV_village", o["energy"] * k * self.act["windows"] * (strings if o.name.startswith("LGT_strings") else 1.0), o["lit_at"])

    def lamps(self, k=1.0, reach=60.0):
        for lm in W.lamp_positions():
            c = self.objs.get(f"CTRL_{lm.id}")
            if c and self.near((lm.x, lm.y, 2.5), reach):
                o = self.lamp(f"lamp{lm.n:02d}", "POINT", "#FFA94D", 0.0, at=(lm.x, lm.y, lm.z + 2.62), size=0.20, shadow=False, glossy=False)
                drive_value(o.data, "energy", c, "on", scale=95 * k * self.act["lamps"])
                o.data["watts"] = 95.0 * k * self.act["lamps"]

    def base(self, sky=1.0, moon=1.0, star=1.0, tree=1.0, windows=0.6, lamps=1.0, moon_from=None, reach=45.0, lift=3.5, strings=0.0):
        self.sky(sky)
        a, e = moon_from or self.act["moon_from"]
        self.moon(self.act["moon"] * moon, a, e)
        if star:
            self.star(star, lift)
        if tree:
            self.tree(tree)
        if windows:
            self.windows(windows, reach, strings=strings)
        if lamps:
            self.lamps(lamps)

    # ------------------------------------------------------------ colour (colour round, 22 Dec)
    def sky_fill(self, k=1.0, top=0.30, north=0.25, east=0.28, south=0.24, west=0.28, colours=("#6C88FF", "#3FD8D0", "#4CC8E8", "#A8BAFF", "#9070FF"), fade=None):
        """The night sky as a light: five large soft suns, blue from above, teal from the aurora in the north, violet from the west. Upper storeys and snow in shade live by it, gold stays an accent.
        Not too much of it: with 05's white timbers a third more made half daylight of the street (00). Windows, bulbs, lamps and star stay the brightest things, the ground a step darker.
        Levels are brightness on white. Not in the wide pictures of the valley: there it turns night into day (measured on f150). fade: one value per frame."""
        g = np.ones(self.n) if fade is None else np.asarray(fade, float)
        for name, level, c, (az, el, soft) in zip(("top", "north", "east", "south", "west"), (top, north, east, south, west), colours, ((0, 89, 150), (0, 32, 90), (90, 38, 90), (180, 38, 90), (270, 38, 90))):
            if level > 0:
                a, e = math.radians(az), math.radians(el)
                self.lamp(f"sky_{name}", "SUN", c, level * k * math.pi * g, at=A((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))) * 100, to=(0, 0, 0), angle=soft, glossy=False)

    def bulbs(self, k=1.0, street=False, tree=True, square=False, reach=40.0, walls=0.0, places=(), hues=("red", "teal", "gold", "pink", "blue"), fade=None, soft=False):
        """The coloured bulbs colour what is near them: a tight cone from each bay of the strings makes a pool of its own on the snow (round lamps mix to white there), a few per colour, not one per bulb.
        They come and go with the lights of the village. In the street every pool has the colour of 05's wire over it (assets/05/bulbs.json). walls: the wash of the bulbs at the eaves on their houses.
        places: more of them, (point, hue, metres to the ground). soft: wide pools without an edge, about half as strong (00: the tight ones look like stage lights)."""
        wires = json.loads((Path(__file__).resolve().parents[1] / "assets" / "05" / "bulbs.json").read_text())["lines"]
        todo = [(p, h, d, 1.0) for p, h, d in places]
        n = len(hues)
        if street:
            todo += [((-1.9 if i % 2 else 1.9, x["middle"][1], 4.3), x["hex"], 4.3, 0.65 if x["colour"] == "green" else 1.0) for i, x in enumerate(w for w in wires if w["house"] == "street")]      # a full green is a sick one on snow
        if tree:
            r = W.tree_radius(1.8) + 1.4
            todo += [((r * math.sin(a), -r * math.cos(a), 1.9), hues[(i * 3) % n], 2.4, 1.0) for i, a in enumerate(np.radians(np.arange(0, 360, 30)))]
        if square:
            todo += [((22.6 * math.sin(math.radians(a)), -22.6 * math.cos(math.radians(a)), 4.2), hues[i % n], 3.2, 1.0) for i, a in enumerate(np.arange(7.5, 360, 15)) if abs((a + 180) % 360 - 180) > 12]
        for p, hue, d, m in todo:
            if self.near(p, reach):
                o = self.lamp(f"pool_{hue}", "AREA", HUES.get(hue, hue), 0.0, at=p, to=A(p) - (0, 0, 1), size=1.8 if soft else 0.6, spread=112 if soft else 52, glossy=False)
                self.lit(o, "ENV_village", k * m * (0.95 if soft else 0.35) * math.pi ** 2 * d * d, min(0.995, max(0.001, float(fx_front.village_lit_at(p[0], p[1])))))
        if walls:
            for x in wires:
                m = A(x["middle"])
                if x["house"] not in ("street", "canopy") and self.near(m, reach):           # canopy: 05's strings over the square, no wall there
                    to = A((0.0, m[1], 0.0)) if x["house"].startswith("shop") else A((0.0, 0.0, 0.0))                    # half a metre away from the wall, towards the street or the square
                    d = (to - m) * (1, 1, 0)
                    o = self.lamp(f"wall_{x['colour']}", "POINT", x["hex"], 0.0, at=m + d / np.linalg.norm(d) * 0.55 - A((0, 0, 0.6)), size=0.3, glossy=False)
                    self.lit(o, "ENV_village", walls * 4 * math.pi ** 2 * 1.5 ** 2, x["lit_at"])

    def aurora_from(self, azimuth, amount=None):
        """Put the heart of the aurora at this compass direction (0 north, 90 east) for one shot that looks away from the north; stars, moon and gradient stay. amount: 0..2 for the whole shot."""
        t, a, done = self.scene.world.node_tree, math.radians(azimuth), {}
        steps = [n for n in t.nodes if n.type == "GROUP" and n.node_tree and n.node_tree.name.split(".")[0].endswith(("aurora_step", "curtain_step"))]
        assert steps, "02's sky has no aurora_step / curtain_step groups any more"
        for n in steps:
            x, y = n.inputs[0].links[0].from_socket, n.inputs[1].links[0].from_socket
            key = (x.node.name, x.identifier, y.node.name, y.identifier)
            if key not in done:
                out = []
                for p, q in ((math.cos(a), -math.sin(a)), (math.sin(a), math.cos(a))):
                    m, v = t.nodes.new("ShaderNodeMath"), t.nodes.new("ShaderNodeMath")
                    m.operation, v.operation = "MULTIPLY", "MULTIPLY_ADD"
                    m.inputs[1].default_value, v.inputs[1].default_value = p, q
                    t.links.new(x, m.inputs[0])
                    t.links.new(y, v.inputs[0])
                    t.links.new(m.outputs[0], v.inputs[2])
                    out.append(v.outputs[0])
                done[key] = out
            for i in (0, 1):
                t.links.new(done[key][i], n.inputs[i])
        if amount is not None:
            anim.ctrl("ENV_sky", "aurora", [(self.shot.first, amount), (self.shot.last, amount)], "LINEAR")

    def behind(self, ids, track, left=5.0, right=5.0, front=0.25, colours=("#3FD8D0", "#FF6FB0", "#E6ECFF"), back=3.6, across=4.6, high=2.2, fade=None, name="behind", size=1.5):
        """Coloured edges on the people behind him, so that they separate from tree and houses: teal from the left, rose from the right, a little neutral light from our side. track: their middle."""
        ids = [i for i in ids if i in self.objs]
        if not ids:
            return
        P = _rows(track, self.n)
        g = np.ones(self.n) if fade is None else np.asarray(fade, float)
        b = self.back * (1, 1, 0)
        b /= np.linalg.norm(b, axis=1)[:, None]
        r = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)
        d = math.sqrt(back ** 2 + across ** 2 + high ** 2)
        for tag, level, c, s in (("l", left, colours[0], -1), ("r", right, colours[1], 1)):
            if level:
                self.link(self.lamp(f"{name}_{tag}", "AREA", c, level * math.pi ** 2 * d * d * g, at=P - b * back + r * s * across + A((0, 0, high)), to=P, size=size, glossy=False), ids, "EDGE")
        if front:
            self.lamp(f"{name}_front", "AREA", colours[2], front * math.pi ** 2 * 7.3 ** 2 * g, at=P + b * 6.0 - r * 3.0 + A((0, 0, 3.0)), to=P, size=3.0, only=ids, glossy=False)

    # ------------------------------------------------------------ somebody's face
    def face(self, who, track, key=0.3, rim=0.7, eye=0.0, side=1, key_colour="#FFE0B8", rim_colour=MOON, dist=2.4, fade=None, high=0.75, angle=42, rim_side=None, linked=True, size=1.0):
        """track: points, one row per frame. side: +1 key from the right of the picture. key also reaches the ground round them, rim and eye only `who`.
        fade: one value per frame (0..1), for people who are important only for a while."""
        P = _rows(track, self.n)
        g = np.ones(self.n) if fade is None else np.asarray(fade, float)
        w = lambda level, d: level * math.pi ** 2 * d * d * g
        b = self.back * (1, 1, 0)
        b /= np.linalg.norm(b, axis=1)[:, None]
        r = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)
        name = who if isinstance(who, str) else who[0]
        tag, only = name.split("_", 1)[-1], who if linked else None
        up = A((0, 0, 1.0))
        a = math.radians(angle)
        out = {}
        if key:
            at = P + (b * math.cos(a) + r * side * math.sin(a)) * dist + up * high * dist * 0.62
            out["key"] = self.lamp(f"key_{tag}", "AREA", key_colour, w(key, float(np.hypot(dist, high * dist * 0.62))), at=at, to=P, size=size * 0.55 * dist, only=only, glossy=False)
        if rim:
            s = -side if rim_side is None else rim_side
            at = P - b * 1.9 + r * s * 1.0 + up * 1.35
            out["rim"] = self.lamp(f"rim_{tag}", "AREA", rim_colour, w(rim, 2.55), at=at, to=P + up * 0.05, size=0.8, only=only, glossy=False)
        if eye:
            d = np.minimum(1.6, 0.7 * np.linalg.norm(self.cam - P, axis=1))[:, None]
            at = P + b * d + r * side * 0.42 * d + up * 0.45 * d
            out["eye"] = self.lamp(f"eye_{tag}", "AREA", "#FFF2DC", w(eye, 1.0) * (d[:, 0] * 1.17) ** 2, at=at, to=P, size=0.16, only=who, glossy=True)
        return out

    def hero(self, track, side=1, key=0.9, cool=0.17, bounce=0.40, rim=(7.0, 5.0), top=0.0, eye=0.0, key_colour="#FFCF96", cool_colour="#B8CCFF", bounce_colour="#F4EEFF", rim_colours=(MOON, GOLD), fade=None, who="CHR_marmalade"):
        """How Marmalade is lit in this film, found on his hero groom in SH020 f500 and f612 (never judge on the proxy: fur drinks a stop of light).
        side: +1 key from the right of the picture. Levels are brightness on white; one number or one per frame.
        key: two soft lamps at 42 and 65 degrees that wrap round the cheek. Warm white (#FFCF96): with the pure gold of before his eye whites and muzzle were sand (00, 22 Dec 18:00).
        cool: the sky, ONLY from the shadow side. A cool light over the key makes orange fur salmon (hue 21 instead of 24-28).
              Only a little blue (#B8CCFF): with #9DB8FF the shadow side of the white muzzle went violet.
        bounce: the snow in front of him, from below: muzzle, chin, scarf. A cool white, or the muzzle goes yellow. Above 0.6 it flattens his cheeks.
        rim: (on the shadow side, on the key side), small lamps behind him: ears, cheek fur, tail. Above 10 the ears glow through. top: a third one over the hat, for a dark sky behind him.
        eye: 0. Every animal carries its own catchlight in the model now (03, 22 Dec); a lamp that can be seen adds a second one."""
        P = _rows(track, self.n)
        g = np.ones(self.n) if fade is None else np.asarray(fade, float)
        b = self.back * (1, 1, 0)
        b /= np.linalg.norm(b, axis=1)[:, None]
        r = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1) * side
        up = A((0, 0, 1.0))
        tag, out = who.split("_", 1)[-1], {}

        def put(name, level, colour, front, across, high, size):
            if np.max(level) <= 0:
                return
            d2 = front ** 2 + across ** 2 + high ** 2
            out[name] = self.lamp(f"{name}_{tag}", "AREA", colour, level * math.pi ** 2 * d2 * g, at=P + b * front + r * across + up * high, to=P, size=size, only=who, glossy=False)
        put("key_a", 0.55 * key, key_colour, 1.9, 1.7, 1.2, 2.0)
        put("key_b", 0.50 * key, key_colour, 1.1, 2.3, 1.0, 1.8)
        put("fill_cool", cool, cool_colour, 1.1, -2.3, 1.0, 1.8)
        put("fill_snow", bounce, bounce_colour, 1.4, 0.0, -0.95, 2.0)
        put("rim_a", rim[0], rim_colours[0], -1.5, -1.5, 0.9, 0.45)
        put("rim_b", rim[1], rim_colours[1], -1.5, 1.5, 0.9, 0.45)
        put("rim_top", top, rim_colours[0], -1.4, 0.0, 1.9, 0.7)
        if np.max(eye) > 0:
            d = np.minimum(1.6, 0.7 * np.linalg.norm(self.cam - P, axis=1))[:, None]
            at = P + b * d + r * 0.42 * d + up * 0.45 * d
            out["eye"] = self.lamp(f"eye_{tag}", "AREA", "#FFF2DC", eye * math.pi ** 2 * g * (d[:, 0] * 1.17) ** 2, at=at, to=P, size=0.16, only=who, glossy=True)
        return out

    def people(self, ids, track, level=0.10, colour="#FFCB8A", front=9.0, across=2.0, high=3.5, fade=None, name="crowd", size=3.0):
        """A soft light from our side for the people behind him, so that they are not cut out of black card. track: where they stand. 0.10 is about half a stop on them; they must stay behind him."""
        ids = [i for i in ids if i in self.objs]
        if not ids:
            return None
        P = _rows(track, self.n)
        b = self.back * (1, 1, 0)
        b /= np.linalg.norm(b, axis=1)[:, None]
        r = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)
        g = np.ones(self.n) if fade is None else np.asarray(fade, float)
        return self.lamp(name, "AREA", colour, level * math.pi ** 2 * (front ** 2 + across ** 2 + high ** 2) * g, at=P + b * front + r * across + A((0, 0, high)), to=P, size=size, only=ids, glossy=False)
