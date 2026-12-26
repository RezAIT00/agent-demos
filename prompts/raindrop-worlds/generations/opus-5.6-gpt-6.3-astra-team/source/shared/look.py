"""RAINDROP WORLDS: every render setting of the film lives here. Owner: director. Nobody else sets exposure, view transform, look, sampling, bounces.
Want a change? One line in team/requests.md ("[HH:MM] world -> director: ...").

Colour across the joins (important):
- The whole film has ONE view transform (AgX), ONE look and NO white balance. Only exposure differs per world (EXPOSURE below).
- A plate is saved twice: p_####.png (tone-mapped, for eyes) and p_####.exr (scene-linear, for the portal material).
  Show the .exr as pure emission with strength = plate_gain(old, new, frame). Then the join is exact. A PNG shown as emission is tone-mapped twice: washed out, visible pop.
- Put that gain on a Value node named "RW_plate_gain" (custom property on the material/node tree: rw_plate = "<new world>").
  look.apply() finds every such node and sets/keyframes it, so nobody has to do the maths.
"""
import bpy, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES, FPS = (1080, 1350), 30
ORDER = ["window", "insideout", "seawall", "dewstring", "frozenrain", "kaleido", "eye"]
RANGE = {"window": (1, 135), "insideout": (136, 420), "seawall": (421, 690), "dewstring": (691, 960), "frozenrain": (961, 1260), "kaleido": (1261, 1470), "eye": (1471, 1800)}
PLATES = {w: (1756, 1800) if w == "window" else (a-45, a-1) for w, (a, b) in RANGE.items()}
PREFIX = {"window": "WN_", "insideout": "IO_", "seawall": "SW_", "dewstring": "DS_", "frozenrain": "FR_", "kaleido": "KL_", "eye": "EY_"}
QUEUE = {"window": "rain-a", "insideout": "rain-a", "seawall": "rain-a", "dewstring": "rain-a", "frozenrain": "rain-b", "kaleido": "rain-b", "eye": "rain-b", "director": "rain-b"}

VIEW, LOOK = "AgX", "AgX - Medium High Contrast"
# exposure in stops: a number, or keys [(frame, ev), ...] (linear between keys). Light your world for its number.
EXPOSURE = {"window": 0.0, "insideout": 0.0, "seawall": 0.0, "dewstring": 0.0, "frozenrain": 0.0, "kaleido": 0.0, "eye": 0.0}
SPP = {"seawall": 64}                      # final samples per world, default 128 (seawall 64 = provisional, until the 64/128 crop comparison)
# bounces per world: total, diffuse, glossy, transmission, transparent; clamp = indirect clamp (0 = off)
BOUNCES = {"default": dict(max=8, diffuse=2, glossy=4, transmission=8, transparent=16, clamp=10.0),
           "window": dict(max=12, diffuse=1, glossy=4, transmission=12, transparent=16, clamp=10.0),
           "seawall": dict(max=8, diffuse=1, glossy=4, transmission=8, transparent=16, clamp=10.0),
           "dewstring": dict(max=12, diffuse=2, glossy=4, transmission=12, transparent=24, clamp=10.0),
           "frozenrain": dict(max=12, diffuse=1, glossy=5, transmission=12, transparent=16, clamp=10.0),
           "kaleido": dict(max=24, diffuse=1, glossy=24, transmission=8, transparent=16, clamp=20.0),
           "eye": dict(max=10, diffuse=2, glossy=4, transmission=10, transparent=16, clamp=10.0)}
SHUTTER = []                               # [(first, last, shutter)]: the ONLY frames with motion blur, max 0.15

def lerp_keys(v, f):
    if not isinstance(v, (list, tuple)): return float(v)
    if f <= v[0][0]: return float(v[0][1])
    for (a, x), (b, y) in zip(v, v[1:]):
        if f <= b: return x+(y-x)*(f-a)/(b-a)
    return float(v[-1][1])

def world_of_frame(f):
    f = (f-1) % 1800+1
    return next(w for w, (a, b) in RANGE.items() if a <= f <= b)

