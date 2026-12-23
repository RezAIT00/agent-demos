"""Many test stills in one Blender run, same look as tools/shoot.py.
python tools/ws.py gpu -- blender -b countries/is/is.blend --python shared/a3_multi.py -- tag 960x540 40 480 512 "545" "v:x,y,z:lx,ly,lz:lens:frame" ...   -> countries/<cc>/stills/<tag>_<n>.png and a sheet
A height written g12 is 12 m above the ground (v:100,900,g30:140,1000,g2:35:674).
fold:1529 = the fold camera of the film at that scene frame, at night, core as the only light.
Options: far=1 (MAIN + FAR only, as the other lands see it), cpu=1 (run it through ws.py cpu), az= el= exp= mb=1; a shot with @1 at the end (674@1, v:...@1) is the fold at night, core= watts and corez= height of its light"""
import sys, os, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import bpy, wscommon as ws
a = sys.argv[sys.argv.index("--") + 1:]
cc = os.path.basename(bpy.data.filepath)[:2]; SC = [o for o in ()]
tag, res, spp, shots = a[0], tuple(int(v) for v in a[1].split("x")), int(a[2]), a[3:]
sc = bpy.context.scene
ws.low_priority(); ws.gpu(sc, spp, res)
kw = dict(s.split("=") for s in shots if "=" in s and not s.startswith("v:")); shots = [s for s in shots if "=" not in s or s.startswith("v:")]
import json
hf = os.path.join(ws.ROOT, "countries", cc, "handoff.json"); sn = json.load(open(hf, encoding="utf-8"))["sun"] if os.path.exists(hf) else dict(az=285, el=14)          # the country's own sun
SUN = dict(az=float(kw.get("az", sn["az"])), el=float(kw.get("el", sn["el"])), exposure=float(kw.get("exp", 0))); ws.look(sc, **SUN)
if kw.get("cpu"): sc.cycles.device = "CPU"; sc.render.threads_mode = "FIXED"; sc.render.threads = 6          # quick small looks without the graphics queue
for c_ in [c_ for c_ in bpy.data.collections if not c_.library]:          # light twins or full detail, as in the film
    if c_.name == cc + "_FAR": c_.hide_render = kw.get("far", "0") != "1"
    if c_.name in (cc + "_NEAR", cc + "_CUT") and kw.get("far", "0") == "1": c_.hide_render = True
sc.render.use_motion_blur = kw.get("mb", "0") == "1"
sc.render.motion_blur_shutter = .4
def fold(f):
    """the land as the fold camera sees it at scene frame f (flight/flight_scene.json): camera, core and sky in the land's own frame, everything else of the world is missing"""
    from mathutils import Matrix, Quaternion, Vector
    e = json.load(open(os.path.join(ws.ROOT, "flight", "flight_scene.json")))[int(f) - 1]; w = e["wedges"][ws.CODES.index(cc)]; M = Matrix.Translation(w[:3]) @ Quaternion(w[3:7]).to_matrix().to_4x4(); I = M.inverted(); c = e["cam"]; C = I @ (Matrix.Translation(c[:3]) @ Quaternion(c[3:7]).to_matrix().to_4x4())
    ws.look(sc, **{**SUN, "exposure": e["exposure"] + float(kw.get("exp", 0))}); night(1.0, I @ Vector(e["core_pos"]), e["core_scale"], e["core_power"], M.to_3x3()[2]); sc.view_settings.exposure = e["exposure"] + float(kw.get("exp", 0)); o = ws.camera("SHOOT", (0, 0, 0), (0, 1, 0), c[7]); o.animation_data_clear(); o.rotation_mode = "QUATERNION"; o.matrix_world = C; print("FOLD", f, "camera in the land", [round(v, 1) for v in C.translation], "core", [round(v) for v in I @ Vector(e["core_pos"])]); return o
