"""Keyframing without the 5.1 layered-action API getting in the way. Angles are degrees, lengths metres, frames global.

    from core import anim
    anim.keys(cam, "location", [(1, (0, -5, 1)), (48, (0, -4, 1.2))])                 any property of any datablock
    anim.ctrl("PRP_greattree", "wave", [(1825, 0), (1985, 1)], "LINEAR")               a CTRL_ property
    anim.pose(rig, 12, {"head": (10, 0, 5), "hips": {"loc": (0, -0.03, 0)}})           bones: rotation, or rot / loc / scale
    anim.at_world(rig, "ik_hand.R", 20, (0.3, -14.9, 0.9), yaw=30)                     a control bone at a place in the world
    anim.face(rig, 40, smile=0.8, brow_up=1)          smile = both sides; {"blink.L": 1} = one side
    anim.blink(rig, 52)                               a natural 7-frame blink
    anim.look(rig, 60, (0, 0, 25.5), head=0.6)        eyes, and part of the head, follow a point, an object or another character
    anim.bake(rig, 'pose.bones["head"].rotation_euler', 0, 1, values)                   one value per frame, fast
"""
import json
import math

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

CONTROL_PREFIX = ("root", "ik_", "pole_", "look_target")


# ------------------------------------------------------------------ actions and curves
def action_of(idb):
    """The action of a datablock, created if needed."""
    ad = idb.animation_data or idb.animation_data_create()
    if ad.action is None:
        ad.action = bpy.data.actions.new(f"{idb.name}_action")
    return ad.action


def fcurves(idb):
    """All F-curves that animate this datablock (an empty list if there are none)."""
    ad = idb.animation_data
    if not ad or not ad.action or not ad.action_slot:
        return []
    out = []
    for layer in ad.action.layers:
        for strip in layer.strips:
            cb = strip.channelbag(ad.action_slot)
            if cb:
                out += list(cb.fcurves)
    return out


def fcurve(idb, path, index=0, create=True):
    """One F-curve. path is relative to the datablock: 'location', '["wave"]', 'pose.bones["head"].rotation_euler'."""
    if create:
        act = action_of(idb)
        return act.fcurve_ensure_for_datablock(idb, path, index=max(index, 0))
    for fc in fcurves(idb):
        if fc.data_path == path and fc.array_index == max(index, 0):
            return fc
    return None


def _owner(x):
    """(datablock, path prefix) for an object, a pose bone, a camera, a node tree..."""
    if isinstance(x, bpy.types.PoseBone):
        return x.id_data, f'pose.bones["{x.name}"].'
    if isinstance(x, bpy.types.ID):
        return x, ""
    return x.id_data, x.path_from_id() + "."


def _join(prefix, path):
    return prefix[:-1] + path if path.startswith("[") and prefix else prefix + path


def _insert(fc, frame, value, interp, easing=None, back=None):
    k = fc.keyframe_points.insert(frame, value, options={"FAST"})
    k.interpolation = interp
    if easing:
        k.easing = easing
    if back is not None:
        k.back = back
    k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"
    return k


def keys(target, path, points, interp="BEZIER", index=None, easing=None):
    """Key a property at many frames. points: [(frame, value or tuple), ...]. Also sets the property to the first value.
    interp belongs to the segment AFTER each key: BEZIER, LINEAR, CONSTANT, SINE, QUAD, CUBIC, EXPO, BACK, BOUNCE, ELASTIC (easing: EASE_IN, EASE_OUT, EASE_IN_OUT)."""
    idb, prefix = _owner(target)
    full = _join(prefix, path)
    touched = {}
    for frame, value in points:
        vals = list(value) if hasattr(value, "__len__") else [value]
        for i, v in enumerate(vals):
            ix = index if index is not None else i
            fc = touched.get(ix) or touched.setdefault(ix, fcurve(idb, full, ix))
            _insert(fc, frame, float(v), interp, easing)
    for fc in touched.values():
        fc.update()
    return list(touched.values())