def exposure(world, frame): return lerp_keys(EXPOSURE[world], frame)
def plate_gain(old, new, frame):
    """emission strength that makes a linear plate of world `new` look identical inside world `old`"""
    return 2.0**(exposure(new, frame)-exposure(old, frame))

def gpu(scene):
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for b in ("OPTIX", "CUDA"):
        try: prefs.compute_device_type = b
        except TypeError: continue
        prefs.refresh_devices() if hasattr(prefs, "refresh_devices") else prefs.get_devices()
        if any(d.type == b for d in prefs.devices): break
    for d in prefs.devices: d.use = d.type == prefs.compute_device_type
    scene.render.engine = "CYCLES"; scene.cycles.device = "GPU"
    print("RENDER DEVICE:", scene.cycles.device, prefs.compute_device_type, [d.name for d in prefs.devices if d.use], flush=True)
    if not any(d.use for d in prefs.devices): raise SystemExit("NO GPU")

def base(s, world):
    r = s.render; r.engine = "CYCLES"; r.resolution_x, r.resolution_y = RES; r.pixel_aspect_x = r.pixel_aspect_y = 1; r.fps = FPS; r.fps_base = 1
    a, b = RANGE[world]; s.frame_start, s.frame_end = a, b; s.unit_settings.system = "METRIC"; s.display_settings.display_device = "sRGB"
    v = s.view_settings; v.view_transform = VIEW; v.look = LOOK; v.gamma = 1; v.use_white_balance = False
    if hasattr(v, "use_curve_mapping"): v.use_curve_mapping = False
    png(s)

def png(s):
    i = s.render.image_settings; i.file_format = "PNG"; i.color_mode = "RGB"; i.color_depth = "8"; i.compression = 30
def exr(s):
    i = s.render.image_settings; i.file_format = "OPEN_EXR"; i.color_mode = "RGB"; i.color_depth = "16"; i.exr_codec = "ZIP"

def sampling(s, world, spp=None, final=True):
    c = s.cycles; c.samples = spp or (SPP.get(world, 128) if final else 32)
    c.use_adaptive_sampling = True; c.adaptive_threshold = .01 if final else .03; c.adaptive_min_samples = min(c.samples, 32 if final else 12)
    c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_prefilter = "ACCURATE"; c.denoising_quality = "HIGH"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    if hasattr(c, "denoising_use_gpu"): c.denoising_use_gpu = True

def quality(s, world):
    r, c, b = s.render, s.cycles, {**BOUNCES["default"], **BOUNCES.get(world, {})}
    c.max_bounces = b["max"]; c.diffuse_bounces = b["diffuse"]; c.glossy_bounces = b["glossy"]; c.transmission_bounces = b["transmission"]; c.transparent_max_bounces = b["transparent"]; c.volume_bounces = 0
    c.sample_clamp_direct = 0; c.sample_clamp_indirect = b["clamp"]; c.caustics_reflective = c.caustics_refractive = False; c.blur_glossy = .3
    c.use_light_tree = True; c.use_animated_seed = True; c.volume_step_rate = 2; c.volume_max_steps = 128
    c.use_auto_tile = False; c.film_exposure = 1; c.pixel_filter_type = "BLACKMAN_HARRIS"; c.filter_width = 1.1; c.texture_limit_render = "OFF"
    r.use_persistent_data = True; r.use_motion_blur = False; r.film_transparent = False; r.use_simplify = False; r.use_sequencer = False; r.use_compositing = False
    r.use_overwrite = True; r.use_placeholder = False; r.use_border = False; r.threads_mode = "FIXED"; r.threads = 8
    for cam in bpy.data.cameras: cam.dof.use_dof = False
    n = 0
    for m in bpy.data.materials:
        if m.get("rw_real_light"): continue             # set mat["rw_real_light"] = True on the few emitters that must light the scene
        if m.cycles.emission_sampling != "NONE": m.cycles.emission_sampling = "NONE"; n += 1
    if n: print("emission sampling off on", n, "materials")

