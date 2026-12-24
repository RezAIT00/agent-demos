"""06: pictures of my world through the cameras that matter, without assembling a shot. Runs in Blender, needs the GPU:

    python tools/bl.py --gpu assets/06/look06.py -- reveal,ice,square --quality mid --samples 32 --scale 50 [--assets tree] [--set PRP_greattree.wave=0.4] [--shot SH010] [--out name]

Writes renders/stills/06/<name>_<view>.jpg and prints time and memory of every picture.
"""
import argparse
import math
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector as V

from core import anim, assets, defaults, registry, render, shots, world as W

ROOT = Path(W.ROOT)
MINE = ["ENV_terrain", "ENV_lake", "ENV_viaduct", "ENV_forest", "ENV_mountains", "PRP_greattree", "ENV_clouds"]
SETS = {"all": [*shots.VALLEY], "valley+train": [*shots.VALLEY, "PRP_train"], "tree": ["ENV_sky", "PRP_greattree", "PRP_star", "ENV_terrain", "ENV_square"], "mine": ["ENV_sky", *MINE, "PRP_star"],
        "land": ["ENV_sky", "ENV_terrain", "ENV_lake", "ENV_viaduct", "ENV_mountains"], "clouds": [*shots.VALLEY, "ENV_clouds"], "forest": ["ENV_sky", "ENV_terrain", "ENV_forest"]}


def around(a, r, z):
    a = math.radians(a)
    return (r * math.sin(a), -r * math.cos(a), z)


