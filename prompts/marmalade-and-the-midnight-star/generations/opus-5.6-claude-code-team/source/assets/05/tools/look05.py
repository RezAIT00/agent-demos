"""Look at the village in one Blender process: loads everything around it (built assets or stand-ins), a night, and renders named views.

    python tools/bl.py --gpu assets/05/tools/look05.py -- reveal,street,treetop        (--samples 32 --scale 50 --quality proxy --set wave=0.4,dark=0 --only: without the others)
Pictures: renders/stills/05/<view>.jpg. The line "[film] <view>: 3.1 s" is the pure render time of that picture."""
import argparse
import math
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector as V

from core import assets, render, world as W
from core.meshkit import srgb

ap = argparse.ArgumentParser()
ap.add_argument("views")
ap.add_argument("--samples", type=int, default=32)
ap.add_argument("--scale", type=int, default=50)
ap.add_argument("--quality", default="proxy")
ap.add_argument("--set", default="")
ap.add_argument("--tag", default="")
ap.add_argument("--only", action="store_true")
ap.add_argument("--globe", action="store_true", help="my six assets as an instance scaled 1:1000, as in the snow globe of SH150B; no light but the windows")
ap.add_argument("--moon", type=float, default=0.9)
ap.add_argument("--exposure", type=float, default=0.0)
ap.add_argument("--figures", action="store_true", help="plain bodies on the ridge, for scale")
ap.add_argument("--frame", type=int, default=100)
ap.add_argument("--dev", default="", help="names of my assets (or 'all') that are built here and now from assets/05/dev instead of loaded, e.g. ENV_mainstreet,ENV_gate")
ap.add_argument("--skip", default="", help="assets that are left out, to save time")
ap.add_argument("--nolamps", action="store_true", help="without the street lamps of 07")
ap.add_argument("--blur", action="store_true", help="sh020 with the depth of field of the shot")
ap.add_argument("--region", default="", help="x0,x1,y0,y1 in 0..1: render only this part of the picture (cropped), for close looks at small cost")
a = ap.parse_args(sys.argv[1:])
seat = V(W.BAKERY_SEAT)
tt = V((0.406, 0.914, 0))                                    # from the seat to the tree
al = V((0.914, -0.406, 0))                                   # along the ridge, east
#             camera, target, lens
VIEWS = dict(
    reveal=((0, -312, 133), (0, -82, 13), 24), reveal2=((0, -286, 116), (0, -60, 12), 24), reveal_close=((0, -312, 133), (0, -50, 5), 85),
    street=((0, -92, 1.0), (0, -40, 3.0), 24), street2=((0.3, -60, 1.9), (-0.2, -24, 2.6), 28), street_south=((0.4, -30, 1.0), (0, -80, 3.0), 28), gate=((0, -112, 1.4), (0, -80, 4.5), 28),
    sh030=((2.6, -55.6, 1.15), (-1.6, -53.0, 1.05), 32), sh030b=((2.6, -44.0, 1.15), (-1.6, -41.4, 1.05), 32), sh030c=((2.6, -36.0, 1.15), (-1.6, -33.4, 1.05), 32), east=((-2.4, -62, 1.5), (4.9, -56, 2.4), 24),
    stall=((-0.6, -45.6, 1.5), (-4.6, -49.2, 1.2), 28), bench=((-0.8, -56.0, 1.4), (-4.6, -59.5, 1.0), 28), snowman=((-0.6, -88.5, 1.2), (-3.6, -91.2, 0.9), 28),
    treetop=((0, -1.5, 25), (0, -60, 0), 20), treetop_n=((1.35, 0.5, 25), (-20, 30, 0), 20), square=((3, -21, 1.6), (0, 20, 6), 24), dance=((-8, -10.2, 1.1), (-17, 9, 2.4), 28),
    dance2=((12.5, 3, 1.1), (18, -20, 3), 28), sh060=((5, -33, 15), (0, -4, 11), 28),
    bakery=((-1.5, -36, 1.7), (-9.5, -28, 3.2), 28), bakery_front=((-4, -14, 1.6), (-11, -25, 3.5), 28),
    ridge=(seat - al * 5.0 - tt * 1.5 + V((0, 0, 1.4)), seat + V((0, 0, 0.2)), 35), ridge_back=(seat - tt * 6.6 + al * 0.8 + V((0, 0, 1.5)), seat + V((0, 0, 1.1)), 50),
    ridge_front=(seat + tt * 2.9 - al * 3.9 + V((0, 0, 0.85)), seat + V((0, 0, 0.3)), 50), ridge_top=(seat + V((0, 0, 7)) - tt * 0.01, seat, 50),
    sh140t=(seat + tt * 3.6 - al * 2.4 + V((0, 0, 0.75)), seat - al * 0.2 + V((0, 0, 0.45)), 65), sh140s=(seat - tt * 5.0 + V((0, 0, 1.1)), seat - al * 0.2 + V((0, 0, 0.75)), 65),
    sh140=(seat + tt * 3.4 - al * 2.6 + V((0, 0, 0.95)), seat - al * 0.15 + V((0, 0, 0.45)), 40), sh140w=(seat + tt * 5.5 - al * 4.4 + V((0, 0, 1.3)), seat + V((0, 0, 0.5)), 28), sh140b=(seat - tt * 3.4 - al * 1.0 + V((0, 0, 1.6)), seat + tt * 2 + V((0, 0, 0.9)), 32),
    sh020=((-0.52, -19.0, 0.99), (0.02, -14.5, 1.0), 75), far=((-3.0, 8.0, 1.5), (4.0, 23.0, 1.4), 28),
    gate2=((1.6, -103, 1.2), (-0.5, -95, 4.2), 24), roofs=((3, -100, 16), (0, -40, 4), 28), end_shop=((-2, -13, 1.6), (-9, -26, 4), 24),
    birds=((-60, -110, 60), (0, -30, 0), 28), birds2=((55, 25, 34), (0, -20, 0), 28), sleigh=((23, -62, 17), (10, -30, 6), 28), lake=((0, -141, 0.2), (0, -60, 9), 35),
    clock=((-9, 6, 2.0), (0, 34, 9), 32), wide_w=((-95, -20, 22), (0, -20, 4), 28),
    arcade=((-3.0, -50.6, 1.5), (-5.9, -48.3, 1.5), 28), eaves=((-1.0, -70.5, 6.2), (-5.4, -76.5, 6.2), 30), eaves2=((1.0, -46.0, 6.0), (5.4, -41.0, 6.4), 30), pattern=((-1.0, -72.0, 1.5), (-4.6, -77.5, 0.5), 28),
    sign=((0, -110, 2.4), (0, -95, 5.6), 34), catv=((-2.2, -99.5, 3.7), (-5.2, -95, 4.05), 60), fishv=((2.2, -99.5, 3.7), (5.2, -95, 4.05), 60),
    stall1=((15.0, -7.6, 1.6), (18.7, -9.95, 1.35), 26), stall2=((17.4, -2.6, 1.6), (21.1, -2.2, 1.35), 26), stall3=((-17.6, -2.3, 1.6), (-21.2, -1.5, 1.35), 26), stall4=((-15.2, -8.6, 1.6), (-18.9, -9.2, 1.35), 26), stall5=((14.8, 9.2, 1.6), (18.2, 10.5, 1.35), 26),
    bakerys=((-2.6, -31.8, 1.8), (-7.6, -29.0, 2.6), 24), bakeryf=((-5.2, -14.5, 1.7), (-10.9, -24.2, 2.6), 28),
    s140=(seat + V((-1.9, -5.6, 0.55)), seat + V((-0.9, 1.0, 0.75)), 34), trail=(seat - tt * 4.2 + al * 1.6 + V((0, 0, 1.5)), seat - al * 1.4 + V((0, 0, 0.1)), 40),
    bakeryw=((-4.4, -30.4, 1.55), (-7.7, -28.9, 1.5), 22), bakeryd=((-4.0, -17.5, 2.2), (-11.0, -26.0, 4.0), 30),
    mouse=((-3.6, -72.2, 0.45), (-4.88, -72.75, 0.22), 40), mouse2=((3.5, -80.1, 0.45), (4.88, -80.65, 0.22), 40),
    win=((-1.6, -83.0, 4.3), (-5.2, -83.9, 4.5), 30), win2=((-1.2, -76.0, 4.4), (-5.2, -78.4, 4.5), 30), shop=((-1.7, -81.6, 1.35), (-4.9, -83.9, 1.45), 28), shop2=((1.6, -56.0, 1.3), (4.9, -58.0, 1.4), 28),
    sill=(V(W.GLOBE_CENTRE) + V((0.05, -0.62, 0.12)), V(W.GLOBE_CENTRE), 48), sill_wide=((0.9, -0.75, 0.75), (-0.2, 1.4, -0.05), 20), sill_room=((2.0, 1.2, 0.5), (0, -0.4, 0.1), 22), sill_room2=((-0.6, 0.45, 0.5), (0.4, 4.5, -0.1), 20))
