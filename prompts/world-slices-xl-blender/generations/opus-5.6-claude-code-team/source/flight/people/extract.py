"""FBX -> npz (geometry, weights, rest matrices, clip matrices), all in metres, facing +Y, feet at z=0."""
import bpy, sys, os, numpy as np
from mathutils import Matrix
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "downloads", "rocketbox")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "npz"); os.makedirs(OUT, exist_ok=True)
FLIP = Matrix.Rotation(np.pi, 4, "Z")
what, part, parts = sys.argv[sys.argv.index("--") + 1:][0], *map(int, sys.argv[-2:])

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def avatar(a):
    clear()
    bpy.ops.import_scene.fbx(filepath=os.path.join(D, a, a + ".fbx"))
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    me = max(meshes, key=lambda o: len(o.data.polygons))
    names = [b.name for b in arm.data.bones]
    W = FLIP @ arm.matrix_world
    rest = np.array([np.array(W @ b.matrix_local) for b in arm.data.bones])
    rest[:, :3, :3] /= np.linalg.norm(rest[:, :3, :3], axis=1, keepdims=True)
    par = np.array([names.index(b.parent.name) if b.parent else -1 for b in arm.data.bones])
    m = me.data; n = len(m.vertices)
    co = np.empty(n * 3); m.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    M = np.array(FLIP @ me.matrix_world); co = co @ M[:3, :3].T + M[:3, 3]
    m.calc_loop_triangles(); t = len(m.loop_triangles)
    tl = np.empty(t * 3, int); m.loop_triangles.foreach_get("loops", tl)
    lv = np.empty(len(m.loops), int); m.loops.foreach_get("vertex_index", lv)
    uv = np.empty(len(m.loops) * 2); m.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
    tm = np.empty(t, int); m.loop_triangles.foreach_get("material_index", tm)
    w = np.zeros((n, len(names)))
    gi = [names.index(g.name) if g.name in names else -1 for g in me.vertex_groups]
    for v in m.vertices:
        for g in v.groups:
            if gi[g.group] >= 0: w[v.index, gi[g.group]] = g.weight
    s = w.sum(1); print(a, "tris", t, "unweighted", (s < .5).sum(), "h", co[:, 2].min().round(3), co[:, 2].max().round(3), [x.name for x in m.materials], len(meshes), flush=True)
    w /= np.maximum(s, 1e-9)[:, None]
    np.savez_compressed(os.path.join(OUT, a), co=co, tri=lv[tl].reshape(-1, 3), uv=uv[tl].reshape(-1, 3, 2), mat=tm, w=w.astype(np.float32), rest=rest, par=par, names=names, mats=[x.name for x in m.materials])

def clip(c):
    clear()
    bpy.ops.import_scene.fbx(filepath=os.path.join(D, "anims", c + ".fbx"))
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    f0, f1 = map(int, arm.animation_data.action.frame_range)
    f1 = min(f1, f0 + 420)
    names = [b.name for b in arm.data.bones]
    P = np.empty((f1 - f0 + 1, len(names), 4, 4))
    for i, f in enumerate(range(f0, f1 + 1)):
        bpy.context.scene.frame_set(f)
        W = FLIP @ arm.matrix_world
        for j, pb in enumerate(arm.pose.bones): P[i, j] = np.array(W @ pb.matrix)
    P[..., :3, :3] /= np.linalg.norm(P[..., :3, :3], axis=-2, keepdims=True)
    print(c, len(P), "travel", (P[-1, 0, :3, 3] - P[0, 0, :3, 3]).round(3), flush=True)
    np.savez_compressed(os.path.join(OUT, "clip_" + c), P=P, names=names)

L = sorted(d for d in os.listdir(D) if os.path.exists(os.path.join(D, d, d + ".fbx"))) if what == "av" else sorted(f[:-4] for f in os.listdir(os.path.join(D, "anims")))
for x in L[part::parts]: (avatar if what == "av" else clip)(x)
