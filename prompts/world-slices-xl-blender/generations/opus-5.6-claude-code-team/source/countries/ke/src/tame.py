"""last step of both builds, for speed and for the fold.
tame():    in MAIN and FAR only what visibly moves from 200 m away may depend on the time, because Cycles reads everything such a node tree scatters again in every frame.
           Animated crowds, herds, grass, the sea: the moving one goes to NEAR, a frozen twin (same mesh data) to FAR. Groups of people deep in the cut face are frozen for good.
real_prims(): meshes made inside node trees (a new mesh in every frame) become real objects
keep_in(): nothing may stick out past the cut faces (> .3 m), or it ends up in the neighbour when the lands close"""
import bpy, re, math, numpy as np
H = math.radians(22.5)
def _time(t, seen=None):
    seen = set() if seen is None else seen
    if t is None or t.as_pointer() in seen: return False
    seen.add(t.as_pointer()); return any(n.bl_idname == "GeometryNodeInputSceneTime" or (getattr(n, "node_tree", None) and _time(n.node_tree, seen)) for n in t.nodes)
def _timed(o): return any(m.type == "NODES" and _time(m.node_group) for m in o.modifiers)
def _srcs(t, out=None):
    """collections a node tree scatters"""
    out = [] if out is None else out
    for n in t.nodes if t else ():
        if n.bl_idname == "GeometryNodeCollectionInfo" and n.inputs["Collection"].default_value: out.append(n)
        if getattr(n, "node_tree", None): _srcs(n.node_tree, out)
    return out
def _ctimed(c, seen=None):
    seen = set() if seen is None else seen
    if c is None or c.as_pointer() in seen: return False
    seen.add(c.as_pointer()); return any(_timed(o) or (o.instance_type == "COLLECTION" and _ctimed(o.instance_collection, seen)) for o in c.all_objects)
class Ice:
    """frozen copies, each made once"""
    def __init__(s, frame): s.f, s.g, s.c = float(frame), {}, {}
    def group(s, t):
        k = t.as_pointer()
        if k in s.g: return s.g[k]
        q = t.copy(); q.name = t.name.split(".")[0] + "_still"; s.g[k] = q
        for n in list(q.nodes):
            if n.bl_idname == "GeometryNodeInputSceneTime":
                for nm, v in (("Frame", s.f), ("Seconds", s.f/30.)):
                    so = n.outputs[nm]
                    if so.is_linked:
                        w = q.nodes.new("ShaderNodeValue"); w.outputs[0].default_value = v
                        for to in [l.to_socket for l in so.links]: q.links.new(w.outputs[0], to)
                q.nodes.remove(n)
            elif getattr(n, "node_tree", None) and _time(n.node_tree): n.node_tree = s.group(n.node_tree)
            elif n.bl_idname == "GeometryNodeCollectionInfo" and _ctimed(n.inputs["Collection"].default_value): n.inputs["Collection"].default_value = s.coll(n.inputs["Collection"].default_value)
        return q
    def obj(s, o):
        """freezes the modifiers of an own object"""
        for m in o.modifiers:
            if m.type == "NODES" and m.node_group and (_time(m.node_group) or any(_ctimed(n.inputs["Collection"].default_value) for n in _srcs(m.node_group))):
                I = [it for it in m.node_group.interface.items_tree if getattr(it, "in_out", "") == "INPUT" and it.socket_type != "NodeSocketGeometry"]; v = {}
                for it in I:
                    try: v[it.identifier] = getattr(m.properties.inputs, it.identifier).value
                    except Exception: pass
                m.node_group = s.group(m.node_group)
                for k, w in v.items():
                    if isinstance(w, bpy.types.Collection) and _ctimed(w): w = s.coll(w)
                    try: getattr(m.properties.inputs, k).value = w
                    except Exception as e: print("ICE input lost", o.name, k, e)
        if o.instance_type == "COLLECTION" and _ctimed(o.instance_collection): o.instance_collection = s.coll(o.instance_collection)
        return o
    def coll(s, c):
        k = c.as_pointer()
        if k in s.c: return s.c[k]
        q = bpy.data.collections.new(c.name + "_still"); q.use_fake_user = True; q.instance_offset = c.instance_offset; s.c[k] = q; m = {}
        for o in sorted(c.all_objects, key=lambda o: o.name): w = o.copy(); w.animation_data_clear() if w.animation_data else None; m[o] = w; q.objects.link(w)
        for o, w in m.items():
            if o.parent in m: w.parent = m[o.parent]; w.matrix_parent_inverse = o.matrix_parent_inverse
            s.obj(w)
        return q
