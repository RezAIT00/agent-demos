"""cathedral termite mounds, own model: fused fluted spires with an eroded skin. one collection, three shapes, 2.6 to 3.4 m"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *; from aardvark import ell
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); c = coll("termite", bpy.context.scene.collection); n = mat("tm_earth"); p = n.obj(); a = n.noise(p, 1.6, 6, .65); f = n.noise(p, 14, 5, .7); st = n.noise(n.scale(p, (5, 5, .7)), 1, 5, .65); k = n.mix(n.ss(a, .3, .7), (.235, .085, .038), (.40, .175, .085)); k = n.mix(n.mul(n.ss(st, .52, .72), .55), k, (.50, .27, .15)); k = n.mix(n.mul(n.ss(f, .56, .72), .6), k, (.10, .035, .018)); n.out(n.bsdf(k, .93, normal=n.bump(n.add(n.mul(f, .5), st), .035), spec=.2)); M = bpy.data.materials["tm_earth"]
    for i, H in enumerate((3.3, 2.7, 3.0)):
        g = np.random.default_rng(40+i); mb = MB()
        for j in range(9 + 2*i):
            a = g.uniform(0, 6.28); d = 0 if j == 0 else g.uniform(.15, .72); h = H*(1 if j == 0 else g.uniform(.25, .85)*(1 - d*.45)); r = (.50 if j == 0 else g.uniform(.22, .40)); lean = g.normal(0, .10, 2); x, y = d*math.cos(a), d*math.sin(a)*.75
            for t in np.linspace(0, 1, 12): q = r*(1 - t)**.55*(1 + .35*(1-t)**3) + .055; ell(mb, (x + lean[0]*t*h*.4, y + lean[1]*t*h*.4, t*h - .1), (q, q*.85, max(q, h/16)), 0, 14)
        o = mb.ob(f"termite_{i}", c, [M]); r_ = o.modifiers.new("r", "REMESH"); r_.mode = "VOXEL"; r_.voxel_size = .045; r_.use_smooth_shade = True; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; V = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3).astype(float); N = np.empty(len(V)*3, np.float32); me.vertex_normals.foreach_get("vector", N); N = N.reshape(-1, 3)
        th = np.arctan2(V[:, 1], V[:, 0]); fl = wd.fbm(V[:, 0]*2.4 + 9*i, V[:, 1]*2.4 + V[:, 2]*.35, 4, 3); rg = wd.fbm(th*2.2, V[:, 2]*2.6, 4, 5+i); V += N*(.13*fl + .06*rg)[:, None]; me.vertices.foreach_set("co", V.astype(np.float32).ravel()); me.materials.clear(); me.materials.append(M); me.polygons.foreach_set("material_index", np.zeros(len(me.polygons), np.int32)); me.update(); print("TERMITE", i, tris(me), V.min(0).round(2), V.max(0).round(2))
    ws.save("countries/ke/assets/p_termite.blend")
