"""Horses and sheep (Microsoft Rocketbox, MIT) -> countries/is/src/animals.blend: posed, baked, with real mane and tail hair, facing +Y, feet at z=0."""
import bpy, os, sys, math, numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path[:0] = [os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import wscommon as ws, a3lib as A
from wedge import fbm
ws.fresh()
D = os.path.join(RT, "countries/is/downloads/rb"); sc = bpy.context.scene
os.makedirs(os.path.join(RT, "countries/is/tex"), exist_ok=True)


def image(name, f, data=False):
    im = bpy.data.images.load(os.path.join(D, name, f)); im.scale(1024, 1024)
    p = os.path.join(RT, "countries/is/tex", f.replace(".tga", ".png")); im.filepath_raw = p; im.file_format = "PNG"; im.save(); bpy.data.images.remove(im)
    im = bpy.data.images.load(p); im.pack()
    if data: im.colorspace_settings.name = "Non-Color"
    return im


def fur(name, src, gain=1.0, sat=1.0, wool=0):
    m, n = A.material(name); s = src.lower()
    s = {"Horse_Brown_01": "horse_brown", "Horse_LightBrown_01": "horse_lightbrown", "Sheep_White_01": "sheep_white"}[src]
    c = n("TexImage", {"image": image(src, s + "_color.tga")}).outputs[0]
    r = n("ObjectInfo").outputs["Random"]
    c = n("HueSaturation", Hue=n.rng(r, 0, 1, .485, .51), Saturation=sat, Value=n.rng(r, 0, 1, gain * .55, gain * 1.25), Color=c).outputs[0]
    b = n("TexImage", {"image": image(src, s + "_bump.tga", True)}).outputs[0]
    co = n("TexCoord").outputs["Object"]
    f = n.noise(n("Mapping", Vector=co, Scale=(1, 1, .35)).outputs[0], 45 if not wool else 22, 4, .7)
    if wool: c = n.mix(n.rng(f, .35, .65), n.mix(1.0, c, (.62, .57, .50), "MULTIPLY"), c)
    p = n("BsdfPrincipled", Base_Color=c, Roughness=.75 if wool else .5, Normal=n("Bump", Strength=.55 if not wool else 1.0, Distance=.006 if not wool else .03, Height=n.m("ADD", n("RGBToBW", Color=b).outputs[0], n.m("MULTIPLY", f.outputs[0], .4))).outputs[0])
    p.inputs["Sheen Weight"].default_value = .35
    A.out(n, p); return m


def hair(name, col):
    m, n = A.material(name); r = n.attr("rnd").outputs[2]
    c = n.mix(r, tuple(v * .55 for v in col), tuple(v * 1.35 for v in col))
    A.out(n, n("MixShader", i0=.25, i1=n("BsdfPrincipled", Base_Color=c, Roughness=.42), i2=n("BsdfTranslucent", Color=c))); return m


def bake(src, name, pose, mat, hmat, scale, coll, mane=0, wool=0.0, seed=0):
    rng = np.random.default_rng(seed)
    before = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=os.path.join(D, src, src + ".fbx")); new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == "ARMATURE"); me = next(o for o in new if o.type == "MESH"); pre = src.split("_")[0].lower() + " "
    bpy.context.view_layer.update(); W = arm.matrix_world.copy(); Wi = W.inverted()
    pb = arm.pose.bones; hd = lambda b: (W @ pb[pre + b].matrix).translation.copy()
    sgn = 1 if hd("Head").y > hd("Pelvis").y else -1                                     # facing
    def rot(b, deg, axis="X"):
        p = pb[pre + b]; M = W @ p.matrix; h = M.translation.copy(); R = Matrix.Rotation(math.radians(deg) * (sgn if axis == "X" else 1), 4, axis)
        p.matrix = Wi @ (Matrix.Translation(h) @ R @ Matrix.Translation(-h) @ M); bpy.context.view_layer.update()
    for b, *a in pose: rot(b, *a)
    dg = bpy.context.evaluated_depsgraph_get(); ev = me.evaluated_get(dg); m2 = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg); m2.transform(ev.matrix_world)
    k = len(m2.vertices); v = np.empty(k * 3, np.float32); m2.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
    if wool:
        nn = np.empty(k * 3, np.float32); m2.vertices.foreach_get("normal", nn); nn = nn.reshape(-1, 3); z = v[:, 2] / v[:, 2].max(); y = v[:, 1] * sgn
        bd = np.clip((z - .42) * 6, 0, 1) * np.clip((hd("Neck1").y * sgn + .02 - y) * 9, 0, 1); v = v + nn * (bd * wool * (1 + .5 * fbm(v[:, 0] * 9 + v[:, 2] * 7, v[:, 1] * 9, 3, 5)))[:, None]
    v0 = v.min(0); mid = np.array([0, hd("Pelvis").y * .5 + hd("Neck").y * .5, v0[2]]); F = np.array([sgn, sgn, 1.0]) * scale
    v = (v - mid) * F; m2.vertices.foreach_set("co", v.astype(np.float32).ravel()); m2.update()
    m2.materials.clear(); m2.materials.append(mat); m2.polygons.foreach_set("use_smooth", np.ones(len(m2.polygons), bool)); m2.polygons.foreach_set("material_index", np.zeros(len(m2.polygons), np.int32))
    ob = bpy.data.objects.new(name, m2); coll.objects.link(ob)
    L = lambda b: (np.array(hd(b)) - mid) * F
    if mane:
        bvh = BVHTree.FromPolygons([tuple(p) for p in v], [tuple(p.vertices) for p in m2.polygons])
        acc = A.Acc(["sway", "ph", "rnd"]); line = np.array([L("Neck"), L("Neck1"), L("Neck2"), L("Head"), L("Head") + (L("Head") - L("Neck2")) * .25])
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
        def strand(p0, d0, ln, w, grav, sway, side):
            s = np.linspace(0, 1, 6); d = d0 / np.linalg.norm(d0); P = [p0]
            for i in range(5): d = d + np.array([0, 0, -grav]) * (.6 + s[i]); d /= np.linalg.norm(d); P.append(P[-1] + d * ln / 5)
            P = np.array(P); wd = np.array(side) * w; ww = np.interp(s, [0, .3, 1], [.7, 1, .12])[:, None]
            acc.add(np.stack([P - wd * ww, P + wd * ww], 1), [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(5)], 0, sway=np.repeat(sway * s**1.6, 2), ph=rng.uniform(0, 1.2) + p0[1], rnd=rng.random())
        for i in range(mane):
            q = rng.random() * t[-1]; p = np.array([np.interp(q, t, line[:, j]) for j in range(3)]); tg = A.nrm(np.array([np.interp(q + .05, t, line[:, j]) - np.interp(q - .05, t, line[:, j]) for j in range(3)]))
            up = A.nrm(np.cross([1.0, 0, 0], tg)); up = up if up[2] - up[1] * .3 > 0 else -up
            h = bvh.ray_cast(Vector(p + up * .6 + [rng.normal(0, .012), 0, 0]), Vector(-up))
            if h[0] is None: continue
            sd = 1 if rng.random() < .72 else -1
            strand(np.array(h[0]) - up * .012, up * .55 + np.array([sd * rng.uniform(.5, 1.1), rng.normal(0, .15), 0]), rng.uniform(.22, .40) * scale, .011, .42, .10, tg)
        tb, te = L("Tail"), L("Tail2")
        for i in range(mane // 2):
            a = rng.uniform(0, 6.28); o = np.array([math.cos(a) * .03, -.02, math.sin(a) * .03]); strand(tb + (te - tb) * rng.random() * .4 + o, np.array([math.cos(a) * .25, -1.0, -.3]), rng.uniform(.55, .85) * scale, .013, .55, .16, (1, 0, 0))
        mo = acc.build(name + "_hair", [hmat], coll)
        for o in bpy.context.selected_objects: o.select_set(False)
        mo.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.join(); A.add_wind(ob)
    for o in new: bpy.data.objects.remove(o)
    print("AN", name, [round(x, 2) for x in ob.dimensions], len(ob.data.polygons)); return ob


C = {}
for c in ("horse", "sheep"): C[c] = bpy.data.collections.new("IS_" + c.upper()); sc.collection.children.link(C[c])
G = lambda a, b, c, h: [("Tail", 48), ("Tail1", 22), ("Tail2", 12), ("Neck", -a), ("Neck1", -b), ("Neck2", -c), ("Head", h)]
walk = [("L UpperArm", 16), ("L Forearm", -14), ("R UpperArm", -18), ("L Thigh", -16), ("R Thigh", 15), ("R Calf", -12)]
hb, hl, sw = fur("is_horse_brown", "Horse_Brown_01", 1.3), fur("is_horse_light", "Horse_LightBrown_01", 1.35), fur("is_sheep_white", "Sheep_White_01", 1.5, .8, 1)
kb, kf = hair("is_mane_dark", (.045, .028, .018)), hair("is_mane_flax", (.42, .32, .19))
bake("Horse_Brown_01", "is_horse_a", G(-4, -2, 0, 6), hb, kb, .80, C["horse"], 260, seed=1)
bake("Horse_LightBrown_01", "is_horse_b", G(38, 26, 14, 4), hl, kf, .80, C["horse"], 260, seed=2)
bake("Horse_Brown_01", "is_horse_c", G(36, 28, 16, 8) + [("L UpperArm", 14), ("R UpperArm", -8)], hb, kf, .78, C["horse"], 260, seed=3)
bake("Horse_LightBrown_01", "is_horse_d", G(4, 2, 0, 0) + walk, hl, kf, .82, C["horse"], 260, seed=4)
bake("Sheep_White_01", "is_sheep_a", [("Neck", 2)], sw, None, .92, C["sheep"], wool=.055)
bake("Sheep_White_01", "is_sheep_b", [("Neck", -34), ("Neck1", -30), ("Head", 6)], sw, None, .92, C["sheep"], wool=.055)
bake("Sheep_White_01", "is_sheep_c", [("Neck", -6), ("L UpperArm", 14), ("R UpperArm", -12), ("L Thigh", -12), ("R Thigh", 12)], sw, None, .85, C["sheep"], wool=.055)
for o in [o for o in bpy.data.objects if o.users_collection and o.users_collection[0] not in C.values()]: bpy.data.objects.remove(o)
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "animals.blend"), compress=True)
if "shot" in sys.argv:
    for i, o in enumerate(list(C["horse"].objects) + list(C["sheep"].objects)): o.location = ((i % 4) * 2.6 - 4, -(i // 4) * 3.0, 0); o.rotation_euler = (0, 0, 2.2)
    bpy.ops.mesh.primitive_plane_add(size=60); ws.gpu(sc, 40, (1280, 720)); ws.look(sc); sc.camera = ws.camera("c", (-9, 5.5, 2.4), (0, -1.2, .8), 38)
    bpy.data.materials.new("g"); sc.render.filepath = os.path.join(RT, "countries/is/stills/_animals.png"); bpy.ops.render.render(write_still=True)
