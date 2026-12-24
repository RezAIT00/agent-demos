"""Weather in Marmalade's long fur, after it has followed the skin: two switches on his rig, for 09.

rig["fur_wind"]  m/s in the frame of the rig, like motion.py's a.wind_v: long hair turns that way, never through the skin, and flutters a little.
rig["fur_mess"]  0 to 1: locks stand every which way, as after a dive into snow. They belong to their place on the skin and do not swim when he moves.
Both 0: the fur passes through untouched. Length never changes. Short hair (under 12 mm) stays, 40 mm and more turns fully."""
import bpy

LAYERS = ("coat", "ruff", "tuft", "tail", "wisps")
POINTS = 7                                                             # points per strand, see lib/fur.py


def group():
    t = bpy.data.node_groups.get("FUR_weather")
    if t:
        return t
    t = bpy.data.node_groups.new("FUR_weather", "GeometryNodeTree")
    t["film_key"] = "FUR_weather"
    s = t.interface.new_socket
    s("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    s("Skin", in_out="INPUT", socket_type="NodeSocketObject")
    s("Wind", in_out="INPUT", socket_type="NodeSocketVector")
    s("Mess", in_out="INPUT", socket_type="NodeSocketFloat")
    s("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")

    def node(kind, *ins, out=0, **props):
        n = t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        free = [i for i in n.inputs if i.enabled]
        for i, v in enumerate(ins):
            if v is None:
                continue
            if isinstance(v, bpy.types.NodeSocket):
                t.links.new(v, free[i])
            else:
                free[i].default_value = v
        return [o for o in n.outputs if o.enabled][out]
    m = lambda op, *a: node("ShaderNodeMath", *a, operation=op)
    v = lambda op, *a: node("ShaderNodeVectorMath", *a, operation=op)

    def _scale(a, k):
        n = t.nodes.new("ShaderNodeVectorMath")
        n.operation = "SCALE"
        t.links.new(a, n.inputs[0])
        if isinstance(k, bpy.types.NodeSocket):
            t.links.new(k, n.inputs["Scale"])
        else:
            n.inputs["Scale"].default_value = k
        return n.outputs[0]

    def smooth(x, a, b):
        n = t.nodes.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        t.links.new(x, n.inputs["Value"])
        n.inputs["From Min"].default_value, n.inputs["From Max"].default_value = a, b
        return n.outputs["Result"]

    gi = t.nodes.new("NodeGroupInput")
    geo, skin, wind, mess = gi.outputs[0], gi.outputs[1], gi.outputs[2], gi.outputs[3]
    ln = t.nodes.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; t.links.new(wind, ln.inputs[0]); speed = ln.outputs["Value"]
    pos = node("GeometryNodeInputPosition")
    index = node("GeometryNodeInputIndex")
    first = m("SUBTRACT", index, m("MODULO", index, float(POINTS)))
    at_first = t.nodes.new("GeometryNodeFieldAtIndex")
    at_first.data_type, at_first.domain = "FLOAT_VECTOR", "POINT"
    t.links.new(first, at_first.inputs["Index"])
    t.links.new(pos, next(i for i in at_first.inputs if i.name == "Value" and i.enabled))
    root = next(o for o in at_first.outputs if o.enabled)
    # the skin under the strand: which way is out, and where it is at rest
    info = t.nodes.new("GeometryNodeObjectInfo"); info.transform_space = "RELATIVE"; t.links.new(skin, info.inputs["Object"])
    mesh = info.outputs["Geometry"]
    uvmap = node("GeometryNodeInputNamedAttribute", "fur", data_type="FLOAT_VECTOR")
    at = node("GeometryNodeInputNamedAttribute", "surface_uv_coordinate", data_type="FLOAT_VECTOR")

    def under(value):
        n = t.nodes.new("GeometryNodeSampleUVSurface")
        n.data_type = "FLOAT_VECTOR"
        t.links.new(mesh, n.inputs["Mesh"])
        t.links.new(value, [i for i in n.inputs if i.name == "Value" and i.enabled][0])
        t.links.new(uvmap, [i for i in n.inputs if i.name in ("Source UV Map", "UV Map")][0])
        t.links.new(at, n.inputs["Sample UV"])
        return [o for o in n.outputs if o.name == "Value" and o.enabled][0]
    normal = under(node("GeometryNodeInputNormal"))
    rest = under(node("GeometryNodeInputNamedAttribute", "rest_position", data_type="FLOAT_VECTOR"))
    dot = lambda a, b: (lambda n: (t.links.new(a, n.inputs[0]), t.links.new(b, n.inputs[1]), n.outputs["Value"])[2])(_vm("DOT_PRODUCT"))

    def _vm(op):
        n = t.nodes.new("ShaderNodeVectorMath")
        n.operation = op
        return n
    chord = v("SUBTRACT", pos, root)
    cl = _vm("LENGTH"); t.links.new(chord, cl.inputs[0]); far = cl.outputs["Value"]
    long = [o for o in t.nodes.new("GeometryNodeSplineLength").outputs if o.name == "Length"][0]
    ease = m("POWER", node("GeometryNodeSplineParameter"), .8)
    grip = m("MULTIPLY", ease, smooth(long, .012, .040))
    # wind: saturates at about 8 m/s, a lock flutters with its neighbours
    along = v("SUBTRACT", wind, _scale(normal, m("MINIMUM", dot(wind, normal), 0.0)))
    turn = _vm("NORMALIZE"); t.links.new(along, turn.inputs[0])
    push = m("SUBTRACT", 1.0, m("EXPONENT", m("MULTIPLY", speed, -.30)))
    time = [o for o in t.nodes.new("GeometryNodeInputSceneTime").outputs if o.name == "Seconds"][0]

    def noise(size, w, dims="4D"):
        n = t.nodes.new("ShaderNodeTexNoise")
        n.noise_dimensions = dims
        t.links.new(rest, n.inputs["Vector"])
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = size, 1.0
        if isinstance(w, bpy.types.NodeSocket):
            t.links.new(w, n.inputs["W"])
        elif dims == "4D":
            n.inputs["W"].default_value = w
        return n
    flutter = noise(9.0, m("MULTIPLY", time, m("ADD", 1.0, m("MULTIPLY", speed, .45)))).outputs[0]
    gust = m("ADD", .55, m("MULTIPLY", flutter, .90))
    blown = _scale(turn.outputs[0], m("MULTIPLY", m("MULTIPLY", push, gust), 1.6))
    # mess: one direction per lock of about 3 cm, a little off the skin
    wild = v("SUBTRACT", noise(30.0, 3.7).outputs["Color"], (.5, .5, .5))
    wild = v("ADD", _scale(wild, 5.0), _scale(normal, .55))
    wild = v("SUBTRACT", wild, _scale(normal, m("MINIMUM", dot(wild, normal), 0.0)))
    offset = _scale(v("ADD", blown, _scale(wild, mess)), m("MULTIPLY", far, grip))
    way = _vm("NORMALIZE"); t.links.new(v("ADD", chord, offset), way.inputs[0])
    sp = t.nodes.new("GeometryNodeSetPosition")
    t.links.new(geo, sp.inputs["Geometry"]); t.links.new(v("ADD", root, _scale(way.outputs[0], far)), sp.inputs["Position"])
    any_ = node("FunctionNodeCompare", m("ADD", speed, mess), .001, data_type="FLOAT", operation="GREATER_THAN")
    sw = t.nodes.new("GeometryNodeSwitch"); sw.input_type = "GEOMETRY"
    f = [i for i in sw.inputs if i.enabled]
    t.links.new(any_, f[0]); t.links.new(geo, f[1]); t.links.new(sp.outputs[0], f[2])
    go = t.nodes.new("NodeGroupOutput"); t.links.new([o for o in sw.outputs if o.enabled][0], go.inputs[0])
    return t


def switches(rig):
    """On every quality, so that keys never miss them."""
    rig["fur_wind"], rig["fur_mess"] = (0.0, 0.0, 0.0), 0.0
    rig.id_properties_ui("fur_wind").update(description="Wind in the long fur, m/s in the frame of the rig", min=-30.0, max=30.0)
    rig.id_properties_ui("fur_mess").update(description="Tousled fur, 0 to 1", min=0.0, max=1.0)


def add(made, rig):
    """The modifier on every layer of long fur."""
    ids = {i.name: i.identifier for i in group().interface.items_tree if i.in_out == "INPUT"}
    for o in made:
        if o.name.split("_fur_")[-1] not in LAYERS:
            continue
        md = o.modifiers.new("weather", "NODES")
        md.node_group = group()
        box = md.properties.inputs                                             # 5.2: the inputs are no longer id properties of the modifier
        getattr(box, ids["Skin"]).value = o.parent
        for key, prop, n in (("Wind", "fur_wind", 3), ("Mess", "fur_mess", 0)):
            for i in range(max(n, 1)):
                d = getattr(box, ids[key]).driver_add("value", *([i] if n else [])).driver
                d.type = "AVERAGE"
                q = d.variables.new()
                q.type, q.targets[0].id, q.targets[0].data_path = "SINGLE_PROP", rig, f'["{prop}"]' + (f"[{i}]" if n else "")
