"""My unlanded work (assets/05/dev) inside a real, assembled shot: opens build/shots/<shot>.blend, takes the named assets out, builds them from dev in their place, renders. Nothing is saved.

    python tools/bl.py --gpu assets/05/tools/inshot05.py -- SH140 2700,2850 --dev ENV_bakery --quality mid --scale 50 --tag a [--try some.py]
--try: a Python file that is run before rendering, with bpy, scene, L (lamps by name) and objs in reach: for trying a level of somebody else's lamp without touching their file.
--cpu "689:500,280,940,790;641:540,290,1030,790": no graphics card at all, only a piece of each frame (left, top, right, bottom in pixels of 1920x804), as a build job without --gpu:
    python tools/bl.py --label 05cpu-SH030 --timeout 45 assets/05/tools/inshot05.py -- SH030 689 --dev ENV_mainstreet --folder dev7 --scale 136 --samples 32 --tag c1 --cpu "689:500,280,940,790"
Pictures: renders/stills/05/<shot>_f<frame>_<tag>.png"""
import argparse
import importlib
import sys
import time

import bpy

from core import assets, render

ap = argparse.ArgumentParser()
ap.add_argument("shot")
ap.add_argument("frames")
ap.add_argument("--dev", default="")
ap.add_argument("--quality", default="mid")
ap.add_argument("--scale", type=int, default=50)
ap.add_argument("--samples", type=int, default=16)
ap.add_argument("--tag", default="a")
ap.add_argument("--try", dest="trial", default="")
ap.add_argument("--without", default="", help="collections; every frame is rendered a second time without them (tag + 'wo') and compared")
ap.add_argument("--folder", default="dev", help="dev, or a frozen copy of it (dev2), so that work can go on while the job waits")
ap.add_argument("--info", action="store_true", help="only print the lamps, no picture")
ap.add_argument("--once", action="store_true", help="a second copy in the queue: ends at once when all pictures of this tag are there")
ap.add_argument("--cpu", default="", help="render on the processor, only these pieces: frame:left,top,right,bottom;.. (see above)")
ap.add_argument("--limit", type=float, default=12, help="with --cpu: minutes for the rays of one picture, then it is finished with what it has")
a = ap.parse_args(sys.argv[1:])
piece = {int(k): [float(v) for v in r.split(",")] for k, r in (q.split(":") for q in a.cpu.split(";") if q)}
if piece and set(piece) != {int(v) for v in a.frames.split(",")}:
    raise SystemExit("--cpu needs one piece for every frame, and no others")
late = assets.ROOT / "build" / "tmp05" / f"frames_{a.shot}_{a.tag}.txt"       # a job that waits already can still be given other frames: write them into this file
if late.exists():
    a.frames = late.read_text().strip()
    print("[film] frames from", late.name, a.frames)
if a.once and all((assets.ROOT / "renders" / "stills" / "05" / f"{a.shot}_f{int(v)}_{a.tag}.png").exists() for v in a.frames.split(",")):
    print("[film] the pictures are there already, nothing to do")
    raise SystemExit
t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{a.shot}.blend"), load_ui=False)
scene = bpy.context.scene
names = [n for n in a.dev.split(",") if n]
if names:
    sys.path.insert(0, str(assets.ROOT / "assets" / "05" / a.folder))
    for m in list(bpy.data.materials):                         # the landed ones stay with the other assets, mine are made anew
        if m.name.startswith("V05_"):
            m.name = "old_" + m.name
    for n in names:
        col = bpy.data.collections[n]
        home = [c for c in [scene.collection, *bpy.data.collections] if n in c.children]
        # the lamps of 08 spare or choose single OBJECTS (light linking). Mine are made anew, so they must go back into every such set, or the snow lamp of SH030 falls on the houses (found 23 Dec, 01:00)
        mine, inside = {o.name for o in col.all_objects if not o.name.startswith("CTRL_")}, {col.name, *(q.name for q in col.children_recursive)}
        sets, kids = [], []
        for c in bpy.data.collections:
            if c.name in inside:
                continue
            was = {o.name: q.light_linking.link_state for o, q in zip(c.objects, c.collection_objects) if o.name in mine}
            if was:
                sets.append((c, was))
            if n in c.children:
                kids.append((c, next(q.light_linking.link_state for k, q in zip(c.children, c.collection_children) if k.name == n)))
        for o in list(col.all_objects):
            if not o.name.startswith("CTRL_"):
                bpy.data.objects.remove(o)
        for c in home:
            c.children.unlink(col)
        col.name = "old_" + n
        new = importlib.import_module(n).build(a.quality)
        for c in home:
            if new.name not in c.children:
                c.children.link(new)
        if home and scene.collection not in home and new.name in scene.collection.children:
            scene.collection.children.unlink(new)
        fresh = [o for o in new.all_objects if not o.name.startswith("CTRL_")]
        for c, was in sets:
            whole = len(was) > 0.9 * len(mine)                       # the set was made of the whole asset: every new object belongs in it, else only those of the same name
            states = set(was.values())
            put = {o.name: was.get(o.name, next(iter(states))) for o in fresh if whole or o.name in was}
            for o in fresh:
                if o.name in put and o.name not in c.objects:
                    c.objects.link(o)
            for o, q in zip(c.objects, c.collection_objects):
                if o.name in put:
                    q.light_linking.link_state = put[o.name]
            print(f"[film] {n}: light set {c.name[:40]}: {len(was)} of {len(mine)} objects were in it, {len(put)} of {len(fresh)} new ones are, state {sorted(states)}")
        for c, state in kids:
            for k, q in zip(c.children, c.collection_children):
                if k.name == new.name:
                    q.light_linking.link_state = state
        print(f"[film] {n}: from dev, {time.time() - t0:.1f} s")
