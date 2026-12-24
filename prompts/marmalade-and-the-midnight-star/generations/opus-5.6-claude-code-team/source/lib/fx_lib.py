"""07. What other departments need from props and effects. The first half works in plain Python (numpy only), the second half needs Blender.

THE TWO FRONTS (SH060 darkness, SH100 golden wave), from lib/fx_front.py
    from lib.fx_lib import WAVE, DARK
    WAVE.head(f) (x, y, z) of the comet | WAVE.radius(f) metres on the ground | WAVE.passes((x, y, z)) frame | WAVE.near(f, (x, y, z)) 0..1 | WAVE.controls(f)
    star_level(f)                         how bright the star is on a frame, 0..10 (glow and flicker already multiplied)
THE TRAIN
    train_run(shot, [(1, 9.0), (190, 9.0), (260, 7.0)], at=(200, 12.0), whistle=[196])      (frame, metres per second); bakes `dist`, registers wheel, chuff and whistle cues
    train_dist(points, first, last, at)   only the numbers, one per frame          train_pose(dist)   (position, yaw) of the nose
PROPS ON CHARACTERS (in ensemble.py or hero.py)
    equip(objs, "PRP_tuba", "CHR_bramble", first)      on the character's ATT_<prop> empty if there is one, else on a sensible offset from the bone
    sit(objs, "CHR_penguin_A", "ATT_PRP_train_win_1", first)      a character rides on an empty
    stack(["PRP_present_01", ...], seed)  [(id, (x, y, z), yaw in degrees)] of a wobbly tower above the origin
    wear_skates(objs, "CHR_fergus", first)             returns how high above the ice he has to stand (blade height)
    harness(objs, first)                               the two traces between sleigh and Juniper
AIR
    breath(rig, [frames], strength=1.0)   small clouds at the mouth
"""
import math

import numpy as np

from core import world as W
from lib import fx_sizes as Z
from lib.fx_front import DARK, STAR, WAVE, forest_lit_at, tree_lit_at, village_lit_at      # noqa: F401

FPS = 24.0


# ================================================================== the star through the whole film
def _noise(f, seed, scale):
    """Smooth noise -1..1 of a frame number, the same on every computer."""
    x = f / scale + seed * 17.13
    i = math.floor(x)
    t = x - i
    t = t * t * (3 - 2 * t)
    h = lambda k: math.modf(math.sin(k * 127.1 + seed * 311.7) * 43758.5453)[0]
    return h(i) * (1 - t) + h(i + 1) * t


def star_state(f):
    """(glow 0-10, flicker 0-1, crack 0-1) of CTRL_PRP_star on any frame of the film. fx.py keys exactly this."""
    f = float(f)
    I = lambda pts: float(np.interp(f, [p[0] for p in pts], [p[1] for p in pts]))
    if f <= 1152:
        return 5.0, I([(1136, 0), (1137, 0.92), (1139, 0.55), (1140, 0.88), (1142, 0.15), (1144, 0.60), (1149, 0.0)]), 0.0
    if f <= 1200:                                               # sputtering: ever deeper drop-outs, then one last flare
        k = (f - 1153) / 47
        dip = max(0.0, 0.5 + 0.9 * _noise(f, 4, 3.1) + 0.45 * _noise(f, 9, 1.4))
        fl = min(0.96, dip * (0.45 + 0.75 * k))
        fl *= 1 - I([(1192, 0.0), (1197, 1.0)])
        return 4.6 - 2.2 * k + I([(1192, 0.0), (1199, 4.2)]), fl, 0.0
    if f <= 1296:
        return I([(1200, 6.6), (1201, 2.4), (1202, 0.7), (1204, 0.9), (1206, 0.12), (1214, 0.0)]), 0.0, I([(1200, 0.0), (1201, 0.55), (1207, 1.0)])
    if f <= 1824:                                               # the flame enters on f1777, fades to nothing, one slow pulse, one stronger
        return I([(1776, 0.0), (1778, 0.9), (1782, 0.45), (1791, 0.0), (1800, 0.0), (1804, 0.85), (1813, 0.0), (1816, 0.0), (1819, 2.1), (1823, 0.9), (1824, 0.7)]), 0.0, 1.0
    if f <= 2016:
        return I([(1825, 10.0), (1860, 10.0), (1960, 8.4), (2016, 8.0)]), 0.0, 1.0
    return 8.0, 0.0, 1.0


