"""08. SH160 light. The valley of the opening once more, out of focus behind the words: white roofs, painted walls, the tree a cone of round coloured lights, the star over it. Levels are brightness on white (lib/dp_light.py)."""
from core import anim
from lib import dp_light as L, dp_look as C


def quiet_corner(world, gone=-12.0, whole=-4.0):
    """The high layer of the aurora ends in a straight hem and a hard fold at the upper left, out of focus it is a box (00). Left of the tree it fades out between two compass directions (degrees, 0 = north, minus = left);
    only what the lens sees: the light on snow and houses, the curtains behind the mountains and the sky over and right of the tree stay."""
    t = world.node_tree
    seen, todo = set(), [next(l.to_node for l in t.links if l.to_node.type == "MIX_SHADER" and l.from_node.type == "LIGHT_PATH" and l.from_socket.name == "Is Camera Ray").inputs[2].links[0].from_node]
    while todo:
        n = todo.pop()
        if n not in seen:
            seen.add(n)
            todo += [l.from_node for i in n.inputs for l in i.links]
    steps = [n for n in seen if n.type == "GROUP" and n.node_tree.name.split(".")[0].endswith("aurora_step")]
    assert len(steps) == 12, "lib/sky.py has changed its high layer"
    new = t.nodes.new
    way, xyz, az, m = new("ShaderNodeTexCoord"), new("ShaderNodeSeparateXYZ"), new("ShaderNodeMath"), new("ShaderNodeMapRange")
    az.operation, m.interpolation_type = "ARCTAN2", "SMOOTHSTEP"
    m.inputs["From Min"].default_value, m.inputs["From Max"].default_value = L.math.radians(gone), L.math.radians(whole)
    t.links.new(way.outputs["Generated"], xyz.inputs[0])
    t.links.new(xyz.outputs["X"], az.inputs[0])
    t.links.new(xyz.outputs["Y"], az.inputs[1])
    t.links.new(az.outputs[0], m.inputs["Value"])
    for n in steps:
        to = [l.to_socket for l in n.outputs[0].links]
        k = new("ShaderNodeVectorMath")
        k.operation = "SCALE"
        t.links.new(n.outputs[0], k.inputs[0])
        t.links.new(m.outputs["Result"], k.inputs["Scale"])
        for s in to:
            t.links.new(k.outputs[0], s)


def apply(shot, scene, objs):
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(star=0.6, reach=70.0)
    C.valley(r)
    # the tree was a dark mass between the letters (08n1): a soft warm light from our side and a cool edge from the left on it alone: gold-white snow on green boughs, the bulbs in it (07: large ones, lib/fx_far.py)
    if "PRP_greattree" in objs:
        for tag, colour, level, way, soft in (("front", "#FFE9C4", 0.75, (0.35, -1.0, 0.75), 20.0), ("left", "#4FE8D0", 0.50, (-1.0, -0.15, 0.55), 10.0)):
            r.lamp(f"needles_{tag}", "SUN", colour, level * L.math.pi, at=L.A(way) * 100, to=(0, 0, 0), angle=soft, only=["PRP_greattree"], glossy=False)
    # the moon hung cut in half in the upper edge, beside the star: it goes 7 degrees up, out of the picture; its glow stays
    for o in objs["ENV_sky"].children_recursive if "ENV_sky" in objs else ():
        if o.name.split(".")[0] in ("ENV_sky_moon", "ENV_sky_moonglow"):
            o.delta_location = (0, 0, 115)
    anim.ctrl("PRP_greattree", "jewel", [(a, 1.0), (b, 1.0)], "LINEAR")          # 06: bulbs in all colours with dark needles between them; only here, so that the tree behind the lettering is no brown cloud
    quiet_corner(scene.world)          # 00, 23 Dec: the box of northern lights at the upper left of the last picture