def tame(cc, frame, keep, deep=r"_deep_"):
    """keep = pattern of what really moves when seen from afar"""
    P = {p: bpy.data.collections[f"{cc}_{p}"] for p in ("MAIN", "NEAR", "FAR")}; ice = Ice(frame); kp = re.compile(keep); dp = re.compile(deep); n = dict(split=[], frozen=[], kept=[])
    for part in ("FAR", "MAIN"):
        for o in list(P[part].all_objects):
            t = _timed(o) or any(m.type == "NODES" and any(_ctimed(q.inputs["Collection"].default_value) for q in _srcs(m.node_group)) for m in o.modifiers) or (o.instance_type == "COLLECTION" and _ctimed(o.instance_collection))
            if not t: continue
            if kp.search(o.name): n["kept"].append(o.name); continue
            if part == "FAR" or dp.search(o.name): ice.obj(o); n["frozen"].append(o.name); continue
            w = o.copy(); w.name = o.name + "_still"; P["FAR"].objects.link(w); ice.obj(w)
            for c in list(o.users_collection): c.objects.unlink(o)
            P["NEAR"].objects.link(o); n["split"].append(o.name)
    print("TAME", cc, "still at frame", frame, {k: len(v) for k, v in n.items()}, "groups", len(ice.g), "collections", len(ice.c)); print("  moving in MAIN/FAR:", sorted({re.sub(r"\d+", "#", v) for v in n["kept"]})); print("  moving only in NEAR:", sorted({re.sub(r"\d+", "#", v) for v in n["split"]}), flush=True); return ice
def real_prims(cc):
    import bmesh; hid = bpy.data.collections.new(f"{cc}_src_prims"); hid.use_fake_user = True; k = 0
    for t in [t for t in bpy.data.node_groups if not t.library and t.bl_idname == "GeometryNodeTree"]:
        for n in [n for n in t.nodes if n.bl_idname == "GeometryNodeMeshIcoSphere"]:
            to = [l.to_socket for l in n.outputs[0].links]
            if any(q.node.bl_idname != "GeometryNodeInstanceOnPoints" for q in to): print("PRIM left", t.name, [q.node.bl_idname for q in to]); continue
            sm = [q for q in t.nodes if q.bl_idname == "GeometryNodeSetMaterial"]; ma = sm[0].inputs["Material"].default_value if len(sm) == 1 else None; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=n.inputs["Subdivisions"].default_value, radius=n.inputs["Radius"].default_value); me = bpy.data.meshes.new(f"{cc}_prim{k}"); bm.to_mesh(me); bm.free(); me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool)); ob = bpy.data.objects.new(me.name, me); hid.objects.link(ob); k += 1
            oi = t.nodes.new("GeometryNodeObjectInfo"); oi.transform_space = "ORIGINAL"; oi.inputs["Object"].default_value = ob; oi.inputs["As Instance"].default_value = True
            for q in to: t.links.new(oi.outputs["Geometry"], q)
            t.nodes.remove(n)
            if ma:
                me.materials.append(ma); s = sm[0]; src = s.inputs["Geometry"].links[0].from_socket          # the material sits on the object now: setting it in the tree would make a new mesh again
                for q in [l.to_socket for l in s.outputs[0].links]: t.links.new(src, q)
                t.nodes.remove(s)
            print("PRIM", t.name, "->", ob.name, len(me.polygons), ma and ma.name)