L = {o.name: o for o in bpy.data.objects if o.type == "LIGHT"}
if a.info:
    for f in [int(v) for v in a.frames.split(",")]:
        scene.frame_set(f)
        for n, o in sorted(L.items()):
            if n.startswith("L8_") and n in scene.objects:
                print(f"[film] f{f} {n}: {o.data.type} {o.data.energy:.3g} W, at {[round(v, 2) for v in o.matrix_world.translation]}, colour {[round(v, 2) for v in o.data.color]}, size {getattr(o.data, 'size', o.data.shadow_soft_size if o.data.type == 'POINT' else 0):.2f}")
    raise SystemExit
if a.trial:
    exec(compile(open(a.trial, encoding="utf-8").read(), a.trial, "exec"))
if piece:                                                      # never the card: setup() would look for it, the grade and the denoiser would use it
    def no_card():
        bpy.context.preferences.addons["cycles"].preferences.compute_device_type = "NONE"
    render.gpu = no_card
render.setup(scene, "still", samples=a.samples, scale=a.scale)
if piece:
    c = scene.cycles
    c.device, c.denoising_use_gpu, scene.render.compositor_device, c.time_limit = "CPU", False, "CPU", a.limit * 60
    scene.render.use_persistent_data = False
    prefs = bpy.context.preferences.addons["cycles"].preferences
    if prefs.compute_device_type != "NONE" or c.device != "CPU" or c.denoising_use_gpu or scene.render.compositor_device != "CPU":
        raise RuntimeError("this would use the graphics card")
    print(f"[film] processor only: cycles {c.device}, card type {prefs.compute_device_type}, denoiser and grade on the processor, {scene.render.threads} threads, at most {a.limit:g} minutes of rays")
render.no_viewport_copies()
scene.render.image_settings.file_format = "PNG"
hair = {}
for o in bpy.data.objects:
    if o.type == "CURVES" and o.name in scene.objects:
        q = o
        while q is not None and q.type != "ARMATURE":
            q = q.parent
        if q is not None:
            hair.setdefault(q.name, []).append((o, o.hide_render))


def lean(f):
    """Hair of characters who stand wholly outside the piece costs memory and minutes and is not seen."""
    from bpy_extras.object_utils import world_to_camera_view as see
    x0, y0, x1, y1 = piece[f]
    x0, x1, y0, y1, gone = x0 / 1920 - 0.06, x1 / 1920 + 0.06, 1 - y1 / 804 - 0.12, 1 - y0 / 804 + 0.12, []
    for n, obs in hair.items():
        rig = bpy.data.objects[n]
        P = [see(scene, scene.camera, rig.matrix_world @ v) for b in rig.pose.bones for v in (b.head, b.tail)]
        P = [v for v in P if v.z > 0]
        away = not P or max(v.x for v in P) < x0 or min(v.x for v in P) > x1 or max(v.y for v in P) < y0 or min(v.y for v in P) > y1
        if away:
            gone.append(n)
        for o, was in obs:
            o.hide_render = was or away
    return gone


out = assets.ROOT / "renders" / "stills" / "05"
out.mkdir(parents=True, exist_ok=True)
for f in [int(v) for v in a.frames.split(",")]:
    scene.frame_set(f)
    p = out / f"{a.shot}_f{f}_{a.tag}.png"
    scene.render.filepath = str(p)
    if piece:
        x0, y0, x1, y1 = piece[f]
        r = scene.render
        r.use_border, r.use_crop_to_border = True, False                  # the whole frame with black round the piece: the grade keeps its place in the picture
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0 / 1920, x1 / 1920, 1 - y1 / 804, 1 - y0 / 804
        hid = lean(f)
        print(f"[film] f{f}: hair of {len(hid)} characters outside the piece left out: {' '.join(sorted(hid))}")
    t1 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[film] f{f}: {time.time() - t1:.1f} s -> {p}")
    if a.without:
        import numpy as np

        def pixels(q):
            im = bpy.data.images.load(str(q))
            v = np.empty(len(im.pixels), np.float32)
            im.pixels.foreach_get(v)
            v = v.reshape(im.size[1], im.size[0], 4)[..., :3]
            bpy.data.images.remove(im)
            return v
        gone = [o for n in a.without.split(",") for o in bpy.data.collections[n].all_objects if not o.hide_render]
        for o in gone:
            o.hide_render = True
        q = out / f"{a.shot}_f{f}_{a.tag}wo.png"
        scene.render.filepath = str(q)
        bpy.ops.render.render(write_still=True)
        for o in gone:
            o.hide_render = False
        A, B = pixels(p), pixels(q)
        D = np.abs(A - B).max(2)
        print(f"[film] f{f} without {len(gone)} objects: mean {A.mean():.4f} -> {B.mean():.4f}, difference mean {D.mean():.4f}, 99 % below {np.quantile(D, 0.99):.3f}, pixels over 0.1: {(D > 0.1).mean() * 100:.2f} %")