def star_level(f):
    """How bright the star is, 0..10."""
    g, fl, _ = star_state(f)
    return g * (1 - fl)


def lamp_on(lamp, f):
    """`on` of a street lamp (0..1.4) on any frame. lamp: one of core.world.lamp_positions()."""
    def spark(f0, top=1.4):
        return float(np.interp(f - f0, [-1, 0, 1, 3, 6, 11, 16], [0, 0.5, 0.12, top, 1.12, 0.94, 1.0]))
    if f <= 624:
        return 0.0
    if f <= 816:
        return 1.0 if lamp.y < -53 else spark(lamp_lit_frame(lamp))
    if f <= 1200:
        return 1.0
    if f <= 1296:
        k = f - DARK.passes((lamp.x, lamp.y, 2.6))
        return float(np.interp(k, [-5, -4, -3, -2, 0, 2, 3], [1, 0.55, 0.95, 0.4, 0.7, 0.1, 0]))
    if f <= 1824:
        return 0.0
    if f <= 2016:
        return spark(WAVE.passes((lamp.x, lamp.y, 2.6)))
    return 1.0


def lamp_lit_frame(lamp):
    """SH030: the frame on which a lamp comes on. He taps 07 to 10; the light jumps across to the east side 9 frames later; the last pair follows by itself."""
    tapped = {int(i[-2:]): f for f, i in W.TAPPED_LAMPS}
    row = (lamp.n - 1) % 11 + 1
    if row <= 6:
        return 0
    return tapped.get(row, 804) + (9 if lamp.side == "east" else 0)


# ================================================================== the train
def train_dist(points, first, last, at):
    """Metres of the nose, one per frame from first to last. points: [(frame, metres per second)], linear between them; at: (frame, metres)."""
    if not hasattr(points, "__len__"):
        points = [(first, points)]
    p = sorted(points)
    lo, hi = min(first, int(at[0])), max(last, int(at[0]))
    f = np.arange(lo, hi + 1)
    v = np.interp(f, [q[0] for q in p], [q[1] for q in p]) / FPS
    s = np.concatenate([[0], np.cumsum(0.5 * (v[1:] + v[:-1]))])
    s += at[1] - np.interp(at[0], f, s)
    return s[first - lo:last - lo + 1]


def train_pose(dist):
    """(position, yaw in radians) of the nose of the locomotive on the rail."""
    return tuple(W.rail_at(dist)), W.rail_heading(dist)[0]


def train_point(part, dist, p=(0.0, 0.0, 0.0)):
    """World place of a point p = (to its left, back, up) of a part of the train ("loco", "car1" ...) while the nose is at `dist`."""
    m = dist - Z.part_offset(part)
    q, (yaw, pitch) = np.array(W.rail_at(m)), W.rail_heading(m)
    c, s = math.cos(yaw), math.sin(yaw)
    return q + np.array([c * p[0] - s * p[1], s * p[0] + c * p[1], p[2] - math.tan(pitch) * p[1]])


def train_chuffs(dist, first):
    """[(frame, metres)] of every puff of the engine: two to a turn of the driving wheels (at 10 m/s one every 4 frames, a quarter of a beat)."""
    q = 2 * math.pi * Z.DRIVE_R / 2
    d = np.asarray(dist, float)
    f = np.arange(first, first + len(d))
    if len(d) < 2 or abs(d[-1] - d[0]) < 1e-6:
        return []
    k = np.arange(math.ceil(min(d[0], d[-1]) / q), math.floor(max(d[0], d[-1]) / q) + 1) * q
    order = np.argsort(d)
    return [(float(np.interp(x, d[order], f[order])), float(x)) for x in k]