def key(target, path, frame, value, interp="BEZIER", index=None, easing=None):
    return keys(target, path, [(frame, value)], interp, index, easing)


def camera(shot, scene, lens=35.0, aim=True):
    """Make the shot's camera, CAM_<shot>, and set it as scene.camera. With aim=True it always looks at the empty AIM_<shot>, so you only key two
    locations: cam, target = anim.camera(shot, scene, 50). With aim=False key cam's rotation yourself; the second value is None."""
    cam = bpy.data.objects.new(f"CAM_{shot.id}", bpy.data.cameras.new(f"CAM_{shot.id}"))
    scene.collection.objects.link(cam)
    cam.data.lens, cam.data.sensor_width, cam.data.clip_start, cam.data.clip_end = lens, 36.0, 0.02, 3000.0
    scene.camera, target = cam, None
    if aim:
        target = bpy.data.objects.new(f"AIM_{shot.id}", None)
        scene.collection.objects.link(target)
        c = cam.constraints.new("TRACK_TO")
        c.target, c.track_axis, c.up_axis = target, "TRACK_NEGATIVE_Z", "UP_Y"
    return cam, target


def control(name):
    """The control empty of an asset: control("PRP_star") is the object CTRL_PRP_star."""
    n = name if name.startswith("CTRL_") else "CTRL_" + name
    o = bpy.data.objects.get(n)
    if o is None:
        have = sorted({"CTRL_PRP_lamp_01 to _22" if x.name.startswith("CTRL_PRP_lamp_") else x.name for x in bpy.data.objects if x.name.startswith("CTRL_")})
        raise KeyError(f"no control {n} in this shot. Present: {', '.join(have)}. The asset list of each shot is in core/shots.py")
    return o


def ctrl(asset_id, prop, points, interp="BEZIER", easing=None):
    """Key a contract control: ctrl("ENV_village", "wave", [(1201, 1), (1264, 0)])."""
    c = control(asset_id)
    if prop not in c:
        raise KeyError(f"{c.name} has no property '{prop}', it has {list(c.keys())}")
    return keys(c, f'["{prop}"]', points, interp, easing=easing)


def drive_product(owner, path, ctrl, props, strength=1.0, index=-1):
    """owner.path = strength x the product of control properties. props: {"wave": False, "dark": True} means wave * (1 - dark).
    A simple expression, so it also works in background Blender, where Python drivers do not run."""
    d = owner.driver_add(path, index) if index >= 0 else owner.driver_add(path)
    d.driver.type = "SCRIPTED"
    terms = [repr(float(strength))]
    for i, (prop, invert) in enumerate(props.items()):
        v = d.driver.variables.new()
        v.name, v.type = f"v{i}", "SINGLE_PROP"
        v.targets[0].id, v.targets[0].data_path = ctrl, f'["{prop}"]'
        terms.append(f"(1 - v{i})" if invert else f"v{i}")
    d.driver.expression = " * ".join(terms)
    return d


def bake(target, path, index, first, values, interp="LINEAR"):
    """Replace a curve by one key per frame starting at `first`."""
    idb, prefix = _owner(target)
    fc = fcurve(idb, _join(prefix, path), index)
    fc.keyframe_points.clear()
    n = len(values)
    fc.keyframe_points.add(n)
    co = np.empty(2 * n, "f")
    co[0::2] = np.arange(first, first + n)
    co[1::2] = np.asarray(values, "f")
    fc.keyframe_points.foreach_set("co", co)
    fc.keyframe_points.foreach_set("interpolation", [{"CONSTANT": 0, "LINEAR": 1, "BEZIER": 2}[interp]] * n)
    fc.update()
    return fc


def evaluate(idb, path, frame, n=1, default=0.0):
    """Value of a property at any frame, read from its curves without moving the scene. n > 1 returns a list."""
    out = []
    for i in range(n):
        fc = fcurve(idb, path, i, create=False)
        if fc:
            out.append(fc.evaluate(frame))
        else:
            d = default[i] if hasattr(default, "__len__") else default
            out.append(d)
    return out if n > 1 else out[0]


