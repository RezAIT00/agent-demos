"""Last step of the assembly of jp and eg (partbuild.py):
still()    takes the clock out of everything in MAIN and FAR except traffic, walkers and water, and out of the plants in NEAR and CUT (after agent 4's shared/a4still.py)
pull_in()  moves scattered trees and clumps so far in that no crown reaches past a cut face or the rim by more than `over` metres
slam()     hides what may only stick out while the camera passes: jp from scene 1451, eg from 470, both to 1800; the lands fold and close up by then"""
import bpy, numpy as np, math, re
SA, CA = math.sin(math.radians(22.5)), math.cos(math.radians(22.5))
SLAM = dict(jp=("jp_spring_steam_out", "jp_spring_rims", "jp_spring_terrace", "jp_spring_spray", "jp_spring_strands"), eg=("eg_burst", "eg_grains"))
MOVE = ("A4_Traffic", "WS_FALL", "WALK", "CRD_March")                      # node groups that keep their clock, by the start of their name
def clock(t, seen=()): return t is not None and t not in seen and any(n.bl_idname == "GeometryNodeInputSceneTime" or n.bl_idname == "GeometryNodeGroup" and clock(n.node_tree, (*seen, t)) for n in t.nodes)
def frozen(t, done, frame=1.):
    """copy of a node tree with the time standing still"""
    if t.name in done: return done[t.name]
    c = t.copy(); c.name = t.name + "_STILL"; done[t.name] = c
    for n in list(c.nodes):
        if n.bl_idname == "GeometryNodeGroup" and clock(n.node_tree): n.node_tree = frozen(n.node_tree, done, frame)
        elif n.bl_idname == "GeometryNodeInputSceneTime":
            for o, v in ((n.outputs["Seconds"], frame / 30.), (n.outputs["Frame"], frame)):
                to = [l.to_socket for l in o.links]
                if to: k = c.nodes.new("ShaderNodeValue"); k.outputs[0].default_value = v; [c.links.new(k.outputs[0], q) for q in to]
            c.nodes.remove(n)
    return c
def swap(o, md, done):
    g = md.node_group; I = md.properties.inputs; val = {}
    for i in g.interface.items_tree:
        if i.item_type == "SOCKET" and i.in_out == "INPUT" and i.socket_type != "NodeSocketGeometry" and (x := getattr(I, i.identifier, None)) is not None: val[i.identifier] = (x.value, getattr(x, "type", None), getattr(x, "attribute_name", None))
    md.node_group = frozen(g, done); I = md.properties.inputs
    for i, (v, t, a) in val.items():
        x = getattr(I, i)
        if t is not None: x.type = t
        if a: x.attribute_name = a
        x.value = v
def still(cc):
    """MAIN and FAR: only traffic, walkers, trains and water keep the clock. NEAR and CUT: only the plants lose it. Prints what still moves, so a mistake shows"""
    done, n, kept = {}, 0, []; C = {k: list(bpy.data.collections[f"{cc}_{k}"].all_objects) for k in ("MAIN", "FAR", "NEAR", "CUT")}; seen = set(); todo = [o.instance_collection for k in ("MAIN", "FAR") for o in C[k] if o.instance_collection]
    while todo:                                                                             # crowds inside instanced modules
        c = todo.pop()
        if c in seen or c.library: continue
        seen.add(c); C["MAIN"] += [o for o in c.all_objects if o not in C["MAIN"]]; todo += [o.instance_collection for o in c.all_objects if o.instance_collection]
    for k, L_ in C.items():
        for o in L_:
            for m in ([] if o.library else o.modifiers):
                if m.type != "NODES" or not clock(m.node_group): continue
                g = m.node_group.name; walk = g.startswith(MOVE) and "park" not in o.name or "_walk_" in o.name or "march" in o.name or o.name.startswith((cc + "_fall", cc + "_localtrain"))
                if (k in ("MAIN", "FAR") and not walk) or g.startswith("A2_SCATTER"): swap(o, m, done); n += 1
                elif k in ("MAIN", "FAR"): kept.append(o.name)
    print(f"[{cc}] clock taken out of {n} objects. Still moving in MAIN and FAR ({len(kept)}): {', '.join(sorted(set(kept)))[:900]}")
def reach(c):
    """how far a source model reaches from its own middle, level (m)"""
    from mathutils import Vector
    r = 0.; obs = list(c.all_objects) if isinstance(c, bpy.types.Collection) else [c]; off = c.instance_offset if isinstance(c, bpy.types.Collection) else Vector()
    for o in obs:
        if o.instance_type == "COLLECTION" and o.instance_collection: r = max(r, reach(o.instance_collection) * max(o.scale))
        if o.type != "MESH" or not len(o.data.vertices): continue
        v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3); M = np.array(o.matrix_world) if isinstance(c, bpy.types.Collection) else np.diag([*o.scale, 1.]); w = v @ M[:3, :3].T + M[:3, 3] - np.array(off); r = max(r, float(np.hypot(w[:, 0], w[:, 1]).max()))
    return r
