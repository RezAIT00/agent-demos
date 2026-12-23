"""Takes the clock out of MAIN and FAR at the end of a build (agent 1's speed rule, 22 Dec), also where it sits in LINKED plants and crowds (a4still.py leaves those alone): one swaying bush in shared/ makes Cycles read again all of its thousands of instances in every frame.
  import a3_still; a3_still.finish("br", keep=("br_tr_", "br_sea"))
What a camera comes close to while NEAR is on is split off: those points move on in <cc>_NEAR (the original sources), a still twin of them stands in <cc>_FAR, the rest stays still in MAIN. Same instances at the same spots. Camera: flight/flight_scene.json, seen from the land itself (country path and fold)."""
import bpy, bmesh, json, os, re, sys
import numpy as np
from mathutils import Matrix, Quaternion
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CODES = ["us", "jp", "eg", "is", "br", "ke", "in", "au"]


def cams(cc):
    """camera positions in the land's own frame in every scene frame in which NEAR is on"""
    sys.path.insert(0, os.path.join(ROOT, "lib")); import wscommon as ws
    F = json.load(open(os.path.join(ROOT, "flight", "flight_scene.json"))); H = json.load(open(os.path.join(ROOT, "countries", cc, "handoff.json"), encoding="utf-8")); P = []; k = list(ws.CODES).index(cc)
    for a, b in H["near_frames"]:
        for f in range(int(a), int(b) + 1, 2):
            e = F[min(f, len(F)) - 1]; w = e["wedges"][k]; P.append((( Matrix.Translation(w[:3]) @ Quaternion(w[3:7]).to_matrix().to_4x4()).inverted() @ Matrix.Translation(e["cam"][:3])).translation[:])
    return np.array(P)


class Still:
    def __init__(s, frame):
        s.frame, s.t, s.c, s.o, s.k = frame, {}, {}, {}, {}
        s.box = bpy.data.collections.new("A3_STILL_SRC")          # not linked to the scene: only a source
    # -- does it read the time, itself or through what it instances?
    def clock(s, x):
        if x is None: return False
        q = (type(x).__name__, x.name_full)
        if q in s.k: return s.k[q]
        s.k[q] = False
        if isinstance(x, bpy.types.NodeTree): r = any(n.bl_idname == "GeometryNodeInputSceneTime" or (n.bl_idname == "GeometryNodeGroup" and s.clock(n.node_tree)) or (n.bl_idname in ("GeometryNodeCollectionInfo", "GeometryNodeObjectInfo") and s.clock(n.inputs[0].default_value)) for n in x.nodes)
        elif isinstance(x, bpy.types.Collection): r = any(s.clock(o) for o in x.objects) or any(s.clock(c) for c in x.children)
        else: r = any(m.type == "NODES" and m.node_group and (s.clock(m.node_group) or any(s.clock(v) for _, v in s.refs(m))) for m in x.modifiers) or (x.instance_type == "COLLECTION" and s.clock(x.instance_collection))
        s.k[q] = r; return r
    @staticmethod
    def socks(m): return [i for i in m.node_group.interface.items_tree if i.item_type == "SOCKET" and i.in_out == "INPUT" and i.socket_type != "NodeSocketGeometry"]
    def refs(s, m): return [(i.identifier, getattr(m.properties.inputs, i.identifier).value) for i in s.socks(m) if i.socket_type in ("NodeSocketCollection", "NodeSocketObject")]
    def any(s, x): return s.coll(x) if isinstance(x, bpy.types.Collection) else s.obj(x)
    # -- copies that stand still
    def tree(s, t):
        if not s.clock(t): return t
        if t.name_full in s.t: return s.t[t.name_full]
        c = t.copy(); c.name = t.name + "_STILL"; s.t[t.name_full] = c
        for n in list(c.nodes):
            if n.bl_idname == "GeometryNodeGroup": n.node_tree = s.tree(n.node_tree)
            elif n.bl_idname in ("GeometryNodeCollectionInfo", "GeometryNodeObjectInfo") and s.clock(n.inputs[0].default_value): n.inputs[0].default_value = s.any(n.inputs[0].default_value)
            elif n.bl_idname == "GeometryNodeInputSceneTime":
                for o, v in ((n.outputs["Seconds"], s.frame / 30.0), (n.outputs["Frame"], float(s.frame))):
                    to = [l.to_socket for l in o.links]
                    if to:
                        k = c.nodes.new("ShaderNodeValue"); k.outputs[0].default_value = v
                        for q in to: c.links.new(k.outputs[0], q)
                c.nodes.remove(n)
        return c
    def fix(s, o):
        """in place: every modifier of o without the clock, with the same inputs"""
        for m in o.modifiers:
            if m.type != "NODES" or not m.node_group or not (s.clock(m.node_group) or any(s.clock(v) for _, v in s.refs(m))): continue
            val = [(i.identifier, i.socket_type, getattr(m.properties.inputs, i.identifier)) for i in s.socks(m)]; val = [(k, t, x.value, getattr(x, "type", None), getattr(x, "attribute_name", None)) for k, t, x in val]; m.node_group = s.tree(m.node_group)
            for k, t, v, ty, at in val:
                x = getattr(m.properties.inputs, k)
                if ty is not None: x.type = ty
                if at: x.attribute_name = at
                x.value = s.any(v) if t in ("NodeSocketCollection", "NodeSocketObject") and s.clock(v) else v
        if o.instance_type == "COLLECTION" and s.clock(o.instance_collection): o.instance_collection = s.coll(o.instance_collection)
        return o
    def obj(s, o):
        if o is None or not s.clock(o): return o
        if o.name_full not in s.o: c = o.copy(); c.name = "ST_" + o.name; s.o[o.name_full] = c; s.fix(c)
        return s.o[o.name_full]
    def coll(s, c):
        if not s.clock(c): return c
        if c.name_full not in s.c:
            n = bpy.data.collections.new(c.name + "_STILL"); s.c[c.name_full] = n; n.instance_offset = c.instance_offset
            key = lambda nm: [int(p) if p.isdigit() else p for p in re.split(r"(\d+)", nm.lower())]; L = sorted([*c.children, *c.objects], key=lambda q: key(q.name))          # Collection Info numbers its children in this order
            for q in L:
                if isinstance(q, bpy.types.Collection): w = bpy.data.collections.new("tmp"); w.instance_offset = q.instance_offset; [w.objects.link(s.obj(u)) for u in q.objects]; [w.children.link(s.coll(u)) for u in q.children]; w.name = q.name + "_st"; n.children.link(w)
                else: w = s.obj(q); w = w.copy() if w is q or w.users_collection else w; w.name = q.name + "_st"; n.objects.link(w)
            got = [q.name for q in sorted([*n.children, *n.objects], key=lambda q: key(q.name))]; assert [re.sub(r"_st(\.\d+)?$", "", g) for g in got] == [q.name for q in L], (c.name, got)          # the names stay readable for census.py and the order stays the same
        return s.c[c.name_full]


