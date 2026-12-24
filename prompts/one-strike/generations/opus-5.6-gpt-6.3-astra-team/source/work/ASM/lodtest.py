import sys; sys.path.insert(0, "core")
import shot, numpy as np; from common import *
def edges(me):
    n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get("vertices", e); e = e.reshape(-1, 2)
    return float(np.linalg.norm(co[e[:, 0]] - co[e[:, 1]], axis=1).max()) if len(e) else 0
reset(); S = shot.Shot("S01"); S.env(); a = S.samurai("A", "STANCE"); b = S.samurai("B", "STANCE"); S.camera(); s = S.scene
obs = [o for o in s.objects if o.type == 'MESH' and len(o.data.polygons) > 20000 and not o.hide_render]; old = {o.name: (o.data.name, edges(o.data)) for o in obs}
shot.slim(S, 1.0, 960); bad = [(o.name, round(old[o.name][1], 3), round(edges(o.data), 3)) for o in obs if o.data.name != old[o.name][0] and edges(o.data) > old[o.name][1] + .08]
print("LODTEST changed", sum(o.data.name != old[o.name][0] for o in obs), "of", len(obs), "| longest edge grew by more than 8 cm:", bad)
