"""Marmalade, the lamplighter. python tools/still.py --asset CHR_marmalade --views front,34,side,back

mm_geo   sculpting tools      mm_head  the skin of the head, lids, lips, face shapes      mm_face  eyes, brows, nose, whiskers, ears, mouth
mm_body  coat, paws, legs, tail, scarf, hat      mm_look  materials      mm_fur  UV map and lengths for the fur      mm_build  proportions, puts the head together

Meshes (all skinned to CHR_marmalade_RIG): _head (skin and all that rides on it), _eyes, _body (paws, legs, tail), _coat, _scarf, _hat.
Shape keys: the contract's names on _head and _eyes. brow_sad with frown is grief (eyes open, mouth down, wet lids), see mm_head.correctives(). Keys called mid_* and fix_* are correctives with drivers: never key them."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
import numpy as np
from mathutils import Matrix, Vector

from core import rig_core

import mm_body as body
import mm_build as B
import mm_face as face
import mm_cloth
import mm_fur
import mm_geo as g
import mm_head
import mm_look as look
import mm_mouth
import mm_wind

ASSET_ID = "CHR_marmalade"
STRANDS = dict(proxy=0, mid=80000, hero=400000)                       # CONTRACT section 11
HEIGHT = B.HEIGHT
DEPS = [f"assets/03/{n}.py" for n in ("mm_build", "mm_geo", "mm_head", "mm_face", "mm_body", "mm_look", "mm_fur", "mm_cloth", "mm_groom", "mm_wind", "mm_mouth")]


def drive_fixes(ob):
    """Correctives follow from the contract's keys: lids that stay on the ball at half a blink, shut whatever else is on the face, and smile when he does. The table is mm_head.correctives()."""
    keys = ob.data.shape_keys
    if not keys:
        return
    for name, (src, ex) in mm_head.correctives().items():
        k = keys.key_blocks.get(name)
        if k is None:
            continue
        d = k.driver_add("value").driver
        d.type = "SCRIPTED"
        for n, key in zip("abcdefgh", src):
            v = d.variables.new()
            v.name, v.type = n, "SINGLE_PROP"
            v.targets[0].id_type = "KEY"
            v.targets[0].id = keys
            v.targets[0].data_path = f'key_blocks["{key}"].value'
        d.expression = ex


def controls(col, rig, head, eyes, iris):
    """CTRL_CHR_marmalade, for 08 and 09: glint2 0-1 (the small second catchlight; it also goes by itself when the iris has moved away from under it), tears 0-1 (the wet lower lid on any face; grief has it anyway).
    still.py --set CHR_marmalade.glint2=0, anim.ctrl("CHR_marmalade", "tears", [(frame, value), ...])."""
    e = bpy.data.objects.new(f"CTRL_{ASSET_ID}", None)
    e.empty_display_size = .05
    col.objects.link(e)
    e.parent = rig
    for prop, v, text in (("glint2", 1.0, "the small second catchlight"), ("tears", 0.0, "wet lower lids")):
        e[prop] = v
        e.id_properties_ui(prop).update(min=0.0, max=1.0, soft_min=0.0, soft_max=1.0, description=text)

    def add(d, name, prop):
        v = d.variables.new()
        v.name, v.type = name, "SINGLE_PROP"
        v.targets[0].id, v.targets[0].data_path = e, f'["{prop}"]'
    for s in "LR":
        d = head.data.shape_keys.animation_data.drivers.find(f'key_blocks["fix_tear.{s}"].value').driver
        add(d, "t", "tears")
        d.expression = f"max({d.expression},t*(1-c))"
        k = eyes.data.shape_keys.key_blocks[f"fix_glint.{s}"]
        d = k.driver_add("value").driver
        d.type = "SCRIPTED"
        for n in "xyz":
            v = d.variables.new()
            v.name, v.type = n, "TRANSFORMS"
            t = v.targets[0]
            t.id, t.bone_target, t.transform_type, t.transform_space, t.rotation_mode = rig, f"eye.{s}", f"ROT_{n.upper()}", "LOCAL_SPACE", "XYZ"
        add(d, "k", "glint2")
        d.expression = face.glint_driver(iris)
    return e