def subset(o, keep, name):
    """copy of a scatter object with only some of its points"""
    c = o.copy(); c.data = o.data.copy(); c.name = name; b = bmesh.new(); b.from_mesh(c.data); b.verts.ensure_lookup_table(); bmesh.ops.delete(b, geom=[v for v, k in zip(b.verts, keep) if not k], context="VERTS"); b.to_mesh(c.data); b.free(); return c


def finish(cc, keep=(), lim=(("ppl", 95.), ("crd", 120.), ("", 85.)), frame=None, log=print, P=None):
    sc = bpy.context.scene; S = Still(sc.frame_current if frame is None else frame); P = cams(cc) if P is None else np.asarray(P, float); C = bpy.data.collections; MAIN, NEAR, FAR = (C[f"{cc}_{k}"] for k in ("MAIN", "NEAR", "FAR")); bpy.context.view_layer.update(); n = [0, 0, 0, 0]; keep = tuple(keep) or ("\n",)
    for far, o in [(False, o) for o in list(MAIN.all_objects)] + [(True, o) for o in list(FAR.all_objects)]:
        if o.library or o.name.startswith(keep) or not S.clock(o): continue
        M = np.array(o.matrix_world); pts = np.zeros((1, 3)); sca = o.type == "MESH" and len(o.data.vertices) and not len(o.data.polygons)
        if o.type == "MESH" and len(o.data.vertices): pts = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("co", pts); pts = pts.reshape(-1, 3)
        q = pts @ M[:3, :3].T + M[:3, 3]; d = np.concatenate([np.sqrt(((b[:, None] - P[None]) ** 2).sum(-1)).min(1) for b in np.array_split(q, len(q) // 4000 + 1)]); L = next(v for k, v in lim if k in o.name); nr = d < L
        grp = o.type == "MESH" and any(a.name in ("grp", "anc") for a in o.data.attributes) or not sca
        if grp: nr[:] = nr.any()          # one body, or one crowd module
        homes = list(o.users_collection)
        if not far and nr.any():
            for part, coll, st in ((nr, NEAR, False), (nr, FAR, True)):
                t = (o.copy() if nr.all() else subset(o, part, o.name)); t.name = o.name + ("_still" if st else "_live"); coll.objects.link(t); S.fix(t) if st else None
            n[1] += 1; n[2] += int(nr.sum())
            if nr.all(): [h.objects.unlink(o) for h in homes]; continue
            r = subset(o, ~nr, o.name + "_r"); [h.objects.link(r) for h in homes]; [h.objects.unlink(o) for h in homes]; o = r
        S.fix(o); n[0] += 1; n[3] += len(q)
    S.k.clear(); left = sorted(o.name for o in {*MAIN.all_objects, *FAR.all_objects} if S.clock(o)); log(f"a3_still: {n[0]} objects without the clock, {n[1]} split ({n[2]} points move on in NEAR); {len(S.o)} still sources; on the clock in MAIN/FAR: {left}"); return left


if __name__ == "__main__":          # test on a finished file: blender -b br.blend --python shared/a3_still.py -- br br_tr_ br_sea     (same instances before and after?)
    a = sys.argv[sys.argv.index("--") + 1:]; cc = a[0]; vl = bpy.context.view_layer
    def tab(off):
        def lay(l):
            l.exclude = l.name in off; [lay(c) for c in l.children]
        [lay(c) for c in vl.layer_collection.children]; dg = bpy.context.evaluated_depsgraph_get(); dg.update(); R = []
        for i in dg.object_instances:
            if i.is_instance and i.object.type == "MESH": R.append((round(i.matrix_world.translation.x, 1), round(i.matrix_world.translation.y, 1), round(i.matrix_world.translation.z, 1), len(i.object.data.vertices)))
        return R
    from collections import Counter
    lays = {"MAIN+FAR": (cc + "_NEAR", cc + "_CUT"), "MAIN+NEAR": (cc + "_FAR", cc + "_CUT")}; A = {k: Counter(tab(v)) for k, v in lays.items()}; tab(()); finish(cc, a[1:]); 
    for k, v in lays.items(): b = Counter(tab(v)); print("A3STILL", k, "instances", sum(A[k].values()), "->", sum(b.values()), "missing", sum((A[k] - b).values()), "new", sum((b - A[k]).values()), list((A[k] - b).items())[:4], list((b - A[k]).items())[:4])
