"""09. Part of sketch.py: writes triangles, colours and depth of the figure as the shot's camera sees them. No rendering, no graphics card."""
import importlib.util, sys
from pathlib import Path
import bpy
import numpy as np
from core import assets, cues, shots
sid, frames, extra, q, hero, out = sys.argv[1], [int(f) for f in sys.argv[2].split(",")], *[v.strip("-") for v in (sys.argv[3:] + ["", "proxy", "", ""])[:4]]
out = out or sid
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
S0 = shots.shot(sid)
snow = "DRIFT" in extra.split(",")                                         # the snowdrift of SH110 in its real shape (06, lib/drift.py)
cane = next((n for n in extra.split(",") if n.startswith("CANE")), "")        # the shaft of the candy cane in SH080; CANE = as built, CANE12 = cut off 12 cm under the grip
newcam = "NEWCAM" in extra.split(",")                                       # another lens on trial: build/09_try/cam_SH080.py
extra = ",".join(n for n in extra.split(",") if n not in ("DRIFT", "NEWCAM") and not n.startswith("CANE"))
names = ["CHR_marmalade", "PRP_handlantern", "PRP_pole"] + [n for n in extra.split(",") if n]
S = shots.Shot(S0.id, S0.first, S0.last, S0.title, S0.act, [f"{n}:{q or 'proxy'}" for n in names], S0.set, [], S0.part)
S.folder = S0.folder
sc.render.fps = 24
sc.render.resolution_x, sc.render.resolution_y = 1920, 804
objs = assets.load_all(S, sc)
cues.begin(S.id)
if snow:
    from core import world as W
    from lib import drift
    c, g = np.array(W.snowdrift(), float), np.arange(-2.2, 2.21, 0.04)
    gx, gy = np.meshgrid(g, g)
    z = np.asarray(drift.height(gx, gy, 1.0), float)
    n = len(g)
    me = bpy.data.meshes.new("ENV_terrain_drift")
    me.from_pydata([(c[0] + a, c[1] + b, c[2] + h) for a, b, h in zip(gx.ravel(), gy.ravel(), z.ravel())], [], [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(n - 1) for j in range(n - 1)])
    mt = bpy.data.materials.new("MAT_snow"); mt.diffuse_color = (.75, .8, .9, 1); me.materials.append(mt)
    sc.collection.objects.link(bpy.data.objects.new("ENV_terrain_drift", me))
if cane:
    from core import world as W
    c, lo, hi = np.array(W.candy_cane(), float), -float(cane[4:] or 80) / 100, 0.42
    t = np.linspace(0, 2 * np.pi, 13)[:-1]
    ring = [(c[0] + .05 * np.cos(q), c[1] + .05 * np.sin(q)) for q in t]
    me = bpy.data.meshes.new("CANE")
    me.from_pydata([(x, y, c[2] + z) for z in (lo, hi) for x, y in ring], [], [(i, (i + 1) % 12, 12 + (i + 1) % 12, 12 + i) for i in range(12)] + [tuple(range(11, -1, -1)), tuple(range(12, 24))])
    mt = bpy.data.materials.new("MAT_cane"); mt.diffuse_color = (.95, .95, 1, 1); me.materials.append(mt)
    sc.collection.objects.link(bpy.data.objects.new("CANE", me))
for name in ("camera", "hero") + (("ensemble",) if extra else ()):          # others come with their own acting
    spec = importlib.util.spec_from_file_location(name, hero if hero and name == "hero" else f"build/09_try/cam_{sid}.py" if newcam and name == "camera" else Path("shots") / S.folder / f"{name}.py"); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); m.apply(S, sc, objs)
ME = [o for o in sc.objects if o.type == "MESH" and not o.hide_render and not o.name.startswith("SET") and "halo" not in o.name]      # the halo of the lantern (07) is glass-clear in the render, here it would be a ball in front of his face
print("[mats]", sorted({mt.name for o in ME for mt in o.data.materials if mt and "eye" in mt.name.lower() or mt and "corn" in mt.name.lower()}))
for f in frames:
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    cam = sc.camera.evaluated_get(dg)
    V = np.array(cam.matrix_world.inverted())
    P = np.array(sc.camera.calc_matrix_camera(dg, x=1920, y=804))
    T, C, D = [], [], []
    for o in ME:
        e = o.evaluated_get(dg)
        if e.hide_render or not len(e.data.polygons):
            continue
        d = e.data
        d.calc_loop_triangles()
        x = np.empty(len(d.vertices) * 3, "f"); d.vertices.foreach_get("co", x)
        t = np.empty(len(d.loop_triangles) * 3, "i"); d.loop_triangles.foreach_get("vertices", t)
        mi = np.empty(len(d.loop_triangles), "i"); d.loop_triangles.foreach_get("material_index", mi)
        M = V @ np.array(e.matrix_world)
        x = x.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        h = x @ P[:3, :3].T + P[:3, 3]
        w = x @ P[3, :3] + P[3, 3]
        q = np.stack([(h[:, 0] / w + 1) / 2, (1 - h[:, 1] / w) / 2], 1)
        t = t.reshape(-1, 3)
        ok = (w[t] > 0.02).all(1)
        n = np.cross(x[t[:, 1]] - x[t[:, 0]], x[t[:, 2]] - x[t[:, 0]])
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        side = np.sum(n * x[t].mean(1), 1) < 0
        ok &= side
        clear = np.array([bool(mt) and any(k in mt.name.lower() for k in ("cornea", "glass", "eye_clear", "wet")) for mt in (d.materials if len(d.materials) else [None])])
        ok &= ~clear[np.clip(mi, 0, len(clear) - 1)]                  # the clear cap of the eye would hide the iris
        sh = 0.45 + 0.55 * np.clip(n @ np.array((0.35, 0.55, 0.76)), 0, 1)
        col = np.array([tuple(mt.diffuse_color)[:3] if mt else (.6, .6, .6) for mt in (d.materials if len(d.materials) else [None])])
        T.append(q[t[ok]]); D.append(-x[t[ok]].mean(1)[:, 2]); C.append((col[np.clip(mi[ok], 0, len(col) - 1)] ** (1 / 2.2) * sh[ok, None] * 255).clip(0, 255).astype("u1"))
    np.savez(f"build/09_sketch/{out}_{f}.npz", t=np.concatenate(T).astype("f"), c=np.concatenate(C), d=np.concatenate(D).astype("f"))
print("[film] sketched", len(frames))
