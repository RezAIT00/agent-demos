"""Builds the master scene from publish/*.blend (one linked collection per area) and greybox stand-ins for areas not published yet. ASM owns this file.
  python tools/q.py gpu -- blender -b -Y --factory-startup --python core/assemble.py -- --frames 60,300 --out stills/ME [options]
  --only A,B    link only these areas      --skip A,B    leave areas out      --with AREA=path.blend   use an unpublished work file for an area
  --spp 48  --scale 50  --q draft|still|final   --cam x,y,z,yaw,pitch[,hfov]  free camera (yaw + = left of +Y), repeat --cam for more views   --ev N exposure for --cam
  --exr  write scene-linear half-float EXR for post/still.py instead of a JPEG (add --layers for denoiser passes)
  --camera file.json  another eye path   --noblur  no motion blur   --clay   --save path.blend (no render)   --times  time and memory per still   --nogrey  leave gaps empty
A broken publish is reported ("!! AREA ...") and replaced by its grey box, it never stops a render. Validate your own file with core/check.py."""
import bpy, sys, os, json, math, time
from mathutils import Quaternion, Matrix, Vector
if sys.platform == "win32":
    import ctypes; ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "core")); import layout as L, ground, settings, check
from settings import gpu
AREAS = "SHELL EXTERIOR DOOR LIVING KITCHEN PROPS LAWN TREES PLANTS YARD HORIZON LIGHT BODY LIFE".split()
av = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
def opt(n, d=None): return av[av.index("--" + n) + 1] if "--" + n in av else d
def opts(n): return [av[i + 1] for i, x in enumerate(av) if x == "--" + n]
only = opt("only"); only = only.split(",") if only else AREAS; skip = (opt("skip") or "").split(",")
over = dict(x.split("=", 1) for x in opts("with")); PROBLEMS = []
def problem(t): PROBLEMS.append(t); print("!!", t, flush=True)