# ================================================================== presents
def stack(ids, seed=0, wobble=1.0):
    """A tower from bottom to top: [(id, (x, y, z) of the underside, yaw in degrees)]. The next box starts on the lid of the one below; bows are squashed flat between boxes."""
    r = np.random.default_rng(700 + seed)
    out, z, x, y = [], 0.0, 0.0, 0.0
    for k, i in enumerate(ids):
        n = int(str(i)[-2:])
        if k:
            x, y = 0.55 * x + wobble * r.uniform(-0.035, 0.035), 0.55 * y + wobble * r.uniform(-0.03, 0.03)
        out.append((i, (float(x), float(y), float(z)), float(wobble * r.uniform(-16, 16))))
        z += Z.present(n)[2] + 0.006
    return out


# ================================================================== from here on Blender is needed
def _rig(objs, who):
    return objs[who] if isinstance(who, str) else who


def _prop(objs, what):
    return objs[what] if isinstance(what, str) else what


def _child(ob, target, bone, local, first, last=None, name="equip"):
    """ob rides on target (a bone or an empty). local: 4x4 matrix in the axes of that bone or empty."""
    from mathutils import Matrix

    from core import anim
    c = ob.constraints.new("CHILD_OF")
    c.name, c.target = f"{name} {first}", target
    if bone:
        c.subtarget = bone
    c.inverse_matrix, c.set_inverse_pending = Matrix.Identity(4), False
    ob.rotation_mode = "XYZ"
    loc, rot, _ = local.decompose()
    anim.keys(ob, "location", [(first, loc)], "CONSTANT")
    anim.keys(ob, "rotation_euler", [(first, rot.to_euler("XYZ"))], "CONSTANT")
    pts = [(first - 1, 0.0), (first, 1.0)] if first > 1 else [(first, 1.0)]
    if last is not None:
        pts.append((last + 1, 0.0))
    anim.keys(ob, f'constraints["{c.name}"].influence', pts, "CONSTANT")
    return c


def _frame(z, y):
    """Rotation whose Z axis is z and whose Y axis is as close as possible to y."""
    from mathutils import Matrix, Vector
    z = Vector(z).normalized()
    x = Vector(y).cross(z).normalized()
    return Matrix((x, z.cross(x), z)).transposed()


def _in_hand(rig, side, axis="thumb", depth=0.35):
    """Where a stick, a mug or a bow lies in a closed hand, in the bone's axes: its Z runs to the thumb's side, its -Y towards the fingers."""
    from mathutils import Matrix, Vector
    b = rig.data.bones[f"hand.{side}"]
    ln = b.length
    t = rig.data.bones.get(f"thumb_01.{side}")
    th = (b.matrix_local.inverted() @ t.head_local) if t else Vector((ln, 0, 0))
    sx = 1.0 if th.x >= 0 else -1.0
    R = _frame((sx, 0, 0), (0, -1, 0)) if axis == "thumb" else _frame((0, 0, 1), (0, -1, 0))
    return Matrix.Translation((0, ln * 0.62, ln * depth)) @ R.to_4x4()


