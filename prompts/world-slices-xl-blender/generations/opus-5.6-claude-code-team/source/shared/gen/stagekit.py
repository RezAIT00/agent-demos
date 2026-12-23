"""Night lights and falls that come and go. Everything at night hangs on one value: object <cc>_NIGHT, custom property "night" (0..1).
In materials: g.night(day, night) gives a strength. For lamps: lamp(...). partbuild's assemble step adds the object and the drivers."""
from a2lib import *
from mathutils import Matrix, Vector
def glow(name, col, day, night):
    g = mat(name); return g.out(g.shader("Emission", Color=(*col, 1), Strength=g.night(day, night)))
def pools(name, coll, P, r, h, col, k):
    """soft patches of lamp light on the ground: P (n,2), r radius, h(x,y) ground height, k strength in the middle at night (nothing by day)"""
    g = mat(name); u = g.uv().x; e = g.shader("Emission", Color=(*col, 1), Strength=(1 - u).max(0.) ** 2.2 * g.night(0., k)); g.out(g.adds(g.shader("BsdfTransparent", Color=(1, 1, 1, 1)), e)); g.m.cycles.emission_sampling = "NONE"
    b = Build(); rr, th = np.array([0, .12, .28, .5, .75, 1.]), np.linspace(0, 2 * np.pi, 15); r = np.broadcast_to(np.asarray(r, float), (len(P),))
    for (x, y), q in zip(P, r): X, Y = x + q * rr[:, None] * np.cos(th), y + q * rr[:, None] * np.sin(th); b.grid(np.stack([X, Y, np.asarray(h(X.ravel(), Y.ravel())).reshape(X.shape) + .13], -1), 0, np.stack(np.broadcast_arrays(rr[:, None], th[None]), -1))
    o = b.out(name, [g.m], coll); o.visible_shadow = o.visible_diffuse = False; return o
def lamp(name, coll, pos, energy, col=(1., .62, .30), target=None, angle=70., soft=.4, day=0.):
    """real lamp, only for hero spots: `day` W by day, `energy` W at night"""
    la = bpy.data.lights.new(name, "SPOT" if target is not None else "POINT"); la.energy, la.color, la.shadow_soft_size = day, col, soft; la["night_w"] = [float(day), float(energy)]; o = bpy.data.objects.new(name, la); o.location = pos
    if target is not None: la.spot_size, la.spot_blend = math.radians(angle), .6; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y")
    o.visible_camera = o.visible_glossy = False; coll.objects.link(o); return o                                          # no bright balls mirrored in water
def rig(cc, coll):
    """assemble step: one <cc>_NIGHT object, drivers on every material and lamp that asked for it"""
    old = [o for o in bpy.data.objects if o.name.startswith(cc + "_NIGHT") and o.library is None]                 # stand-ins that came in with the parts (traffic lamps hang on them)
    for i, o in enumerate(old): o.name = f"{cc}_oldnight{i}"
    e = bpy.data.objects.new(cc + "_NIGHT", None); [(o.user_remap(e), bpy.data.objects.remove(o)) for o in old]; e.empty_display_size = 5.; e["night"] = 0.; e.id_properties_ui("night").update(min=0., max=1., description="0 = golden hour, 1 = night inside the fold"); coll.objects.link(e); n = 0
    def drive(d, ex):
        while d.variables: d.variables.remove(d.variables[0])
        d.type = "SCRIPTED"; v = d.variables.new(); v.name = "n"; v.type = "SINGLE_PROP"; v.targets[0].id = e; v.targets[0].data_path = '["night"]'; d.expression = ex
    for m in bpy.data.materials:
        if m.library is None and m.node_tree and (q := m.node_tree.nodes.get("NIGHT")): drive(q.outputs[0].driver_add("default_value").driver, "n"); n += 1
    for la in bpy.data.lights:
        if la.library is None and "night_w" in la: a, b = la["night_w"]; drive(la.driver_add("energy").driver, f"{a:.4g}+{b - a:.6g}*n"); n += 1
    return n
def stage_fall(name, coll, p0, heading, squash=1., on=(55, 100), off=(1350, 1374)):
    """falls made by water.fall: `squash` pulls them towards the cut face, they fade in after the slice and are gone before the fold"""
    a = math.radians(heading); d = np.array([math.sin(a), math.cos(a), 0]); p = np.array(p0, float); A = np.eye(4); A[:3, :3] += (squash - 1) * np.outer(d, d); A[:3, 3] = p - A[:3, :3] @ p; e = bpy.data.objects.new(name + "_rig", None); coll.objects.link(e); done = set()
    for o in [o for o in bpy.data.objects if o.name.startswith(name + "_") and o.type == "MESH"]:
        o.parent = e; o.matrix_parent_inverse = Matrix(A.tolist())
        for at in ("hide_render", "hide_viewport"):
            for f, v in ((1, True), (on[0], False), (off[1] + 1, True)): setattr(o, at, v); o.keyframe_insert(at, frame=f)
            setattr(o, at, False)
    for m in bpy.data.materials:
        if not m.name.startswith(name + "_") or m.library: continue
        t = m.node_tree; out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL"); src = out.inputs["Surface"].links[0].from_socket; v, mx, tr = t.nodes.new("ShaderNodeValue"), t.nodes.new("ShaderNodeMixShader"), t.nodes.new("ShaderNodeBsdfTransparent")
        dr = v.outputs[0].driver_add("default_value").driver; dr.type = "SCRIPTED"; dr.expression = f"min(max((frame-{on[0]})/{on[1] - on[0]},0),1)*min(max(({off[1]}-frame)/{off[1] - off[0]},0),1)"; t.links.new(v.outputs[0], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(src, mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs["Surface"])