AROUND = "ENV_sky ENV_terrain ENV_lake ENV_forest ENV_viaduct ENV_mountains PRP_greattree PRP_star".split()
MINE = "ENV_village ENV_mainstreet ENV_square ENV_bakery ENV_clocktower ENV_gate".split()

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
names = a.views.split(",")
sill = names[0].startswith("sill")
objs = assets.Objs()
home = sc.collection
if a.globe:
    home = bpy.data.collections.new("IN_THE_GLOBE")
    e = bpy.data.objects.new("GLOBE", None)
    e.instance_type, e.instance_collection, e.scale = "COLLECTION", home, (0.001,) * 3
    sc.collection.objects.link(e)
    AROUND, MINE[:0] = [], []
dev = (MINE + ["SET_windowsill"] if a.dev == "all" else a.dev.split(",")) if a.dev else []
if dev:
    sys.path.insert(0, str(Path(assets.ROOT) / "assets" / "05" / "dev"))
skip = MINE + ["ENV_terrain", "ENV_forest", "ENV_mountains", "ENV_viaduct", "ENV_lake", "PRP_greattree", "PRP_star"] if a.skip == "rest" else a.skip.split(",")
for aid in sorted(["SET_windowsill"] if sill else (["ENV_sky"] if a.only and not a.globe else AROUND) + MINE, key=lambda n: n not in dev):      # dev first: a landed file would bring its older materials of the same name
    if aid in skip and aid not in dev:
        continue
    if aid in dev:
        import importlib
        t0 = time.time()
        col = importlib.import_module(aid).build(a.quality)
        print(f"[film] {aid}: built from dev in {time.time() - t0:.1f} s")
        if home is not sc.collection:
            sc.collection.children.unlink(col)
            home.children.link(col)
        continue
    ld = assets.load(aid, a.quality if aid in MINE or sill else "mid", home if aid in MINE else sc.collection)
    print(f"[film] {aid}: {ld.source}")
