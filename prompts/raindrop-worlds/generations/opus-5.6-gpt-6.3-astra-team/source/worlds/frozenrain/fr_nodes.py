"""tiny helpers for building shader / geometry node trees in code"""
import bpy
class NT:
    def __init__(s, tree): s.t = tree; s.x = 0
    def n(s, typ, inp=None, out=None, **props):
        nd = s.t.nodes.new(typ); s.x += 40; nd.location = (s.x, 0)
        for k, v in props.items(): setattr(nd, k, v)
        for k, v in (inp or {}).items(): s.set(nd, k, v)
        return nd if out is None else nd.outputs[out]
    def set(s, nd, k, v):
        i = nd.inputs[k]
        if isinstance(v, bpy.types.Node): v = next(o for o in v.outputs if o.enabled)
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
        else: i.default_value = v
    def _pre(s): return s.t.bl_idname
    def m(s, op, a, b=None, c=None, clamp=False):
        nd = s.t.nodes.new("ShaderNodeMath"); nd.operation = op; nd.use_clamp = clamp
        for i, v in enumerate((a, b, c)):
            if v is not None: s.set(nd, i, v)
        return nd.outputs[0]
    def v(s, op, a, b=None, c=None, scale=None, val=False):
        nd = s.t.nodes.new("ShaderNodeVectorMath"); nd.operation = op
        for i, v in enumerate((a, b, c)):
            if v is not None: s.set(nd, i, v)
        if scale is not None: s.set(nd, "Scale", scale)
        return nd.outputs["Value"] if (val or op in ("DOT_PRODUCT", "LENGTH", "DISTANCE")) else nd.outputs[0]
    def mix(s, f, a, b, kind="FLOAT", blend=None):
        nd = s.t.nodes.new("ShaderNodeMix"); nd.data_type = kind
        if blend: nd.blend_type = blend
        nd.clamp_factor = True; s.set(nd, 0, f); base = {"FLOAT": 2, "VECTOR": 4, "RGBA": 6}[kind]; s.set(nd, base, a); s.set(nd, base+1, b)
        return nd.outputs[{"FLOAT": 0, "VECTOR": 1, "RGBA": 2}[kind]]
    def rng(s, x, a, b, c=0., d=1., smooth=False):
        nd = s.t.nodes.new("ShaderNodeMapRange"); nd.interpolation_type = "SMOOTHSTEP" if smooth else "LINEAR"
        for i, v in enumerate((x, a, b, c, d)): s.set(nd, i, v)
        return nd.outputs[0]
    def xyz(s, x=0., y=0., z=0.): return s.n("ShaderNodeCombineXYZ", {0: x, 1: y, 2: z}, 0)
    def sep(s, v): return s.n("ShaderNodeSeparateXYZ", {0: v}).outputs
    def ramp(s, f, stops, interp="LINEAR"):
        nd = s.t.nodes.new("ShaderNodeValToRGB"); cr = nd.color_ramp; cr.interpolation = interp
        while len(cr.elements) < len(stops): cr.elements.new(.5)
        for e, (p, c) in zip(cr.elements, stops): e.position = p; e.color = (*c, 1) if len(c) == 3 else c
        s.set(nd, 0, f); return nd.outputs[0]
    def link(s, a, b): s.t.links.new(a, b)
def material(name, bump_fix=True):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    if hasattr(m, "use_nodes") and not m.use_nodes: m.use_nodes = True
    m.node_tree.nodes.clear(); t = NT(m.node_tree); out = m.node_tree.nodes.new("ShaderNodeOutputMaterial"); m.cycles.emission_sampling = "NONE"
    return m, t, out
def geogroup(name, sockets=()):
    g = bpy.data.node_groups.get(name)
    if g: bpy.data.node_groups.remove(g)
    g = bpy.data.node_groups.new(name, "GeometryNodeTree"); g.is_modifier = True
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    for n, ty, d in sockets:
        k = g.interface.new_socket(n, in_out="INPUT", socket_type=ty)
        if d is not None and hasattr(k, "default_value"): k.default_value = d
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    t = NT(g); gi = g.nodes.new("NodeGroupInput"); go = g.nodes.new("NodeGroupOutput"); return g, t, gi, go
def add_mod(ob, g, values=None):
    md = ob.modifiers.new(g.name, "NODES"); md.node_group = g
    for it in g.interface.items_tree:
        if it.item_type == "SOCKET" and it.in_out == "INPUT" and values and it.name in values: getattr(md.properties.inputs, it.identifier).value = values[it.name]
    return md
def sock_id(g, name): return next(i.identifier for i in g.interface.items_tree if i.item_type == "SOCKET" and i.in_out == "INPUT" and i.name == name)
def in_path(md, g, name): return 'modifiers["%s"].properties.inputs.%s.value' % (md.name, sock_id(g, name))
def key_path(idblock, path, frames, vals, index=-1):
    """fast linear per-frame keyframes on one channel"""
    import numpy as np
    ad = idblock.animation_data or idblock.animation_data_create()
    if ad.action is None: ad.action = bpy.data.actions.new("FR_"+idblock.name)
    act = ad.action
    if hasattr(act, "fcurve_ensure_for_datablock"): fc = act.fcurve_ensure_for_datablock(idblock, path, index=max(index, 0))
    else: fc = act.fcurves.find(path, index=max(index, 0)) or act.fcurves.new(path, index=max(index, 0))
    n = len(frames); fc.keyframe_points.clear(); fc.keyframe_points.add(n); co = np.empty(n*2); co[0::2] = frames; co[1::2] = vals
    fc.keyframe_points.foreach_set("co", co)
    try: fc.keyframe_points.foreach_set("interpolation", np.full(n, 1, dtype=np.int32))
    except Exception:
        for k in fc.keyframe_points: k.interpolation = "LINEAR"
    fc.extrapolation = "CONSTANT"; fc.update(); return fc