def empty(col, rig, name, bone, pos, x, y, z, size=.03):
    """An empty fixed to a bone. x, y, z: its axes in the rest pose."""
    e = bpy.data.objects.new(name, None)
    e.empty_display_type, e.empty_display_size = "ARROWS", size
    col.objects.link(e)
    b = rig.data.bones[bone]
    M = Matrix((x, y, z)).transposed().to_4x4()
    M.translation = Vector(pos)
    e.parent, e.parent_type, e.parent_bone = rig, "BONE", bone
    e.matrix_basis = (b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted() @ M
    e.lock_location = e.lock_rotation = e.lock_scale = (True,) * 3
    return e


def place_hat_bones(rig, HC):
    """The bag of the hat folds over between the ears; core/rig_core.py puts these three bones behind the left ear."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    J = [Vector(HC + g.A(j)) for j in body.HAT_BONES]
    for i in range(3):
        b = eb[f"hat_{i + 1:02d}"]
        b.head, b.tail = J[i], J[i + 1]
    for i in range(3):
        b = eb[f"hat_{i + 1:02d}"]
        d = (b.tail - b.head).normalized()
        f = Vector((0, -1, 0))
        b.align_roll(f - d * f.dot(d))
    bpy.ops.object.mode_set(mode="OBJECT")


def sink_crown(head, T, HC, deep=.080):
    """The skull under the hat sinks away, all face shapes alike. Wind bends the bag up to 40 degrees and used to push it through the skull. Nobody sees this skin: it is bald and under wool."""
    me = head.data
    n = len(me.vertices)
    V, ear = np.empty(n * 3), np.empty(n, "f")
    me.vertices.foreach_get("co", V)
    V = V.reshape(-1, 3)
    me.attributes["ear_t"].data.foreach_get("value", ear)
    foot = np.empty(n, "f")
    me.attributes["ear_u"].data.foreach_get("value", foot)
    P = V - HC
    ears = P[(ear > 0) | (foot != 0)]
    near = np.array([np.linalg.norm(ears - p, axis=1).min() for p in P])
    how = g.step(.024, .062, T.height(P)) * g.step(.010, .050, near) * g.step(-.001, -.013, T.bag(P))          # no step beside the free ear, where the wool ends
    D = -g.unit(P - g.A(0, .02, -.03)) * (deep * how)[:, None]
    me.vertices.foreach_set("co", (V + D).ravel())
    for k in me.shape_keys.key_blocks:
        c = np.empty(n * 3, "f")
        k.data.foreach_get("co", c)
        k.data.foreach_set("co", (c.reshape(-1, 3) + D).astype("f").ravel())
    me.update()
    print(f"[film] the skull under the hat sinks at {int((how > .02).sum())} points, up to {1000 * deep * how.max():.0f} mm")


def attachments(col, rig, L, kh, khat):
    """What 07 asked for in board/requests/03-from-07-att-points.md."""
    H, HC = kh.H, kh.HC
    ex, ey, ez = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
    tip = g.A(kh.nose_c) + g.A(0, -.0150, .003)
    lean = np.radians(18)                                                    # the front of the nose looks a little upwards
    n = Vector((0, -np.cos(lean), np.sin(lean)))
    empty(col, rig, "ATT_PRP_snowflake", "head", tip + HC, ex, -n, ex.cross(-n))
    lips = H.front(0, H.d["mouth_z"])[0]
    empty(col, rig, "ATT_FX_breath", "head", lips + HC + g.A(0, -.004, 0), ex, ey, ez)
    o = g.A(.030, -.045, .45)                                                # the front of the crown, where a load of snow slides forward over his eyes
    t = g.cast(khat.hat.bag, o, g.A(0, 0, -1)[None], 0, .4, 80, enter=True)[0]
    top = o - g.A(0, 0, t) + HC
    e = empty(col, rig, "ATT_FX_hatsnow", "hat_01", (float(top[0]), float(top[1]), float(top[2]) - .004), ex, ey, ez)
    e["half_axes"] = (.110, .090, .036)
    a, b = L["tail_06"]
    y = (b - a).normalized()
    x = Vector((1, 0, 0))
    empty(col, rig, "ATT_PRP_handlantern_tail", "tail_06", a.lerp(b, .15), x, y, x.cross(y))


def dress(col, rig, n):
    """Grows the fur on the finished bald cat."""
    import mm_groom
    L = rig_core.layout(HEIGHT, B.proportions(rig["design"]))
    d = mm_head.design_of(rig["design"])
    obs = {k: col.all_objects[f"{ASSET_ID}_{k}"] for k in ("head", "eyes", "body", "hat", "coat", "scarf")}
    made = mm_groom.grow(obs, rig, n, g.A(L["head_centre"]), g.A(d["E"]), d["er"], d["pad"][0], L, fine=(STRANDS["hero"] / n) ** .42)
    mm_wind.add(made, rig)
    return made


def build(quality="mid"):
    return make(quality)


def make(quality="mid", design=None, fur_count=None):
    q = {"proxy": .75, "mid": 1.0, "hero": 1.35}[quality]
    m = {"proxy": 1, "mid": 2, "hero": 2}[quality]
    col = bpy.data.collections.new(ASSET_ID)
    bpy.context.scene.collection.children.link(col)
    design = design or B.DESIGN
    P = B.proportions(design)
    rig = rig_core.build_biped(ASSET_ID, HEIGHT, P)
    for c in list(rig.users_collection):
        c.objects.unlink(rig)
    col.objects.link(rig)
    L = rig_core.layout(HEIGHT, P)
    HC = g.A(L["head_centre"])
    place_hat_bones(rig, HC)

    kh = B.head_kit(L, design, m)
    khat = g.Kit(ASSET_ID)
    knit = B.mat(khat, look.painted(f"{ASSET_ID}_knit", "#C2232B", rough=.95, sheen=.6, fuzz=.30))
    pom = B.mat(khat, look.painted(f"{ASSET_ID}_pompom", "#F6EAD2", rough=1.0, sheen=.8, fuzz=.4))
    T = body.hat(khat, kh.H, knit, pom, m, q, ear=face.ear_frame(L, HC, "R"))
    body.ear_rim(khat, L, HC, "L", knit, T, kh.H.d["ear"]["half"], m)
    B.lift(khat, HC)
    ke = B.eyes_kit(L, m, design=design)
    B.lift(kh, HC)
    B.lift(ke, HC)

    kc = g.Kit(ASSET_ID)
    felt = B.mat(kc, look.painted(f"{ASSET_ID}_felt", body.COAT, rough=.95, sheen=.45, fuzz=.25))
    patch = B.mat(kc, look.painted(f"{ASSET_ID}_suede", "#8E5A3C", rough=.9))
    wood, odd = B.mat(kc, look.plain(f"{ASSET_ID}_wood", body.WOOD, rough=.45, noise=.12)), B.mat(kc, look.plain(f"{ASSET_ID}_wood_odd", body.WOOD_ODD, rough=.35, noise=.12))
    rope = B.mat(kc, look.plain(f"{ASSET_ID}_cord", "#D8C39A", rough=.9))
    f, _ = body.coat(kc, L, felt, q)
    sewn = body.trimmings(kc, L, f, felt, patch, wood, odd, rope)
    body.seams(kc, L, f, B.mat(kc, look.plain(f"{ASSET_ID}_thread", mm_cloth.THREAD, rough=.8)), sewn)

    kb = g.Kit(ASSET_ID)
    fur, pad = B.mat(kb, bpy.data.materials[f"{ASSET_ID}_fur"]), B.mat(kb, look.painted(f"{ASSET_ID}_pad", body.PAD, rough=.5, sheen=.1, fuzz=.1, sss=.1))
    for s in "LR":
        body.paw(kb, L, s, fur, pad, q)
        body.leg(kb, L, s, fur, pad, q)
    body.tail(kb, L, fur, m)
    kb.tube("neck", [g.A(L["neck"][0]) - (0, 0, .06), HC - (0, 0, .15)], [.090, .115], fur, [{"chest": .5, "neck": .5}, {"head": 1.0}], seg=12 * m)
    import mm_groom
    kb.tints[-1][:, :3] = mm_groom.throat_tint(kb.V[-1], kb.V[-1].mean(0))                                  # tube() goes through add(), which had painted it pure white

    ks = g.Kit(ASSET_ID)
    wool = B.mat(ks, look.painted(f"{ASSET_ID}_wool", body.SCARF, rough=.95, sheen=.6, fuzz=.30))
    body.scarf(ks, L, wool, m, f)

    keys = rig_core.FACE_KEYS
    head = kh.skinned(f"{ASSET_ID}_head", col, rig, keys)
    eyes = ke.skinned(f"{ASSET_ID}_eyes", col, rig, ["pupil_big", "pupil_small"])
    drive_fixes(head)
    mm_mouth.add(head, eyes, rig)
    controls(col, rig, head, eyes, kh.H.d["iris"])
    obs = {"head": head, "eyes": eyes}
    mm_fur.uv(head)
    for name, k in (("body", kb), ("coat", kc), ("scarf", ks), ("hat", khat)):
        ob = obs[name] = k.skinned(f"{ASSET_ID}_{name}", col, rig)
        if name in ("hat", "scarf"):
            mm_cloth.knit_uv(ob)
        mm_fur.uv(ob)
    rig["film_root"] = ASSET_ID
    rig["design"] = design
    mm_wind.switches(rig)
    # the head he really has: proportions() only places the eyes, and lib/motion.py keeps paws out of this ellipsoid
    info = json.loads(rig["film_layout"])
    V = kh.H.P
    info["head_radii"] = [round(float(np.abs(V[:, 0]).max()), 4), round(float(-V[:, 1].min()), 4), round(float(np.ptp(V[:, 2]) / 2), 4)]
    rig["film_layout"] = json.dumps(info)
    print("[film] head_radii", info["head_radii"])
    attachments(col, rig, L, kh, khat)
    n = STRANDS[quality] if fur_count is None else fur_count
    if n:
        dress(col, rig, n)
    sink_crown(head, T, HC)                                              # after the fur: what lies under wool is measured on the full skull
    bpy.context.view_layer.update()
    return col
