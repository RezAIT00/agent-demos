"""striped hot-air balloon, 26 m tall, own model. origin at the basket floor; collection ke_balloon"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *; from scipy_free import cr
FAB, WICK, LEA, STEEL, FLAME, ROPE = range(6)
def build(c):
    n = mat("ke_ba_fabric"); u, v, _ = n.sep(n.uv()); gi = n.m("FLOOR", u); fu = n.m("FRACT", u); band = n.m("FRACT", n.m("DIVIDE", n.add(gi, .5), 6)); belt = n.mul(n.ss(v, 12.30, 12.31), n.ss(v, 16.41, 16.40)); col = n.ramp(band, [(0, (.62, .030, .018)), (.16, (.80, .19, .02)), (.33, (.86, .47, .035)), (.5, (.83, .74, .52)), (.66, (.86, .47, .035)), (.83, (.80, .19, .02))], "CONSTANT")
    col = n.mix(belt, col, n.mix(n.m("LESS_THAN", n.m("FRACT", n.m("DIVIDE", n.add(gi, n.m("FLOOR", n.m("DIVIDE", n.sub(v, 12.3), 2.05))), 2)), .5), (.045, .05, .16), (.83, .74, .52))); z = n.sep(n.obj())[2]; crown = n.ss(z, 25.2, 25.3); mouth = n.ss(z, 9.3, 9.2); col = n.mix(crown, col, (.55, .028, .018)); col = n.mix(mouth, col, (.05, .02, .02)); seam = n.ss(n.m("MINIMUM", fu, n.sub(1, fu)), .022, .012); hs = n.ss(n.m("PINGPONG", n.m("DIVIDE", v, 1.025), .5), .012, .006); wr = n.noise(n.comb(n.mul(u, 3.0), n.mul(v, .7), 0), 1.4, 5, .6); col = n.mix(n.mul(n.m("MAXIMUM", seam, hs), .5), col, (.12, .03, .02)); nm = n.bump(n.add(wr, n.mul(seam, -.4)), .05)
    warm = n.mul(n.ss(z, 24, 8), .55); n.out(n.mixs(.42, n.bsdf(col, .5, normal=nm, spec=.35, emit=n.mix(1, col, (1, .62, .30), "MULTIPLY"), estr=n.add(.05, n.mul(warm, .6))), n.shader("BsdfTranslucent", Color=col, Normal=nm)))
    n = mat("ke_ba_wicker"); u, v, _ = n.sep(n.uv()); a = n.m("SINE", n.mul(v, 2*math.pi/.05)); b = n.m("SINE", n.mul(u, 2*math.pi/.16)); w = n.mul(a, n.m("SIGN", b)); st = n.noise(n.scale(n.uv(), (12, 60, 1)), 1, 3, .7); n.out(n.bsdf(n.mix(n.ss(w, -.6, .8), (.09, .05, .022), n.mix(st, (.30, .175, .075), (.50, .33, .16))), .65, normal=n.bump(w, .02)))
    simple("ke_ba_leather", (.10, .045, .022), .5, 0, .25, 4); simple("ke_ba_steel", (.55, .56, .57), .25, .95); n = mat("ke_ba_flame"); h = n.sep(n.uv())[1]; fr = n.new("ShaderNodeValue"); d = fr.outputs[0].driver_add("default_value").driver; d.expression = "0.85+0.15*sin(frame*1.7)+0.1*sin(frame*2.9)"; e = n.shader("Emission", Color=n.ramp(h, [(0, (.10, .25, 1)), (.22, (.55, .55, 1)), (.45, (1, .62, .22)), (1, (1, .24, .03))]), Strength=n.mul(n.remap(h, 0, 1, 26, 9), fr.outputs[0])); n.out(n.mixs(n.ss(h, 1.0, .55), n.shader("BsdfTransparent"), e)); simple("ke_ba_rope", (.03, .03, .032), .6)
    M = [bpy.data.materials["ke_ba_"+k] for k in ("fabric", "wicker", "leather", "steel", "flame", "rope")]; mb = MB(); NG = 24; sub = 9
    P_ = cr([(1.9, 6.6), (2.35, 7.6), (3.6, 9.6), (6.3, 13.0), (8.9, 17.0), (9.95, 20.6), (9.2, 24.2), (6.8, 26.9), (3.4, 28.35), (.02, 28.75)], 58); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P_, axis=0), axis=1))]
    for g in range(NG):                                                  # every gore bulges between its load tapes, horizontal panels pucker a little
        t = np.linspace(0, 1, sub); th = 2*np.pi*(g+t)/NG; bul = np.sin(np.pi*t); r = P_[:, 0:1]*(1 + .040*bul[None]*np.sin(np.pi*np.linspace(0, 1, len(P_)))[:, None]**.35) - .0; V = np.stack([r*np.cos(th)[None], r*np.sin(th)[None], np.repeat(P_[:, 1:2], sub, 1) + .02*np.sin(L*6)[:, None]*bul[None]], -1); mb.grid(V, FAB, np.stack([np.repeat((g + np.clip(t, .002, .998))[None], len(P_), 0), np.repeat(L[:, None], sub, 1)], -1).reshape(-1, 2))
        a = 2*np.pi*g/NG; mb.tube(np.stack([P_[:, 0]*np.cos(a), P_[:, 0]*np.sin(a), P_[:, 1]], 1)[::2]*[1.003, 1.003, 1], .018, 4, ROPE)
    bw, bd, bh = 1.55, 1.05, 1.15                                         # basket for eight
    for s0, s1 in (((-bw, -bd), (bw, -bd)), ((bw, -bd), (bw, bd)), ((bw, bd), (-bw, bd)), ((-bw, bd), (-bw, -bd))):
        l = math.dist(s0, s1); mb.raw([(*s0, 0), (*s1, 0), (*s1, bh), (*s0, bh)], [(0, 1, 2, 3)], WICK, [(0, 0), (l, 0), (l, bh), (0, bh)]); k = .93; mb.raw([(s0[0]*k, s0[1]*k, .05), (s1[0]*k, s1[1]*k, .05), (s1[0]*k, s1[1]*k, bh), (s0[0]*k, s0[1]*k, bh)], [(3, 2, 1, 0)], WICK, [(0, 0), (l, 0), (l, bh), (0, bh)]); mb.tube([(*s0, bh), (*s1, bh)], .075, 10, LEA); mb.tube([(*s0, .05), (*s1, .05)], .06, 8, LEA)
    for s in ((-bw, -bd), (bw, -bd), (bw, bd), (-bw, bd)): mb.tube([(*s, 0), (*s, bh)], .06, 8, LEA); mb.tube([(*s, bh), (s[0]*.62, s[1]*.75, 2.75)], .032, 8, LEA)
    mb.box((0, 0, .04), (2*bw, 2*bd, .08), LEA)
    f = np.array([(-.96, -.79), (.96, -.79), (.96, .79), (-.96, .79)]); 
    for i in range(4): mb.tube([(*f[i], 2.78), (*f[(i+1) % 4], 2.78)], .035, 8, STEEL)
    for x in (-.42, .42):                                                 # burners: coil can, jet, flame
        mb.lathe([(.18, 2.62), (.20, 2.66), (.20, 3.05), (.17, 3.08)], 18, STEEL, (x, 0, 0)); mb.tube([(x, 0, 2.3), (x, 0, 2.65)], .05, 8, STEEL)
        for k in range(5): a = np.linspace(0, 2*np.pi, 25); mb.tube(np.stack([x + .21*np.cos(a), .21*np.sin(a), 2.70 + .07*k + 0*a], 1), .016, 6, STEEL, cap=False)
    t = np.linspace(0, 1, 18); r = .17*(1-t)**.6*(1 + 2.4*t)*1.0 + .004; a = np.linspace(0, 2*np.pi, 17)
    for k in (1.0, .62): V = np.stack([r[:, None]*k*np.cos(a)[None] + .42, r[:, None]*k*np.sin(a)[None], np.repeat((3.05 + 3.3*t*(.8+.2*k))[:, None], 17, 1)], -1); mb.grid(V, FLAME, np.stack([np.repeat(a[None], 18, 0), np.repeat(t[:, None], 17, 1)], -1).reshape(-1, 2))
    for i in range(NG):
        a = 2*np.pi*i/NG; q = f[int(((a/(2*np.pi))*4 + 2.5) % 4)]; mb.tube([(q[0], q[1], 2.80), (1.9*math.cos(a), 1.9*math.sin(a), 6.62)], .008, 4, STEEL)
    for x, y in ((-1.2, -.7), (1.2, .7)): mb.lathe([(.0, .1), (.17, .12), (.17, .85), (.06, .98), (0, 1.0)], 14, STEEL, (x, y, 0))
    ob = mb.ob("ke_balloon_mesh", c, M); li = bpy.data.objects.new("ke_balloon_burner", bpy.data.lights.new("ke_balloon_burner", "POINT")); li.data.energy, li.data.color, li.data.shadow_soft_size = 9000, (1, .55, .22), .5; li.location = (.42, 0, 5.2); c.objects.link(li); return ob
def design(k, fn):
    n = mat("ke_ba_fabric_" + k); u, v, _ = n.sep(n.uv()); gi, fu = n.m("FLOOR", u), n.m("FRACT", u); z = n.sep(n.obj())[2]; col = fn(n, gi, v, z); seam = n.ss(n.m("MINIMUM", fu, n.sub(1, fu)), .022, .012); col = n.mix(n.ss(z, 9.3, 9.2), col, (.05, .03, .03)); col = n.mix(n.mul(seam, .45), col, (.05, .03, .03)); wr = n.noise(n.comb(n.mul(u, 3.0), n.mul(v, .7), 0), 1.4, 5, .6); nm = n.bump(wr, .05); warm = n.mul(n.ss(z, 24, 8), .55)
    return n.out(n.mixs(.42, n.bsdf(col, .5, normal=nm, spec=.35, emit=n.mix(1, col, (1, .62, .30), "MULTIPLY"), estr=n.add(.05, n.mul(warm, .6))), n.shader("BsdfTranslucent", Color=col, Normal=nm)))
def bands(n, x, cols): return n.ramp(n.m("FRACT", n.m("DIVIDE", n.add(n.m("FLOOR", x), .5), len(cols))), [(i/len(cols), c) for i, c in enumerate(cols)], "CONSTANT")
W_, Y_, R_, B_, G_, K_, O_, P_u = (.80, .75, .64), (.80, .50, .04), (.58, .025, .02), (.03, .09, .36), (.03, .24, .09), (.03, .028, .03), (.78, .20, .02), (.22, .04, .28)
DES = dict(b=lambda n, g, v, z: bands(n, n.add(g, n.m("DIVIDE", v, 1.6)), [B_, B_, (.05, .30, .55), W_, Y_, W_]), c=lambda n, g, v, z: bands(n, n.m("DIVIDE", v, 1.9), [K_, W_, R_, W_, G_, W_]), d=lambda n, g, v, z: bands(n, n.add(g, n.m("FLOOR", n.m("DIVIDE", v, 2.6))), [P_u, O_]), e=lambda n, g, v, z: bands(n, n.m("DIVIDE", n.add(v, n.mul(n.m("PINGPONG", g, 3), 1.3)), 2.3), [Y_, O_, R_, (.30, .02, .05), W_]),
    f=lambda n, g, v, z: n.mix(n.ss(n.vor(n.v("ADD", n.obj(), n.scale(n.noise(n.obj(), .35, 2, color=True), 1.6)), .24, "DISTANCE_TO_EDGE"), .035, .06), (.78, .60, .36), (.33, .13, .045)), g=lambda n, g, v, z: n.mix(n.ss(z, 21.5, 21.6), n.mix(n.ss(z, 14.4, 14.3), bands(n, g, [(.05, .32, .34), (.05, .32, .34), W_]), (.03, .16, .20)), O_))
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); c = coll("ke_balloon", bpy.context.scene.collection); o = build(c); 
    for k, fn in DES.items():
        c2 = coll("ke_balloon_" + k, bpy.context.scene.collection); q = bpy.data.objects.new("ke_balloon_mesh_" + k, o.data); c2.objects.link(q); q.material_slots[0].link = "OBJECT"; q.material_slots[0].material = design(k, fn)
    print("BALLOON tris", tris(o.data), [c_.name for c_ in bpy.data.collections]); ws.save("countries/ke/assets/balloon.blend")
