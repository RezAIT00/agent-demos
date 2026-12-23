"""camp fire with real flame tongues and a lamp, and a canvas safari camp. collections ke_fire, ke_camp"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
STONE, EMBER, WOOD, FLAME, CANVAS, INNER, STEEL = range(7)
def mats():
    simple("ke_fi_stone", (.12, .10, .085), .85, 0, .3, 6); n = mat("ke_fi_ember"); f = n.noise(n.obj(), 13, 4, .6); n.out(n.bsdf((.02, .015, .012), .9, emit=n.ramp(f, [(.42, (.35, .015, 0)), (.57, (1, .24, .03)), (.74, (1, .62, .2))]), estr=n.mul(n.ss(f, .42, .7), 16))); simple("ke_fi_wood", (.10, .065, .04), .85, 0, .3, 5)
    n = mat("ke_fi_flame"); p = n.obj(); u, v, _ = n.sep(n.uv()); fr = n.new("ShaderNodeValue"); d = fr.outputs[0].driver_add("default_value").driver; d.expression = "(frame%1800)*0.075"; q = n.noise(n.v("ADD", n.scale(p, (3.2, 3.2, 1.7)), n.comb(0, 0, n.mul(fr.outputs[0], -1.0))), 1.0, 4, .6); a = n.ss(n.sub(q, n.mul(v, .42)), .20, .36); e = n.shader("Emission", Color=n.ramp(v, [(0, (1, .50, .16)), (.5, (1, .30, .05)), (1, (1, .12, .01))]), Strength=n.remap(v, 0, 1, 11, 4)); n.out(n.mixs(a, n.shader("BsdfTransparent"), e))
    n = mat("ke_fi_canvas"); p = n.obj(); a = n.noise(p, 1.2, 5, .6); w = n.noise(p, 60, 2, .5); c = n.mix(a, (.33, .29, .20), (.47, .42, .31)); n.out(n.mixs(.25, n.bsdf(c, .85, normal=n.bump(n.add(n.mul(a, 1.0), n.mul(w, .05)), .05)), n.shader("BsdfTranslucent", Color=c))); simple("ke_fi_inner", (.05, .04, .03), .9); simple("ke_fi_steel", (.10, .10, .10), .5, .6)
    return [bpy.data.materials["ke_fi_"+k] for k in ("stone", "ember", "wood", "flame", "canvas", "inner", "steel")]
def fire(c, M, g):
    mb = MB(); [mb.lathe([(0, 0), (.16, .02), (.18, .12), (.09, .21), (0, .22)], 9, STONE, (.62*math.cos(a), .62*math.sin(a), 0)) for a in np.arange(9)*.698]; mb.lathe([(0, .15), (.34, .09), (.5, 0)], 16, EMBER); [mb.tube([(.62*math.cos(a), .62*math.sin(a), .05), (.04*math.cos(a), .04*math.sin(a), .40)], .05, 7, WOOD) for a in g.uniform(0, 6.28, 7)]
    for x, y, r, h in ((0, 0, .27, 1.05), (.15, .08, .17, .72), (-.14, .06, .18, .80), (.02, -.17, .15, .62)): mb.lathe([(r*.75, .06), (r, .20*h), (r*.82, .45*h), (r*.42, .78*h), (.01, h)], 14, FLAME, (x, y, .05))
    uv = mb.ob("ke_fire_mesh", c, M); L = uv.data.uv_layers[0].data; co = [0.0]*(len(uv.data.loops)*3); vi = np.empty(len(uv.data.loops), np.int32); uv.data.loops.foreach_get("vertex_index", vi); V = np.empty(len(uv.data.vertices)*3, np.float32); uv.data.vertices.foreach_get("co", V); z = V.reshape(-1, 3)[vi, 2]; U = np.empty(len(vi)*2, np.float32); L.foreach_get("uv", U); mi = np.empty(len(uv.data.polygons), np.int32); uv.data.polygons.foreach_get("material_index", mi); lt = np.empty(len(mi), np.int32); uv.data.polygons.foreach_get("loop_total", lt); k = np.repeat(mi, lt) == FLAME; U = U.reshape(-1, 2); U[k, 1] = np.clip(z[k]/1.05, 0, 1); L.foreach_set("uv", U.ravel())
    li = bpy.data.objects.new("ke_fire_lamp", bpy.data.lights.new("ke_fire_lamp", "POINT")); li.data.energy, li.data.color, li.data.shadow_soft_size = 60, (1, .42, .12), .25; li.location = (0, 0, .75); c.objects.link(li)
def camp(c, M, g):
    """six ridge tents under flysheets, a mess tent, lanterns on poles"""
    mb = MB()
    def tent(x, y, a, L, W, H):
        R = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, "Z"); T = lambda p: tuple(R @ Vector(p))
        for s in (-1, 1): mb.raw([T((s*W/2, -L/2, .55*H)), T((s*W/2, L/2, .55*H)), T((0, L/2, H)), T((0, -L/2, H))], [(0, 1, 2, 3)], CANVAS); mb.raw([T((s*W/2, -L/2, 0)), T((s*W/2, L/2, 0)), T((s*W/2, L/2, .55*H)), T((s*W/2, -L/2, .55*H))], [(0, 1, 2, 3)], CANVAS); mb.raw([T((s*(W/2+.8), -L/2-1.4, .62*H)), T((s*(W/2+.8), L/2+.4, .62*H)), T((0, L/2+.4, H+.28)), T((0, -L/2-1.4, H+.28))], [(0, 1, 2, 3)], CANVAS); [mb.beam(T((s*(W/2+.7), yy, 0)), T((s*(W/2+.7), yy, .62*H)), .05, .05, WOOD) for yy in (-L/2-1.3, 0, L/2+.3)]
        mb.raw([T((-W/2, L/2, 0)), T((W/2, L/2, 0)), T((W/2, L/2, .55*H)), T((0, L/2, H)), T((-W/2, L/2, .55*H))], [(0, 1, 2, 3, 4)], CANVAS)
        for s in (-1, 1): mb.raw([T((s*W/2, -L/2, 0)), T((s*.45, -L/2, 0)), T((s*.12, -L/2, H*.98)), T((s*W/2, -L/2, .55*H))], [(0, 1, 2, 3)], CANVAS)
        mb.raw([T((-.6, -L/2+.5, 0)), T((.6, -L/2+.5, 0)), T((.6, -L/2+.5, H*.8)), T((-.6, -L/2+.5, H*.8))], [(0, 1, 2, 3)], INNER)
    for i in range(6): a = math.radians(-100 + 40*i); tent(15*math.sin(a), 15*math.cos(a), -a, 5.4, 3.6, 2.7)
    tent(0, -13, math.pi, 9, 5.4, 3.5)
    for i in range(7): a = math.radians(-120 + 40*i); q = (9.5*math.sin(a), 9.5*math.cos(a)); mb.tube([(*q, 0), (*q, 1.7)], .025, 5, STEEL); mb.box((*q, 1.78), (.16, .16, .24), INNER)
    mb.ob("ke_camp_mesh", c, M)
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); M = mats(); g = np.random.default_rng(6); sc = bpy.context.scene.collection; a, b = coll("ke_fire", sc), coll("ke_camp", sc); fire(a, M, g); camp(b, M, g); print("FIRE tris", [tris(o.data) for o in bpy.data.objects if o.type == "MESH"]); ws.save("countries/ke/assets/fire.blend")