def views():
    P = W.perches()
    v = {
        "reveal": ((0, -312, 133), (0, -82, 13), 24), "reveal28": ((0, -312, 133), (0, -60, 22), 28), "reveal35": ((0, -312, 133), (0, -40, 20), 35),
        "revealA": ((0, -400, 118), (0, -60, 42), 24), "revealB": ((0, -430, 105), (0, -40, 40), 28), "revealC": ((0, -350, 100), (0, -60, 40), 21),
        "start": ((0, -332, 147), (0, -100, 14), 26), "end": ((0, -286, 116), (0, -60, 12), 24), "viaduct": ((4, -214, 34), (0, -120, 8), 24), "beside": ((5.5, -181, 9.6), (0, -120, 3), 24),
        "ice": ((1.0, -146, 0.0), (0, -100, 4.0), 24), "ice2": ((-9, -160, 0.0), (0, -60, 9), 28), "gate": ((0, -112, 1.4), (0, -60, 5), 28), "shore": ((-20, -108, 2.5), (6, -140, -0.6), 28),
        "street": ((0.3, -60, 1.9), (0, 0, 9), 28), "square": ((0.55, -19.0, 1.5), (0, 0, 10.5), 20), "square2": ((-14, -22, 2.0), (0, 0, 11.5), 24), "treefar": ((0, -46, 13), (0, 0, 12.6), 45),
        "treeside": ((52, -8, 13), (0, 0, 12.6), 45), "treeback": ((6, 46, 13), (0, 0, 12.6), 45), "top": ((3.4, -7.4, 25.6), (0.5, 0, 24.6), 40), "topback": ((-4, 6, 26), (0.5, 0, 24.4), 40),
        "dance": ((-9, -9.6, 1.35), (3, -4, 3.2), 35), "slide": ((13.5, -9.5, 2.2), (6.5, -1, 3.5), 28), "slide2": ((12.5, 5, 8.0), (4, 1, 7.0), 28), "north": ((0, -20, 60), (0, 300, 90), 24),
        "wave": ((-4, -255, 112), (0, -50, 9), 18), "south": ((0, 60, 60), (0, -300, 10), 24), "map": ((0, -60, 900), (0, -60.01, 0), 40), "moon": ((-20, -40, 24), (0, 0, 25.5), 50)}
    for p in P:
        q = V(p.pos)
        r = V((q.x, q.y, 0)).normalized()
        t = V((-r.y, r.x, 0))
        v[f"perch{p.n}"] = (tuple(q + r * 3.6 + t * 1.2 + V((0, 0, 0.9))), tuple(q + V((0, 0, 0.55))), 28)
    c = V(W.candy_cane())
    r = V((c.x, c.y, 0)).normalized()
    v["cane"] = (tuple(c + r * 3.4 + V((-r.y, r.x, 0)) * 1.6 + V((0, 0, 0.3))), tuple(c + V((0, 0, 0.1))), 28)
    for u in (0.1, 0.45, 0.6, 0.75, 0.9, 0.99):
        q, q2 = V(W.garland_point(u)), V(W.garland_point(min(1, u + 0.05)))
        d = (q2 - q).normalized()
        v[f"ride{int(u * 100):02d}"] = (tuple(q - d * 2.2 + V((0, 0, 1.6))), tuple(q + d * 3 + V((0, 0, 0.2))), 24)
    return v


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("views")
    ap.add_argument("--quality", default="mid")
    ap.add_argument("--samples", type=int, default=32)
    ap.add_argument("--noise", type=float, default=0.04)
    ap.add_argument("--scale", type=int, default=50)
    ap.add_argument("--assets", default="all")
    ap.add_argument("--set", action="append", default=[])
    ap.add_argument("--shot", default="SH010")
    ap.add_argument("--out", default="look")
    ap.add_argument("--cam", action="append", default=[], help="name=x,y,z,ax,ay,az,lens")
    ap.add_argument("--square", type=int, help="picture this many pixels wide and high")
    ap.add_argument("--bodies", action="store_true", help="a 1.3 m body on every perch")
    ap.add_argument("--preset", default="still", help="settings of core/render.py; final needs --samples 0 --noise 0 to keep its own")
    ap.add_argument("--nolight", action="store_true")
    ap.add_argument("--hidden", default="")
    ap.add_argument("--hit", action="store_true", help="the snowdrift after the landing")
    a = ap.parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    render.base(sc)
    render.setup(sc, a.preset, samples=a.samples or None, scale=a.scale)
    if a.noise:
        sc.cycles.adaptive_threshold = a.noise
    peak = [""]

    def stats(text, *_):                                                        # "... Mem:812.3M, Peak:1650.2M ..." of Cycles
        if "Mem" in str(text):
            peak[0] = str(text)
    bpy.app.handlers.render_stats.append(stats)
    im = sc.render.image_settings
    im.file_format, im.quality = "JPEG", 93
    t0 = time.time()
    ids = SETS.get(a.assets) or a.assets.split(",")
    S = shots.Shot(a.shot, shots.shot(a.shot).first, shots.shot(a.shot).last, "look", shots.shot(a.shot).act, ids)
    rep = {}
    objs = assets.load_all(S, sc, a.quality, rep)
    print("[film] " + ", ".join(f"{k}:{v['source']} {v['seconds']}s" for k, v in rep.items()))
    cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.clip_start, cam.data.clip_end = 0.05, 6000
    if not a.nolight:
        try:
            defaults.light(S, sc, objs)
            for o in list(sc.objects):                                          # the travelling key light of the defaults belongs to faces, not to a landscape
                if o.type == "LIGHT" and o.name.endswith("_key"):
                    bpy.data.objects.remove(o)
        except Exception as e:
            print("[film] default light failed:", e)
    for o in list(sc.objects):
        if a.hidden and any(h in o.name for h in a.hidden.split(",")):
            o.hide_render = True
    if a.bodies:
        import bmesh
        for i, (p, h) in enumerate([(q.pos, 1.3) for q in W.perches()] + [(W.nest(), 1.3)]):
            me = bpy.data.meshes.new("body")
            bm = bmesh.new()
            bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=0.4)
            for v in bm.verts:
                v.co.z = v.co.z + (h - 0.4 if v.co.z > 0 else 0.4)
            bm.to_mesh(me)
            bm.free()
            from core import meshkit
            me.materials.append(meshkit.simple_material("BODY", "#E8862E"))
            o = bpy.data.objects.new(f"body{i}", me)
            o.location = p
            sc.collection.objects.link(o)
    for s in a.set:
        k, v = s.split("=")
        n, p = k.rsplit(".", 1)
        o = bpy.data.objects[f"CTRL_{n}"]
        if o.animation_data:
            o.animation_data_clear()
        o[p] = float(v)
        o.update_tag()
    if a.hit:
        for o in sc.objects:
            if o.name.startswith("ENV_terrain_drift") and o.data.shape_keys:
                for k in o.data.shape_keys.key_blocks[1:]:
                    k.value = 1.0
    print(f"[film] ready after {time.time() - t0:.1f} s")
    out = ROOT / "renders" / "stills" / "06"
    out.mkdir(parents=True, exist_ok=True)
    VW = views()
    for c in a.cam:
        n, q = c.split("=")
        q = [float(x) for x in q.split(",")]
        VW[n] = (q[:3], q[3:6], q[6])
    if a.square:
        sc.render.resolution_x = sc.render.resolution_y = a.square
        sc.render.resolution_percentage = 100
    if any(n[:2] == "ff" for n in a.views.split(",")):                            # ff130 = frame 130 of the opening flight
        from lib import flight010
        mv = flight010.move()
    names = [n for n in a.views.split(",") if n] + [c.split("=")[0] for c in a.cam]
    for n in names:
        cam.data.dof.use_dof = "@" in n
        if "@" in n:                                                             # SH080@1540 = the film's own camera, from cams.json (cams06.py)
            import json
            from mathutils import Matrix
            sid, fr = n.split("@")
            D = json.loads((ROOT / "assets" / "06" / "cams.json").read_text())[sid]
            e = D[min(D, key=lambda k: abs(int(k) - int(fr)))]
            cam.matrix_world = Matrix([e["m"][k:k + 4] for k in (0, 4, 8, 12)])
            cam.data.lens, cam.data.dof.focus_distance, cam.data.dof.aperture_fstop = e["lens"], e["focus"], e["fstop"]
            p = None
        elif n[:2] == "ff":
            i = int(n[2:]) - 1
            p, at, lens = tuple(mv.pos[i]), tuple(mv.aim[i]), float(mv.lens[i])
            sc.frame_set(i + 1)
        else:
            p, at, lens = VW[n]
        if p is not None:
            cam.location = p
            cam.rotation_euler = (V(at) - V(p)).to_track_quat("-Z", "Y").to_euler()
            cam.data.lens = lens
        f = out / f"{a.out}_{n.replace('@', '_')}.jpg"
        sc.render.filepath = str(f)
        t = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[film] {n}: {time.time() - t:.1f} s -> {f}  {peak[0][:160]}")
    try:
        import subprocess
        print("[film] GPU memory in use:", subprocess.run(["nvidia-smi", "--query-compute-apps=pid,used_memory", "--format=csv,noheader"], capture_output=True, text=True).stdout.strip().replace("\n", " | "),
              "|", subprocess.run(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader"], capture_output=True, text=True).stdout.strip())
    except OSError:
        pass


main()
