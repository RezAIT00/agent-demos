"""Example of a biped: contract skeleton, one skinned mesh, all face shapes. Real characters go much further, but all start like this.

    python tools/build.py CHR_example          python tools/still.py --asset CHR_example --faces
"""
import bpy
import numpy as np

from core import meshkit, rig_core

ASSET_ID = "CHR_example"
HEIGHT = 1.0


def build(quality):
    col = bpy.data.collections.new(ASSET_ID)
    bpy.context.scene.collection.children.link(col)
    p = {"species": "mouse", "head": 0.40}                      # a preset with changes; see PRESETS in core/rig_core.py
    rig = rig_core.build_biped(ASSET_ID, HEIGHT, p)             # the armature is the root object: objs["CHR_example"] in a shot
    for c in list(rig.users_collection):
        c.objects.unlink(rig)
    col.objects.link(rig)

    L = rig_core.layout(HEIGHT, p)                              # where every joint is; model against this
    k = meshkit.Kit(ASSET_ID)
    fur, white, black = k.mat("fur", "#7FA8C9", sheen=0.5), k.mat("white", "#FFFFFF", rough=0.2), k.mat("black", "#15121A", rough=0.15)
    n = {"proxy": 1, "mid": 2, "hero": 3}[quality]

    def limb(name, bones, r):
        ch = meshkit.Chain([(b, *L[b]) for b in bones], 6 * n, 0.4)       # points along the bones, with blended weights
        k.tube(name, ch, np.linspace(*r, len(ch.t)), fur, ch.weights, seg=12 * n)
    limb("body", ["hips", "spine_01", "spine_02", "chest", "neck"], (0.13, 0.07))
    limb("tail", [f"tail_{i:02d}" for i in range(1, 7)], (0.020, 0.008))
    for s in "LR":
        limb(f"arm.{s}", [f"upper_arm.{s}", f"forearm.{s}", f"hand.{s}"], (0.042, 0.034))
        limb(f"leg.{s}", [f"thigh.{s}", f"shin.{s}"], (0.055, 0.045))
        a, b = L[f"foot.{s}"][0], L[f"toe.{s}"][1]
        k.tube(f"foot.{s}", [(a.x, a.y + 0.02, 0.028), (b.x, b.y, 0.026)], [0.028, 0.026], fur, f"foot.{s}", seg=12 * n)

    c, r = np.array(L["head_centre"]), np.array(L["head_radii"])

    def shapes(v):                                              # a morph returns the moved vertices; this one stretches the cheeks
        w = np.exp(-(((v - c)[:, 2] / r[2] + 0.4) / 0.35) ** 2)[:, None]
        return {"cheek_puff": v + w * (v - c) * (0.25, 0.1, 0)}
    k.ellipsoid("head", c, r, fur, "head", seg=24 * n, rings=14 * n, morphs=shapes)
    for s in "LR":
        e, er = np.array(L[f"eye.{s}"][0]), L["eye_radius"]
        k.ellipsoid(f"eye.{s}", e, (er,) * 3, white, f"eye.{s}", seg=16 * n, rings=10 * n)
        k.ellipsoid(f"pupil.{s}", e + (0, -0.72 * er, 0), (0.55 * er, 0.34 * er, 0.55 * er), black, f"eye.{s}", seg=16 * n, rings=10 * n)

        def lid(v, e=e, er=er, s=s):                            # shut: from a small cap above the eye to a dome over all of it
            d = (v - e) / np.linalg.norm(v - e, axis=1)[:, None]
            return {f"blink.{s}": e + d * er * 1.10}
        k.ellipsoid(f"lid.{s}", e + (0, 0.35 * er, 0.35 * er), (0.75 * er,) * 3, fur, "head", seg=16 * n, rings=10 * n, morphs=lid)
    k.ellipsoid("nose", c + (0, -1.02 * r[1], -0.25 * r[2]), (0.03, 0.025, 0.022), black, "head", seg=12 * n, rings=8 * n)
    k.skinned(f"{ASSET_ID}_body", col, rig, rig_core.FACE_KEYS)  # makes the vertex groups, the Armature modifier and every contract shape key
    return col
