"""Builds publish/LIGHT.blend: collection LIGHT (sun, portals) + World LIGHT_world.  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/LIGHT/build.py [-- --out path]"""
import bpy, os, sys, json, math
from mathutils import Vector
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "core")); import layout as L
J = json.load(open(os.path.join(R, "work/LIGHT/light.json"))); C = json.load(open(os.path.join(R, "work/LIGHT/settings.json"))); av = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.join(R, av[av.index("--out") + 1] if "--out" in av else "publish/LIGHT.blend")
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version = 0; sc = bpy.context.scene; col = bpy.data.collections.new("LIGHT"); sc.collection.children.link(col); sc.render.fps = L.FPS; sc.frame_start, sc.frame_end = 1, L.FRAMES
sd = Vector(J["sun_dir"])
l = bpy.data.lights.new("LIGHT_sun", "SUN"); l.energy = J["sun_energy"]; l.color = J["sun_color"]; l.angle = math.radians(.533); o = bpy.data.objects.new("LIGHT_sun", l); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = sd.to_track_quat("Z", "Y"); o.location = sd * 40; col.objects.link(o)
def portal(n, x0, x1, z0, z1, y):   # rectangle in the wall opening, shining into the house (-Y)
    l = bpy.data.lights.new("LIGHT_portal_" + n, "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = x1 - x0, z1 - z0; l.cycles.is_portal = True; o = bpy.data.objects.new("LIGHT_portal_" + n, l); o.location = ((x0 + x1) / 2, y, (z0 + z1) / 2); o.rotation_euler = (math.radians(-90), 0, 0); col.objects.link(o); return o
W, K, D = L.WIN_LIVING, L.WIN_KITCHEN, L.DOOR
if C.get("portals", 1):
    for n, q in (("living", W), ("kitchen", K)): portal(n, q["x"] - q["w"] / 2, q["x"] + q["w"] / 2, q["z0"], q["z1"], -.005)
    portal("door", D["x"] - D["w"] / 2, D["x"] + D["w"] / 2, 0, D["h"], -.005)
if "--chart" in av:   # neutral reference: 18% grey ball, mirror ball, 90% white card, 24 patches. Three sets: room, patio, under the tree
    import bmesh; sys.path.insert(0, os.path.join(R, "core")); import ground
    P = "735244 c29682 627a9d 576c43 8580b1 67bdaa d67e2c 505ba6 c15a63 5e3c6c 9dbc40 e0a32e 383d96 469449 af363c e7c71f bb5695 0885a1 f3f3f2 c8c8c8 a0a0a0 7a7a79 555555 343434".split()
    lin = lambda h: [((c / 255 + .055) / 1.055) ** 2.4 if c > 10.3 else c / 255 / 12.92 for c in bytes.fromhex(h)]
    def mt(n, c, met=0, ro=1.0):
        a = bpy.data.materials.get("LIGHT_ch_" + n)
        if a: return a
        a = bpy.data.materials.new("LIGHT_ch_" + n); a.use_nodes = True; b = a.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Metallic"].default_value = met; b.inputs["Roughness"].default_value = ro; b.inputs["Specular IOR Level"].default_value = .5 if met else 0; return a
    def quad(n, ctr, sx, sy, q, mat):
        me = bpy.data.meshes.new("LIGHT_" + n); me.from_pydata([q @ Vector(v) + Vector(ctr) for v in ((-sx, -sy, 0), (sx, -sy, 0), (sx, sy, 0), (-sx, sy, 0))], [], [(0, 1, 2, 3)]); me.materials.append(mat); col.objects.link(bpy.data.objects.new("LIGHT_" + n, me))
    def ball(n, ctr, r, mat):
        me = bpy.data.meshes.new("LIGHT_" + n); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=r); [setattr(f, "smooth", True) for f in bm.faces]; bm.to_mesh(me); me.materials.append(mat); o = bpy.data.objects.new("LIGHT_" + n, me); o.location = ctr; col.objects.link(o)
    from mathutils import Euler
    for n, (x, y, z, face) in C["charts"].items():   # face = heading the chart looks toward, degrees left of +Y
        if y > 3.6: z += ground.z(x, y)
        q = Euler((math.radians(62), 0, math.radians(face + 180))).to_matrix(); base = Vector((x, y, z)); rt = q @ Vector((1, 0, 0)); up = q @ Vector((0, 1, 0)); nn = q @ Vector((0, 0, 1))
        quad(n + "_back", base - nn * .002, .24, .17, q, mt("black", (.03, .03, .03)))
        for i, h in enumerate(P): quad(f"{n}_p{i}", base + rt * ((i % 6 - 2.5) * .075) + up * ((1.5 - i // 6) * .075), .034, .034, q, mt(h, lin(h)))
        quad(n + "_white", base + rt * -.42, .13, .17, q, mt("white", (.9, .9, .9))); ball(n + "_grey", base + rt * .42 + nn * .03, .12, mt("grey18", (.18, .18, .18))); ball(n + "_mirror", base + rt * .70 + nn * .03, .10, mt("mirror", (.9, .9, .9), 1, .02))
# ---- world
w = bpy.data.worlds.new("LIGHT_world"); w.use_nodes = True; T = w.node_tree; T.nodes.clear(); N, K2 = T.nodes, T.links
def nd(t, **k):
    n = N.new(t)
    for a, b in k.items(): setattr(n, a, b)
    return n
def m(op, *a):
    n = nd("ShaderNodeMath", operation=op)
    for i, x in enumerate(a): (K2.new(x, n.inputs[i]) if hasattr(x, "links") else setattr(n.inputs[i], "default_value", x))
    return n.outputs[0]
geo = nd("ShaderNodeTexCoord"); D0 = geo.outputs["Generated"]     # world: ray direction
sep = nd("ShaderNodeSeparateXYZ"); K2.new(D0, sep.inputs[0]); x, y, z = sep.outputs
# clouds drift like a flat layer: fast overhead, still at the horizon. Zero offset at the frame he looks up.
drift = nd("ShaderNodeValue", name="LIGHT_drift", label="drift"); dv = drift.outputs[0]; f0 = L.frame(C["drift_zero_s"])
for f in (1, L.FRAMES): dv.default_value = (f - f0) / L.FPS * C["drift_per_s"]; dv.keyframe_insert("default_value", frame=f)
act = T.animation_data.action
for fc in act.layers[0].strips[0].channelbags[0].fcurves:
    fc.extrapolation = "LINEAR"
    for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
zc = m("MAXIMUM", z, 0.0); dx, dy = C["drift_dir"]; k = m("MULTIPLY", dv, zc); xx = m("SUBTRACT", x, m("MULTIPLY", k, dx)); yy = m("SUBTRACT", y, m("MULTIPLY", k, dy))
hz = m("SQRT", m("ADD", m("MULTIPLY", xx, xx), m("MULTIPLY", yy, yy))); el = m("ARCTAN2", z, hz); yaw = m("ARCTAN2", m("MULTIPLY", xx, -1.0), yy)
u = m("SUBTRACT", .5, m("DIVIDE", yaw, 2 * math.pi)); H, P = J["tex_h"], J["padrows"]
v = m("MULTIPLY", m("DIVIDE", m("SUBTRACT", el, math.radians(J["el0"])), math.radians(90 - J["el0"])), (H - P) / H); v = m("MAXIMUM", v, 1.5 / H)
uv = nd("ShaderNodeCombineXYZ"); K2.new(u, uv.inputs[0]); K2.new(v, uv.inputs[1])
im = bpy.data.images.load(os.path.join(R, J["tex"])); im.name = "LIGHT_sky"; im.colorspace_settings.name = "Linear Rec.709"; im.use_half_precision = True
tex = nd("ShaderNodeTexImage", image=im, extension="REPEAT", interpolation="Linear"); K2.new(uv.outputs[0], tex.inputs[0])
# below the horizon: distant sunlit ground (only seen by stray bounces, HORIZON's geometry covers it for the eye)
mix = nd("ShaderNodeMix", data_type="RGBA"); K2.new(m("MINIMUM", m("MAXIMUM", m("DIVIDE", m("SUBTRACT", math.radians(-.3), z), .03), 0.0), 1.0), mix.inputs["Factor"]); K2.new(tex.outputs[0], mix.inputs["A"]); mix.inputs["B"].default_value = (*C["ground_radiance"], 1)
bg = nd("ShaderNodeBackground"); K2.new(mix.outputs["Result"], bg.inputs[0]); bg.inputs[1].default_value = 1
# the sun's disc, camera rays only (light from it comes from the lamp)
dist = nd("ShaderNodeVectorMath", operation="DISTANCE"); K2.new(D0, dist.inputs[0]); dist.inputs[1].default_value = sd
inside = m("LESS_THAN", dist.outputs["Value"], 2 * math.sin(math.radians(.533 / 4))); lp = nd("ShaderNodeLightPath"); on = m("MULTIPLY", inside, lp.outputs["Is Camera Ray"])
b2 = nd("ShaderNodeBackground"); mc = max(J["sun_color"]); b2.inputs[0].default_value = (*[c / mc for c in J["sun_color"]], 1); b2.inputs[1].default_value = C["disc_radiance"]
ms = nd("ShaderNodeMixShader"); K2.new(on, ms.inputs[0]); K2.new(bg.outputs[0], ms.inputs[1]); K2.new(b2.outputs[0], ms.inputs[2]); out = nd("ShaderNodeOutputWorld"); K2.new(ms.outputs[0], out.inputs[0])
sc.world = w; w.use_fake_user = True; w.cycles.sampling_method = "MANUAL"; w.cycles.sample_map_resolution = 1024
tmp = OUT[:-6] + ".tmp.blend"; bpy.ops.wm.save_as_mainfile(filepath=tmp); im.filepath = bpy.path.relpath(os.path.join(R, J["tex"])); bpy.ops.wm.save_mainfile(); os.replace(tmp, OUT); print("SAVED", OUT, im.filepath)
