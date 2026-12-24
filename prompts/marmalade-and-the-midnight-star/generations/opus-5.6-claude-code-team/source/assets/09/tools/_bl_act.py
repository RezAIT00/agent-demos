"""Inside Blender. Loads only Marmalade (and what is asked for), applies a module, measures his feet and renders small Workbench tiles from cameras that follow him."""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")   # 01: numpy reserves 770 MB otherwise
import importlib.util
import json
import math
import sys
import time
import traceback
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

from core import anim, assets, cues, render, shots, world as W

J = json.loads(Path(sys.argv[1]).read_text("utf-8"))
ROOT = Path.cwd()
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
S0 = shots.shot(J["shot"])
S = shots.Shot(S0.id, J["first"] or S0.first, J["last"] or S0.last, S0.title, S0.act, [f"{n}:{J['quality']}" if ":" not in n else n for n in J["assets"]], S0.set, [], S0.part)
S.folder = S0.folder
sc.render.fps = 24
sc.frame_start, sc.frame_end = S.first, S.last
objs = assets.load_all(S, sc)
sc.frame_set(S.first)
cues.begin(S.id)


def load(p):
    p = ROOT / p
    spec = importlib.util.spec_from_file_location("m_" + p.stem + p.parent.name, p)
    m = importlib.util.module_from_spec(spec)
    sys.path.insert(0, str(p.parent))
    spec.loader.exec_module(m)
    return m


if J["camera"]:
    p = ROOT / "shots" / S.folder / "camera.py"
    from core import defaults
    try:
        (load(p).apply if p.exists() else defaults.camera)(S, sc, objs)
    except Exception:
        traceback.print_exc()
        defaults.camera(S, sc, objs)
shot_cam = sc.camera
t = time.time()
for m in J["modules"]:
    load(m).apply(S, sc, objs)
shot_cam = sc.camera
print(f"[film] modules applied in {time.time() - t:.1f} s")
rig = objs.get(J["who"]) or next(o for o in sc.objects if o.type == "ARMATURE")
info = json.loads(rig["film_layout"])
h = rig["film_height"]
F = J["frames"]

# ------------------------------------------------------------------ measuring: every frame of the range
if J["measure"]:
    a, b = J["measure"]
    P = {k: [] for k in ("ball.L", "ball.R", "heel.L", "heel.R", "knee.L", "knee.R", "hips", "head", "elbow.L", "elbow.R", "hand.L", "hand.R", "ik.L", "ik.R", "ankle.L", "ankle.R")}
    rest = {s: rig.data.bones[f"foot.{s}"].matrix_local.inverted() for s in "LR"}
    pts = {s: {k: Vector(info["sole"][f"foot.{s}"][k]) for k in ("ball", "heel")} for s in "LR"}
    for f in range(a, b + 1):
        sc.frame_set(f)
        ev = rig.evaluated_get(bpy.context.evaluated_depsgraph_get())
        M = ev.matrix_world
        for s in "LR":
            fm = M @ ev.pose.bones[f"foot.{s}"].matrix @ rest[s]
            for k in ("ball", "heel"):
                P[f"{k}.{s}"].append(tuple(fm @ pts[s][k]))
            P[f"knee.{s}"].append(tuple(M @ ev.pose.bones[f"shin.{s}"].head))
            P[f"ankle.{s}"].append(tuple(M @ ev.pose.bones[f"foot.{s}"].head))
            P[f"elbow.{s}"].append(tuple(M @ ev.pose.bones[f"forearm.{s}"].head))
            P[f"hand.{s}"].append(tuple(M @ ev.pose.bones[f"hand.{s}"].head))
            c = ev.pose.bones[f"ik_foot.{s}"]
            P[f"ik.{s}"].append(tuple(M @ c.matrix @ rig.data.bones[f"ik_foot.{s}"].matrix_local.inverted() @ rig.data.bones[f"ik_foot.{s}"].head_local))
        P["hips"].append(tuple(M @ ev.pose.bones["hips"].head))
        P["head"].append(tuple(M @ ev.pose.bones["head"].tail))
    np.savez(J["npz"], first=a, contacts=json.dumps(rig.get("film_contacts", "[]") if isinstance(rig.get("film_contacts", "[]"), str) else "[]"), **{k: np.array(v) for k, v in P.items()})

