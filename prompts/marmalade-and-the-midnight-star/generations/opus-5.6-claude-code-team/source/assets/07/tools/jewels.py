"""07. Every large ornament of lib/fx_jewels.py alone, in the light of the climb: the lantern from the lower left, moon blue from above, a teal edge from behind.
    python tools/bl.py --gpu --bg --label jewels-07a assets/07/tools/jewels.py -- 420 40 [candy,bell]        -> build/07/jewels/<kind>.png and sheet.jpg"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

from core import meshkit as mk
from core import render
from lib import fx_jewels as J

px, spp = int(sys.argv[1]), int(sys.argv[2])
kinds = sys.argv[3].split(",") if len(sys.argv) > 3 else list(J.KINDS)
out = Path(__file__).resolve().parents[3] / "build/07/jewels"
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=spp)
sc.render.resolution_x, sc.render.resolution_y = px, int(px * 1.25)
w = bpy.data.worlds.new("w")
sc.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = mk.srgb("#16306E")
w.node_tree.nodes["Background"].inputs[1].default_value = 0.35
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.lens = 60


def lamp(name, kind, col, e, size=0.06):
    l = bpy.data.lights.new(name, kind)
    l.color, l.energy = mk.srgb(col)[:3], e
    if kind == "SUN":
        l.angle = 0.1
    else:
        l.shadow_soft_size = size
    o = bpy.data.objects.new(name, l)
    sc.collection.objects.link(o)
    return o


fire, moon, edge = lamp("fire", "POINT", "#FFB45A", 60), lamp("moon", "SUN", "#7FA6FF", 0.5), lamp("edge", "SUN", "#19D9C6", 1.6)
moon.rotation_euler = (math.radians(50), 0, math.radians(200))
edge.rotation_euler = Vector((0.5, -0.8, -0.35)).to_track_quat("-Z", "Y").to_euler()
for i, kind in enumerate(kinds):
    c = Vector((i * 12.0, 0, 5))
    turn = {"reflector": -65, "star": 12, "heart": 10, "house": 22}.get(kind, 0)
    e, ob = J.hang(kind, sc.collection, tuple(c), 0.5, 0.95, turn)
    print(f"[film] {kind}: {len(ob.data.polygons)} faces, box {tuple(round(q, 2) for q in ob.dimensions)}")
    cam.location = c + Vector((0, -4.2, 0.45))
    cam.rotation_euler = (c + Vector((0, 0, 0.08)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    fire.location = c + Vector((-1.0, -1.5, -0.55))
    sc.render.filepath = str(out / f"{kind}.png")
    bpy.ops.render.render(write_still=True)
