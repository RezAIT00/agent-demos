"""light pose dump (no render): projected, shaded triangles per frame -> npz. blender -b x.blend --python dump.py -- out.npz f1,f2,.. [cam]"""
import sys, json; sys.path.insert(0, r"{{FOLDER}}/common")
import bpy, numpy as np, refuge_common as rc
from mathutils import Matrix, Vector
a = sys.argv[sys.argv.index("--") + 1:]; out = a[0]; fr = [float(x) for x in a[1].split(",")]
zx, zy, zs = [float(v) for v in a[2].split(",")] if len(a) > 2 else (.5, .5, 1)
EX = a[3] if len(a) > 3 else ""
s = bpy.context.scene; CJ = {k["f"]: k for k in json.load(open(rc.ROOT + "/seat01/out/camera.json"))["frames"]}; rc.standins(parts=("hoses",)); D = {}
lm = bpy.data.meshes.new("lampmark"); import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.012); bm.to_mesh(lm); lo = bpy.data.objects.new("lampmark", lm); lo.location = rc.AMBER_POS; s.collection.objects.link(lo); lm.materials.append(rc.placeholder_material("X_lamp", (1, .55, .05)))
hos = [lo] + [o for o in bpy.data.collections["EXT_standins"].objects]; L = np.array(Vector((0.45, -0.55, 0.75)).normalized())
def col(m):
    if m is None: return (.5, .5, .5)
    c = tuple(m.diffuse_color[:3])
    if abs(c[0] - .8) < .01 and m.use_nodes:
        b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if b: c = tuple(b.inputs["Base Color"].default_value[:3])
    return c
SH = lambda no: 0.35 + 0.65 * np.abs(no @ L)
def film_light(no):      # seat 5's KEY_chest and FILL_chest, no cast shadows
    k, f = no @ np.array((0.80, -0.07, 0.60)), no @ np.array((-0.54, -0.80, 0.27)); return 0.05 + 0.95 * k.clip(0) + 0.16 * f.clip(0)
exec(EX)
for i, f in enumerate(fr):
    s.frame_set(int(f), subframe=f - int(f)); dg = bpy.context.evaluated_depsgraph_get(); k = CJ[int(f)]; V = np.array(Matrix(k["matrix"]).inverted()); w = k["lens"] / 36; P = []; C = []; Z = []
    for o in [o for o in bpy.data.collections["BIRDS"].all_objects if o.type == "MESH"] + hos:
        if o.hide_viewport or o.hide_render: continue
        e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); n = len(me.vertices); co = np.empty(3 * n, np.float32); me.vertices.foreach_get("co", co); M = np.array(e.matrix_world)
        co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; t = np.empty(3 * len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get("vertices", t); t = t.reshape(-1, 3); mi = np.empty(len(t), np.int32); me.loop_triangles.foreach_get("material_index", mi)
        ca = me.color_attributes.get("pigment"); vc = None
        if ca and len(ca.data) == n: vc = np.empty(4 * n, np.float32); ca.data.foreach_get("color", vc); vc = vc.reshape(-1, 4)[:, :3]
        cs = np.array([col(m) for m in me.materials] or [(.5, .5, .5)]); q = co @ V[:3, :3].T + V[:3, 3]; tri = co[t]; no = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); no /= np.linalg.norm(no, axis=1, keepdims=True) + 1e-12
        z = q[t][:, :, 2]; ok = (z < -0.01).all(1); uv = np.stack([.5 + q[:, 0] / np.minimum(-q[:, 2], 99).clip(.01) * w, .5 - q[:, 1] / np.minimum(-q[:, 2], 99).clip(.01) * w * 16 / 9], 1)
        uv = (uv - np.array([zx, zy])) * zs + .5
        base = vc[t].mean(1) if vc is not None else cs[np.minimum(mi, len(cs) - 1)]; sh = SH(no); c = np.clip(base * sh[:, None], 0, 1) ** (1 / 2.2)
        e.to_mesh_clear(); u = uv[t]; ok &= (u.max(1) > 0).all(1) & (u.min(1) < 1).all(1); P.append(u[ok]); C.append(c[ok]); Z.append(z.mean(1)[ok])
    Z = np.concatenate(Z); od = np.argsort(Z); D["p%d" % i] = np.concatenate(P)[od].astype(np.float32); D["c%d" % i] = (np.concatenate(C)[od] * 255).astype(np.uint8)
np.savez(out, fr=np.array(fr), **D); print("DUMP", len(fr))