# ------------------------------------------------------------------ pictures
if F:
    def flat(name, col):
        m = bpy.data.materials.new(name)
        m.diffuse_color = (*col, 1)
        return m
    if not J["bare"]:
        # a patch of ground with half-metre squares under his way
        sc.frame_set(F[0])
        way = []
        for f in F:
            sc.frame_set(f)
            way.append(tuple(rig.evaluated_get(bpy.context.evaluated_depsgraph_get()).matrix_world.translation))
        way = np.array(way)
        V, Fa, mi = [], [], []
        cells = set()
        for x, y, z in way:
            for i in range(-6, 7):
                for j in range(-6, 7):
                    cells.add((math.floor(x * 2) + i, math.floor(y * 2) + j))
        for i, j in sorted(cells)[:40000]:
            n = len(V)
            V += [(p * 0.5, q * 0.5, float(W.ground_z(p * 0.5, q * 0.5)) if S.set == "valley" else W.SILL_FLOOR_Z) for p, q in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]
            Fa.append((n, n + 1, n + 2, n + 3))
            mi.append((i + j) % 2)
        me = bpy.data.meshes.new("ACT_ground")
        me.from_pydata(V, [], Fa)
        me.materials.append(flat("ACT_a", (0.42, 0.48, 0.62)))
        me.materials.append(flat("ACT_b", (0.36, 0.42, 0.56)))
        me.polygons.foreach_set("material_index", mi)
        g = bpy.data.objects.new("ACT_ground", me)
        sc.collection.objects.link(g)
        for spec in J["marks"]:                                    # little helpers: spheres and rods
            kind, *v = spec
            if kind == "tree":
                import bmesh
                bm = bmesh.new()
                for p in W.perches():
                    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.05, matrix=Matrix.Translation(p.pos))
                    q = Vector(p.pos)
                    r = q.normalized() * 0
                    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.LocRotScale(q - Vector((q.x, q.y, 0)).normalized() * 0.15 - Vector((0, 0, 0.05)), Vector((q.x, q.y, 0)).to_track_quat("Y", "Z"), Vector((0.5, 0.9, 0.08))))
                d = W._tree_data()
                if d.get("recover"):
                    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.LocRotScale(Vector(d["recover"]) - Vector((0, 0, 0.05)), None, Vector((0.5, 0.7, 0.08))))
                c = d["cane"]
                x, y = c["grip"][:2]
                bmesh.ops.create_cone(bm, radius1=0.05, radius2=0.05, depth=c["top"][2] - c["bottom"][2], segments=12, cap_ends=True, matrix=Matrix.Translation((x, y, (c["top"][2] + c["bottom"][2]) / 2)))
                bmesh.ops.create_cone(bm, radius1=0.25, radius2=0.10, depth=24.0, segments=12, cap_ends=True, matrix=Matrix.Translation((0, 0, 12)))
                bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.8, matrix=Matrix.Translation(W.STAR))
                n = W.nest()
                bmesh.ops.create_cone(bm, radius1=0.45, radius2=0.45, depth=0.06, segments=20, cap_ends=True, matrix=Matrix.Translation((n[0], n[1], n[2] - 0.03)))
                me = bpy.data.meshes.new("ACT_tree")
                bm.to_mesh(me)
                me.materials.append(flat("ACT_t", (0.12, 0.30, 0.24)))
                sc.collection.objects.link(bpy.data.objects.new("ACT_tree", me))
            elif kind == "garland":
                cu = bpy.data.curves.new("ACT_garland", "CURVE")
                cu.dimensions, cu.bevel_depth = "3D", 0.10
                s = cu.splines.new("POLY")
                s.points.add(600)
                for i in range(601):
                    p = W.garland_point(i / 600)
                    s.points[i].co = (p[0], p[1], p[2] - 0.11, 1)
                cu.materials.append(flat("ACT_g", (0.75, 0.15, 0.18)))
                sc.collection.objects.link(bpy.data.objects.new("ACT_garland", cu))
            elif kind == "ball":
                me = bpy.data.meshes.new("ACT_ball")
                import bmesh
                bm = bmesh.new()
                bmesh.ops.create_icosphere(bm, subdivisions=3, radius=v[3])
                bm.to_mesh(me)
                me.materials.append(flat("ACT_m", (0.8, 0.7, 0.3)))
                o = bpy.data.objects.new("ACT_ball", me)
                o.location = v[:3]
                sc.collection.objects.link(o)
    if J["sil"]:
        k = flat("ACT_black", (0.01, 0.01, 0.015))
        for o in sc.objects:
            if o.type in ("MESH", "CURVE", "CURVES") and not o.name.startswith("ACT_") and hasattr(o.data, "materials"):
                for i in range(len(o.data.materials)):
                    o.data.materials[i] = k
    render.solid(sc, 100)
    for m in bpy.data.materials:
        if "cornea" in m.name.lower() and not J["sil"]:
            m.diffuse_color = (1, 1, 1, 0.06)
    s = sc.display.shading
    s.background_color = (0.80, 0.82, 0.86) if J["sil"] else (0.10, 0.13, 0.24)
    s.show_shadows = not J["sil"]
    if J["sil"]:
        s.light = "FLAT"
        s.show_cavity = False
    sc.render.resolution_x, sc.render.resolution_y = J["w"], J["h"]
    cam = bpy.data.objects.new("ACT_cam", bpy.data.cameras.new("ACT_cam"))
    sc.collection.objects.link(cam)
    cam.data.lens, cam.data.clip_start, cam.data.clip_end = 60, 0.02, 500
    ANG = {"front": 0, "34": 40, "side": 90, "back": 180, "34r": -40, "sider": -90, "34back": 140, "34backr": -140, "top": 0, "face": 12, "face34": 40, "facecam": 0}
    base = J["yaw"]
    # centre of his body, smoothed over the frames we show
    C = []
    for f in F:
        sc.frame_set(f)
        ev = rig.evaluated_get(bpy.context.evaluated_depsgraph_get())
        hp_, hd = ev.matrix_world @ ev.pose.bones["hips"].head, ev.matrix_world @ ev.pose.bones["head"].matrix @ Vector((0, 0.45 * ev.pose.bones["head"].length, 0))
        C.append((tuple(hp_), tuple(hd), math.degrees(ev.matrix_world.to_euler().z)))
    out = Path(J["dir"])
    out.mkdir(parents=True, exist_ok=True)
    for v in J["views"]:
        for f, (hp_, hd, y0) in zip(F, C):
            sc.frame_set(f)
            if v == "cam":
                sc.camera = shot_cam
                sc.render.resolution_x, sc.render.resolution_y = J["w"], int(J["w"] * 804 / 1920)
            else:
                sc.render.resolution_x, sc.render.resolution_y = J["w"], J["h"]
                sc.camera = cam
                size = J["size"] if not v.startswith("face") else 0.80 * h / 1.2
                at = Vector(hd) if v.startswith("face") else Vector(J["at"]) if J["at"] else Vector((hp_[0], hp_[1], hp_[2])) * 0.45 + Vector(hd) * 0.55
                if J["ground"] and not v.startswith("face"):
                    at.z = float(W.ground_z(at.x, at.y)) + size * 0.42
                yaw = math.radians((y0 if J["turn"] else base) + ANG[v])
                d = size * cam.data.lens / 36.0 * (1.0 if J["w"] >= J["h"] else J["h"] / J["w"]) * min(1.0, J["w"] / J["h"])
                d = size * cam.data.lens / 36.0 * (J["w"] / J["h"] if J["w"] > J["h"] else 1.0)
                e = Vector((math.sin(yaw), -math.cos(yaw), J["up"])).normalized() * d
                if v == "top":
                    e = Vector((0, -0.01, d))
                if v == "facecam" and shot_cam is not None:           # a close-up from exactly where the film's camera stands
                    e = (shot_cam.evaluated_get(bpy.context.evaluated_depsgraph_get()).matrix_world.translation - at).normalized() * d
                cam.location = at + e
                cam.rotation_euler = (-e).to_track_quat("-Z", "Y").to_euler()
            sc.render.filepath = str(out / f"{v}_{f:04d}.jpg")
            bpy.ops.render.render(write_still=True)
    print(f"[film] {len(F) * len(J['views'])} tiles")
