"""08. SH010: a glow deep in the cloud where the village will open (three depths), and light for the skaters (all level 1.0, white; mix.py decides)."""
import math

import bpy
import numpy as np

from core import anim
from lib import dp

SKATERS = ("CHR_penguin_A", "CHR_penguin_B", "CHR_penguin_C", "CRD_04", "CRD_21", "CRD_24", "CHR_fergus", "CRD_09")
VILLAGE = np.array((0.0, -45.0, 8.0))


def glow(r, name, depth, wide, colour=(1, 1, 1)):
    """A soft round light on a card that always stands on the line from the lens to the village, `depth` metres away; wide: half its width over the distance."""
    n = bpy.data.materials.new(f"L8_{name}")
    n.use_nodes = True
    t = n.node_tree
    t.nodes.clear()
    co = t.nodes.new("ShaderNodeTexCoord")
    ln = t.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    t.links.new(co.outputs["Object"], ln.inputs[0])
    mr = t.nodes.new("ShaderNodeMapRange")
    mr.interpolation_type = "SMOOTHERSTEP"
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value, mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 0.0, 1.0, 1.0, 0.0
    t.links.new(ln.outputs["Value"], mr.inputs["Value"])
    pw = t.nodes.new("ShaderNodeMath")
    pw.operation = "POWER"
    pw.inputs[1].default_value = 1.6
    t.links.new(mr.outputs["Result"], pw.inputs[0])
    at = t.nodes.new("ShaderNodeAttribute")
    at.attribute_type, at.attribute_name = "OBJECT", "level"
    mu = t.nodes.new("ShaderNodeMath")
    mu.operation = "MULTIPLY"
    t.links.new(pw.outputs[0], mu.inputs[0])
    t.links.new(at.outputs["Fac"], mu.inputs[1])
    em, tr, ad, ou = (t.nodes.new(k) for k in ("ShaderNodeEmission", "ShaderNodeBsdfTransparent", "ShaderNodeAddShader", "ShaderNodeOutputMaterial"))
    em.inputs["Color"].default_value = (*colour, 1)
    t.links.new(mu.outputs[0], em.inputs["Strength"])
    t.links.new(em.outputs[0], ad.inputs[0])
    t.links.new(tr.outputs[0], ad.inputs[1])
    t.links.new(ad.outputs[0], ou.inputs["Surface"])
    n.cycles.emission_sampling = "NONE"
    me = bpy.data.meshes.new(f"L8_{name}")
    me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(n)
    o = bpy.data.objects.new(f"L8_{name}", me)
    r.col.objects.link(o)
    for k in ("shadow", "diffuse", "glossy", "transmission", "volume_scatter"):
        setattr(o, f"visible_{k}", False)
    d = VILLAGE - r.cam
    d /= np.linalg.norm(d, axis=1)[:, None]
    P = r.cam + d * depth
    for i in range(3):
        anim.bake(o, "location", i, r.shot.first, P[:, i])
    o.rotation_mode = "QUATERNION"
    from mathutils import Matrix
    Q, last = [], None
    for a, b, c in zip(r.right, r.up, r.back):
        q = Matrix((a, b, c)).transposed().to_quaternion()
        if last is not None and q.dot(last) < 0:
            q.negate()
        last = q
        Q.append(tuple(q))
    for i in range(4):
        anim.bake(o, "rotation_quaternion", i, r.shot.first, np.array(Q)[:, i])
    o.scale = (wide * depth,) * 3
    o["level"] = 1.0
    return o


def lamps(r, P, F):
    for name, depth, wide in (("t_glow3", 3.0, 0.30), ("t_glow25", 25.0, 0.30), ("t_glow70", 70.0, 0.30)):
        glow(r, name, depth, wide)
    b = r.back * (1, 1, 0)
    b /= np.linalg.norm(b, axis=1)[:, None]
    s = np.stack([-b[:, 1], b[:, 0], 0 * b[:, 0]], 1)
    up = np.array((0, 0, 1.0))
    aim = r.cam * (1, 1, 0) - b * 4.0 + up * 0.4
    r.lamp("t_skate_fill", "AREA", "#FFFFFF", math.pi ** 2 * 10.0 ** 2, at=r.cam * (1, 1, 0) + b * 5.0 + up * 4.0, to=aim, size=3.0, only=SKATERS, glossy=False)
    r.lamp("t_skate_gate", "AREA", "#FFFFFF", math.pi ** 2 * 7.0 ** 2, at=r.cam * (1, 1, 0) - b * 10.0 + up * 3.0, to=aim, size=1.2, only=SKATERS, glossy=False)
