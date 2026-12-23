import sys, os, math, random, importlib, time
sys.path[:0] = [r"{{FOLDER}}/common", r"{{FOLDER}}/seat05"]
import bpy, refuge_common as rc, light
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
frames = [int(x) for x in a[0].split(",")]; pct = int(a[1]) if len(a) > 1 else 40; tag = a[2] if len(a) > 2 else "l"; spp = int(a[3]) if len(a) > 3 else 24
use = a[4].split(",") if len(a) > 4 and a[4] else []
s = rc.reset(); rc.preview_setup(s, spp, pct)
rc.standins()
def fake_forest():
    rnd = random.Random(4); C = rc.collection("EXT_forest")
    bark = rc.placeholder_material("X_bark", (0.55, 0.53, 0.48)); leaf = bpy.data.materials.new("X_leaf"); leaf.use_nodes = True
    nt = leaf.node_tree; nt.nodes.clear(); o = nt.nodes.new("ShaderNodeOutputMaterial"); ad = nt.nodes.new("ShaderNodeMixShader"); d = nt.nodes.new("ShaderNodeBsdfDiffuse"); t = nt.nodes.new("ShaderNodeBsdfTranslucent")
    d.inputs[0].default_value = (0.10, 0.17, 0.03, 1); t.inputs[0].default_value = (0.30, 0.36, 0.05, 1); ad.inputs[0].default_value = 0.55
    nt.links.new(d.outputs[0], ad.inputs[1]); nt.links.new(t.outputs[0], ad.inputs[2]); nt.links.new(ad.outputs[0], o.inputs[0])
    spots = [(0.38, 0.05, 2.6, .03), (0.95, 0.75, 3.2, .04), (-2.1, 0.9, 3.4, .045), (-2.7, 2.2, 4, .05), (1.9, 2.6, 4.5, .06), (-1.5, 3.4, 5, .06), (0.2, 5.0, 5, .07), (3.0, 4.5, 6, .08), (-3.8, 5, 6, .08)] + [(rnd.uniform(-9, 9), rnd.uniform(7, 24), rnd.uniform(5, 8), .09) for _ in range(26)]
    V, F = [], []
    for x, y, h, r in spots:
        z0 = 0.5 if y < 0.1 else 0
        rc.tube("X_trunk", [(x, y, z0), (x + rnd.uniform(-.1, .1), y, h * .5), (x + rnd.uniform(-.2, .2), y, h)], r, bark, C)
        for _ in range(420):
            u = rnd.uniform(0.35, 1.0); rr = (1.15 - u) * h * 0.28; an = rnd.uniform(0, 6.283); q = rr * math.sqrt(rnd.random())
            c = Vector((x + q * math.cos(an), y + q * math.sin(an), h * u)); e1 = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized() * 0.03 * (1 + y * .05); e2 = e1.orthogonal().normalized() * 0.022 * (1 + y * .05)
            k = len(V); V += [c - e1, c + e2, c + e1, c - e2]; F.append((k, k + 1, k + 2, k + 3))
    me = bpy.data.meshes.new("X_leaves"); me.from_pydata(V, [], F); me.materials.append(leaf); ob = bpy.data.objects.new("X_leaves", me); C.objects.link(ob)
    return C
def fake_hills():
    C = rc.collection("EXT_hills"); g = bpy.data.materials["X_ground"]
    for i, (y, h, seed) in enumerate([(26, 1.6, 1), (48, 4.0, 2), (90, 9, 3)]):
        n = 80; v = []; f = []
        for k in range(n + 1):
            x = (k / n - .5) * y * 2.4; z = h * (0.5 + 0.35 * math.sin(x / y * 5 + seed) + 0.15 * math.sin(x / y * 17 + seed * 3)); v += [(x, y, -1), (x, y + h, z), (x, y + 3 * h, -1)]
            if k: q = 3 * k; f += [(q - 3, q, q + 1, q - 2), (q - 2, q + 1, q + 2, q - 1)]
        me = bpy.data.meshes.new("X_hill"); me.from_pydata(v, [], f); me.materials.append(g); C.objects.link(bpy.data.objects.new("X_hill%d" % i, me))
fake_hills(); forest = fake_forest()
light.build_light(s)
if "drop" in use:
    import drop; drop.build_drop(s)
light.grade(s)
def dof(cam, fr):
    pts = [(1, .182, 4), (56, .35, 5), (108, .72, 5.6), (181, 3.5, 5.6), (396, 6.1, 5.6), (486, 1.28, 5), (600, .66, 5), (720, .61, 5)]
    cam.data.dof.use_dof = True; cam.data.dof.aperture_fstop = 3.2 if fr < 60 else 2.8 if fr > 440 else 4
    b = rc.CAM_BEATS
    # focus = camera distance to target
    for p, q in zip(b, b[1:]):
        if p[0] <= fr <= q[0]:
            u = (fr - p[0]) / (q[0] - p[0]); u = u * u * (3 - 2 * u); w = math.exp(math.log(p[2]) * (1 - u) + math.log(q[2]) * u); cam.data.dof.focus_distance = w * 50 / 36; return
for fr in frames:
    s.frame_set(fr); forest.hide_render = fr < 300
    bpy.data.objects["SI_torso"].hide_render = fr < 109 or fr > 440
    cam = rc.beat_camera(s, fr); dof(cam, fr); t = time.time()
    rc.render_still(s, r"{{FOLDER}}/seat05/tests/%s_%03d.png" % (tag, fr)); print("S5 T", fr, round(time.time() - t, 2))
