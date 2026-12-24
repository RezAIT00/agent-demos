"""The skeleton every biped of the film shares (contract section 10), with working IK. Never rename a bone.

    arm = rig_core.build_biped("CHR_marmalade", 1.20, "cat")                      a species preset
    arm = rig_core.build_biped("CHR_marmalade", 1.20, {"species": "cat", "arm": 0.33})   ... with changes

ONE RULE FOR ALL ROTATIONS. In the rest pose the character faces -Y and local Z of a bone points *forward*, so
    +X rotation swings the tip of the bone FORWARD, -X swings it BACK, on the left and on the right side alike.
  spine, neck, head, ears, hat, arms, legs, scarf : +X forward.  Elbows bend with +X, knees with -X.
  hands, fingers, thumbs (Z points to the palm)   : +X curls towards the palm.
  feet, toes, tail (Z points up)                  : +X lifts the tip.
  jaw (Z points down)                             : +X opens the mouth.      eyes (Z points up): +X looks up, +Z looks to his left.
  .L and .R mirror as Blender expects: same X, opposite Y and Z.
Controls (root, ik_*, pole_*, look_target) have world-aligned axes in rest: location is a plain offset in metres (X = his left, -Y =
forward, Z = up), rotation turns about the world axes. root carries everything, IK controls included.
hips carries the body only: with feet on IK, move hips and the feet stay planted.
"""
import json
import math

import bpy
from mathutils import Matrix, Vector

SIDES = (("L", 1.0), ("R", -1.0))

BIPED_BONES = (
    ["root", "hips", "spine_01", "spine_02", "chest", "neck", "head", "jaw"]
    + [f"{b}.{s}" for b in ("eye", "ear_01", "ear_02", "shoulder", "upper_arm", "forearm", "hand", "thumb_01", "thumb_02", "finger_a_01", "finger_a_02",
                            "finger_b_01", "finger_b_02", "finger_c_01", "finger_c_02", "thigh", "shin", "foot", "toe") for s in "LR"]
    + [f"tail_{i:02d}" for i in range(1, 7)] + [f"scarf_a_{i:02d}" for i in range(1, 5)] + [f"scarf_b_{i:02d}" for i in range(1, 5)]
    + [f"hat_{i:02d}" for i in range(1, 4)])
BIPED_CONTROLS = [f"{b}.{s}" for b in ("ik_hand", "ik_foot", "pole_elbow", "pole_knee") for s in "LR"] + ["look_target"]
FACE_KEYS = [f"{k}.{s}" for k in ("blink", "wide", "squint", "brow_up", "brow_down", "brow_sad", "smile", "frown") for s in "LR"] + [
    "mouth_open", "mouth_o", "grin", "cheek_puff", "nose_scrunch", "pupil_big", "pupil_small", "tongue_out"]