def ease(target, interp, easing="AUTO", path=None, first=None, last=None):
    """Change the interpolation of existing keys."""
    idb, prefix = _owner(target)
    for fc in fcurves(idb):
        if prefix and not fc.data_path.startswith(prefix[:-1]) or path and path not in fc.data_path:
            continue
        for k in fc.keyframe_points:
            if (first is None or k.co.x >= first) and (last is None or k.co.x <= last):
                k.interpolation, k.easing = interp, easing
        fc.update()


def shift(target, frames, first=None, last=None):
    """Move keys in time."""
    idb, prefix = _owner(target)
    for fc in fcurves(idb):
        if prefix and not fc.data_path.startswith(prefix[:-1]):
            continue
        for k in fc.keyframe_points:
            if (first is None or k.co.x >= first) and (last is None or k.co.x <= last):
                k.co.x += frames
                k.handle_left.x += frames
                k.handle_right.x += frames
        fc.update()


def noise(target, path, index, strength, scale=20.0, seed=0, first=None, last=None, blend=8):
    """Layer smooth noise on a curve (a breathing camera, a flicker). scale: frames per wobble."""
    idb, prefix = _owner(target)
    full = _join(prefix, path)
    fc = fcurve(idb, full, index)
    if not len(fc.keyframe_points):
        base = idb.path_resolve(full)
        _insert(fc, first or 1, float(base[index]) if hasattr(base, "__len__") else float(base), "CONSTANT")
    m = fc.modifiers.new("NOISE")
    m.strength, m.scale, m.phase = strength * 2, scale, seed * 17.31 + index * 7.7
    if first is not None:
        m.use_restricted_range, m.frame_start, m.frame_end, m.blend_in, m.blend_out = True, first, last, blend, blend
    return m


def blend(a, b, t):
    """Mix two pose dictionaries (see pose()). t = 0 gives a, 1 gives b."""
    out = {}
    for bone in set(a) | set(b):
        pa, pb = _norm(a.get(bone, {})), _norm(b.get(bone, {}))
        out[bone] = {k: tuple(x + (y - x) * t for x, y in zip(pa.get(k, _REST[k]), pb.get(k, _REST[k]))) for k in set(pa) | set(pb)}
    return out


# ------------------------------------------------------------------ rigs
_REST = {"rot": (0.0, 0.0, 0.0), "loc": (0.0, 0.0, 0.0), "scale": (1.0, 1.0, 1.0)}


def _norm(v):
    return dict(v) if isinstance(v, dict) else {"rot": tuple(v)}


def pose(rig, frame, bones, interp="BEZIER", easing=None):
    """Key bones. bones: {"head": (x, y, z) degrees} or {"hips": {"rot": ..., "loc": ..., "scale": ...}} in the bone's own axes.
    See core/rig_core.py for the one rule that tells which way +X goes."""
    for name, v in bones.items():
        pb = _bone(rig, name)
        v = _norm(v)
        if "rot" in v:
            keys(pb, "rotation_euler", [(frame, [math.radians(a) for a in v["rot"]])], interp, easing=easing)
        if "loc" in v:
            keys(pb, "location", [(frame, v["loc"])], interp, easing=easing)
        if "scale" in v:
            s = v["scale"]
            keys(pb, "scale", [(frame, s if hasattr(s, "__len__") else (s, s, s))], interp, easing=easing)


def _bone(rig, name):
    try:
        return rig.pose.bones[name]
    except KeyError:
        import difflib
        near = difflib.get_close_matches(name, [b.name for b in rig.pose.bones], 3)
        raise KeyError(f"{rig.name} has no bone '{name}'. Close: {', '.join(near)}") from None