if not sill and not a.globe and not a.nolamps:
    ld = assets.load("PRP_lamp", "mid", None)
    assets._place_lamps(ld, sc.collection, objs)
    for o in objs.values():
        o["on"] = 1.0
if sill:
    assets.load("PRP_snowglobe", "hero", sc.collection)
assets.join_copies()
c = bpy.data.objects.get("CTRL_ENV_village")
for kv in filter(None, a.set.split(",")):
    k, v = kv.split("=")
    for o in ("CTRL_ENV_village", "CTRL_PRP_greattree", "CTRL_ENV_forest"):
        if o in bpy.data.objects and k in bpy.data.objects[o]:
            bpy.data.objects[o][k] = float(v)
if sill:
    for o in list(bpy.data.objects):
        if o.name.startswith("LGT_"):
            l = bpy.data.lights.new(o.name, "AREA" if "moon" in o.name else "POINT")
            l.energy, l.color = o["energy"], tuple(o.color)[:3]
            if l.type == "AREA":
                l.size = o["size"]
            else:
                l.shadow_soft_size = o["size"] * 0.4
            n = bpy.data.objects.new(o.name + "_l", l)
            n.location = o.location
            if l.type == "AREA":
                n.rotation_euler = (V((0, 0, 0.2)) - V(o.location)).to_track_quat("-Z", "Y").to_euler()
            sc.collection.objects.link(n)
    g = bpy.data.meshes.new("globe")
    sc.world = sc.world or bpy.data.worlds.new("w")
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.01, 0.015, 0.03, 1)
else:
    l = bpy.data.lights.new("moon", "SUN")
    l.energy, l.color, l.angle = a.moon * (not a.globe), srgb("#8FB4FF")[:3], 0.06
    o = bpy.data.objects.new("moon", l)
    o.rotation_euler = (math.radians(52), 0, math.radians(155))
    sc.collection.objects.link(o)