def greybox(sc, have):
    def mat(n, c):
        m = bpy.data.materials.get("gb_" + n) or bpy.data.materials.new("gb_" + n); m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*c, 1); return m
    def box(area, n, x0, x1, y0, y1, z0, z1, c):
        if area in have: return
        x0, x1 = sorted((x0, x1)); y0, y1 = sorted((y0, y1)); v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        me = bpy.data.meshes.new(n); me.from_pydata(v, [], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
        me.materials.append(mat(area, c)); sc.collection.objects.link(bpy.data.objects.new("gb_" + n, me))
    R, D, W, K = L.ROOM, L.DOOR, L.WIN_LIVING, L.WIN_KITCHEN; w = (.75, .73, .69); T = .12
    box("SHELL", "floor", R["x0"], R["x1"], R["y0"], 0, -.1, 0, (.35, .22, .13)); box("SHELL", "ceil", R["x0"], R["x1"], R["y0"], 0, R["ceil"], R["ceil"] + .1, w)
    box("SHELL", "left", R["x0"] - T, R["x0"], R["y0"], 0, 0, R["ceil"], w); box("SHELL", "right", R["x1"], R["x1"] + T, R["y0"], 0, 0, R["ceil"], w)
    H = L.HALL
    box("SHELL", "far1", R["x0"], H["x0"], R["y0"] - T, R["y0"], 0, R["ceil"], w); box("SHELL", "far2", H["x1"], R["x1"], R["y0"] - T, R["y0"], 0, R["ceil"], w)
    box("SHELL", "far3", H["x0"], H["x1"], R["y0"] - T, R["y0"], H["h"], R["ceil"], w); box("SHELL", "hall", H["x0"] - .3, H["x1"] + .3, R["y0"] - 2.6, R["y0"] - 2.5, 0, 2.5, w)
    xs = [R["x0"], W["x"] - W["w"] / 2, W["x"] + W["w"] / 2, -D["w"] / 2, D["w"] / 2, K["x"] - K["w"] / 2, K["x"] + K["w"] / 2, R["x1"]]
    for i in (0, 2, 4, 6): box("SHELL", f"back{i}", xs[i], xs[i + 1], -.16, 0, 0, R["ceil"], w)
    for q, a in ((W, 1), (K, 5)): box("SHELL", f"sill{a}", xs[a], xs[a + 1], -.16, 0, 0, q["z0"], w); box("SHELL", f"head{a}", xs[a], xs[a + 1], -.16, 0, q["z1"], R["ceil"], w)
    box("SHELL", "doorhead", xs[3], xs[4], -.16, 0, D["h"], R["ceil"], w)
    C = L.CHAIR; box("LIVING", "seat", C["x"] - .38, C["x"] + .38, C["y"] - .4, C["y"] + .35, .1, C["seat_z"], (.2, .25, .3)); box("LIVING", "back", C["x"] - .38, C["x"] + .38, C["y"] - .55, C["y"] - .4, .1, 1.0, (.2, .25, .3))
    box("LIVING", "table", -2.15, -1.15, -3.2, -2.7, .36, .42, (.3, .18, .1)); box("LIVING", "sofa", -3.55, -2.7, -3.6, -1.6, .05, .75, (.4, .4, .38))
    Q = L.KITCHEN; box("KITCHEN", "back", *Q["back_run_x"], -.16 - Q["depth"], -.16, 0, Q["counter_z"], (.6, .6, .58)); box("KITCHEN", "right", 4.4 - Q["depth"], 4.4, *Q["right_run_y"], 0, Q["counter_z"], (.6, .6, .58)); box("KITCHEN", "fridge", 3.65, 4.4, -4.6, -3.75, 0, 1.8, (.7, .7, .72))
    box("KITCHEN", "dining", L.DINING["x"] - .6, L.DINING["x"] + .6, L.DINING["y"] - .4, L.DINING["y"] + .4, .7, .74, (.4, .25, .14))
    A = L.PATIO; box("EXTERIOR", "patio", A["x0"], A["x1"], A["y0"], A["y1"], -.3, A["z"], (.5, .49, .46))
    E = L.HOUSE_EXT; box("EXTERIOR", "roof", E["x0"] - .5, E["x1"] + .5, -7, E["eave_over"], E["eave_z"], E["eave_z"] + .18, (.2, .18, .17)); box("EXTERIOR", "wl", E["x0"], R["x0"] - T, -.2, 0, -.3, 2.72, w); box("EXTERIOR", "wr", R["x1"] + T, E["x1"], -.2, 0, -.3, 2.72, w)
    if "LAWN" not in have:
        n = 60; g = lambda i, a, b: a + (b - a) * i / n; vs = [(g(i, -14, 14), g(j, 3.6, 30), ground.z(g(i, -14, 14), g(j, 3.6, 30))) for j in range(n + 1) for i in range(n + 1)]
        me = bpy.data.meshes.new("lawn"); me.from_pydata(vs, [], [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]); me.materials.append(mat("LAWN", (.09, .16, .04))); sc.collection.objects.link(bpy.data.objects.new("gb_lawn", me))
    F = L.FENCE; f = (.32, .25, .18)
    box("YARD", "fl", F["left_x"] - .05, F["left_x"], 0, F["rear_y"], -.25, F["h"] - .2, f); box("YARD", "fr", F["right_x"], F["right_x"] + .05, 0, F["rear_y"], -.25, F["h"] - .2, f); box("YARD", "fb", F["left_x"], F["right_x"], F["rear_y"], F["rear_y"] + .05, -.25, F["h"] - .2, f)
    S = L.SHED; box("YARD", "shed", S["x"] - 1.2, S["x"] + 1.2, S["y"] - .95, S["y"] + .95, -.2, 2.1, (.35, .4, .4)); box("YARD", "tab", L.PATIO_SET["x"] - .6, L.PATIO_SET["x"] + .6, L.PATIO_SET["y"] - .4, L.PATIO_SET["y"] + .4, .5, .56, (.3, .3, .3))
    for t, r in ((L.HERO_TREE, 2.7), (L.TREE2, 1.5)):
        if "TREES" in have: break
        box("TREES", "trunk", t["x"] - .16, t["x"] + .16, t["y"] - .16, t["y"] + .16, -.2, t["h"] * .5, (.2, .14, .1)); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=(t["x"], t["y"], t["h"] - r)); bpy.context.object.data.materials.append(mat("leaf", (.08, .17, .04)))
    box("PLANTS", "bed", L.BED_LEFT["x0"], L.BED_LEFT["x1"], L.BED_LEFT["y0"], L.BED_LEFT["y1"], -.2, .5, (.1, .2, .06)); box("PLANTS", "bedp", *[L.BED_PATIO[k] for k in ("x0", "x1", "y0", "y1")], -.15, .4, (.1, .2, .06))

