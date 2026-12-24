"""08. SH130 light. They fly over the valley of the opening, so the valley has its light (white village, blue open snow, aurora on the slopes). On the two of them and on Juniper a warm key as if from the village below and a teal edge from the
sky; 07's bursts are the accents. Levels are brightness on white (lib/dp_light.py)."""
import bpy
import numpy as np

from lib import dp_light as L, dp_look as C, hero_path as hp, stage


def quiet_end(world, whole=-114.0, gone=-100.0, end=(-95.5, -93.0), top=(17.0, 19.0)):
    """A faint red strip of the high aurora layer stops in the west with a hard upright end beside a mountain, f2497 to 2560 (00). It fades out before that end: compass degrees (0 north, minus = west) and height in degrees.
    The bright curtain above begins at 20 degrees and stays, and so do the light on snow and houses, the curtains behind the mountains and every other part of the sky."""
    t, m = world.node_tree, L.math
    seen, todo = set(), [next(l.to_node for l in t.links if l.to_node.type == "MIX_SHADER" and l.from_node.type == "LIGHT_PATH" and l.from_socket.name == "Is Camera Ray").inputs[2].links[0].from_node]
    while todo:
        n = todo.pop()
        if n not in seen:
            seen.add(n)
            todo += [l.from_node for i in n.inputs for l in i.links]
    steps = [n for n in seen if n.type == "GROUP" and n.node_tree.name.split(".")[0].endswith("aurora_step")]
    assert len(steps) == 12, "lib/sky.py has changed its high layer"

    def ramp(x, a, b, up):
        n = t.nodes.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        for k, v in (("From Min", a), ("From Max", b), ("To Min", 0.0 if up else 1.0), ("To Max", 1.0 if up else 0.0)):
            n.inputs[k].default_value = v
        t.links.new(x, n.inputs["Value"])
        return n.outputs["Result"]

    def calc(op, *xs):
        n = t.nodes.new("ShaderNodeMath")
        n.operation = op
        for x, i in zip(xs, n.inputs):
            if isinstance(x, float):
                i.default_value = x
            else:
                t.links.new(x, i)
        return n.outputs[0]

    way, xyz = t.nodes.new("ShaderNodeTexCoord"), t.nodes.new("ShaderNodeSeparateXYZ")
    t.links.new(way.outputs["Generated"], xyz.inputs[0])
    az = calc("ARCTAN2", xyz.outputs["X"], xyz.outputs["Y"])
    hole = calc("MULTIPLY", calc("MULTIPLY", ramp(az, m.radians(whole), m.radians(gone), True), ramp(az, m.radians(end[0]), m.radians(end[1]), False)),
                ramp(xyz.outputs["Z"], m.sin(m.radians(top[0])), m.sin(m.radians(top[1])), False))
    stay = calc("SUBTRACT", 1.0, hole)
    for n in steps:
        to = [l.to_socket for l in n.outputs[0].links]
        k = t.nodes.new("ShaderNodeVectorMath")
        k.operation = "SCALE"
        t.links.new(n.outputs[0], k.inputs[0])
        t.links.new(stay, k.inputs["Scale"])
        for s in to:
            t.links.new(k.outputs[0], s)


def apply(shot, scene, objs):
    # 03: his pupil is a flat disc and mirrors a lamp as a whole: f2602 to 2605 the moon stands in it. Matt, like the pupils of all the others; the catchlights are other materials and stay
    next(n for n in bpy.data.materials["CHR_marmalade_pupil"].node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Roughness"].default_value = 0.9
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(reach=45.0, sky=1.1, star=0.6)
    C.valley(r)
    r.dawn(level=0.04, radius=1000)
    F = np.arange(a, b + 1)
    S = np.array([stage.in_sleigh((0, 0.35, 1.0), f) for f in F])
    J = np.array([stage.juniper(f).pos for f in F]) + (0, 0, 1.0)
    r.face("PRP_sleigh", S, key=0.34, rim=1.1, side=1, dist=3.4, linked=True)
    r.face("CHR_juniper", J, key=0.42, rim=1.6, side=1, dist=3.4, key_colour="#FFDDB8", rim_colour="#5FE8D8")
    head = hp.track("head", a, b, 5)
    C.him(r, head, 0.8, 2.8, 0.25, rim_colour="#5FE8D8", warm=1.4)
    C.friends(r, head, ("CHR_pip",), 0.6, 2.0, rim_colour="#5FE8D8")
    quiet_end(scene.world)          # 00, 23 Dec: the hard end of the red strip beside the mountain, f2497-2536