def move_world(rig, bone, frame, offset, interp="BEZIER"):
    """Key a bone's location so that it moves by `offset` along the axes the character was built in (X = his left, -Y = forward, Z = up)."""
    pb = _bone(rig, bone)
    keys(pb, "location", [(frame, rig.data.bones[bone].matrix_local.to_3x3().inverted() @ Vector(offset))], interp)


def object_matrix(ob, frame):
    """World matrix of an unconstrained, unparented object at a frame, from its curves."""
    loc = evaluate(ob, "location", frame, 3, ob.location)
    rot = evaluate(ob, "rotation_euler", frame, 3, ob.rotation_euler)
    sca = evaluate(ob, "scale", frame, 3, ob.scale)
    return Matrix.LocRotScale(Vector(loc), Euler(rot, ob.rotation_mode if len(ob.rotation_mode) == 3 else "XYZ"), Vector(sca))


def bone_basis(rig, name, frame):
    pb = rig.pose.bones[name]
    p = f'pose.bones["{name}"].'
    return Matrix.LocRotScale(Vector(evaluate(rig, p + "location", frame, 3, pb.location)), Euler(evaluate(rig, p + "rotation_euler", frame, 3, pb.rotation_euler), "XYZ"),
                              Vector(evaluate(rig, p + "scale", frame, 3, pb.scale)))


def root_matrix(rig, frame):
    """World matrix of the root bone at a frame. Exact while the rig object has no parent and no constraints."""
    return object_matrix(rig, frame) @ rig.data.bones["root"].matrix_local @ bone_basis(rig, "root", frame)


def control_basis(rig, bone, frame, pos, rot=None):
    """(location, euler radians) to key on a control bone (child of root) so that it is at world `pos` with world rotation `rot` (3x3 or Euler)."""
    rest = rig.data.bones["root"].matrix_local.inverted() @ rig.data.bones[bone].matrix_local
    m = Matrix.Translation(Vector(pos)) @ (rot.to_matrix() if isinstance(rot, Euler) else rot if rot is not None else Matrix.Identity(3)).to_4x4()
    b = rest.inverted() @ root_matrix(rig, frame).inverted() @ m
    return b.to_translation(), b.to_euler("XYZ")


def at_world(rig, bone, frame, pos, yaw=None, pitch=0.0, roll=0.0, interp="BEZIER"):
    """Key a control bone (ik_*, pole_*, look_target) at a world position. yaw 0 = pointing where the character faced when built (-Y);
    pitch lifts the toes or finger side, roll tilts sideways. Without yaw only the location is keyed."""
    rot = None if yaw is None else Euler((-math.radians(pitch), math.radians(roll), math.radians(yaw)), "XYZ")
    loc, e = control_basis(rig, bone, frame, pos, rot)
    pb = _bone(rig, bone)
    keys(pb, "location", [(frame, loc)], interp)
    if yaw is not None:
        keys(pb, "rotation_euler", [(frame, e)], interp)


def plant(rig, side, frame, pos, yaw=0.0, heel_up=0.0, interp="BEZIER"):
    """Put a foot on the ground at world `pos` (the point under the ankle when the foot is flat). heel_up: degrees the heel lifts while the
    ball of the foot stays exactly where it is."""
    from . import rig_core
    sole = rig_core.info(rig)["sole"][f"foot.{side}"]
    d = sole["ball"][1]                                          # ball of the foot in front of the ankle (negative Y)
    R = Euler((0, 0, math.radians(yaw)), "XYZ").to_matrix() @ Euler((math.radians(heel_up), 0, 0), "XYZ").to_matrix()
    flat = Euler((0, 0, math.radians(yaw)), "XYZ").to_matrix()
    p = Vector(pos) + flat @ Vector((0, d, 0)) - R @ Vector((0, d, 0))
    loc, e = control_basis(rig, f"ik_foot.{side}", frame, p, R)
    pb = _bone(rig, f"ik_foot.{side}")
    keys(pb, "location", [(frame, loc)], interp)
    keys(pb, "rotation_euler", [(frame, e)], interp)


