"""World Slices XL - shared constants, rig maths, look and helpers. 1 Blender unit = 1 metre.
Owner: orchestrator. Import it, don't edit it. Ask for changes in your report.
"""
import os, sys, math, json
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CODES = ["jp", "eg", "is", "br", "us", "in", "au", "ke"]          # clockwise seen from above
NAMES = dict(jp="Japan", eg="Egypt", **{"is": "Iceland"}, br="Brazil", us="United States",
             **{"in": "India"}, au="Australia", ke="Kenya")
R, R_IN = 1200.0, 60.0                 # disc radius, core opening radius
HALF = math.radians(22.5)              # half angle of a wedge
HINGE = R * math.cos(HALF)             # fold hinge: the rim chord, 1108.66 m
GAP = 150.0                            # radial push-out during the country flight -> 115 m gap
FPS, F_END = 30, 1800
SEG = dict(open=(1, 150), jp=(151, 300), eg=(301, 450), **{"is": (451, 600)}, br=(601, 750),
           us=(751, 900), **{"in": (901, 1050)}, au=(1051, 1200), ke=(1201, 1350),
           fold=(1351, 1620), ret=(1621, 1800))
GATE_R = 700.0                         # where the camera crosses each gap, metres along the cut face
GATE_Z = dict(jp=45.0, eg=-32.0, **{"is": 15.0}, br=-28.0, us=15.0, **{"in": -32.0}, au=15.0, ke=-30.0)
GATE_SPEED = 120.0                     # m/s through every gate, heading straight across the gap


def low_priority():
    if sys.platform == "win32":
        import ctypes
        k = ctypes.windll.kernel32
        k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
    else:
        os.nice(10)


# ---------- wedge space ----------
# Local frame of every country: origin = disc centre, +Y = outward to the rim, +X = clockwise
# (towards the NEXT country), Z up, ground datum z = 0. The camera enters over the -X face, leaves over +X.
def wedge_matrix(cc, gap=0.0, fold=0.0, lift=0.0):
    """Local -> world. fold in radians: 0 = flat disc, pi/2 = tips straight down, land facing the axis."""
    k = CODES.index(cc)
    return (Matrix.Rotation(-math.radians(45.0 * k), 4, "Z") @ Matrix.Translation((0, gap + HINGE, lift))
            @ Matrix.Rotation(fold, 4, "X") @ Matrix.Translation((0, -HINGE, 0)))


def gate(cc, side):
    """(position, heading) of the entry ('in') or exit ('out') gate in cc's local space at GAP."""
    s = -1.0 if side == "in" else 1.0
    z = GATE_Z[cc] if side == "in" else GATE_Z[CODES[(CODES.index(cc) + 1) % 8]]
    along = Vector((s * math.sin(HALF), math.cos(HALF), 0))
    out = Vector((s * math.cos(HALF), -math.sin(HALF), 0))
    return along * GATE_R + out * (GAP * math.sin(HALF)) + Vector((0, 0, z)), out * (1.0 if side == "out" else -1.0)


def half_width(y):
    return y * math.tan(HALF)


# ---------- files and collections ----------
def fresh(cc=None):
    low_priority()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps, sc.frame_start, sc.frame_end = FPS, 1, F_END
    sc.unit_settings.system = "METRIC"
    return collections(cc) if cc else None


def collections(cc):
    """WEDGE_<cc> > <cc>_MAIN (always on), <cc>_NEAR (hero-shot detail), <cc>_CUT (cut-face content)."""
    def get(name, parent):
        c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
        if name not in parent.children:
            parent.children.link(c)
        return c
    root = get("WEDGE_" + cc, bpy.context.scene.collection)
    return {n: get(f"{cc}_{n}", root) for n in ("MAIN", "NEAR", "CUT")}