def night(n, core=None, size=1.0, power=1.0, up=(0, 0, 1)):
    """The fold: outside sun gone, deep twilight, the core glows at the wedge's own origin. Colours from world/grade.py NIGHT, light from world/assemble.py core_light."""
    ws.look(sc, **SUN); o = bpy.data.objects.get(cc + "_NIGHT"); c = bpy.data.objects.get("SHOOT_CORE")
    if o: o["night"] = n; o.update_tag()
    elif n > 0: print("no", cc + "_NIGHT")
    if c: bpy.data.objects.remove(c)
    if n <= 0: return
    bpy.data.objects["WS_SUN"].data.energy *= max(0., 1 - n) ** 2
    nt = sc.world.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    out, bg, tc, sep, ramp = N("ShaderNodeOutputWorld"), N("ShaderNodeBackground"), N("ShaderNodeTexCoord"), N("ShaderNodeSeparateXYZ"), N("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements; e[0].position, e[0].color = 0., (.055, .040, .048, 1); e[1].position, e[1].color = .55, (.0060, .0125, .034, 1); m = e.new(.12); m.color = (.026, .034, .066, 1)
    L(tc.outputs["Generated"], sep.inputs[0]); dt = N("ShaderNodeVectorMath"); dt.operation = "DOT_PRODUCT"; dt.inputs[1].default_value = tuple(up); L(tc.outputs["Generated"], dt.inputs[0]); L(dt.outputs["Value"], ramp.inputs[0]); L(ramp.outputs[0], bg.inputs[0]); L(bg.outputs[0], out.inputs[0])
    l = bpy.data.lights.new("SHOOT_CORE", "POINT"); l.energy, l.color, l.shadow_soft_size = (2.05e7 * power**.6 if core else float(kw.get("core", 1.7e7))) * n, tuple(a + (b - a) * min(max((power - 1) / 3, 0), 1) for a, b in zip((1., .54, .22), (1., .70, .42))), 41. * size
    l.use_nodes = True; T = l.node_tree; T.nodes.clear(); q, em, lo = T.nodes.new("ShaderNodeLightFalloff"), T.nodes.new("ShaderNodeEmission"), T.nodes.new("ShaderNodeOutputLight")
    q.inputs["Strength"].default_value, q.inputs["Smooth"].default_value = 1 / 430., (200. if core else 130.) ** 2; T.links.new(q.outputs["Linear"], em.inputs[1]); T.links.new(em.outputs[0], lo.inputs[0])
    c = bpy.data.objects.new("SHOOT_CORE", l); c.location = core or (0, 0, float(kw.get("corez", 120))); c.visible_camera = False; sc.collection.objects.link(c)
    b = bpy.data.objects.get("SHOOT_BALL")
    if b: bpy.data.objects.remove(b)
    if core:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=41. * size, location=core); b = bpy.context.object; b.name = "SHOOT_BALL"; b.visible_diffuse = b.visible_shadow = False; m = bpy.data.materials.new("SHOOT_BALL"); m.use_nodes = True; m.node_tree.nodes.clear(); q = m.node_tree.nodes.new("ShaderNodeEmission"); q.inputs[0].default_value = (1, .45, .12, 1); q.inputs[1].default_value = 5; r = m.node_tree.nodes.new("ShaderNodeOutputMaterial"); m.node_tree.links.new(q.outputs[0], r.inputs[0]); b.data.materials.append(m)
out = os.path.join(ws.ROOT, "countries", cc, "stills")
os.makedirs(out, exist_ok=True)
def spot(v, dg):
    """x,y,z or x,y,g12 = 12 m above the ground there"""
    v = v.split(",")
    if v[2][0] != "g": return [float(q) for q in v]
    x, y = float(v[0]), float(v[1]); T = [o for o in bpy.data.objects if o.type == "MESH" and "terrain" in o.name and o.name.startswith(cc)]; z = [h[1][2] for h in (o.ray_cast((x, y, 900), (0, 0, -1), depsgraph=dg) for o in T) if h[0]]
    return [x, y, max(z or [0]) + float(v[2][1:] or 0)]
was = 0.
for k_, s in enumerate(shots):
    t = time.time(); s, _, n = s.partition("@"); n = float(n or 0)
    if (n or was) and not s.startswith("fold:"): night(n)
    was = n or s.startswith("fold:")
    if s.startswith("fold:"):
        f = float(s[5:]); sc.frame_set(int(f)); sc.camera = fold(f); nm = f"{tag}_fold{int(f)}"
    elif s.startswith("v:"):
        _, p, l, lens, f = s.split(":")
        sc.frame_set(int(f)); dg = bpy.context.evaluated_depsgraph_get(); sc.camera = ws.camera("SHOOT", spot(p, dg), spot(l, dg), float(lens)); nm = f"{tag}_v{k_}"
    else:
        sc.frame_set(int(s)); sc.camera = bpy.data.objects[cc + "_cam"]; nm = f"{tag}_{int(s):04d}" + ("n" if n else "")
    sc.render.filepath = os.path.join(out, nm + ".png")
    bpy.ops.render.render(write_still=True)
    print(f"SHOT {nm} {time.time() - t:.1f}s", flush=True)