# All lengths are fractions of the height (ground to top of the skull, without ears and hat).
#   legs: hip joint height   head: head height   head_w, head_d: half width, half depth of the head
#   shoulder, hip: joint distance from the middle   arm: shoulder to wrist   torso_w, torso_d: half sizes at the belly
#   eye_x: half eye distance   eye_h: eye height as a fraction of the head   eye_r: eyeball radius
#   tail_lift: degrees the tail starts above horizontal, tail_curl: degrees it bends per bone   arm_drop: degrees the arms hang in rest
PRESETS = {
    "cat": dict(legs=0.200, head=0.420, neck=0.015, head_w=0.245, head_d=0.205, shoulder=0.112, hip=0.070, arm=0.310, hand=0.125, foot=0.165, ankle=0.055,
                torso_w=0.150, torso_d=0.130, ear=0.185, ear_x=0.140, ear_spread=22, tail=0.98, tail_lift=8, tail_curl=17, eye_x=0.098, eye_h=0.43, eye_r=0.078,
                hat=0.27, scarf=0.27, arm_drop=48),
    "mouse": dict(legs=0.155, head=0.470, neck=0.010, head_w=0.235, head_d=0.215, shoulder=0.100, hip=0.065, arm=0.285, hand=0.120, foot=0.170, ankle=0.050,
                  torso_w=0.140, torso_d=0.125, ear=0.34, ear_x=0.165, ear_spread=48, tail=0.85, tail_lift=5, tail_curl=14, eye_x=0.095, eye_h=0.42, eye_r=0.082,
                  hat=0.24, scarf=0.22, arm_drop=48),
    "bear": dict(legs=0.205, head=0.225, neck=0.010, head_w=0.128, head_d=0.120, shoulder=0.180, hip=0.095, arm=0.360, hand=0.120, foot=0.150, ankle=0.050,
                 torso_w=0.225, torso_d=0.200, ear=0.055, ear_x=0.088, ear_spread=38, tail=0.07, tail_lift=10, tail_curl=0, eye_x=0.040, eye_h=0.56, eye_r=0.022,
                 hat=0.12, scarf=0.22, arm_drop=52),
    "rabbit": dict(legs=0.225, head=0.330, neck=0.015, head_w=0.165, head_d=0.155, shoulder=0.098, hip=0.080, arm=0.320, hand=0.105, foot=0.230, ankle=0.050,
                   torso_w=0.150, torso_d=0.130, ear=0.42, ear_x=0.062, ear_spread=12, tail=0.09, tail_lift=25, tail_curl=0, eye_x=0.075, eye_h=0.52, eye_r=0.052,
                   hat=0.18, scarf=0.25, arm_drop=50),
    "fox": dict(legs=0.340, head=0.250, neck=0.040, head_w=0.140, head_d=0.130, shoulder=0.098, hip=0.058, arm=0.345, hand=0.095, foot=0.150, ankle=0.050,
                torso_w=0.088, torso_d=0.080, ear=0.150, ear_x=0.082, ear_spread=16, tail=0.62, tail_lift=-22, tail_curl=11, eye_x=0.056, eye_h=0.54, eye_r=0.036,
                hat=0.16, scarf=0.38, arm_drop=56),
    "penguin": dict(legs=0.080, head=0.370, neck=0.010, head_w=0.190, head_d=0.180, shoulder=0.175, hip=0.085, arm=0.310, hand=0.090, foot=0.180, ankle=0.045,
                    torso_w=0.225, torso_d=0.205, ear=0.02, ear_x=0.10, ear_spread=30, tail=0.09, tail_lift=-10, tail_curl=0, eye_x=0.078, eye_h=0.56, eye_r=0.046,
                    hat=0.15, scarf=0.22, arm_drop=62),
    "owl": dict(legs=0.105, head=0.430, neck=0.010, head_w=0.235, head_d=0.200, shoulder=0.170, hip=0.080, arm=0.330, hand=0.110, foot=0.140, ankle=0.045,
                torso_w=0.195, torso_d=0.170, ear=0.105, ear_x=0.150, ear_spread=35, tail=0.16, tail_lift=-45, tail_curl=0, eye_x=0.100, eye_h=0.52, eye_r=0.085,
                hat=0.18, scarf=0.24, arm_drop=60),
}


def proportions(p=None):
    """A complete dict from a species name, a dict (optionally with "species"), or None."""
    if p is None:
        p = "cat"
    if isinstance(p, str):
        return dict(PRESETS[p], species=p)
    base = dict(PRESETS[p.get("species", "cat")])
    unknown = set(p) - set(base) - {"species"}
    if unknown:
        raise ValueError(f"unknown proportions {sorted(unknown)}; known: {sorted(base)}")
    base.update(p)
    base.setdefault("species", "cat")
    return base