_D = np.array([(math.cos(a)*c, math.sin(a)*c, math.sqrt(1-c*c)*s) for c, s in ((1., 0), (.93, 1), (.93, -1)) for a in np.linspace(0, 2*math.pi, 40, endpoint=False)])
def _hull(co): return co[np.unique(np.argmax(co @ _D.T, axis=0))]
_C = {}
def _verts(o):
    k = o.data.as_pointer()
    if k not in _C: v = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get("co", v); _C[k] = _hull(v.reshape(-1, 3).astype(float)) if len(v) else np.zeros((0, 3))
    return _C[k]
def _own(o, reset, depth=0):
    """outermost points of one child of a source collection"""
    M = np.eye(4) if reset else np.array(o.matrix_world if o.parent else o.matrix_basis); out = []
    if o.type == "MESH": out.append(_verts(o))
    if o.instance_type == "COLLECTION" and o.instance_collection and depth < 5:
        for q in o.instance_collection.all_objects: p = _own(q, False, depth+1); out.append(p - np.array(o.instance_collection.instance_offset)) if len(p) else None
    out = [p for p in out if len(p)]; p = np.concatenate(out) if out else np.zeros((0, 3)); return _hull(p @ M[:3, :3].T + M[:3, 3]) if len(p) else p
def _rot(e):
    cx, cy, cz = np.cos(e).T; sx, sy, sz = np.sin(e).T; return np.stack([np.stack([cy*cz, sx*sy*cz - cx*sz, cx*sy*cz + sx*sz], -1), np.stack([cy*sz, sx*sy*sz + cx*cz, cx*sy*sz - sx*cz], -1), np.stack([-sy, sx*cy, cx*cy], -1)], 1)
