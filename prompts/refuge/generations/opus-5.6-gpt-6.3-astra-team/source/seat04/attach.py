"""gap between every sapling attachment point and the trunk centreline, all frames; and hose moss identical to the locked opening file"""
import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
R = r"{{FOLDER}}/seat04/"
def arr(me, n, k):
    a = me.attributes[n].data; v = np.empty(len(a) * k, np.float32); a.foreach_get("vector" if k == 3 else "value", v); return v.reshape(-1, 3) if k == 3 else v
def gaps(path, tag):
    bpy.ops.wm.open_mainfile(filepath=path); s = bpy.context.scene; res = {}
    for f in range(203, 341):
        s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); T = bpy.data.objects["BIRCH_hero"].evaluated_get(dg).data; S = bpy.data.objects["BIRCH_hero_sapling"].evaluated_get(dg).data
        co = np.empty(len(T.vertices) * 3, np.float32); T.vertices.foreach_get("co", co); co = co.reshape(-1, 3); m = (arr(T, "b1", 1) == 0) & (arr(T, "root", 1) == 0) & (arr(T, "peel", 1) == 0); ha = np.round(arr(T, "ha", 1), 5)
        L = np.array([co[m & (ha == h)].mean(0) for h in np.unique(ha[m])]); sc = np.empty(len(S.vertices) * 3, np.float32); S.vertices.foreach_get("co", sc); sc = sc.reshape(-1, 3)
        b = (np.linalg.norm(arr(S, "d1", 3), axis=1) < 1e-6) & (np.linalg.norm(arr(S, "lp", 3), axis=1) < 1e-3); P = sc[b]
        A, B = L[:-1], L[1:]; d = B - A; u = np.clip(((P[:, None] - A) * d).sum(2) / np.maximum((d * d).sum(1), 1e-12), 0, 1); res[f] = np.linalg.norm(P[:, None] - (A + d * u[..., None]), axis=2).min(1).max() * 1e3
    w = max(res, key=res.get); print("ATTACH", tag, "worst gap to trunk centre %.1f mm at f%d |" % (res[w], w), " ".join("f%d %.1f" % (f, res[f]) for f in (216, 258, 288, 293, 295, 297, 299, 301, 303, 317)))
def mosskey(path):
    bpy.ops.wm.open_mainfile(filepath=path); s = bpy.context.scene; o = {}
    for f in (40, 60, 86, 108, 109, 200, 600):
        s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get()
        for i in dg.object_instances:
            if i.is_instance and i.parent and i.parent.name.startswith("MOSS_"): o[(f, i.parent.name, i.persistent_id[0])] = np.array(i.matrix_world)
    return o
gaps(R + "locked/growth_opening.blend", "before"); gaps(R + "out/growth.blend", "after ")
a = mosskey(R + "locked/growth_opening.blend"); b = mosskey(R + "out/growth.blend"); print("MOSS same keys", a.keys() == b.keys(), len(a), "max matrix difference", max(float(np.abs(a[k] - b[k]).max()) for k in a if k in b))