def equip(objs, prop, who, first=1, last=None, att=None):
    """Put a prop where it belongs on a character: tuba, violin, bow, baton, tray, mug, gingerstar, and anything with an ATT_<prop> empty on that character."""
    from mathutils import Matrix, Vector
    ob, rig = _prop(objs, prop), _rig(objs, who)
    pid = prop if isinstance(prop, str) else ob.get("film_root", ob.name)
    e = find_att(rig, att or f"ATT_{pid}")
    if e is not None:
        return _child(ob, e, None, Matrix.Identity(4), first, last)
    h = rig.get("film_height") or 1.0
    n, B = pid[4:], rig.data.bones
    rest = None
    if n == "tuba":
        bone, rest = "chest", Matrix.Translation((0, -0.30 * h, 0.618 * h))
    elif n == "violin":
        bone, j = "head", B["jaw"].head_local
        rest = Matrix.Translation((0.075 * h, j.y - 0.045 * h, j.z - 0.02 * h)) @ _frame((0.72, -0.66, -0.12), (0.10, 0.05, -1)).to_4x4()
    elif n.startswith("present"):
        bone, rest = "chest", Matrix.Translation((0, B["chest"].head_local.y - 0.27 * h, 0.43 * h))
    if rest is not None:
        return _child(ob, rig, bone, B[bone].matrix_local.inverted() @ rest, first, last)
    if n == "tray":                                             # on the palm, always level
        c = ob.constraints.new("COPY_LOCATION")
        c.name, c.target, c.subtarget, c.head_tail = f"equip {first}", rig, "hand.L", 0.55
        return c
    return _child(ob, rig, "hand.R", _in_hand(rig, "R"), first, last)


def find_att(rig, name):
    """An empty of a character by name; copies made while loading may be called name.001."""
    for o in rig.children_recursive:
        if o.name.split(".0")[0] == name:
            return o
    return None


def sit(objs, who, att, first=1, last=None, at=(0, 0, 0), yaw=0.0):
    """A character (or prop) rides on an empty of a prop: train window, sleigh seat. at, yaw (degrees): small corrections in the axes of the empty."""
    from mathutils import Euler, Matrix
    e = objs.get(att) if isinstance(att, str) else att
    if e is None:
        raise KeyError(f"no empty {att} in this shot; is the prop in its asset list (core/shots.py)?")
    return _child(_rig(objs, who), e, None, Matrix.Translation(at) @ Euler((0, 0, math.radians(yaw))).to_matrix().to_4x4(), first, last, "sit")


def wear_skates(objs, who, first=1):
    """Skates on both feet, sized to them. Returns the height of the blades: let him stand that much above the ice."""
    import bpy
    from mathutils import Matrix

    from core import rig_core
    rig, h = _rig(objs, who), 0.0
    src = [o for o in objs["PRP_skates"].children_recursive if o.type == "MESH" and o.name.split(".")[0] in ("PRP_skates_L", "PRP_skates_R")]
    if len(src) < 2:                                            # the stand-in is one mesh for both feet
        print("[film] WARNING wear_skates: PRP_skates is not built yet, no skates")
        return 0.0
    sole = rig_core.info(rig).get("sole", {})
    for s in "LR":
        o = next(q for q in src if q.name.split(".")[0].endswith(s))
        b = rig.data.bones[f"foot.{s}"]
        d = sole.get(f"foot.{s}", {})
        toe, heel = 1.5 * d.get("ball", (0, -0.066, 0))[1], d.get("heel", (0, 0.03, 0))[1]      # y of toe tip and heel in rest, the ankle is at 0
        k = max(0.6, min(3.0, abs(heel - toe) / Z.SKATE_LEN)) * 0.96
        c = o.copy()                                            # shares the mesh
        c.name = f"PRP_skates_{rig.name}_{s}"
        c.animation_data_clear()
        c.parent = None
        rig.users_collection[0].objects.link(c)
        x, y = b.head_local.x, (heel + toe) / 2
        _child(c, rig, f"foot.{s}", b.matrix_local.inverted() @ Matrix.Translation((x, y, 0.0)), first, None, "skate")
        c.scale = (k, k, k)
        h = max(h, Z.SKATE_BLADE * k)
    for o in objs["PRP_skates"].children_recursive:             # the pair they were copied from stays out of the picture
        if o.type == "MESH":
            o.hide_render = o.hide_viewport = True
    bpy.context.view_layer.update()
    return h


