"""Everybody with the props they carry, on 04's ATT_ empties: python tools/still.py --asset CHR_bramble --pose assets/04/tools/pose_props.py --pose-frame 1"""
import bpy
from mathutils import Vector

from core import anim, assets
from lib import fx_lib

WHAT = {"CHR_bramble": {1: ["PRP_tuba"], 2: ["PRP_present_01"]}, "CHR_hazel": {1: ["PRP_tray", "PRP_gingerstar"]}, "CHR_fergus": {1: ["PRP_violin", "PRP_bow"]}, "CHR_hoot": {1: ["PRP_baton"]}, "CHR_juniper": {1: ["PRP_sleigh"]}}


def reach(rig, s, goal, first):
    """The hand goes to a world point through IK."""
    anim.ik(rig, f"hand.{s}", first, 1)
    d = (rig.data.bones[f"hand.{s}"].tail_local - rig.data.bones[f"hand.{s}"].head_local).length
    anim.at_world(rig, f"ik_hand.{s}", first, Vector(goal))


def pose(rig, frame):
    who = rig.get("film_root")
    sc = bpy.context.scene
    objs = {who: rig}
    for p in WHAT[who][frame]:
        r = assets.load(p, "mid", sc.collection)
        objs[p] = r.root
    fist = {f"finger_{k}_{n}.{s}": (70, 0, 0) for k in "abc" for n in ("01", "02") for s in "LR"}
    fist |= {f"thumb_{n}.{s}": (35, 0, 0) for n in ("01", "02") for s in "LR"}
    P = {"CHR_hazel": {"upper_arm.L": (35, 0, -10), "forearm.L": (75, 0, 0), "hand.L": (0, 90, 0), "upper_arm.R": (45, 0, 0), "forearm.R": (80, 0, 0), "hand.R": (0, -90, 0)},
         "CHR_fergus": {**fist, "upper_arm.L": (60, 0, 0), "forearm.L": (60, 0, 0), "upper_arm.R": (55, 0, -20), "forearm.R": (95, 0, 0), "head": (0, 10, -12)},
         "CHR_hoot": {**fist, "upper_arm.R": (70, 0, 0), "forearm.R": (60, 0, 0), "upper_arm.L": (10, 0, 40)}, "CHR_bramble": fist if frame == 1 else {}, "CHR_juniper": {}}[who]
    anim.pose(rig, 1, P)
    if frame > 1:
        anim.pose(rig, frame, P)
    for p in WHAT[who][frame]:
        if p == "PRP_sleigh":
            objs[p].parent, objs[p].location = rig, (0, 2.9, 0)          # the turntable turns the character, so the sleigh must hang on it
            fx_lib.harness(objs)
        else:
            fx_lib.equip(objs, p, who, 1)
    bpy.context.view_layer.update()
    if who == "CHR_bramble":
        r = objs[WHAT[who][frame][0]]
        for s, k in (("L", 1), ("R", -1)):
            e = next((o for o in r.children_recursive if o.name.startswith(f"ATT_PRP_tuba_hand_{s}")), None)
            q = e.matrix_world.translation if e else r.matrix_world @ Vector((k * 0.24, 0.02, 0.18))
            reach(rig, s, q + Vector((k * 0.16, 0.10, 0.02)) if e else q + Vector((k * 0.14, 0.14, 0)), 1)
    if who == "CHR_fergus":
        e = next((o for o in objs["PRP_violin"].children_recursive if o.name.startswith("ATT_PRP_violin_hand_L")), None)
        if e:
            reach(rig, "L", e.matrix_world.translation + Vector((0.03, 0.05, -0.05)), 1)
    for o in bpy.data.objects:
        if o.type == "EMPTY" and o.name.startswith("ATT_PRP") and o.parent is rig:
            print("[film]", o.name, [round(v, 3) for v in o.matrix_world.translation])
