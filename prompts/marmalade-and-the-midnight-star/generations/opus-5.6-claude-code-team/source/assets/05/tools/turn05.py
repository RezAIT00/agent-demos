"""Gate B2: turnarounds of my assets in neutral dusk light, one sheet per asset with four views: front, three-quarter, back, from above.

    python tools/bl.py --gpu assets/05/tools/turn05.py -- gate,bakery,toys [--dev] [--quality hero] [--samples 24] [--size 960] [--tag x] [--views front,quarter,back,top] [--zoom 1.6 --at x,y,z]
--dev: built here and now from assets/05/dev instead of loaded. toys, inn, any shop or house id (shop_music, ring1_03): that house alone; bandstand: alone.
Sheets: renders/stills/05/turn_<name><tag>.jpg"""
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[3] / "renders" / "stills" / "05"
if len(sys.argv) > 1 and sys.argv[1] == "sheets":                    # outside of Blender: python assets/05/tools/turn05.py sheets
    from PIL import Image, ImageDraw
    groups = {}
    for p in sorted(OUT.glob("_turn_*.png")):
        n, i, v = p.stem[6:].rsplit("-", 2)
        groups.setdefault(n, []).append((int(i), v, p))
    for n, rows in groups.items():
        pics = []
        for _, v, p in sorted(rows):
            im = Image.open(p).convert("RGB")
            ImageDraw.Draw(im).text((8, 6), f"{n} {v}", fill="white")
            pics.append(im)
            p.unlink()
        w, h = pics[0].size
        k = 2 if len(pics) > 1 else 1
        S = Image.new("RGB", (w * k, h * ((len(pics) + k - 1) // k)))
        for i, im in enumerate(pics):
            S.paste(im, (i % k * w, i // k * h))
        S.save(OUT / f"turn_{n}.jpg", quality=90)
        print(OUT / f"turn_{n}.jpg")
    raise SystemExit

import argparse
import importlib
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector as V

from core import assets, render
from core.meshkit import simple_material, srgb

ap = argparse.ArgumentParser()
ap.add_argument("names")
ap.add_argument("--dev", action="store_true")
ap.add_argument("--quality", default="hero")
ap.add_argument("--samples", type=int, default=24)
ap.add_argument("--size", type=int, default=960)
ap.add_argument("--tag", default="")
ap.add_argument("--views", default="front,quarter,back,top")
ap.add_argument("--zoom", type=float, default=1.0)
ap.add_argument("--at", default="", help="x,y,z in metres from the middle of the thing: where a closer look goes")
a = ap.parse_args(sys.argv[1:])
ROOT = Path(assets.ROOT)
sys.path.insert(0, str(ROOT / "assets" / "05" / ("dev" if a.dev else "")))
OUT.mkdir(parents=True, exist_ok=True)
#            what is loaded, centre, width, height of what must be seen, direction it faces (degrees, 0 = -Y), terrain under it
WHOLE = dict(village=("ENV_village", (0, -20, 4), 150, 30, 0, 1), mainstreet=("ENV_mainstreet", (0, -60, 4), 72, 14, 0, 0), square=("ENV_square", (0, 0, 2), 46, 8, 0, 0), bakery=("ENV_bakery", None, 12, 9.5, None, 0),
             clocktower=("ENV_clocktower", (0, 34, 9), 9, 19, 0, 0), gate=("ENV_gate", (0, -95, 3.3), 13, 7.5, 0, 0), windowsill=("SET_windowsill", (0, 2.4, 0.1), 6, 2.6, 0, 0))


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    render.base(sc)
    render.setup(sc, "still", samples=a.samples)
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = a.size, round(a.size * 0.625), 100
    sc.view_settings.look = "None"
    w = bpy.data.worlds.new("dusk")
    sc.world = w
    N, K = w.node_tree.nodes, w.node_tree.links
    N.clear()
    co, sep, ramp, bg, out = (N.new(t) for t in ("ShaderNodeTexCoord", "ShaderNodeSeparateXYZ", "ShaderNodeValToRGB", "ShaderNodeBackground", "ShaderNodeOutputWorld"))
    K.new(co.outputs["Generated"], sep.inputs[0]), K.new(sep.outputs["Z"], ramp.inputs[0]), K.new(ramp.outputs[0], bg.inputs[0]), K.new(bg.outputs[0], out.inputs[0])
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = srgb("#C9BDBE"), srgb("#7F8FB4")
    bg.inputs[1].default_value = 0.75
    return sc


def lamp(sc, yaw, power=1.6):
    """A low soft sun from the front left of the thing, so that every side has form and none is black."""
    l = bpy.data.lights.new("dusk", "SUN")
    l.energy, l.color, l.angle = power, srgb("#FFE9D2")[:3], math.radians(8)
    o = bpy.data.objects.new("dusk", l)
    o.rotation_euler = (math.radians(58), 0, math.radians(yaw - 40))
    sc.collection.objects.link(o)


def alone(name):
    """One house or the bandstand, built by itself."""
    import layout05 as L
    from env05 import Env
    E = Env("ENV_turn", a.quality)
    if name == "bandstand":
        importlib.import_module("ENV_square").bandstand(E)
        E.done()
        return (L.BANDSTAND["x"], L.BANDSTAND["y"], 2.6), 7.2, 6.4, math.degrees(math.atan2(-L.BANDSTAND["x"], L.BANDSTAND["y"]))
    s = next(s for s in L.SHOPS + L.HOUSES if s["id"] in (name, f"shop_{name}"))
    h, z0 = E.house(s, 2 if s["kind"] == "shop" else 1)
    E.done()
    top = 4.0 + 2.6 * s["floors"] + 2
    return (s["x"], s["y"], z0 + top * 0.46), max(s["w"], s["d"]) + 2.5, top, s["yaw"]


t0 = time.time()
for name in a.names.split(","):
    sc = fresh()
    ground = True
    if name in WHOLE:
        aid, c, wide, high, yaw, terrain = WHOLE[name]
        if aid == "ENV_bakery":
            import layout05 as L
            c, yaw = (L.BAKERY["x"], L.BAKERY["y"], 4.1), L.BAKERY["yaw"]
        if a.dev:
            importlib.import_module(aid).build(a.quality)
        else:
            print(f"[film] {aid}: {assets.load(aid, a.quality, sc.collection).source}")
        if terrain:
            assets.load("ENV_terrain", "mid", sc.collection)
            ground = False
    else:
        c, wide, high, yaw = alone(name)
    k = bpy.data.objects.get("CTRL_ENV_village")
    if k:
        k["wave"], k["dark"], k["glow"] = 1.0, 0.0, 0.35                       # lit a little, to see that panes are there on every side
    if name == "windowsill":
        ground = False
        for o in list(bpy.data.objects):
            if o.name.startswith("LGT_"):
                l = bpy.data.lights.new(o.name, "POINT")
                l.energy, l.color, l.shadow_soft_size = o["energy"], tuple(o.color)[:3], max(0.02, o["size"] * 0.4)
                n = bpy.data.objects.new(o.name + "_l", l)
                n.location = o.location
                sc.collection.objects.link(n)
    if ground:
        me = bpy.data.meshes.new("ground")
        g = 160.0
        me.from_pydata([(c[0] + x * g, c[1] + y * g, -0.06) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 1, 2, 3)])
        me.materials.append(simple_material("ground", "#B9BDC9", rough=0.95))
        sc.collection.objects.link(bpy.data.objects.new("ground", me))
    lamp(sc, yaw, 0.8 if name == "windowsill" else 1.6)
    cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens, cam.data.clip_start, cam.data.clip_end = 50, 0.02, 2000
    C = V(c)
    Y = math.radians(yaw)
    f, s_ = V((math.sin(Y), -math.cos(Y), 0)), V((math.cos(Y), math.sin(Y), 0))           # where it faces, and its right as one looks at it from the front
    if a.at:
        x, y, z = (float(v) for v in a.at.split(","))
        C = C + s_ * x - f * y + V((0, 0, z))
    d = max(wide * 50 / 36, high * 50 / 22.5) * 1.12 / a.zoom + (wide * 0.35 if a.zoom == 1 else 0)
    if name == "windowsill":                                                    # a room: from its four sides, from inside, and once from above through the ceiling
        cam.data.lens = 20
        views = dict(front=((0.0, -0.95, 0.35), (0, 3.0, -0.2)), quarter=((2.2, 0.7, 0.75), (-0.8, 4.2, -0.5)), back=((0.2, 4.0, 0.5), (0.0, 0.0, 0.0)), top=((-2.2, 1.0, 1.35), (0.9, 3.9, -1.1)))
    else:
        el = 0.16 if name not in ("village", "mainstreet", "square") else 0.55
        views = dict(front=(C + (f + V((0, 0, el))).normalized() * d, C), quarter=(C + (f + s_ * 0.9 + V((0, 0, el * 1.9))).normalized() * d, C),
                     back=(C + (-f + s_ * -0.35 + V((0, 0, el * 1.5))).normalized() * d, C), top=(C + (f * 0.35 + s_ * -0.12 + V((0, 0, 1.0))).normalized() * d * (1.0 if high < wide * 1.4 else 0.75), C),
                     left=(C + (-s_ + V((0, 0, el))).normalized() * d, C), right=(C + (s_ + V((0, 0, el))).normalized() * d, C))
    for nr, v in enumerate(a.views.split(",")):
        p, t = views[v]
        cam.location = p
        cam.rotation_euler = (V(t) - V(p)).to_track_quat("-Z", "Y").to_euler()
        path = OUT / f"_turn_{name}{a.tag}-{nr}-{v}.png"
        sc.render.image_settings.file_format = "PNG"
        sc.render.filepath = str(path)
        t1 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[film] {name} {v}: {time.time() - t1:.1f} s")
print(f"[film] all sheets: {time.time() - t0:.0f} s")
