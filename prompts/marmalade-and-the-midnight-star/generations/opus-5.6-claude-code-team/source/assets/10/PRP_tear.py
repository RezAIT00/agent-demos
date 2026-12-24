"""10. Pip's tear, 12 mm long: a drop with a tail. Origin in the middle of the round part, tail up (+Z), the skin behind it (+Y), so -Y faces out of the cheek."""
import numpy as np

import kit10 as k10


def build(quality):
    p = k10.Prop("PRP_tear")
    k = p.kit()

    def drop(v):
        up = np.clip(v[:, 2], 0, 1)
        w = (1 - up ** 1.5) * 0.9 + 0.1 * (1 - up)
        return np.stack([v[:, 0] * w, v[:, 1] * w, np.where(v[:, 2] > 0, v[:, 2] * 1.75, v[:, 2])], 1)
    m = k.mat("water", "#E9F4FF", rough=0.02, coat=1.0)
    n = next(q for q in k.mats[m].node_tree.nodes if q.bl_idname == "ShaderNodeBsdfPrincipled")
    n.inputs["Transmission Weight"].default_value, n.inputs["IOR"].default_value = 1.0, 1.333
    n.inputs["Base Color"].default_value = (1, 1, 1, 1)
    k.ellipsoid("drop", (0, 0, 0), (0.0044, 0.0034, 0.0044), m, seg=k10.seg(quality, 24), rings=k10.seg(quality, 18), shape=drop)
    p.mesh(k, "body")
    return p.col
