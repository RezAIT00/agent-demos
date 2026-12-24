"""Which windows does the lens of a shot really see?   python tools/bl.py --label 05seen assets/05/tools/seenwindows.py -- SH060 1256,1262,1270,1280,1290
Writes build/tmp05/seen_<shot>.json: [frame, house object, index, rnd, x, y on the picture (-1..1), width in pixels at 1920 wide, facing, points of 6 seen, height in pixels]. The window part lies in x (width) and y (height), z points out. A ray from the lens decides, so what stands in front counts."""
import json
import sys
import time

import bpy
import numpy as np
from mathutils import Quaternion, Vector

from core import assets

shot, frames = sys.argv[1], [int(v) for v in sys.argv[2].split(",")]
blend = assets.ROOT / "build" / "shots" / f"{shot}.blend"
print("[film] list belongs to the build of", time.strftime("%H:%M:%S", time.localtime(blend.stat().st_mtime)))
bpy.ops.wm.open_mainfile(filepath=str(blend), load_ui=False)
for m in [m for m in bpy.data.materials if "window" in m.name.lower() and m.name.startswith("V05")]:
    print("[film] material", m.name, "|", m.get("film_key"), "|", m.library.filepath if m.library else "in the shot", "| users", m.users)
scene, out = bpy.context.scene, []
print("[film] objects:", [o.name for o in bpy.data.objects if "window" in o.name][:12])
for f in frames:
    scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    cam = scene.camera.evaluated_get(dg)
    M = cam.matrix_world.inverted()
    eye, k = cam.matrix_world.translation, cam.data.lens / cam.data.sensor_width * 2
    aspect = scene.render.resolution_x / scene.render.resolution_y
    n = 0
    for o in scene.objects:
        if o.type != "MESH" or not o.name.startswith("ENV_") or "_window_" not in o.name or "windowsill" in o.name or "rnd" not in o.data.attributes:
            continue
        size = [float(t[0] + '.' + t[1:]) if len(t) > 1 else float(t) for t in o.name.split('_window_')[1].split('_')[:2]]
        rnd, rq, sc = (o.data.attributes[a].data for a in ("rnd", "rot", "scl"))
        # what the renderer gets: rnd as it lies on the instances after the geometry nodes, matched by place and not by number (22 Dec, 23:35: 02 found a burning window that the list called dark)
        got = None
        try:
            geo = o.evaluated_get(dg).evaluated_geometry()                        # keep it: without a name it is gone before its points are read
            ip = geo.instances_pointcloud()
            P = np.empty(len(ip.points) * 16, "f"); ip.attributes["instance_transform"].data.foreach_get("value", P); P = P.reshape(-1, 4, 4); P = P[:, 3, :3] if np.abs(P[:, 3, :3]).max() > np.abs(P[:, :3, 3]).max() else P[:, :3, 3]
            R = np.empty(len(ip.points), "f"); ip.attributes["rnd"].data.foreach_get("value", R)
            got = (P, R)
        except Exception as e:
            print(f"[film] {o.name}: no instance values: {type(e).__name__} {e}")
        for i, v in enumerate(o.data.vertices):
            p = o.matrix_world @ v.co
            c = M @ p
            if c.z > -0.5:
                continue
            q = Quaternion(rq[i].value)
            w, h = sc[i].vector[0] * size[0], sc[i].vector[1] * size[1]
            x, y = c.x / -c.z * k, c.y / -c.z * k * aspect
            if abs(x) > 1.02 or abs(y) > 1.05:
                continue
            nrm = o.matrix_world.to_3x3() @ (q @ Vector((0, 0, 1)))
            face = nrm.dot((eye - p).normalized())
            if face < 0.05:
                continue
            seen = 0
            for du, dv in ((0, 0.0), (0.28, 0.25), (-0.28, 0.25), (0.28, -0.25), (-0.28, -0.25), (0, 0.33)):
                t = p + o.matrix_world.to_3x3() @ (q @ Vector((du * w, dv * h, 0.02)))
                d = t - eye
                hit, loc, *_ = scene.ray_cast(dg, eye, d.normalized(), distance=d.length + 1.0)
                seen += (not hit) or (loc - eye).length > d.length - 0.35
            if seen:
                val = float(rnd[i].value)
                if got is not None:
                    far = np.linalg.norm(got[0] - np.array(v.co), axis=1)
                    j = int(far.argmin())
                    if far[j] > 0.01:
                        print(f"[film] {o.name} #{i}: no instance at its place ({far[j]:.3f} m), the stored number is used")
                    elif abs(float(got[1][j]) - val) > 1e-5:
                        print(f"[film] {o.name} #{i}: point says {val:.4f}, instance {j} ({far[j]:.3f} m away) says {float(got[1][j]):.4f}")
                    val = float(got[1][j]) if far[j] <= 0.01 else val
                out.append([f, o.name, i, val, round(x, 3), round(y, 3), round(w / -c.z * k * 960, 1), round(face, 2), seen, round(h / -c.z * k * 960, 1)])
                n += 1
    print(f"[film] f{f}: {n} windows seen", flush=True)
(assets.ROOT / "build" / "tmp05" / f"seen_{shot}_{sys.argv[3]}.json" if len(sys.argv) > 3 else f"seen_{shot}.json").write_text(json.dumps(out))