def layout(height, p=None):
    """Joint positions in metres before anything is built: {"hips": Vector, "upper_arm.L": (head, tail), ...}. Model against this."""
    p = proportions(p)
    h = height
    L = {"height": h, "p": p}
    hip_z, head_z = p["legs"] * h, (1 - p["head"]) * h
    neck_z = head_z - p["neck"] * h
    tz = lambda t: hip_z + (neck_z - hip_z) * t
    V = Vector
    L["root"] = (V((0, 0, 0)), V((0, 0.2 * h, 0)))
    L["hips"] = (V((0, 0, hip_z)), V((0, 0, tz(0.22))))
    L["spine_01"] = (V((0, 0, tz(0.22))), V((0, 0, tz(0.44))))
    L["spine_02"] = (V((0, 0, tz(0.44))), V((0, 0, tz(0.66))))
    L["chest"] = (V((0, 0, tz(0.66))), V((0, 0, neck_z)))
    L["neck"] = (V((0, 0, neck_z)), V((0, 0, head_z)))
    L["head"] = (V((0, 0, head_z)), V((0, 0, h)))
    hh, hw, hd = p["head"] * h, p["head_w"] * h, p["head_d"] * h
    L["head_centre"] = V((0, -0.01 * h, head_z + hh * 0.5))
    L["head_radii"] = V((hw, hd, hh * 0.5))
    L["jaw"] = (V((0, -0.15 * hd, head_z + hh * 0.24)), V((0, -0.95 * hd, head_z + hh * 0.17)))
    sh_z = tz(0.90)
    A = math.radians(p["arm_drop"])
    ez = head_z + hh * p["eye_h"]
    ex = p["eye_x"] * h
    er = p["eye_r"] * h
    # eyeball centre so that a good third of the ball stands out of the head
    k = max(0.0, 1 - (ex / hw) ** 2 - ((ez - L["head_centre"].z) / (hh * 0.5)) ** 2)
    ey = L["head_centre"].y - hd * math.sqrt(k) + er * 0.45
    L["eye_radius"] = er
    for s, x in SIDES:
        L[f"eye.{s}"] = (V((x * ex, ey, ez)), V((x * ex, ey - er * 1.6, ez)))
        spread = math.radians(p["ear_spread"])
        d = V((x * math.sin(spread), 0, math.cos(spread)))
        exx = p["ear_x"] * h
        kz = math.sqrt(max(0.05, 1 - (exx / hw) ** 2))
        e0 = V((x * exx, 0.0, L["head_centre"].z + hh * 0.5 * kz * 0.90))
        e = p["ear"] * h
        L[f"ear_01.{s}"] = (e0, e0 + d * e * 0.5)
        L[f"ear_02.{s}"] = (e0 + d * e * 0.5, e0 + d * e)
        sj = V((x * p["shoulder"] * h, 0, sh_z))
        L[f"shoulder.{s}"] = (V((x * 0.02 * h, 0, sh_z - 0.005 * h)), sj)
        a = V((x * math.cos(A), 0, -math.sin(A)))
        arm, hand = p["arm"] * h, p["hand"] * h
        elbow = sj + a * arm * 0.5 + V((0, 0.035 * arm, 0))          # a slight bend, so IK knows which way is forward
        wrist = sj + a * arm
        L[f"upper_arm.{s}"] = (sj, elbow)
        L[f"forearm.{s}"] = (elbow, wrist)
        L[f"hand.{s}"] = (wrist, wrist + a * hand * 0.6)
        palm = V((-x * math.sin(A), 0, -math.cos(A)))
        L[f"palm.{s}"] = palm
        for f, fy in (("a", -0.30), ("b", 0.0), ("c", 0.30)):
            k0 = wrist + a * hand * 0.6 + V((0, fy * hand, 0))
            fd = (a + V((0, fy * 0.35, 0))).normalized()
            L[f"finger_{f}_01.{s}"] = (k0, k0 + fd * hand * 0.24)
            L[f"finger_{f}_02.{s}"] = (k0 + fd * hand * 0.24, k0 + fd * hand * 0.46)
        t0 = wrist + a * hand * 0.18 + V((0, -0.28 * hand, 0))
        td = (a * 0.55 + V((0, -0.8, 0)) + palm * 0.15).normalized()
        L[f"thumb_01.{s}"] = (t0, t0 + td * hand * 0.25)
        L[f"thumb_02.{s}"] = (t0 + td * hand * 0.25, t0 + td * hand * 0.48)
        hx, ank, fl = x * p["hip"] * h, p["ankle"] * h, p["foot"] * h
        hipj = V((hx, 0, hip_z * 0.97))
        knee = V((hx, -0.06 * hip_z, (hipj.z + ank) * 0.5))
        ankle = V((hx, 0, ank))
        ball = V((hx, -fl * 0.52, ank * 0.38))
        L[f"thigh.{s}"] = (hipj, knee)
        L[f"shin.{s}"] = (knee, ankle)
        L[f"foot.{s}"] = (ankle, ball)
        L[f"toe.{s}"] = (ball, ball + V((0, -fl * 0.26, 0)))
        L[f"sole.{s}"] = {"heel": V((hx, fl * 0.20, 0)), "ball": V((hx, -fl * 0.52, 0))}
        L[f"ik_foot.{s}"] = V((hx, 0, 0))
        L[f"ik_hand.{s}"] = wrist.copy()
        L[f"pole_elbow.{s}"] = elbow + V((0, 0.40 * h, 0))
        L[f"pole_knee.{s}"] = knee + V((0, -0.50 * h, 0))
    # tail: starts at the back of the hips and curls up
    t, ang = V((0, p["torso_d"] * h * 0.80, hip_z + 0.035 * h)), math.radians(p["tail_lift"])
    seg = p["tail"] * h / 6
    for i in range(1, 7):
        n = t + V((0, math.cos(ang), math.sin(ang))) * seg
        L[f"tail_{i:02d}"] = (t, n)
        t, ang = n, ang + math.radians(p["tail_curl"])
    # scarf: end a hangs on the front left, end b on the back right
    for key, x0, y0 in (("a", 0.32, -1.0), ("b", -0.38, 0.95)):
        q = V((x0 * p["torso_w"] * h, y0 * p["torso_d"] * h * 0.98, neck_z - 0.015 * h))
        sl = p["scarf"] * h / 4
        for i in range(1, 5):
            d = V((0, -0.16 if key == "a" else 0.16, -1)).normalized() if i < 3 else V((0, 0, -1))
            L[f"scarf_{key}_{i:02d}"] = (q, q + d * sl)
            q = q + d * sl
    q, ang, hs = V((0, 0.0, h - 0.10 * hh)), 0.0, p["hat"] * h / 3
    for i in range(1, 4):
        side = 0.75 if p.get("species") == "cat" else 0.0          # his slouchy hat flops back and to his left
        d = V((side * math.sin(ang), (1 - 0.35 * side) * math.sin(ang), math.cos(ang))).normalized()
        L[f"hat_{i:02d}"] = (q, q + d * hs)
        q, ang = q + d * hs, ang + math.radians(24 + 20 * side)
    L["look_target"] = V((0, ey - 2.0 * h, ez))
    return L


