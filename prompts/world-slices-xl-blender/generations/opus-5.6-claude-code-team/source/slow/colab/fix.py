"""Brazil's cut water face: its bending of the light goes from water (1.333) to none while the camera flies up to it, so the reef no longer jumps in size when the camera goes through (film 672/673).
Only the face we enter through; surface, rim and exit face keep 1.333. set(pos) per picture, set(None) = as in the film."""
import math, bpy, entries as E, wscommon as ws
from mathutils import Matrix, Quaternion, Vector
N0, N1, FAR, NEAR = 1.333, 1.0005, 196.0, 4.0                                             # metres before the face: start (film 640) and end (about 671.5) of the change
V = []; K = []; W = E.whole(); BR = ws.CODES.index("br")


def dist(pos):
    e = E.at(W, pos); w = e["wedges"][BR]; p = (Matrix.Translation(w[:3]) @ Quaternion(w[3:7]).to_matrix().to_4x4()).inverted() @ Vector(e["cam"][:3])
    return -(p.x * math.cos(ws.HALF) + p.y * math.sin(ws.HALF))


def ior(pos):
    if pos is None or dist(pos) < -1.5: return N0                                         # through and away from the face: as in the film again
    x = min(1., max(0., (FAR - dist(pos)) / (FAR - NEAR))); x = x * x * (3 - 2 * x); return 1 / (1 / N0 + (1 / N1 - 1 / N0) * x)


def coral(pos):
    """The finger corals (cor_finger, Material_0..2 of br.blend) only answer rays straight from the camera, so they were missing behind the water face and popped up at film 673. They fade in on the way there: film 664 none, 671.5 all."""
    if pos is None or dist(pos) < 0: return 0.
    x = min(1., max(0., (pos - 664.) / 7.5)); return x * x * (3 - 2 * x)


def ready():
    V.clear(); K.clear()
    for m in {m for o in bpy.data.objects if o.name == "cor_finger" and o.type == "MESH" for m in o.data.materials if m}:
        t = m.node_tree; x, lp = t.nodes["Mix Shader"], t.nodes["Light Path"]; a = t.nodes.new("ShaderNodeValue"); a.outputs[0].default_value = 0.; b = t.nodes.new("ShaderNodeMath"); b.operation = "MULTIPLY"; c = t.nodes.new("ShaderNodeMath"); c.operation = "MAXIMUM"
        t.links.new(lp.outputs["Is Transmission Ray"], b.inputs[0]); t.links.new(a.outputs[0], b.inputs[1]); t.links.new(lp.outputs["Is Camera Ray"], c.inputs[0]); t.links.new(b.outputs[0], c.inputs[1]); t.links.new(c.outputs[0], x.inputs[0]); K.append(a)
    print("FIX corals:", len(K), "materials", flush=True); assert len(K) == 3, "expected three"
    for m in bpy.data.materials:
        if not m.name.startswith("br_sea") or not m.node_tree: continue
        t = m.node_tree; r = t.nodes.get("Refraction BSDF")
        if not r or r.inputs["IOR"].is_linked: continue
        def math_(op, a, b=None, c=None):
            q = t.nodes.new("ShaderNodeMath"); q.operation = op
            for i, x in enumerate((a, b, c)):
                if x is None: continue
                if isinstance(x, (int, float)): q.inputs[i].default_value = x
                else: t.links.new(x, q.inputs[i])
            return q.outputs[0]
        s = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(t.nodes.new("ShaderNodeTexCoord").outputs["Object"], s.inputs[0]); wall = t.nodes.new("ShaderNodeAttribute"); wall.attribute_name = "wall"
        h = math_("ABSOLUTE", math_("ADD", math_("MULTIPLY", s.outputs["X"], math.cos(ws.HALF)), math_("MULTIPLY", s.outputs["Y"], math.sin(ws.HALF)))); on = math_("MULTIPLY", math_("LESS_THAN", h, 2.), math_("GREATER_THAN", wall.outputs["Fac"], .5))
        v = t.nodes.new("ShaderNodeValue"); v.outputs[0].default_value = N0; t.links.new(math_("ADD", N0, math_("MULTIPLY", on, math_("SUBTRACT", v.outputs[0], N0))), r.inputs["IOR"]); V.append(v)
    print("FIX ready:", len(V), "water material(s)", flush=True); assert len(V) == 1, "expected exactly one"


def set(pos):
    for v in V: v.outputs[0].default_value = ior(pos)
    for v in K: v.outputs[0].default_value = coral(pos)
    print("FIX", pos, "ior", round(ior(pos), 4), "corals", round(coral(pos), 3), flush=True)
