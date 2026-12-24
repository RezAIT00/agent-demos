"""Example of a prop: a wooden toy drum. Copy this to start your own asset (contract section 10).

    python tools/build.py PRP_example          python tools/still.py --asset PRP_example
"""
import bpy

from core import meshkit

ASSET_ID = "PRP_example"
DEPS = []                       # files besides Python that the result depends on, e.g. ["assets/01/src/wood.png"]


def build(quality):
    col = bpy.data.collections.new(ASSET_ID)                    # the collection has the name of the asset
    bpy.context.scene.collection.children.link(col)
    root = bpy.data.objects.new(ASSET_ID, None)                 # one root object, at the origin, facing -Y, standing on Z = 0
    col.objects.link(root)
    seg = {"proxy": 24, "mid": 48, "hero": 96}[quality]
    k = meshkit.Kit(ASSET_ID)                                   # any other way of making meshes is fine too: bmesh, bpy.ops, geometry nodes
    red, skin, gold = k.mat("red", "#B8262E", rough=0.35, coat=0.6), k.mat("skin", "#F2E6CC", rough=0.8), k.mat("gold", "#E0A93A", rough=0.25, metal=1.0)
    k.tube("shell", [(0, 0, 0.02), (0, 0, 0.18)], [0.12, 0.12], red, seg=seg, round=0.05)
    k.tube("top", [(0, 0, 0.178), (0, 0, 0.19)], [0.118, 0.118], skin, seg=seg, round=0.05)
    for z in (0.02, 0.18):
        k.torus(f"hoop{z}", (0, 0, z), 0.122, 0.012, gold, seg=seg, sub=12)
    k.object(f"{ASSET_ID}_body", col, parent=root)              # every name starts with the asset's id
    return col