def link(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


# ---------- render ----------
def gpu(sc, spp=64, res=(1920, 1080), noise=0.03):
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices() if hasattr(prefs, "refresh_devices") else prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    r, c = sc.render, sc.cycles
    r.engine = "CYCLES"
    c.device = "GPU"
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold = spp, True, noise
    c.use_denoising, c.denoiser, c.denoising_input_passes = True, "OPENIMAGEDENOISE", "RGB_ALBEDO_NORMAL"
    if hasattr(c, "denoising_use_gpu"):
        c.denoising_use_gpu = True
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 6, 2, 3
    c.transmission_bounces, c.transparent_max_bounces, c.volume_bounces = 5, 12, 1
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6.0
    r.use_persistent_data = True
    r.resolution_x, r.resolution_y, r.resolution_percentage = res[0], res[1], 100
    r.image_settings.file_format = "PNG"
    print("RENDER DEVICE:", c.device, [d.name for d in prefs.devices if d.use], flush=True)


def look(sc, cc=None, az=285.0, el=14.0, sun=5.5, sky=0.07, exposure=0.0, clouds=True):
    """Golden-hour sun and sky. az = degrees clockwise from the wedge's outward direction (+Y), el = elevation.
    cc=None works in world space. Country .blends are lit in their own local space, so no rotation is needed."""
    vs = sc.view_settings
    vs.view_transform = "AgX"
    vs.look = "AgX - Medium High Contrast"
    vs.exposure = exposure
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
    ob = bpy.data.objects.get("WS_SUN")
    if not ob:
        ob = bpy.data.objects.new("WS_SUN", bpy.data.lights.new("WS_SUN", "SUN"))
        sc.collection.objects.link(ob)
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = d.to_track_quat("Z", "Y")
    warm = min(1.0, max(0.0, (el - 2) / 40))
    ob.data.energy, ob.data.angle = sun, math.radians(0.6)
    ob.data.color = (1.0, 0.68 + 0.27 * warm, 0.42 + 0.46 * warm)
    w = bpy.data.worlds.get("WS_WORLD") or bpy.data.worlds.new("WS_WORLD")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out, bg, tex = (nt.nodes.new(t) for t in ("ShaderNodeOutputWorld", "ShaderNodeBackground", "ShaderNodeTexSky"))
    kinds = [i.identifier for i in tex.bl_rna.properties["sky_type"].enum_items]
    tex.sky_type = next(k for k in ("MULTIPLE_SCATTERING", "NISHITA", "SINGLE_SCATTERING") if k in kinds)
    tex.sun_disc = False
    tex.sun_elevation, tex.sun_rotation = e, a
    bg.inputs[1].default_value = sky
    nt.links.new(tex.outputs[0], bg.inputs[0])
    nt.links.new(bg.outputs[0], out.inputs[0])
    if clouds and not bpy.data.objects.get("WS_CLOUD_STUB"):
        me = bpy.data.meshes.new("WS_CLOUD_STUB")
        s = 60000
        me.from_pydata([(-s, -s, -900), (s, -s, -900), (s, s, -900), (-s, s, -900)], [], [(0, 1, 2, 3)])
        m = bpy.data.materials.new("WS_CLOUD_STUB")
        m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.82, .84, .88, 1)
        m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
        me.materials.append(m)
        o = bpy.data.objects.new("WS_CLOUD_STUB", me)
        sc.collection.objects.link(o)
    return ob


def camera(name, pos, target, lens=24.0, roll=0.0):
    cam = bpy.data.objects.get(name) or bpy.data.objects.new(name, bpy.data.cameras.new(name))
    if not cam.users_collection:
        bpy.context.scene.collection.objects.link(cam)
    q = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y")
    cam.matrix_world = Matrix.Translation(pos) @ q.to_matrix().to_4x4() @ Matrix.Rotation(math.radians(roll), 4, "Z")
    cam.data.lens, cam.data.clip_start, cam.data.clip_end = lens, 0.2, 90000
    return cam


def save(path):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, path), compress=True)
