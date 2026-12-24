"""03. Marmalade blown through, for the shots in which he comes out of a storm (SH080, SH110). Its own file, so that no other shot goes stale.

    fur_mess.tousle(a, ((1590, 0.0), (1596, 1.0)))          after a.finish(); 0 = combed as always, 1 = blown through

Locks of 4 to 5 cm stand off the skin in points, one after the other as the number rises, each its own way, with partings between them. They belong to their place on the skin and turn with it.
In the middle of a lock the hair reaches further out, at its edge less far. At 0 not one hair moves. The wind (hero_weather.fur_weather) works as before, also together with it."""
import bpy

from core import anim

LAYERS = ("coat", "ruff", "tuft", "tail", "wisps")
LOCK = .045                                                            # metres across a lock of the mess
POINTS = 7                                                             # points per strand, see lib/fur.py


def group():
    t = bpy.data.node_groups.get("FUR_mess")
    if t:
        return t
    t = bpy.data.node_groups.new("FUR_mess", "GeometryNodeTree")
    t["film_key"] = "FUR_mess"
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

    def smooth_between(x, a, b):
        n = t.nodes.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        for s, k in ((x, "Value"), (a, "From Min"), (b, "From Max")):
            t.links.new(s, n.inputs[k])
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
    # mess: a cell of the skin is a lock with ragged edges. Its way is told in the frame of the combed hair (out, along, across), so it turns with the head
    ragged = v("ADD", rest, _scale(v("SUBTRACT", noise(22.0, 3.7).outputs["Color"], (.5, .5, .5)), .045))
    cell = t.nodes.new("ShaderNodeTexVoronoi"); cell.voronoi_dimensions, cell.feature = "3D", "F1"
    t.links.new(ragged, cell.inputs["Vector"]); cell.inputs["Scale"].default_value = 1 / LOCK
    dice = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(cell.outputs["Color"], dice.inputs[0])
    r0, r1, r2 = dice.outputs
    stand = m("MULTIPLY", t.nodes.new("GeometryNodeSplineParameter").outputs[0], 1.0)
    late = m("MULTIPLY", r0, .45)
    up = m("MULTIPLY", smooth_between(mess, late, m("ADD", late, .55)), m("ADD", .45, m("MULTIPLY", r0, .55)))
    held = m("MULTIPLY", m("MULTIPLY", up, m("POWER", stand, .7)), smooth(long, .005, .018))
    comb = _vm("NORMALIZE"); t.links.new(v("SUBTRACT", chord, _scale(normal, dot(chord, normal))), comb.inputs[0])
    across = v("CROSS_PRODUCT", normal, comb.outputs[0])
    hair = t.nodes.new("FunctionNodeRandomValue"); hair.data_type = "FLOAT_VECTOR"
    free = [i for i in hair.inputs if i.enabled]
    free[0].default_value, free[1].default_value = (-.22,) * 3, (.22,) * 3
    t.links.new(first, next(i for i in free if i.name == "ID"))
    wild = v("ADD", _scale(normal, m("ADD", .8, m("MULTIPLY", r2, .9))), v("ADD", _scale(comb.outputs[0], m("MULTIPLY", m("SUBTRACT", r1, .65), 2.6)), _scale(across, m("MULTIPLY", m("SUBTRACT", r2, .5), 3.4))))
    wild = v("ADD", wild, next(o for o in hair.outputs if o.enabled))
    peak = m("SUBTRACT", 1.0, smooth(cell.outputs["Distance"], .05, .70))
    reach = m("ADD", 1.0, m("MULTIPLY", held, m("SUBTRACT", m("MULTIPLY", peak, 1.0), .22)))
    offset = _scale(v("ADD", _scale(blown, grip), _scale(wild, m("MULTIPLY", held, 1.9))), far)
    way = _vm("NORMALIZE"); t.links.new(v("ADD", chord, offset), way.inputs[0])
    sp = t.nodes.new("GeometryNodeSetPosition")
    t.links.new(geo, sp.inputs["Geometry"]); t.links.new(v("ADD", root, _scale(way.outputs[0], m("MULTIPLY", far, reach))), sp.inputs["Position"])
    any_ = node("FunctionNodeCompare", m("ADD", speed, mess), .001, data_type="FLOAT", operation="GREATER_THAN")
    sw = t.nodes.new("GeometryNodeSwitch"); sw.input_type = "GEOMETRY"
    f = [i for i in sw.inputs if i.enabled]
    t.links.new(any_, f[0]); t.links.new(geo, f[1]); t.links.new(sp.outputs[0], f[2])
    go = t.nodes.new("NodeGroupOutput"); t.links.new([o for o in sw.outputs if o.enabled][0], go.inputs[0])
    return t


def tousle(a, keys):
    """a: the Actor of Marmalade, keys: ((frame, 0..1), ...). In place of the group that came with him goes this one: his wind stays as it is, the mess becomes visible. Call it after a.finish()."""
    if "fur_mess" not in a.rig:                                                # a stand-in, or a build before 22 Dec 21:16
        return
    for o in a.rig.children_recursive:
        if "weather" in o.modifiers:
            o.modifiers["weather"].node_group = group()                        # same sockets in the same order: the drivers of wind and mess stay connected
    anim.keys(a.rig, '["fur_mess"]', list(keys), interp="LINEAR")