if a.figures:                                                  # a sitting cat of 1.2 m and a mouse of 0.35 m
    from lib import stage
    p, q, _ = stage.ridge()
    for c, r, z, col in ((p, 0.21, 0.24, "#D9822B"), (p, 0.19, 0.66, "#E8A35A"), (q, 0.10, 0.10, "#8E8A92"), (q, 0.085, 0.27, "#B8B2B8")):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(c[0], c[1], c[2] + z), segments=32, ring_count=16)
        m = bpy.data.materials.new("figure")
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = srgb(col)
        bpy.context.object.data.materials.append(m)
        bpy.ops.object.shade_smooth()
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.clip_start, cam.data.clip_end = 0.00001 if a.globe else 0.02, 3000
render.setup(sc, "still", samples=a.samples, scale=a.scale)
sc.view_settings.exposure = a.exposure
if a.region:
    r = sc.render
    r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (float(v) for v in a.region.split(","))
im = sc.render.image_settings
im.file_format, im.quality = "JPEG", 90
out = Path(assets.ROOT) / "renders" / "stills" / "05"
out.mkdir(parents=True, exist_ok=True)
sc.frame_set(a.frame)
MEM = [""]


@bpy.app.handlers.persistent
def stats(text, *_):
    MEM[0] = str(text) if "eak" in str(text) or "Mem" in str(text) else MEM[0]


bpy.app.handlers.render_stats.append(stats)
for n in names:
    if n.startswith("at_"):                                    # at_x_y_yaw_distance_height_lens: in front of a thing that stands there and looks to yaw
        x, y, yaw, far, up, lens = (float(v) for v in n.split("_")[1:])
        g = float(W.ground_z(x, y))
        VIEWS[n] = ((x + far * math.sin(math.radians(yaw)), y - far * math.cos(math.radians(yaw)), g + up), (x, y, g + min(up, 0.8) * 0.8), lens)
    if n.startswith("fly"):                                    # fly144: the camera of SH010 at that frame
        from lib import flight010
        m = flight010.move()
        i = int(n[3:]) - m.first
        VIEWS[n] = (tuple(m.pos[i]), tuple(m.aim[i]), float(m.lens[i]))
    p, t, lens = VIEWS[n]
    p, t = V(p), V(t)
    cam.matrix_world = (t - p).to_track_quat("-Z", "Y").to_matrix().to_4x4()
    cam.location, cam.data.lens = p * (0.001 if a.globe else 1), lens
    cam.data.dof.use_dof, cam.data.dof.focus_distance, cam.data.dof.aperture_fstop = n == "sh020" and a.blur, 4.5, 2.8
    path = out / f"{n}{a.tag}.jpg"
    sc.render.filepath = str(path)
    t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[film] {n}: {time.time() - t0:.1f} s   {MEM[0][:160]}   -> {path}")