def frame_look(s, world, f):
    """everything that depends on the frame; run.py calls it before every render"""
    s.view_settings.exposure = exposure(world, f); n = 0
    trees = [(m, m.node_tree) for m in bpy.data.materials if m.node_tree]+[(g, g) for g in bpy.data.node_groups]
    for owner, t in trees:
        node = t.nodes.get("RW_plate_gain")
        if node:
            new = owner.get("rw_plate") or t.get("rw_plate") or ORDER[(ORDER.index(world)+1) % 7]
            node.outputs[0].default_value = plate_gain(world, new, f); n += 1
    sh = next((x for a, b, x in SHUTTER if a <= f <= b), 0); s.render.use_motion_blur = sh > 0
    if sh: s.render.motion_blur_shutter = min(sh, .15)
    return n

def apply(s, world, spp=None, final=False):
    base(s, world); quality(s, world); sampling(s, world, spp, final)
    s["rw_world"] = world
    if s.camera and s.camera.data.sensor_width != 36: print("WARNING camera sensor is", s.camera.data.sensor_width, "(contract: 36)")

def pack():
    """self-contained file: everything local and packed; only the plates may stay external (relative path). Returns the list of problems."""
    ids = lambda: [i for c in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.node_groups, bpy.data.collections, bpy.data.curves, bpy.data.lights, bpy.data.textures, bpy.data.actions) for i in c]
    for i in ids():
        if i.library: i.make_local()
    for i in ids(): i.use_fake_user = False
    print("PACK purged", bpy.data.orphans_purge(do_recursive=True)); bad = []
    for i in list(bpy.data.images):
        if i.source == "VIEWER" or i.type == "RENDER_RESULT": continue
        if "plates" in i.filepath.replace("\\", "/").split("/"):
            if bpy.data.filepath: i.filepath = bpy.path.relpath(bpy.path.abspath(i.filepath))
            print("PACK external plate:", i.source, i.filepath); continue
        if i.source == "SEQUENCE": bad.append((i.name, i.filepath, "SEQUENCE that is not a plate")); continue
        if i.source in {"FILE", "TILED"} and not i.packed_file:
            try: i.pack()
            except Exception as e: bad.append((i.name, i.filepath, str(e)[:80]))
        if i.source == "FILE" and not i.packed_file: bad.append((i.name, i.filepath, "NOT PACKED"))
    for l in list(bpy.data.libraries): bpy.data.libraries.remove(l)
    if bpy.data.cache_files: bad.append(("CACHEFILES", len(bpy.data.cache_files), ""))
    for f in bpy.data.fonts:
        if f.filepath != "<builtin>" and not f.packed_file: f.pack()
    print("PACK images", sum(bool(i.packed_file) for i in bpy.data.images), "problems", bad)
    return bad

def skin_fine(M=300, N=768):
    """The burst's water skin has 90 rings, about 5 per ripple: it bends the picture in angles. Same formula, more points: replace the mesh,
    keep attributes s, a, side, material, modifier, keys. On by default since 25.12. (RW_SKIN=0 switches it off). Safe to run twice."""
    import bpy, os, numpy as np
    if os.environ.get("RW_SKIN", "2") not in ("1", "2"): return 0
    n = 0
    for o in bpy.data.objects:
        if not o.name.startswith("PORTAL_skin_") or o.type != "MESH" or len(o.data.vertices) >= 2*M*N: continue
        old = o.data; i, j = np.meshgrid(np.arange(M), np.arange(N), indexing="ij"); one = np.ones(M*N, np.float32)
        S = np.tile(((i/(M-1))**1.8).ravel(), 2).astype(np.float32); A = np.tile((j/N*2*np.pi).ravel(), 2).astype(np.float32); D = np.concatenate([one, -one])
        ix = lambda b, a, c: b*M*N+a*N+c % N
        a, c = [v.ravel() for v in np.meshgrid(np.arange(M-1), np.arange(N), indexing="ij")]; k = np.arange(N); z = np.zeros(N, int)
        F = np.concatenate([np.stack([ix(0, a, c), ix(0, a+1, c), ix(0, a+1, c+1), ix(0, a, c+1)], 1), np.stack([ix(1, a, c), ix(1, a, c+1), ix(1, a+1, c+1), ix(1, a+1, c)], 1),
                            np.stack([ix(0, z, k), ix(0, z, k+1), ix(1, z, k+1), ix(1, z, k)], 1), np.stack([ix(0, z+M-1, k), ix(1, z+M-1, k), ix(1, z+M-1, k+1), ix(0, z+M-1, k+1)], 1)]).astype(np.int32)
        me = bpy.data.meshes.new(old.name+"_fine"); me.vertices.add(2*M*N); me.loops.add(F.size); me.polygons.add(len(F))
        me.vertices.foreach_set("co", np.zeros(6*M*N, np.float32)); me.loops.foreach_set("vertex_index", F.ravel()); me.polygons.foreach_set("loop_start", np.arange(0, F.size, 4, dtype=np.int32))
        me.update(calc_edges=True); me.shade_smooth()
        for q, v in (("s", S), ("a", A), ("side", D)): me.attributes.new(q, "FLOAT", "POINT").data.foreach_set("value", v)
        for m in old.materials: me.materials.append(m)
        o.data = me; n += 1
    return n