# ------------------------------------------------------------------------------------------------ building
def _pole_angle(base, pole):
    """Pole angle that leaves the rest pose untouched. base: first bone of the chain (edit or data bone), pole: rest position."""
    tail_ik = base["ik_tail"]
    normal = (tail_ik - base["head"]).cross(pole - base["head"])
    proj = normal.cross(base["tail"] - base["head"])
    y = base["tail"] - base["head"]
    a = base["x"].angle(proj)
    return -a if base["x"].cross(proj).angle(y) < 1 else a


def _drive(constraint, rig, control, prop):
    """constraint.influence follows a control's custom property (an AVERAGE driver: no Python, works in background files)."""
    d = constraint.driver_add("influence").driver
    d.type = "AVERAGE"
    v = d.variables.new()
    v.name, v.type = "v", "SINGLE_PROP"
    v.targets[0].id = rig
    v.targets[0].data_path = f'pose.bones["{control}"]["{prop}"]'


def _new_armature(name):
    data = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(rig)
    vl = bpy.context.view_layer
    for o in vl.objects.selected:
        o.select_set(False)
    vl.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    return rig, data.edit_bones


def _add(eb, name, head, tail, parent=None, z=(0, -1, 0), deform=True):
    b = eb.new(name)
    b.head, b.tail = head, tail
    b.align_roll(Vector(z))
    b.use_deform = deform
    if parent:
        b.parent = eb[parent]
    return b


def _control(eb, name, pos, size, parent="root"):
    return _add(eb, name, pos, Vector(pos) + Vector((0, size, 0)), parent, (0, 0, 1), False)


def _finish(rig, height, info, groups):
    data = rig.data
    for cname, bones in groups.items():
        c = data.collections.new(cname)
        for b in bones:
            c.assign(data.bones[b])
        c.is_visible = cname != "Mechanism"
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
    data.display_type = "STICK"
    rig["film_height"] = height
    rig["film_rig"] = info["type"]
    rig["film_layout"] = json.dumps(info)


