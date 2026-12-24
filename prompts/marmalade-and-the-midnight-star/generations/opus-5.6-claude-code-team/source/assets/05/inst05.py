"""Instances: hundreds of windows, bulbs and benches, one mesh each. Every kind of part becomes one object that is only a cloud of points with attributes
(rot, scl, tint, tint2, glow, lit_at, rnd); a small geometry nodes group puts the part on each point. Materials read the attributes of the
instance (Attribute node, type Instancer), also inside the snow globe, where the village itself is an instance.

    I = Instances("ENV_village", quality)
    I.take(builder, origin, yaw)              everything a kit05.B noted with inst(), moved to where the house stands
    I.add("bulb", (x, y, z), R, tint="#FFC24A", lit_at=0.3)
    I.make(col, root)                         -> {part: number}
"""
import math

import bpy
import numpy as np

from kit05 import A, rot


def _rgb(c):
    from core.meshkit import srgb
    if c is None:
        return (1.0, 1.0, 1.0)
    return srgb(c)[:3] if isinstance(c, str) else tuple(float(v) for v in c[:3])


def quaternion(R):
    """(w, x, y, z) of n rotation matrices."""
    from mathutils import Matrix
    return A([tuple(Matrix(r.tolist()).to_quaternion()) for r in R])


def group():
    ng = bpy.data.node_groups.get("V05_INSTANCES")
    if ng:
        return ng
    ng = bpy.data.node_groups.new("V05_INSTANCES", "GeometryNodeTree")
    ng["film_key"] = "05|instances|1"
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Part", in_out="INPUT", socket_type="NodeSocketObject")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, K = ng.nodes, ng.links
    gi, go, info, on = N.new("NodeGroupInput"), N.new("NodeGroupOutput"), N.new("GeometryNodeObjectInfo"), N.new("GeometryNodeInstanceOnPoints")
    K.new(gi.outputs["Part"], info.inputs["Object"])
    info.inputs["As Instance"].default_value = True
    K.new(gi.outputs["Geometry"], on.inputs["Points"])
    K.new(info.outputs["Geometry"], on.inputs["Instance"])
    for name, kind, sock in (("rot", "QUATERNION", "Rotation"), ("scl", "FLOAT_VECTOR", "Scale")):
        a = N.new("GeometryNodeInputNamedAttribute")
        a.data_type = kind
        a.inputs["Name"].default_value = name
        K.new(a.outputs["Attribute"], on.inputs[sock])
    K.new(on.outputs["Instances"], go.inputs["Geometry"])
    return ng


class Instances:
    def __init__(self, aid, quality="proxy"):
        self.aid, self.quality, self.by = aid, quality, {}

    def add(self, part, pos, R=None, scale=1.0, **at):
        self.by.setdefault(part, []).append((A(pos), np.eye(3) if R is None else A(R), np.broadcast_to(A(scale), (3,)), at))

    def take(self, b, origin=(0, 0, 0), yaw=0.0):
        Z = rot(z=yaw)
        for part, p, R, s, at in b.placed:
            self.add(part, Z @ p + A(origin), Z @ R, s, **at)

    def make(self, col, parent):
        import parts05
        out, rng = {}, np.random.default_rng(5)
        for part, rows in sorted(self.by.items(), key=lambda t: str(t[0])):
            label = "_".join(str(v).replace(".", "") for v in part) if isinstance(part, tuple) else part
            ob = parts05.make(part, self.quality).to_object(f"{self.aid}_part_{label}")          # not in the collection: only its instances are seen
            # rnd: which room is behind a window. A later part brings its own number (own) and one that is taken out leaves its draw behind (gone), so that all the others keep theirs
            chance = [r[3]["own"] if "own" in r[3] else rng.random() for r in rows]
            rows, chance = [r for r in rows if "gone" not in r[3]], [c for r, c in zip(rows, chance) if "gone" not in r[3]]
            n = len(rows)
            me = bpy.data.meshes.new(f"{self.aid}_{label}")
            me.vertices.add(n)
            me.vertices.foreach_set("co", A([r[0] for r in rows]).astype("f").ravel())

            def attr(name, kind, field, values):
                me.attributes.new(name, kind, "POINT").data.foreach_set(field, np.asarray(values, "f").ravel())
            attr("rot", "QUATERNION", "value", quaternion([r[1] for r in rows]))
            attr("scl", "FLOAT_VECTOR", "vector", [r[2] for r in rows])
            for k in ("tint", "tint2", "glow"):
                if any(k in r[3] for r in rows):
                    attr(k, "FLOAT_COLOR", "color", [(*_rgb(r[3].get(k)), 1.0) for r in rows])
            attr("lit_at", "FLOAT", "value", [r[3].get("lit_at", 0.0) for r in rows])
            attr("rnd", "FLOAT", "value", [r[3].get("rnd", c) for r, c in zip(rows, chance)])
            for m in ob.data.materials:                              # so that checks and the solid look see the right material
                me.materials.append(m)
            o = bpy.data.objects.new(f"{self.aid}_{label}", me)
            col.objects.link(o)
            o.parent = parent
            m = o.modifiers.new("instances", "NODES")
            m.node_group = group()
            getattr(m.properties.inputs, m.node_group.interface.items_tree["Part"].identifier).value = ob      # Blender 5.2: no longer m["Socket_1"]
            out[label] = n
        return out


def facing(yaw):
    """3x3 for a part that faces local -Y, turned by yaw degrees."""
    return rot(z=yaw)


def deg(rad):
    return math.degrees(rad)