def inspect(area, objs):
    """cheap sanity pass over what an area brought in. Switches off what would spoil everybody's render, reports the rest"""
    for o in [x for x in objs if x]:
        if o.type == "CAMERA": problem(f"{area}: stray camera {o.name} (ignored)")
        elif o.type == "LIGHT" and o.data.type == "SUN" and area != "LIGHT": o.hide_render = True; problem(f"{area}: SUN light {o.name} switched off, only LIGHT has the sun")
        elif o.type == "LIGHT" and area != "LIGHT" and o.data.energy > 200: problem(f"{area}: strong lamp {o.name} {o.data.energy:.0f} W, agreed with LIGHT?")
        elif o.type == "MESH" and area not in ("HORIZON", "LIGHT", "LIFE") and max(o.dimensions) > 60: problem(f"{area}: {o.name} is {max(o.dimensions):.0f} m big, wrong units?")
        elif o.type == "MESH" and any(not math.isfinite(x) for r in o.matrix_world for x in r): o.hide_render = True; problem(f"{area}: {o.name} has a broken transform, switched off")

def keys(id_, path, frames, cols):
    """one keyframe per frame, written in bulk"""
    ad = id_.animation_data or id_.animation_data_create()
    if not ad.action:
        act = bpy.data.actions.new(id_.name + "_a"); slot = act.slots.new(id_.id_type, id_.name); act.layers.new("l").strips.new(type="KEYFRAME"); ad.action = act; ad.action_slot = slot
    bag = ad.action.layers[0].strips[0].channelbag(ad.action_slot, ensure=True)
    for i, vals in enumerate(cols):
        fc = bag.fcurves.new(path, index=i); fc.keyframe_points.add(len(frames)); fc.keyframe_points.foreach_set("co", [x for f, v in zip(frames, vals) for x in (f, v)])
        fc.keyframe_points.foreach_set("interpolation", [1] * len(frames)); fc.update()   # linear between frames

def eye(sc):
    j = json.load(open(os.path.join(ROOT, opt("camera", "core/camera.json"))))["data"]; cam = bpy.data.cameras.new("EYE"); o = bpy.data.objects.new("EYE", cam); sc.collection.objects.link(o); sc.camera = o
    cam.clip_start = .02; cam.clip_end = 3000; cam.sensor_width = 36; o.rotation_mode = "QUATERNION"; fr = list(range(1, len(j) + 1)); c = list(zip(*j))
    keys(o, "location", fr, c[:3]); keys(o, "rotation_quaternion", fr, c[3:7]); keys(cam, "lens", fr, [[18 / math.tan(math.radians(a) / 2) for a in c[7]]]); keys(cam, "dof.focus_distance", fr, [c[8]])
    try:
        pu = json.load(open(os.path.join(ROOT, "core", "eye.json")))["pupil_mm"]; assert len(pu) == len(j)   # VISION owns the pupil size and the exposure
        for r, v in zip(j, json.load(open(os.path.join(ROOT, "core", "eye.json"))).get("ev", [])): r[9] = v
    except Exception: pu = [5.0] * len(j)
    cam.dof.use_dof = True; cam.dof.aperture_blades = 0; keys(cam, "dof.aperture_fstop", fr, [[18 / math.tan(math.radians(a) / 2) / p for a, p in zip(c[7], pu)]])
    return j

