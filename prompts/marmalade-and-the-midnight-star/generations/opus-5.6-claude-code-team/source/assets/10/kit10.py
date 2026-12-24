"""10. What the small ensemble props share: one root empty, one Kit per mesh. Phase A: simple shapes, right size, right origin, right names."""
import bpy

from core import meshkit

WOOD, DARKWOOD, STRAW, IRON, SNOW, RED = "#A9713F", "#6B4226", "#D9B25E", "#3A3E48", "#DCE8F8", "#B8262E"


class Prop:
    def __init__(self, aid):
        self.aid = aid
        self.col = bpy.data.collections.new(aid)
        bpy.context.scene.collection.children.link(self.col)
        self.root = bpy.data.objects.new(aid, None)
        self.root.empty_display_size = 0.05
        self.col.objects.link(self.root)

    def kit(self):
        return meshkit.Kit(self.aid)

    def mesh(self, kit, name, smooth=True, loc=(0, 0, 0)):
        """Every mesh is a child of the root, so a shot can move a part (nose, nuts, rope) by itself."""
        o = kit.object(f"{self.aid}_{name}", self.col, smooth, self.root)
        o.location = loc
        return o

    def att(self, name, loc):
        e = bpy.data.objects.new(f"ATT_{self.aid}_{name}", None)
        e.empty_display_size, e.location, e.parent = 0.03, loc, self.root
        self.col.objects.link(e)
        return e


def curve(points, radii, quality):
    """A tube path without corners: a smooth line through the points, 2 (proxy), 4 (mid) or 7 (hero) pieces between two of them. Returns points, radii."""
    import numpy as np
    n = {"proxy": 2, "mid": 4, "hero": 7}[quality]
    P = np.column_stack([np.asarray(points, float), np.asarray(radii, float)])
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for a, b, c, d in zip(Q, Q[1:], Q[2:], Q[3:]):
        for t in np.arange(n) / n:                              # Catmull-Rom
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out = np.array(out + [P[-1]])
    return out[:, :3], out[:, 3]


def seg(quality, n):
    return {"proxy": n, "mid": int(n * 1.6), "hero": n * 3}[quality]