def _past(w): return np.abs(w[..., 0])*math.cos(H) - w[..., 1]*math.sin(H)          # metres outside the nearer cut face
def keep_in(cc, height, lim=.3, most=9., skip=r"$^"):
    """moves scattered things and small single objects inwards until they end lim behind... at most lim past their cut face"""
    done, rep, sk = set(), {}, re.compile(skip); hz = lambda x, y: np.asarray(height(np.atleast_1d(x), np.atleast_1d(y)), float)
    def shift(p, ex):
        """p (n,3): new places, moved along the normal of the cut face, following the ground"""
        q = p.copy(); d = np.maximum(ex - lim + .05, 0); q[:, 0] -= np.sign(p[:, 0])*d*math.cos(H); q[:, 1] += d*math.sin(H); h0, h1 = hz(p[:, 0], p[:, 1]), hz(q[:, 0], q[:, 1]); q[:, 2] += np.where(np.abs(p[:, 2] - h0) < 3, h1 - h0, 0); return q
    for part in ("MAIN", "FAR", "NEAR", "CUT"):
        for o in list(bpy.data.collections[f"{cc}_{part}"].all_objects):
            if sk.search(o.name): continue
            m = o.modifiers.get("scatter")
            if m and o.type == "MESH" and "i_scl" in o.data.attributes and o.data.as_pointer() not in done and not o.parent and np.allclose(np.array(o.matrix_basis), np.eye(4)):
                done.add(o.data.as_pointer()); me = o.data; n = len(me.vertices); src = _srcs(m.node_group)
                if not n or not src: continue
                g = lambda k, t: (lambda a: (me.attributes[k].data.foreach_get(t, a), a)[1])(np.empty(n*3 if t == "vector" else n, np.float32 if t == "vector" else np.int32)); p = np.empty(n*3, np.float32); me.vertices.foreach_get("co", p); p = p.reshape(-1, 3).astype(float); e, s, ix = g("i_rot", "vector").reshape(-1, 3).astype(float), g("i_scl", "vector").reshape(-1, 3).astype(float), g("i_idx", "value"); c = src[0].inputs["Collection"].default_value; ch = sorted(c.objects, key=lambda q: q.name); K = [_own(q, True) for q in ch]; rad = np.array([np.linalg.norm(q, axis=1).max() if len(q) else 0. for q in K])
                if not len(ch): continue
                ix = np.mod(ix, len(ch)); near = np.where(_past(p) + rad[ix]*np.abs(s).max(1) > lim)[0]; ex = np.zeros(n)
                for i in near:
                    if len(K[ix[i]]): ex[i] = _past((K[ix[i]]*s[i]) @ _rot(e[i:i+1])[0].T + p[i]).max()
                # over the rim: the same towards the core (falling water and things below the ground are meant to be there)
                rr = np.hypot(p[:, 0], p[:, 1]); er = np.zeros(n); g0 = hz(p[:, 0], p[:, 1])
                for i in np.where((rr + rad[ix]*np.abs(s).max(1) > 1199.8) & (np.abs(p[:, 2] - g0) < 3))[0]:
                    if len(K[ix[i]]): w_ = (K[ix[i]]*s[i]) @ _rot(e[i:i+1])[0].T + p[i]; er[i] = np.hypot(w_[:, 0], w_[:, 1]).max() - 1199.6
                br = np.where((er > lim) & (er < 14))[0]
                if len(br): q = p[br].copy(); f_ = 1 - er[br]/rr[br]; q[:, 0] *= f_; q[:, 1] *= f_; q[:, 2] += hz(q[:, 0], q[:, 1]) - g0[br]; p[br] = q; me.vertices.foreach_set("co", p.astype(np.float32).ravel()); me.attributes["i_pos"].data.foreach_set("vector", p.astype(np.float32).ravel()) if "i_pos" in me.attributes else None; me.update(); rep[o.name + " (rim)"] = (len(br), round(float(er[br].max()), 1))
                bad = np.where((ex > lim) & (ex < most))[0]; far = np.where(ex >= most)[0]
                if len(far): print("KEEP-IN too far out", o.name, len(far), round(float(ex.max()), 1))
                if len(bad):
                    p[bad] = shift(p[bad], ex[bad]); me.vertices.foreach_set("co", p.astype(np.float32).ravel()); me.attributes["i_pos"].data.foreach_set("vector", p.astype(np.float32).ravel()) if "i_pos" in me.attributes else None; me.update(); rep[o.name] = (len(bad), round(float(ex[bad].max()), 1))
            elif o.type == "EMPTY" and o.instance_type == "COLLECTION" and o.instance_collection and not o.parent and not (o.animation_data and o.animation_data.action):
                K = _own(o, False)
                if not len(K) or np.ptp(K[:, :2], axis=0).max() > 34: continue
                M = np.array(o.matrix_basis); ex = float(_past(K).max())
                if lim < ex < 5 and _past(M[:3, 3]) < 0: q = shift(M[:3, 3][None], np.array([ex]))[0]; o.location = (float(q[0]), float(q[1]), o.location[2] if o.animation_data and o.animation_data.drivers else float(q[2])); rep[o.name] = (1, round(ex, 1))
    print("KEEP-IN", cc, "moved:", rep, flush=True)
def clamp(names, lim=0.):
    """flat helper meshes: corners past the cut face are set onto it"""
    for o in [o for o in bpy.data.objects if o.type == "MESH" and re.search(names, o.name) and not o.library]:
        v = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3); d = np.maximum(_past(v) - lim, 0)
        if d.max() > 0 and np.allclose(np.array(o.matrix_basis), np.eye(4)): v[:, 0] -= np.sign(v[:, 0])*d*math.cos(H); v[:, 1] += d*math.sin(H); o.data.vertices.foreach_set("co", v.ravel()); o.data.update(); print("CLAMP", o.name, round(float(d.max()), 1))