def pull_in(cc, ground, over=.3, far=12.):
    key = lambda c: [int(q) if q.isdigit() else q.lower() for q in re.split(r"(\d+)", c.name)]; tot = 0
    for k in ("MAIN", "FAR", "NEAR"):
        for o in bpy.data.collections[f"{cc}_{k}"].all_objects:
            m = next((m for m in o.modifiers if m.type == "NODES" and m.node_group and m.node_group.name.startswith("A2_SCATTER")), None) if o.library is None and o.type == "MESH" else None
            if m is None or not len(o.data.vertices): continue
            src = next(getattr(m.properties.inputs, i.identifier).value for i in m.node_group.interface.items_tree if i.name == "Source")
            if src is None: continue
            ch = sorted([*src.children, *src.objects], key=key); R = np.array([reach(c) for c in ch] or [0.]); me = o.data; n = len(me.vertices); p, s, ix = np.empty(n * 3, np.float32), np.empty(n * 3, np.float32), np.empty(n, np.int32)
            me.vertices.foreach_get("co", p); me.attributes["scl"].data.foreach_get("vector", s); me.attributes["idx"].data.foreach_get("value", ix); p = p.reshape(-1, 3); q = p.astype(float).copy(); r = R[ix % len(R)] * np.abs(s.reshape(-1, 3)[:, :2]).max(1)
            for _ in range(2):
                for sg in (-1, 1): d = np.clip(r - over - (q[:, 1] * SA - sg * q[:, 0] * CA), 0, far); q[:, 0] -= sg * CA * d; q[:, 1] += SA * d
                h = np.hypot(q[:, 0], q[:, 1]); d = np.clip(h + r - over - 1200., 0, far); q[:, :2] *= ((h - d) / np.maximum(h, 1e-6))[:, None]
            mv = np.hypot(*(q - p)[:, :2].T); w = mv > .02
            if not w.any(): continue
            q[w, 2] += ground(q[w, 0], q[w, 1]) - ground(p[w, 0].astype(float), p[w, 1].astype(float)); me.vertices.foreach_set("co", q.astype(np.float32).ravel()); me.update(); tot += int(w.sum()); print(f"[{cc}] pulled in {o.name}: {int(w.sum())} of {n}, at most {mv.max():.1f} m, models reach {R.min():.1f}-{R.max():.1f} m")
    print(f"[{cc}] pulled in from the edges:", tot)
def slam(cc, b=1801):
    n = 0; a = dict(jp=1451, eg=470)[cc]                                          # jp: after its last near frame, eg: after the burst
    for o in bpy.data.objects:
        if o.library or not o.name.startswith(SLAM.get(cc, ("?",))): continue
        for at in ("hide_render", "hide_viewport"):
            for f, v in ((1, False), (a, True), (b, False)): setattr(o, at, v); o.keyframe_insert(at, frame=f)
            setattr(o, at, False)
        n += 1
    print(f"[{cc}] hidden while the lands close up:", n)
def falls(cc):
    """spheres made inside a node tree are new meshes in every frame: a real object takes their place. The thousands of water clumps of a fall can't be seen from 350 m: NEAR"""
    import bmesh
    n = 0
    for o in [o for k in ("MAIN", "NEAR", "FAR") for o in bpy.data.collections[f"{cc}_{k}"].all_objects if not o.library]:
        for m in o.modifiers:
            t = m.node_group if m.type == "NODES" else None
            for ic in ([x for x in t.nodes if x.bl_idname == "GeometryNodeMeshIcoSphere"] if t and not t.library else []):
                sub, rad, mat, to = ic.inputs["Subdivisions"].default_value, ic.inputs["Radius"].default_value, None, [l.to_socket for l in ic.outputs["Mesh"].links]
                if len(to) != 1 or to[0].node.bl_idname != "GeometryNodeInstanceOnPoints": print("ico chain not understood", o.name, [x.node.bl_idname for x in to]); continue
                sk = next(q for q in to[0].node.outputs if q.is_linked)                      # behind it: attributes, then Set Material, which would copy the mesh again
                while sk.links:
                    q = sk.links[0].to_node
                    if q.bl_idname == "GeometryNodeSetMaterial":
                        mat = q.inputs["Material"].default_value; [t.links.new(sk, l.to_socket) for l in list(q.outputs[0].links)]; t.nodes.remove(q); break
                    if q.bl_idname == "NodeGroupOutput": break
                    sk = q.outputs[0]
                if mat is None: print("no material found behind the spheres of", o.name)
                me = bpy.data.meshes.new(o.name + "_ball"); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=max(1, sub), radius=rad); [setattr(f, "smooth", True) for f in bm.faces]; bm.to_mesh(me); bm.free(); mat and me.materials.append(mat); b = bpy.data.objects.new(me.name, me)
                i = t.nodes.new("GeometryNodeObjectInfo"); i.inputs["Object"].default_value = b; i.inputs["As Instance"].default_value = True; t.links.new(i.outputs["Geometry"], to[0]); n += 1
        if o.name.endswith("_clumps") and o.name in bpy.data.collections[f"{cc}_MAIN"].objects: bpy.data.collections[f"{cc}_MAIN"].objects.unlink(o); bpy.data.collections[f"{cc}_NEAR"].objects.link(o)
    print(f"[{cc}] spheres made real:", n)
def trim(cc, ends=("pools",)):
    """light patches on the ground end at the cut face"""
    from a2lib import trimwedge
    n = 0
    for k in ("MAIN", "FAR", "NEAR"):
        for o in bpy.data.collections[f"{cc}_{k}"].all_objects:
            if o.library or o.type != "MESH" or not o.name.endswith(ends) or not len(o.data.vertices) or o.modifiers: continue
            v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
            if (v[:, 1] * SA - np.abs(v[:, 0]) * CA).min() < 0: trimwedge(o, .05); n += 1
    print(f"[{cc}] light patches cut at the face:", n)