def _two_bone_ik(rig, tip, target, pole, control):
    """IK on `tip` and its parent towards mechanism bone `target`, with `pole`."""
    bones, pb = rig.data.bones, rig.pose.bones[tip]
    base = bones[tip].parent
    c = pb.constraints.new("IK")
    c.name = "ik"
    c.target, c.subtarget, c.chain_count = rig, target, 2
    c.pole_target, c.pole_subtarget = rig, pole
    c.iterations, c.use_stretch = 60, False
    c.pole_angle = _pole_angle({"head": base.head_local, "tail": base.tail_local, "x": base.matrix_local.col[0].to_3d(),
                                "ik_tail": bones[tip].tail_local}, bones[pole].head_local)
    _drive(c, rig, control, "ik")
    return c


def _copy_rotation(rig, bone, source, control):
    c = rig.pose.bones[bone].constraints.new("COPY_ROTATION")
    c.name = "ik_rotation"
    c.target, c.subtarget = rig, source
    _drive(c, rig, control, "ik")


def build_biped(asset_id, height, proportions=None):
    """Build the contract skeleton and return the armature object <asset_id>_RIG, linked to the scene's root collection.

    Defaults: feet on IK (ik = 1), hands on FK (ik = 0), eyes follow look_target (eyes = 1), head does not (head = 0)."""
    L = layout(height, proportions)
    p = L["p"]
    rig, eb = _new_armature(f"{asset_id}_RIG")
    fwd, up, down = (0, -1, 0), (0, 0, 1), (0, 0, -1)
    _add(eb, "root", *L["root"], None, up, False)
    chain = "root"
    for b in ("hips", "spine_01", "spine_02", "chest", "neck", "head"):
        _add(eb, b, *L[b], chain, fwd)
        chain = b
    _add(eb, "jaw", *L["jaw"], "head", down)
    mech = []
    for s, x in SIDES:
        _add(eb, f"eye.{s}", *L[f"eye.{s}"], "head", up)
        _add(eb, f"ear_01.{s}", *L[f"ear_01.{s}"], "head", fwd)
        _add(eb, f"ear_02.{s}", *L[f"ear_02.{s}"], f"ear_01.{s}", fwd)
        _add(eb, f"shoulder.{s}", *L[f"shoulder.{s}"], "chest", fwd)
        _add(eb, f"upper_arm.{s}", *L[f"upper_arm.{s}"], f"shoulder.{s}", fwd)
        _add(eb, f"forearm.{s}", *L[f"forearm.{s}"], f"upper_arm.{s}", fwd)
        palm = L[f"palm.{s}"]
        _add(eb, f"hand.{s}", *L[f"hand.{s}"], f"forearm.{s}", palm)
        for f in ("finger_a", "finger_b", "finger_c", "thumb"):
            _add(eb, f"{f}_01.{s}", *L[f"{f}_01.{s}"], f"hand.{s}", palm)
            _add(eb, f"{f}_02.{s}", *L[f"{f}_02.{s}"], f"{f}_01.{s}", palm)
        _add(eb, f"thigh.{s}", *L[f"thigh.{s}"], "hips", fwd)
        _add(eb, f"shin.{s}", *L[f"shin.{s}"], f"thigh.{s}", fwd)
        _add(eb, f"foot.{s}", *L[f"foot.{s}"], f"shin.{s}", up)
        _add(eb, f"toe.{s}", *L[f"toe.{s}"], f"foot.{s}", up)
        _control(eb, f"ik_hand.{s}", L[f"ik_hand.{s}"], 0.06 * height)
        _control(eb, f"ik_foot.{s}", L[f"ik_foot.{s}"], 0.10 * height)
        _control(eb, f"pole_elbow.{s}", L[f"pole_elbow.{s}"], 0.04 * height)
        _control(eb, f"pole_knee.{s}", L[f"pole_knee.{s}"], 0.04 * height)
        _add(eb, f"MCH_hand.{s}", *L[f"hand.{s}"], f"ik_hand.{s}", palm, False)
        _add(eb, f"MCH_foot.{s}", *L[f"foot.{s}"], f"ik_foot.{s}", up, False)
        mech += [f"MCH_hand.{s}", f"MCH_foot.{s}"]
    _control(eb, "look_target", L["look_target"], 0.05 * height)
    _add(eb, "MCH_face", Vector((0, L["eye.L"][0].y, L["eye.L"][0].z)), Vector((0, L["eye.L"][0].y - 0.03 * height, L["eye.L"][0].z)), "neck", (0, 0, 1), False)
    mech.append("MCH_face")                     # what others look at: between the eyes, but on the neck, so two characters can face each other
    chain = "hips"
    for i in range(1, 7):
        a_, b_ = L[f"tail_{i:02d}"]
        d = (b_ - a_).normalized()
        _add(eb, f"tail_{i:02d}", a_, b_, chain, (0, -d.z, d.y))     # X stays +X however far the tail curls over
        chain = f"tail_{i:02d}"
    for k in "ab":
        chain = "chest"
        for i in range(1, 5):
            _add(eb, f"scarf_{k}_{i:02d}", *L[f"scarf_{k}_{i:02d}"], chain, fwd)
            chain = f"scarf_{k}_{i:02d}"
    chain = "head"
    for i in range(1, 4):
        _add(eb, f"hat_{i:02d}", *L[f"hat_{i:02d}"], chain, fwd)
        chain = f"hat_{i:02d}"
    bpy.ops.object.mode_set(mode="OBJECT")

    pb = rig.pose.bones
    for s, _ in SIDES:
        pb[f"ik_hand.{s}"]["ik"] = 0.0
        pb[f"ik_foot.{s}"]["ik"] = 1.0
    pb["look_target"]["eyes"] = 1.0
    pb["look_target"]["head"] = 0.0
    for s, _ in SIDES:
        _two_bone_ik(rig, f"forearm.{s}", f"MCH_hand.{s}", f"pole_elbow.{s}", f"ik_hand.{s}")
        _two_bone_ik(rig, f"shin.{s}", f"MCH_foot.{s}", f"pole_knee.{s}", f"ik_foot.{s}")
        _copy_rotation(rig, f"hand.{s}", f"MCH_hand.{s}", f"ik_hand.{s}")
        _copy_rotation(rig, f"foot.{s}", f"MCH_foot.{s}", f"ik_foot.{s}")
        _look(rig, f"eye.{s}", "TRACK_Y", "eyes", 34)
    _look(rig, "head", "TRACK_Z", "head", None)
    info = {"type": "biped", "species": p["species"], "height": height, "proportions": p, "eye_radius": L["eye_radius"],
            "head_centre": list(L["head_centre"]), "head_radii": list(L["head_radii"]), "torso_w": p["torso_w"] * height,
            "sole": {f"foot.{s}": {k: list(v) for k, v in L[f"sole.{s}"].items()} for s, _ in SIDES}}
    _finish(rig, height, info, {"Body": [b for b in BIPED_BONES if b != "root"], "Controls": ["root"] + BIPED_CONTROLS, "Mechanism": mech})
    bpy.context.view_layer.update()
    return rig