def build(areas=None, grey=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; have = []; tm = []
    for a in AREAS:
        p = over.get(a) or os.path.join(ROOT, "publish", a + ".blend"); p = p if os.path.isabs(p) else os.path.join(ROOT, p)
        if a not in (areas or only) or a in skip: continue
        if not os.path.exists(p):
            if a in over: problem(f"{a}: {p} does not exist")
            continue
        t = time.time()
        try:
            c, w, _ = check.link(a, p)
            if not len(c.all_objects): raise ValueError("the collection is empty")
            inspect(a, list(c.all_objects)); sc.collection.children.link(c); have.append(a); c.hide_render = False
            if a == "LIGHT":
                if w: sc.world = w
                else: problem("LIGHT: no World in the file")
        except Exception as x: problem(f"{a}: NOT USED, grey box instead. {x}")
        tm.append(f"{a} {time.time() - t:.1f}")
    miss, healed = {}, {}
    for im in bpy.data.images:
        if not (im.library and im.source in ("FILE", "SEQUENCE", "MOVIE") and im.users and not im.packed_file) or os.path.isfile(bpy.path.abspath(im.filepath, library=im.library)): continue
        lib = os.path.basename(im.library.filepath); q = im.filepath.replace("\\", "/"); alt = os.path.join(ROOT, "assets", q.split("assets/", 1)[1]) if "assets/" in q else ""
        if os.path.isfile(alt): im.filepath = alt; healed.setdefault(lib, []).append(q)   # saved from another folder depth and then moved
        else: miss.setdefault(lib, []).append(im.filepath)
    for k, v in healed.items(): problem(f"{k}: {len(v)} texture paths are wrong (repaired for this render only): {v[0]}. Save with paths relative to publish/, i.e. //../assets/...")
    for k, v in miss.items(): problem(f"{k}: {len(v)} missing textures (pink): {v[:4]}")
    print("ASSEMBLED:", " ".join(have), "| grey:", " ".join(a for a in AREAS if a not in have), "| link s:", ", ".join(tm), flush=True)
    if grey and "--nogrey" not in av: greybox(sc, have)
    if "LIGHT" not in have or not sc.world:
        w = bpy.data.worlds.new("gb"); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes.get("Background") or w.node_tree.nodes.new("ShaderNodeBackground"); b.inputs[0].default_value = (.45, .6, .95, 1); b.inputs[1].default_value = 6.0
        s = bpy.data.lights.new("gb_sun", "SUN"); s.energy = 60; s.angle = .0093; s.color = (1, .87, .7); o = bpy.data.objects.new("gb_sun", s); sc.collection.objects.link(o)
        o.rotation_euler = (math.radians(-(90 - L.SUN["elevation_deg"])), 0, math.radians(L.SUN["azimuth_deg_left_of_Y"]))
    j = eye(sc); sc.frame_start, sc.frame_end, sc.render.fps = 1, L.FRAMES, L.FPS; sc.render.resolution_x, sc.render.resolution_y = L.RES
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "None"; settings.apply(sc); sc["have"] = " ".join(have)
    return sc, j

def fingerprint():
    """size and time of every file this scene is made of, to notice when something changes under a running render"""
    ps = {os.path.join(ROOT, "core", n) for n in ("camera.json", "eye.json", "settings.py", "assemble.py", "visibility.py")} | {bpy.path.abspath(l.filepath) for l in bpy.data.libraries}
    ps |= {bpy.path.abspath(i.filepath, library=i.library) for i in bpy.data.images if i.source in ("FILE", "SEQUENCE", "MOVIE", "TILED") and i.filepath and not i.packed_file and i.users}
    return {os.path.relpath(p, ROOT).replace(os.sep, "/"): [os.path.getsize(p), int(os.path.getmtime(p))] for p in sorted(map(os.path.normpath, ps)) if os.path.isfile(p)}

def free_cam(sc, v):
    e = sc.camera; e.animation_data_clear(); e.data.animation_data_clear(); e.location = v[:3]; e.data.angle = math.radians(v[5] if len(v) > 5 else 78); e.data.dof.use_dof = False
    e.rotation_quaternion = Quaternion((0, 0, 1), math.radians(v[3])) @ Quaternion((1, 0, 0), math.radians(90 + v[4]))

if __name__ == "__main__":
    t0 = time.time(); sc, cam = build(); gpu(sc); settings.apply(sc, opt("q", "draft"), int(opt("spp", 0)) or None, "--noblur" not in av); sc.render.resolution_percentage = int(opt("scale", 50)); print(f"built in {time.time() - t0:.1f}s")
    if "--clay" in av: m = bpy.data.materials.new("clay"); m.use_nodes = True; bpy.context.view_layer.material_override = m
    if opt("save"): bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, opt("save"))); sys.exit()
    out = os.path.join(ROOT, opt("out", "stills/tmp")); os.makedirs(out, exist_ok=True); ext = ".exr" if "--exr" in av else ".jpg"; bad = 0
    if ext == ".exr": settings.exr(sc, "--layers" in av)
    else: sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 92
    jobs = [(int(f), c) for c in (opts("cam") or [None]) for f in opt("frames", "60").split(",")]
    for f, fc in jobs:
        sc.frame_set(f); sc.view_settings.exposure = cam[f - 1][9]; name = f"f{f:04d}"
        if fc:
            v = [float(x) for x in fc.split(",")]; free_cam(sc, v); name = "cam_" + fc.replace(",", "_") + f"_f{f:04d}"; sc.view_settings.exposure = float(opt("ev", -3 if v[1] > 0 else 0))
        sc.render.filepath = os.path.join(out, name + ext); t = time.time()
        try: bpy.ops.render.render(write_still=True); print(f"STILL {sc.render.filepath} {time.time() - t:.1f}s", flush=True)
        except RuntimeError as x: bad += 1; problem(f"frame {f} failed: {str(x).strip()[:300]}")
    if PROBLEMS: print(f"{len(PROBLEMS)} PROBLEMS:"); [print("  !!", x) for x in PROBLEMS]
    sys.stdout.flush(); os._exit(1 if bad else 0)
