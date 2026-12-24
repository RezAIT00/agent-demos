"""Strings of drops falling from every tile valley. Geometry nodes, pure function of the frame.
Modifier inputs: Time (real seconds, keyable) + Rate x scene seconds (1 = real time; set 0 when Time is keyed)."""
import bpy, numpy as np, math
from mats import NT, new
def build(col, GC, mats):
    r = np.random.default_rng(5); pts, fall, ph = [], [], []
    def line(x0, x1, y0, y1, z, n, liftn, zf):
        for i in range(n):
            f = (i + .5) / n; e = abs(2 * f - 1); zz = z + liftn * max(0, (e - .62) / .38) ** 2.1; heavy = r.random() < .3
            for k in range(30 if heavy else 12): pts.append((x0 + (x1 - x0) * f + r.normal(0, .006), y0 + (y1 - y0) * f + r.normal(0, .006), zz)); fall.append(zz - zf); ph.append(r.random())
    line(-11.2, 11.2, 14.2, 14.2, 6.05, 82, .62, 0.); line(-11.35, -11.35, 14.4, 25.6, 6.05, 41, .62, 0.); line(11.35, 11.35, 14.4, 25.6, 6.05, 41, .62, 0.)
    line(-10.3, 10.3, 14.95, 14.95, 11.6, 76, .85, 6.2); line(-14.8, .8, -17.05, -17.05, 3.55, 57, .4, 0.)
    m, t, out = new("dripwater"); b = t.n("ShaderNodeBsdfPrincipled", None, Base_Color=(.9, .95, 1.), Roughness=.03, IOR=1.33, Transmission_Weight=1.); lp = t.n("ShaderNodeLightPath"); t.set(out, "Surface", t.n("ShaderNodeMixShader", None, i0=lp.outputs["Is Shadow Ray"], i1=t.n("ShaderNodeMixShader", None, i0=.45, i1=b, i2=t.n("ShaderNodeAddShader", None, i0=t.n("ShaderNodeBsdfTranslucent", None, Color=(.55, .6, .65)), i1=t.n("ShaderNodeBsdfDiffuse", None, Color=(.25, .28, .3)))), i2=t.n("ShaderNodeBsdfTransparent")))
    me = bpy.data.meshes.new("COURT_drips"); me.from_pydata(pts, [], [])
    for n, d in (("fall", fall), ("ph", ph)): me.attributes.new(n, 'FLOAT', 'POINT').data.foreach_set("value", np.array(d, np.float32))
    me.materials.append(m); o = bpy.data.objects.new("COURT_DRIPS", me); col.objects.link(o); o.visible_shadow = False
    g = bpy.data.node_groups.new("COURT_Drips", 'GeometryNodeTree'); g.interface.new_socket("Geometry", in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket("Time", in_out='INPUT', socket_type='NodeSocketFloat'); s = g.interface.new_socket("Rate", in_out='INPUT', socket_type='NodeSocketFloat'); s.default_value = 1.; g.interface.new_socket("Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry')
    t = NT(g); gi, go = t.n("NodeGroupInput"), t.n("NodeGroupOutput"); at = lambda n: t.n("GeometryNodeInputNamedAttribute", dict(data_type='FLOAT'), Name=n).outputs[0]
    time = t.m('ADD', gi.outputs["Time"], t.m('MULTIPLY', gi.outputs["Rate"], t.n("GeometryNodeInputSceneTime").outputs["Seconds"])); F = at("fall"); T = t.m('SQRT', t.m('DIVIDE', t.m('MULTIPLY', F, 2.), 9.81)); tt = t.m('FRACT', t.m('ADD', t.m('DIVIDE', time, T), at("ph")))
    fall_ = t.m('MULTIPLY', t.m('MULTIPLY', tt, tt), F); mv = t.n("GeometryNodeSetPosition", None, Geometry=gi.outputs[0], Offset=t.n("ShaderNodeCombineXYZ", None, Z=t.m('MULTIPLY', fall_, -1.)))
    sp = t.n("GeometryNodeMeshIcoSphere", None, Radius=.0062, Subdivisions=2); sm = t.n("GeometryNodeSetShadeSmooth", None, i0=sp.outputs[0]); mt = t.n("GeometryNodeSetMaterial", None, Geometry=sm.outputs[0], Material=m)
    rv = t.n("FunctionNodeRandomValue", dict(data_type='FLOAT')); lo, hi = [i for i in rv.inputs if i.type == 'VALUE' and i.enabled][:2]; lo.default_value, hi.default_value = .55, 1.5; rs = next(q for q in rv.outputs if q.type == 'VALUE')
    ed = t.m('MULTIPLY', t.ramp(tt, 0., .03), t.m('SUBTRACT', 1., t.ramp(tt, .985, 1.))); k = t.m('MULTIPLY', rs, ed); sc = t.n("ShaderNodeCombineXYZ", None, X=k, Y=k, Z=t.m('MULTIPLY', k, t.m('SUBTRACT', 8.5, t.m('MULTIPLY', tt, 5.0))))
    ip = t.n("GeometryNodeInstanceOnPoints", None, Points=mv.outputs[0], Instance=mt.outputs[0], Scale=sc.outputs[0]); t.set(go, "Geometry", ip); md = o.modifiers.new("Drips", 'NODES'); md.node_group = g; print("drips", len(pts)); return o

def key_time(S):
    """call after S.env(): drip strings follow CAM's slow-motion clock"""
    o = bpy.data.objects.get("COURT_DRIPS"); md = o and o.modifiers.get("Drips")
    if not md: return
    ids = {i.name: i.identifier for i in md.node_group.interface.items_tree if i.in_out == 'INPUT'}
    if "Time" not in ids: return
    ip = md.properties.inputs; getattr(ip, ids["Rate"]).value = 0.; k = getattr(ip, ids["Time"])   # Blender 5.2: md["Socket_x"] is gone
    for f in range(0, S.n + 2): k.value = 40. + S.time(f)[0]; o.keyframe_insert(f'modifiers["Drips"].properties.inputs.{ids["Time"]}.value', frame=f); o["sec"] = 40. + S.time(f)[0]; o.keyframe_insert('["sec"]', frame=f)