def _look(rig, bone, axis, prop, limit):
    c = rig.pose.bones[bone].constraints.new("DAMPED_TRACK")
    c.name = "look"
    c.target, c.subtarget, c.track_axis = rig, "look_target", axis
    _drive(c, rig, "look_target", prop)
    if limit:
        r = rig.pose.bones[bone].constraints.new("LIMIT_ROTATION")
        r.name = "look_limit"
        r.owner_space = "LOCAL"
        for ax in "xz":
            setattr(r, f"use_limit_{ax}", True)
            setattr(r, f"min_{ax}", -math.radians(limit))
            setattr(r, f"max_{ax}", math.radians(limit))


# ------------------------------------------------------------------------------------------------ four legs
QUAD_BONES = (["root", "hips", "spine_01", "spine_02", "chest", "neck_01", "neck_02", "head", "jaw", "tail_01", "tail_02"]
              + [f"{b}.{s}" for b in ("eye", "ear_01", "ear_02", "antler", "shoulder", "upper_arm", "forearm", "cannon_f", "hoof_f", "thigh", "shin", "cannon_b", "hoof_b")
                 for s in "LR"])
QUAD_CONTROLS = [f"{b}.{s}" for b in ("ik_hoof_f", "ik_hoof_b", "pole_knee_f", "pole_knee_b") for s in "LR"] + ["look_target"]


