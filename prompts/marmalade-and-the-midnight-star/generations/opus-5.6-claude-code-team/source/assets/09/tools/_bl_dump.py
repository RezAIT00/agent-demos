"""09's own quick look at a performance: evaluates the meshes of the actor and what he holds and writes them to an .npz. No rendering, a build job."""
import argparse, importlib.util, sys, time, traceback
from pathlib import Path
import bpy, numpy as np
from core import anim, assets, cues, defaults, registry, render, shots, world

ap = argparse.ArgumentParser()
ap.add_argument("module"); ap.add_argument("out"); ap.add_argument("--shot", default="TST001"); ap.add_argument("--frames"); ap.add_argument("--assets", default="CHR_marmalade,PRP_handlantern,PRP_pole")
ap.add_argument("--first", type=int); ap.add_argument("--last", type=int); ap.add_argument("--camera", action="store_true"); ap.add_argument("--also", default="")
a = ap.parse_args(sys.argv[1:])
ROOT = Path.cwd()
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
S = shots.shot(a.shot)
names = a.assets.split(",")
S2 = shots.Shot(S.id, a.first or S.first, a.last or S.last, S.title, S.act, [f"{n}:mid" if ":" not in n else n for n in names], S.set, [], S.part, S.folder)
sc.render.fps = 24
sc.frame_start, sc.frame_end = S2.first, S2.last
objs = assets.load_all(S2, sc)
sc.frame_set(S2.first)
def load(p):
    spec = importlib.util.spec_from_file_location("m_" + p.stem, p); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
cues.begin(S2.id)
if a.camera:
    cp = ROOT / "shots" / S.folder / "camera.py"
    if a.shot == "SH150B": cp = ROOT / "shots" / "SH150B" / "camera.py"
    try:
        load(cp).apply(S2, sc, objs) if cp.exists() else defaults.camera(S2, sc, objs)
    except Exception:
        traceback.print_exc(); defaults.camera(S2, sc, objs)
t = time.time()
load(Path(a.module)).apply(S2, sc, objs)
print(f"[film] hero.apply {time.time() - t:.1f} s")
for extra in [x for x in a.also.split(",") if x]:
    try: load(Path(extra)).apply(S2, sc, objs)
    except Exception: traceback.print_exc()
fr = []
for part in a.frames.split(","):
    if "-" in part:
        r, _, st = part.partition(":"); x, y = r.split("-"); fr += list(range(int(x), int(y) + 1, int(st or 1)))
    else: fr.append(int(part))
meshes = [o for o in sc.objects if o.type == "MESH"]
D = dict(frames=np.array(fr))
rig = objs.get("CHR_marmalade") or next(o for o in sc.objects if o.type == "ARMATURE")
rigs = [o for o in sc.objects if o.type == "ARMATURE"]
cam, heads, roots, V, vis = [], [], [], {o.name: [] for o in meshes}, {o.name: [] for o in meshes}
F = {}
for f in fr:
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    if sc.camera:
        c = sc.camera.evaluated_get(dg); cam.append(np.array(c.matrix_world).ravel().tolist() + [c.data.lens])
    r = rig.evaluated_get(dg)
    heads.append(tuple(r.matrix_world @ r.pose.bones["head"].tail)); roots.append(tuple(r.matrix_world @ r.pose.bones["hips"].head))
    for o in meshes:
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        n = len(me.vertices); co = np.empty(n * 3, "f"); me.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3); mw = np.array(e.matrix_world)
        V[o.name].append((co @ mw[:3, :3].T + mw[:3, 3]).astype("f")); vis[o.name].append(not o.hide_render)
        if o.name not in F:
            me.calc_loop_triangles(); m = len(me.loop_triangles)
            tri = np.empty(m * 3, "i"); me.loop_triangles.foreach_get("vertices", tri); mi = np.empty(m, "i"); me.loop_triangles.foreach_get("material_index", mi)
            cols = []
            for s in (o.material_slots or []):
                cc = tuple(s.material.diffuse_color)[:3] if s.material else (.6, .6, .6)
                if s.material and s.material.node_tree:
                    for nd in s.material.node_tree.nodes:
                        if nd.bl_idname == "ShaderNodeBsdfPrincipled" and not nd.inputs["Base Color"].is_linked: cc = tuple(nd.inputs["Base Color"].default_value)[:3]
                cols.append(cc)
            F[o.name] = (tri.reshape(-1, 3), np.array(cols or [(.6, .6, .6)])[np.clip(mi, 0, max(0, len(cols) - 1))])
        e.to_mesh_clear()
for i, o in enumerate(meshes):
    D[f"v{i}"], D[f"t{i}"], D[f"c{i}"], D[f"s{i}"] = np.stack(V[o.name]), F[o.name][0], F[o.name][1], np.array(vis[o.name])
    D[f"n{i}"] = o.name
D["count"], D["cam"], D["heads"], D["roots"] = len(meshes), np.array(cam), np.array(heads), np.array(roots)
np.savez(a.out, **D)
print(f"[film] {len(meshes)} meshes, {len(fr)} frames -> {a.out}")