def ik(rig, limb, frame, on, interp="CONSTANT"):
    """Switch a limb between IK (1) and FK (0): ik(rig, "hand.R", 30, 1)."""
    pb = _bone(rig, f"ik_{limb}")
    keys(pb, '["ik"]', [(frame, float(on))], interp)


def look(rig, frame, target, eyes=1.0, head=None, interp="BEZIER"):
    """From `frame` on, look at a world point, an object, a character (between the eyes) or (rig, "bone"). The gaze stays on it even if both move,
    until the next look(); between two looks it glides over. eyes, head: how much they follow (0-1).
    None gives look_target back to your own keys (at_world(rig, "look_target", ...)), for example for eye darts."""
    pb = _bone(rig, "look_target")
    events = json.loads(rig.get("film_looks", "{}"))
    events[str(float(frame))] = [_look_constraint(pb, target), interp]
    rig["film_looks"] = json.dumps(events)
    ev = sorted((float(f), n, i) for f, (n, i) in events.items())
    # Every target is one constraint. Constraints later in the stack cover earlier ones, so during a change only the later one fades.
    stack = {c.name: k for k, c in enumerate(pb.constraints)}
    stack[""] = -1
    for name, k in stack.items():
        if not any(n == name for _, n, _ in ev) or not name:
            continue
        pts = []
        for (f, now, itp), after in zip(ev, [e[1] for e in ev[1:]] + [ev[-1][1]]):
            if now == name:
                fades = after != name and stack[after] < k
                pts.append((f, 1.0, itp if fades else "CONSTANT"))
            elif after == name:
                pts.append((f, 0.0, itp) if stack[now] < k else (f, 1.0, "CONSTANT"))
            else:
                pts.append((f, 0.0, "CONSTANT"))
        path = f'constraints["{name}"].influence'
        idb, prefix = _owner(pb)
        old = fcurve(idb, prefix + path, create=False)
        if old:
            old.keyframe_points.clear()
        for f, v, i in pts:
            keys(pb, path, [(f, v)], i)
    keys(pb, '["eyes"]', [(frame, eyes)], interp)
    if head is not None:
        keys(pb, '["head"]', [(frame, head)], interp)


def _look_constraint(pb, target):
    if target is None:
        return ""
    if hasattr(target, "matrix_world"):
        bone = "MCH_face" if target.type == "ARMATURE" and "MCH_face" in target.data.bones else ""
    elif isinstance(target[1], str):
        target, bone = target
    else:                                       # a point: an empty there, shared by everybody who looks at the same place
        p, bone = Vector(target), ""
        name = "LOOK_" + "_".join(f"{v:.3f}" for v in p)
        target = bpy.data.objects.get(name)
        if target is None:
            target = bpy.data.objects.new(name, None)
            target.location, target.empty_display_size = p, 0.05
            bpy.context.scene.collection.objects.link(target)
    for c in pb.constraints:
        if c.type == "COPY_LOCATION" and c.target == target and c.subtarget == bone:
            return c.name
    c = pb.constraints.new("COPY_LOCATION")
    c.target, c.subtarget, c.influence = target, bone, 0.0
    c.name = f"look {target.name}"[:60]
    return c.name


def face_meshes(rig):
    """Every mesh of the character that has shape keys (body, lids, brows ... may be separate objects)."""
    return [o for o in rig.children_recursive if o.type == "MESH" and o.data.shape_keys]


def face(rig, frame, values=None, interp="BEZIER", **kw):
    """Key face shapes on every mesh of the character. Names without .L/.R set both sides: face(rig, 40, smile=1, blink=0.3)."""
    todo = dict(values or {})
    todo.update(kw)
    found = set()
    for o in face_meshes(rig):
        sk = o.data.shape_keys
        for name, v in todo.items():
            for n in (name, f"{name}.L", f"{name}.R"):
                if n in sk.key_blocks and n != "Basis":
                    keys(sk, f'key_blocks["{n}"].value', [(frame, v)], interp)
                    found.add(name)
    missing = set(todo) - found
    if missing:
        raise KeyError(f"{rig.name} has no face shape {sorted(missing)}")