def build_quadruped(asset_id, height=1.60, scale=1.0):
    """Juniper's skeleton, `height` = shoulder height. Same axis rule: +X swings the tip forward (neck, legs), lifts it (tail, head, hooves).
    ik_hoof_* sit on the ground under each hoof; the cannon bone turns with them. All four have ik = 1."""
    h = height
    V = Vector
    J = {"hips": (V((0, 0.52 * h, 0.90 * h)), V((0, 0.30 * h, 0.92 * h))), "spine_01": (V((0, 0.30 * h, 0.92 * h)), V((0, 0.08 * h, 0.91 * h))),
         "spine_02": (V((0, 0.08 * h, 0.91 * h)), V((0, -0.14 * h, 0.90 * h))), "chest": (V((0, -0.14 * h, 0.90 * h)), V((0, -0.36 * h, 0.94 * h))),
         "neck_01": (V((0, -0.36 * h, 0.94 * h)), V((0, -0.50 * h, 1.14 * h))), "neck_02": (V((0, -0.50 * h, 1.14 * h)), V((0, -0.58 * h, 1.36 * h))),
         "head": (V((0, -0.58 * h, 1.36 * h)), V((0, -0.92 * h, 1.30 * h))), "jaw": (V((0, -0.62 * h, 1.30 * h)), V((0, -0.88 * h, 1.23 * h))),
         "tail_01": (V((0, 0.56 * h, 0.96 * h)), V((0, 0.64 * h, 0.96 * h))), "tail_02": (V((0, 0.64 * h, 0.96 * h)), V((0, 0.71 * h, 0.93 * h)))}
    rig, eb = _new_armature(f"{asset_id}_RIG")
    fwd, up, down = (0, -1, 0), (0, 0, 1), (0, 0, -1)
    _add(eb, "root", V((0, 0, 0)), V((0, 0.2 * h, 0)), None, up, False)
    par = "root"
    for b in ("hips", "spine_01", "spine_02", "chest", "neck_01", "neck_02", "head"):
        _add(eb, b, *J[b], par, fwd if b.startswith("neck") else up)
        par = b
    _add(eb, "jaw", *J["jaw"], "head", down)
    _add(eb, "tail_01", *J["tail_01"], "hips", up)
    _add(eb, "tail_02", *J["tail_02"], "tail_01", up)
    mech, sole = [], {}
    er = 0.040 * h
    for s, x in SIDES:
        e = V((x * 0.085 * h, -0.70 * h, 1.385 * h))
        _add(eb, f"eye.{s}", e, e + V((x * 0.03 * h, -0.05 * h, 0)), "head", up)
        a = V((x * 0.075 * h, -0.555 * h, 1.42 * h))
        _add(eb, f"ear_01.{s}", a, a + V((x * 0.09 * h, 0.01 * h, 0.04 * h)), "head", fwd)
        _add(eb, f"ear_02.{s}", a + V((x * 0.09 * h, 0.01 * h, 0.04 * h)), a + V((x * 0.18 * h, 0.02 * h, 0.06 * h)), f"ear_01.{s}", fwd)
        a = V((x * 0.045 * h, -0.57 * h, 1.46 * h))
        _add(eb, f"antler.{s}", a, a + V((x * 0.16 * h, 0.05 * h, 0.40 * h)), "head", fwd)
        lx = x * 0.135 * h
        front = [V((lx * 0.8, -0.20 * h, 0.94 * h)), V((lx, -0.33 * h, 0.74 * h)), V((lx, -0.24 * h, 0.56 * h)), V((lx, -0.29 * h, 0.27 * h)), V((lx, -0.27 * h, 0.055 * h)), V((lx, -0.35 * h, 0.015 * h))]
        back = [V((lx, 0.48 * h, 0.86 * h)), V((lx, 0.36 * h, 0.58 * h)), V((lx, 0.56 * h, 0.36 * h)), V((lx, 0.52 * h, 0.055 * h)), V((lx, 0.44 * h, 0.015 * h))]
        par = "chest"
        for i, b in enumerate(("shoulder", "upper_arm", "forearm", "cannon_f", "hoof_f")):
            _add(eb, f"{b}.{s}", front[i], front[i + 1], par, up if b == "hoof_f" else fwd)
            par = f"{b}.{s}"
        par = "hips"
        for i, b in enumerate(("thigh", "shin", "cannon_b", "hoof_b")):
            _add(eb, f"{b}.{s}", back[i], back[i + 1], par, up if b == "hoof_b" else fwd)
            par = f"{b}.{s}"
        for end, pts, y in (("f", front[3:], -0.27 * h), ("b", back[2:], 0.52 * h)):
            _control(eb, f"ik_hoof_{end}.{s}", V((lx, y, 0)), 0.10 * h)
            _add(eb, f"MCH_cannon_{end}.{s}", pts[0], pts[1], f"ik_hoof_{end}.{s}", fwd, False)
            _add(eb, f"MCH_hoof_{end}.{s}", pts[1], pts[2], f"ik_hoof_{end}.{s}", up, False)
            mech += [f"MCH_cannon_{end}.{s}", f"MCH_hoof_{end}.{s}"]
            sole[f"hoof_{end}.{s}"] = {"ball": [lx, y - 0.05 * h, 0.0], "heel": [lx, y + 0.02 * h, 0.0]}
        _control(eb, f"pole_knee_f.{s}", front[2] + V((0, 0.5 * h, 0)), 0.04 * h)
        _control(eb, f"pole_knee_b.{s}", back[1] + V((0, -0.6 * h, 0)), 0.04 * h)
    _control(eb, "look_target", V((0, -3.0 * h, 1.385 * h)), 0.05 * h)
    _add(eb, "MCH_face", V((0, -0.70 * h, 1.385 * h)), V((0, -0.75 * h, 1.385 * h)), "neck_02", up, False)
    mech.append("MCH_face")
    bpy.ops.object.mode_set(mode="OBJECT")
    pb = rig.pose.bones
    for s, _ in SIDES:
        for end in "fb":
            pb[f"ik_hoof_{end}.{s}"]["ik"] = 1.0
    pb["look_target"]["eyes"], pb["look_target"]["head"] = 0.0, 0.0
    for s, _ in SIDES:
        for end, tip in (("f", "forearm"), ("b", "shin")):
            _two_bone_ik(rig, f"{tip}.{s}", f"MCH_cannon_{end}.{s}", f"pole_knee_{end}.{s}", f"ik_hoof_{end}.{s}")
            _copy_rotation(rig, f"cannon_{end}.{s}", f"MCH_cannon_{end}.{s}", f"ik_hoof_{end}.{s}")
            _copy_rotation(rig, f"hoof_{end}.{s}", f"MCH_hoof_{end}.{s}", f"ik_hoof_{end}.{s}")
        _look(rig, f"eye.{s}", "TRACK_Y", "eyes", 34)
    _look(rig, "head", "TRACK_Y", "head", None)
    info = {"type": "quadruped", "species": "reindeer", "height": h, "eye_radius": er, "head_centre": [0, -0.70 * h, 1.36 * h], "head_radii": [0.10 * h, 0.2 * h, 0.12 * h],
            "torso_w": 0.2 * h, "sole": sole}
    _finish(rig, h, info, {"Body": [b for b in QUAD_BONES if b != "root"], "Controls": ["root"] + QUAD_CONTROLS, "Mechanism": mech})
    bpy.context.view_layer.update()
    return rig


def info(rig):
    """The facts stored on a rig: height, proportions, head centre and radii, sole points."""
    return json.loads(rig["film_layout"]) if "film_layout" in rig else {}


def missing_bones(rig):
    want = QUAD_BONES + QUAD_CONTROLS if rig.get("film_rig") == "quadruped" else BIPED_BONES + BIPED_CONTROLS
    return [b for b in want if b not in rig.data.bones]


def rest_error(rig):
    """Largest distance (m) between a bone's evaluated head/tail and its rest position. Should be ~0 right after building."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = rig.evaluated_get(dg)
    worst, who = 0.0, ""
    for pb in ev.pose.bones:
        b = rig.data.bones[pb.name]
        for a, c in ((pb.head, b.head_local), (pb.tail, b.tail_local)):
            d = (a - c).length
            if d > worst and not pb.name.startswith("eye"):
                worst, who = d, pb.name
    return worst, who