def harness(objs, first=1):
    """Two traces from the sleigh to Juniper's breast strap; they stretch and swing with both."""
    import bpy
    sl, ju = objs.get("PRP_sleigh"), objs.get("CHR_juniper")
    if sl is None or ju is None:
        return []
    e = find_att(ju, "ATT_PRP_sleigh")
    out = []
    for o in sl.children_recursive:
        if o.name.split(".")[0] in ("PRP_sleigh_trace_L", "PRP_sleigh_trace_R"):
            side = 1.0 if "_L" in o.name else -1.0
            t = bpy.data.objects.new(f"FX_{o.name}_end", None)
            t.empty_display_size = 0.05
            sl.users_collection[0].objects.link(t)
            c = t.constraints.new("CHILD_OF")
            g = find_att(ju, "ATT_trace.L" if side > 0 else "ATT_trace.R")            # 04: on both sides of the girth
            c.target = g or e or ju
            if c.target == ju and "chest" in ju.data.bones:
                c.subtarget = "chest"
            c.set_inverse_pending = False
            if g is not None:
                t.location = (0.0, 0.0, 0.0)
            elif e is None and "chest" in ju.data.bones:
                q = ju.data.bones["chest"].matrix_local.inverted()
                t.location = q @ __import__("mathutils").Vector((side * 0.26, ju.data.bones["chest"].head_local.y - 0.1, 0.95))
            else:
                t.location = (side * 0.24, 0.06, 0.0) if e else (side * 0.26, -0.55, 0.95)
            k = o.constraints.new("STRETCH_TO")
            k.target, k.rest_length, k.volume, k.keep_axis = t, 1.0, "NO_VOLUME", "SWING_Y"
            out.append(o)
    return out


def train_run(shot, points, at, whistle=(), objs=None, sound=True):
    """Bake CTRL_PRP_train.dist for the shot and register its sounds. Wheels, rods, steam and smoke follow by themselves. Returns the metres, one per frame."""
    from core import anim, cues
    d = train_dist(points, shot.first, shot.last, at)
    anim.bake(anim.control("PRP_train"), '["dist"]', 0, shot.first, d)
    if sound:
        v = np.gradient(d) * FPS if len(d) > 1 else np.zeros(1)
        for f, m in train_chuffs(d, shot.first):
            cues.add(max(shot.first, min(shot.last, f)), "train_chuff", pos=train_point("loco", m, Z.STACK_TOP), strength=min(1.0, 0.35 + abs(float(np.interp(f, range(shot.first, shot.last + 1), v))) / 22))
        for f in range(shot.first, shot.last + 1, 24):
            i = f - shot.first
            cues.add(f, "train_wheels", pos=train_point("car1", d[i], (0, 0, 0.4)), strength=min(1.0, abs(v[i]) / 16), speed=round(float(v[i]), 2))
        for f in whistle:
            cues.add(f, "train_whistle", pos=train_point("loco", d[f - shot.first], Z.WHISTLE), strength=0.8)
    return d


def breath(rig, frames, strength=1.0, mouth=None):
    """Breath clouds at the mouth of a character on the given frames. Returns the object, or None without frames."""
    from lib import fx_make
    return fx_make.breath(rig, frames, strength, mouth)


if __name__ == "__main__":
    print("star", {f: round(star_level(f), 2) for f in (1, 1137, 1153, 1170, 1190, 1200, 1201, 1206, 1777, 1801, 1804, 1819, 1825, 2016, 3000)})
    d = train_dist([(1, 9.0), (190, 9.0), (260, 7.0)], 1, 480, (200, 12.0))
    print("train", d[0], d[199], d[-1], train_pose(12.0), len(train_chuffs(d, 1)), "chuffs")
    print(stack([f"PRP_present_{i:02d}" for i in range(1, 8)], 3))
