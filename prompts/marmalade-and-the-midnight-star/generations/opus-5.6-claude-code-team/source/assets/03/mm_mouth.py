"""The inside of Marmalade's mouth stays out of his eyeballs. A big smile lifts the corners of the lips, and the walls behind them would run through the eyes: seen from below, iris and
eye white stood in the open mouth (SH110 f2183). Face shapes only add up, so no shape can forbid it: this modifier runs after them and before the skeleton. Lips, teeth, tongue and skin are not touched."""
import bpy
import numpy as np

ATTR, ROOM = "mouth_in", .004                                          # metres of air between wall and eye


def group(eyes):
    """eyes: ((centre, radius), ...) in the space of the rig, at rest."""
    t = bpy.data.node_groups.new("HEAD_mouth_clear", "GeometryNodeTree")
    t["film_key"] = "HEAD_mouth_clear"
    t.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    t.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    new, link = t.nodes.new, t.links.new

    def vec(op, a, b=None, scale=None):
        n = new("ShaderNodeVectorMath")
        n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, bpy.types.NodeSocket):
                link(v, n.inputs[i])
            elif v is not None:
                n.inputs[i].default_value = v
        if scale is not None:
            link(scale, n.inputs["Scale"])
        return n.outputs["Value"] if op == "LENGTH" else n.outputs["Vector"]
    gi, go = new("NodeGroupInput"), new("NodeGroupOutput")
    p = new("GeometryNodeInputPosition").outputs[0]
    for c, r in eyes:
        d = vec("SUBTRACT", p, tuple(c))
        n = new("ShaderNodeMath")
        n.operation, n.use_clamp = "SUBTRACT", False
        n.inputs[0].default_value = r + ROOM
        link(vec("LENGTH", d), n.inputs[1])
        m = new("ShaderNodeMath")
        m.operation = "MAXIMUM"
        link(n.outputs[0], m.inputs[0])
        m.inputs[1].default_value = 0.0
        p = vec("ADD", p, vec("SCALE", vec("NORMALIZE", d), scale=m.outputs[0]))
    at = new("GeometryNodeInputNamedAttribute")
    at.data_type = "FLOAT"
    at.inputs["Name"].default_value = ATTR
    cmp_ = new("FunctionNodeCompare")
    cmp_.data_type, cmp_.operation = "FLOAT", "GREATER_THAN"
    link(at.outputs["Attribute"], cmp_.inputs[0])
    cmp_.inputs[1].default_value = .5
    sp = new("GeometryNodeSetPosition")
    link(gi.outputs[0], sp.inputs["Geometry"])
    link(cmp_.outputs[0], sp.inputs["Selection"])
    link(p, sp.inputs["Position"])
    link(sp.outputs[0], go.inputs[0])
    return t


def add(head, eyes, rig):
    """The modifier on the head, first in the stack. Eye centres from the bones, radii from the eyes themselves (cornea included)."""
    me = head.data
    mi = next(i for i, m in enumerate(me.materials) if m and m.name.split(".")[0].endswith("_mouth"))
    n = len(me.polygons)
    mat = np.empty(n, "i")
    me.polygons.foreach_get("material_index", mat)
    inside, other = set(), set()
    for p, k in zip(me.polygons, mat):
        (inside if k == mi else other).update(p.vertices)
    inside = sorted(inside - other)                                    # the lip line itself belongs to the skin
    v = np.zeros(len(me.vertices), "f")
    v[inside] = 1
    a = me.attributes.get(ATTR) or me.attributes.new(ATTR, "FLOAT", "POINT")
    a.data.foreach_set("value", v)
    E = np.empty(len(eyes.data.vertices) * 3, "f")
    eyes.data.vertices.foreach_get("co", E)
    E = E.reshape(-1, 3)
    balls = []
    for s in "LR":
        c = np.array(rig.data.bones[f"eye.{s}"].head_local)
        gi = eyes.vertex_groups[f"eye.{s}"].index
        own = [x.index for x in eyes.data.vertices if any(g.group == gi and g.weight > .5 for g in x.groups)]
        balls.append((c, float(np.linalg.norm(E[own] - c, axis=1).max())))
    md = head.modifiers.new("mouth_clear", "NODES")
    md.node_group = group(balls)
    head.modifiers.move(len(head.modifiers) - 1, 0)
    print("[film] mouth stays out of the eyes:", len(inside), "points, radii", [round(r, 4) for _, r in balls])
    return md