def blink(rig, frame, hold=0, sides="LR", depth=1.0, rest=0.0):
    """A blink that is fully closed on `frame`: 3 frames down, 4 up. hold: extra closed frames. rest: how closed the lids are otherwise."""
    for f, v in ((frame - 3, rest), (frame, depth), (frame + hold, depth), (frame + hold + 4, rest)):
        face(rig, f, {f"blink.{s}": v for s in sides})


def place(ob, pos, yaw=None, frame=None, interp="BEZIER"):
    """Stand a character or prop at `pos`, turned by `yaw` degrees (0 = facing -Y). Keys it if a frame is given."""
    if frame is None:
        ob.location = pos
        if yaw is not None:
            ob.rotation_euler = (0, 0, math.radians(yaw))
    else:
        keys(ob, "location", [(frame, pos)], interp)
        if yaw is not None:
            keys(ob, "rotation_euler", [(frame, (0, 0, math.radians(yaw)))], interp)


# ------------------------------------------------------------------ holding things, showing things
def hold(ob, rig, bone, first, last=None, at=None, rot=(0, 0, 0), upright=False, drop=None):
    """`ob` is carried by a bone from `first` to `last` (None = to the end of the shot).

    upright=False: glued to the bone; `at` and `rot` are in the bone's axes (hand: Y towards the fingers, Z out of the palm). Default: the grip.
    upright=True:  hangs from the bone and keeps its own world rotation, which you can animate to swing it (lantern, bell).
    drop=(pos, rot): world place where it goes after `last`."""
    pb = _bone(rig, bone)
    ln = rig.data.bones[bone].length
    if at is None:
        at = (0.0, ln * 0.65, ln * 0.35) if bone.startswith("hand") else (0.0, ln, 0.0)
    c = ob.constraints.new("CHILD_OF" if not upright else "COPY_LOCATION")
    c.name = f"hold {pb.name} {first}"
    c.target, c.subtarget = rig, bone
    if upright:
        c.head_tail = min(1.0, at[1] / ln if ln else 0)
    else:
        c.inverse_matrix = Matrix.Identity(4)
        c.set_inverse_pending = False
        for f, p, r in [(first, at, rot)] + ([(last + 1, *drop)] if last is not None and drop else []):
            keys(ob, "location", [(f, p)], "CONSTANT")
            keys(ob, "rotation_euler", [(f, [math.radians(a) for a in r])], "CONSTANT")
    pts = [(first - 1, 0.0), (first, 1.0)] if first > 1 else [(first, 1.0)]
    if last is not None:
        pts.append((last + 1, 0.0))
    keys(ob, f'constraints["{c.name}"].influence', pts, "CONSTANT")
    return c


def show(ob, frame, on, children=True):
    """Key visibility in renders and in the viewport, without interpolation."""
    for o in [ob] + (list(ob.children_recursive) if children else []):
        for p in ("hide_render", "hide_viewport"):
            keys(o, p, [(frame, 0.0 if on else 1.0)], "CONSTANT")


# ------------------------------------------------------------------ reading the result
def world_points(rig, bones, frames, tail=False):
    """{bone: array of world positions, one per frame}, fully evaluated (IK, constraints). Moves the scene, so use it sparingly."""
    sc = bpy.context.scene
    keep = sc.frame_current
    out = {b: [] for b in bones}
    for f in frames:
        sc.frame_set(f)
        ev = rig.evaluated_get(bpy.context.evaluated_depsgraph_get())
        for b in bones:
            p = ev.pose.bones[b]
            out[b].append(tuple(ev.matrix_world @ (p.tail if tail else p.head)))
    sc.frame_set(keep)
    return {b: np.array(v) for b, v in out.items()}