def skin_pad(pad=.035, ramp=.003):
    """Only the FRONT of the burst's water skin ripples, around zero: front and back cut through each other along lines (= cracks, found by
    seawall 25.12.). Move the front by pad towards the lens, from 0 at the rim to full at s = ramp. A flat pane does not bend the view, only
    the ripples do. Skips skins that already have a second modifier. On by default since 25.12. (RW_SKIN=0 or 1 switches it off)."""
    import bpy, os
    if os.environ.get("RW_SKIN", "2") != "2": return 0
    n = 0
    for o in bpy.data.objects:
        if not o.name.startswith("PORTAL_skin_") or o.type != "MESH" or len(o.modifiers) != 1: continue
        g = bpy.data.node_groups.get("LOOK_skin_pad")
        if g is None:
            g = bpy.data.node_groups.new("LOOK_skin_pad", "GeometryNodeTree")
            for io in ("INPUT", "OUTPUT"): g.interface.new_socket("Geometry", in_out=io, socket_type="NodeSocketGeometry")
            N = g.nodes.new; L = g.links.new; gi, go, st, c = N("NodeGroupInput"), N("NodeGroupOutput"), N("GeometryNodeSetPosition"), N("ShaderNodeCombineXYZ")
            def at(name): q = N("GeometryNodeInputNamedAttribute"); q.data_type = "FLOAT"; q.inputs["Name"].default_value = name; return q.outputs["Attribute"]
            def ma(op, a, b):
                q = N("ShaderNodeMath"); q.operation = op
                for k, v in enumerate((a, b)):
                    if isinstance(v, (int, float)): q.inputs[k].default_value = v
                    else: L(v, q.inputs[k])
                return q.outputs[0]
            h = ma("MULTIPLY", ma("MAXIMUM", at("side"), 0.), ma("MULTIPLY", ma("MINIMUM", ma("DIVIDE", at("s"), ramp), 1.), pad))
            L(h, c.inputs[2]); L(c.outputs[0], st.inputs["Offset"]); L(gi.outputs[0], st.inputs["Geometry"]); L(st.outputs[0], go.inputs[0])
        o.modifiers.new("skin_pad", "NODES").node_group = g; n += 1
    return n

def burst_fix():
    """The water skin of the burst has zero thickness on its first frame (X-9): front and back coincide, light enters the water and never
    leaves it, and the whole picture is zoomed by 1.33 for one frame. Show the skin from X-8 on, where it has thickness. Safe to run twice."""
    import bpy; n = 0; fine = skin_fine()
    pad = skin_pad()
    if fine or pad: print("SKIN fine:", fine, "pad:", pad, flush=True)
    for o in bpy.data.objects:
        if not o.name.startswith("PORTAL_skin_"): continue
        X = int(o.name[12:].split(".")[0]); n += 1
        for f, h in ((X-9, True), (X-8, False)):
            o.hide_render = o.hide_viewport = h; o.keyframe_insert("hide_render", frame=f); o.keyframe_insert("hide_viewport", frame=f)
    return n
