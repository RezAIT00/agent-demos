"""REFUGE shared helpers. Import from any seat script:

import sys; sys.path.insert(0, r"{{FOLDER}}/common")
import refuge_common as rc

Only the orchestrator edits this file. Units: metres. Z up. X = screen right. +Y = away from camera.
"""
import bpy, math, os, sys
from mathutils import Vector, Matrix

ROOT = r"{{FOLDER}}"
FPS = 24
F_START, F_END = 1, 720


def f(t):
    """film seconds -> frame number (t=0 is frame 1)"""
    return int(round(t * FPS)) + 1


# ------------------------------------------------------------------ anchors
BOLT_TIP = Vector((-0.170, -0.020, 0.960))     # drop hangs from here
IMPACT = Vector((-0.170, -0.020, 0.806))       # drop hits the crack on top of main hose
CONNECTOR = Vector((-0.300, 0.005, 0.930))     # yellow collar, main hose leaves it here
NEST_BASE = Vector((0.0, 0.0, 0.615))          # underside of nest, rests on main hose
NEST_RIM_Z = 0.700
NEST_RIM_R = 0.085                             # rim centreline radius (outer about 0.095)
SEEDLING = Vector((0.380, 0.020, 0.560))       # seedling = later the big right-hand birch
AMBER_POS = Vector((0.020, 0.200, 0.750))      # small work light deep in chest, behind nest, seen in the gap between the birds
BIRD_A_FEET = Vector((-0.075, -0.040, 0.702))  # left/near rim
BIRD_A_DIR = Vector((0.94, -0.34, 0.0))        # faces right, turned slightly to camera
BIRD_B_FEET = Vector((0.080, 0.015, 0.702))    # right rim
BIRD_B_DIR = Vector((-0.90, 0.43, 0.0))        # faces left, back half turned to camera
HEAD_C = Vector((-0.640, -0.010, 1.620))      # head centre, faces +X, pitched ~23 deg down, turned 15-20 deg to camera (moved 13:14)
SHOULDER_C = Vector((-1.080, -0.220, 1.240))   # shoulder box centre (0.46 x 0.26 x 0.32)
JOINT_C = Vector((-1.100, -0.260, 0.920))      # round shoulder joint, radius 0.15, axis Y

HOSE_MAIN_R = 0.030
HOSE_MAIN = [(-0.300, 0.005, 0.930), (-0.235, -0.010, 0.845), (-0.170, -0.020, 0.760), (-0.110, -0.017, 0.668),
             (-0.058, -0.008, 0.602), (0.010, 0.000, 0.585), (0.110, 0.010, 0.590), (0.220, 0.020, 0.620), (0.310, 0.035, 0.595), (0.360, 0.040, 0.530)]
HOSE_ORANGE_R = 0.014
HOSE_ORANGE = [(-0.325, -0.030, 0.900), (-0.270, -0.050, 0.780), (-0.190, -0.060, 0.670), (-0.070, -0.055, 0.585),
               (0.060, -0.050, 0.565), (0.200, -0.030, 0.585), (0.330, 0.000, 0.540)]
CABLE_BLACK_R = 0.011
CABLE_BLACK = [(-0.275, 0.050, 0.930), (-0.190, 0.062, 0.835), (-0.110, 0.100, 0.725), (0.010, 0.118, 0.655),
               (0.130, 0.100, 0.632), (0.250, 0.060, 0.640), (0.340, 0.070, 0.560)]

# ------------------------------------------------------------------ shared controls (custom props on empty CTRL)
# name: [(frame, value), ...]  linear unless noted; ORCHESTRATOR owns these numbers
CONTROLS = {
    # 0 bare .. 0.10 first moss patch .. 0.25 hose covered .. 0.40 moss reaches soil .. 0.42 seedling breaks soil
    # .. 0.60 sapling 40 cm .. 0.66 start of forest change .. 1.00 full forest .. creeps on
    "growth": [(1, 0.0), (38, 0.0), (58, 0.10), (108, 0.25), (192, 0.40), (200, 0.42), (258, 0.60), (288, 0.66), (317, 1.0), (720, 1.02)],
    # rust / decay on the robot
    "ageing": [(1, 0.0), (260, 0.10), (288, 0.15), (317, 1.0), (720, 1.0)],
    # 0 cold wasteland, 1 cool misty forest, 2 golden wide, 3 deep chest shade with sunlit mist behind
    "tod": [(1, 0.0), (300, 0.0), (317, 1.0), (340, 1.0), (366, 2.0), (398, 2.0), (478, 3.0), (720, 3.0)],
    # wet patch on hose after the drop: 1 at impact, slowly dries
    "wet": [(1, 0.0), (31, 0.0), (33, 1.0), (62, 0.85), (84, 0.30), (110, 0.15), (200, 0.0), (720, 0.0)],
    # hose pull by one mesh point (caption 1); shape key value on HOSE_main
    "hose_pull": [(1, 0.0), (74, 0.0), (86, 1.0), (92, 1.0), (104, 0.0), (720, 0.0)],
    # nest strands weave in during the full wireframe
    "nest_build": [(1, 0.0), (289, 0.0), (316, 1.0), (720, 1.0)],
    # downward dip of nest and hose hammock when birds land (1.0 = 12 mm). Seat 3 refines the curve.
    "nest_dip": [(1, 0.0), (505, 0.0), (508, 1.0), (512, 0.15), (516, 0.45), (521, 0.3), (570, 0.3), (573, 1.4), (577, 0.45), (581, 0.8), (587, 0.6), (720, 0.6)],
    # amber work light (0..1)
    "amber": [(1, 0.0), (693, 0.0), (694, 0.8), (695, 0.5), (697, 0.02), (699, 0.05), (702, 0.85), (707, 1.0), (720, 1.0)],
    # wipe line position in fractions of width: finished picture is RIGHT of the line. 0 = line off left, 1 = off right
    "wipe": [(1, 0.0), (56, 0.0), (78, 0.57), (89, 0.57), (109, 0.0), (260, 0.0), (289, 1.0), (317, 1.0), (334, 0.52), (353, 0.46), (367, 0.0),
             (486, 0.0), (510, 1.0), (538, 1.0), (555, 0.0), (720, 0.0)],
}
SMOOTH = {"tod", "wipe", "hose_pull", "nest_dip"}   # bezier auto-clamped; others linear


def _fcurves(idblock):
    ad = idblock.animation_data
    if not ad or not ad.action:
        return []
    act = ad.action
    if hasattr(act, "fcurves"):
        try:
            return list(act.fcurves)
        except Exception:
            pass
    out = []
    for layer in act.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                out.extend(bag.fcurves)
    return out


def ensure_ctrl(scene=None):
    """Create (or refresh) the CTRL empty with all animated custom properties."""
    scene = scene or bpy.context.scene
    ob = bpy.data.objects.get("CTRL")
    if ob is None:
        ob = bpy.data.objects.new("CTRL", None)
        scene.collection.objects.link(ob)
    if ob.animation_data:
        ob.animation_data_clear()
    for name, keys in CONTROLS.items():
        ob[name] = float(keys[0][1])
        for fr, v in keys:
            ob[name] = float(v)
            ob.keyframe_insert(data_path='["%s"]' % name, frame=fr)
    for fc in _fcurves(ob):
        nm = fc.data_path[2:-2]
        for k in fc.keyframe_points:
            if nm in SMOOTH:
                k.interpolation = "BEZIER"; k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"
            else:
                k.interpolation = "LINEAR"
        fc.update()
    return ob


def drive(owner, path, prop, expr=None, index=-1):
    """Drive owner.path from CTRL[prop]. owner is any bpy_struct (modifier, node socket, shape key, object...).
    Modifier GN input example: rc.drive(mod, '["Socket_2"]', 'growth')
    Node value example:        rc.drive(node.outputs[0], 'default_value', 'ageing', 'v*0.5')
    """
    ctrl = bpy.data.objects.get("CTRL") or ensure_ctrl()
    fc = owner.driver_add(path, index) if index >= 0 else owner.driver_add(path)
    d = fc.driver
    v = d.variables[0] if d.variables else d.variables.new()
    v.name = "v"; v.type = "SINGLE_PROP"
    v.targets[0].id_type = "OBJECT"; v.targets[0].id = ctrl
    v.targets[0].data_path = '["%s"]' % prop
    if expr:
        d.type = "SCRIPTED"; d.expression = expr
    else:
        d.type = "SUM"
    return fc


# ------------------------------------------------------------------ scene / render
def reset(name="REFUGE"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.name = name
    s.frame_start, s.frame_end = F_START, F_END
    s.render.fps = FPS
    s.unit_settings.system = "METRIC"
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = 1920, 1080, 100
    ensure_ctrl(s)
    return s


def use_gpu():
    """Cycles on OptiX. Prints the device so logs prove it."""
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "OPTIX"
    p.get_devices()
    for d in p.devices:
        d.use = d.type == "OPTIX"
        if d.use:
            print("REFUGE GPU:", d.name, d.type)


def preview_setup(scene, samples=24, percent=40, engine="CYCLES"):
    scene.render.engine = engine
    scene.render.resolution_percentage = percent
    if engine == "CYCLES":
        use_gpu()
        c = scene.cycles
        c.device = "GPU"; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.05
        c.use_denoising = True; c.denoiser = "OPTIX"
        c.max_bounces = 5; c.diffuse_bounces = 2; c.glossy_bounces = 3; c.transmission_bounces = 4
        c.transparent_max_bounces = 8; c.caustics_reflective = False; c.caustics_refractive = False
        c.sample_clamp_indirect = 4.0
    scene.view_settings.view_transform = "AgX"


def look_at_camera(scene, target, width, az_deg=0.0, el_deg=8.0, lens=50.0, name="CAM_test"):
    """Test camera framing `width` metres across at `target`. az 0 = looking along +Y; positive az moves camera to screen right."""
    cam = bpy.data.objects.get(name)
    if cam is None:
        cam = bpy.data.objects.new(name, bpy.data.cameras.new(name)); scene.collection.objects.link(cam)
    cam.data.lens = lens; cam.data.sensor_width = 36.0; cam.data.clip_start = 0.005; cam.data.clip_end = 2000
    d = width * lens / 36.0
    a, e = math.radians(az_deg), math.radians(el_deg)
    off = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * d
    cam.location = Vector(target) + off
    cam.rotation_euler = (-off).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    return cam


# camera beats: frame, target, frame width in m at target, azimuth, elevation. Seat 1 turns this into the real path.
CAM_BEATS = [
    (1, (-0.165, -0.020, 0.950), 0.130, 8, 2), (21, (-0.165, -0.020, 0.944), 0.130, 8, 2), (33, (-0.150, -0.020, 0.800), 0.190, 8, 6),
    (56, (-0.140, -0.018, 0.785), 0.250, 7, 8), (108, (-0.130, 0.0, 0.770), 0.520, 5, 9), (150, (-0.30, 0.0, 1.00), 1.45, 2, 7),
    (181, (-0.42, 0.0, 1.25), 2.80, 0, 4), (260, (-0.38, 0.0, 1.20), 3.15, -1, 3), (317, (-0.30, 0.0, 1.10), 3.75, -1, 3),
    (366, (-0.28, 0.0, 1.10), 4.35, 0, 3), (396, (-0.27, 0.0, 1.09), 4.40, 0, 3), (486, (0.02, 0.0, 0.790), 0.92, 3, 11),
    (555, (0.0, 0.0, 0.768), 0.60, 4, 10), (610, (0.0, 0.0, 0.762), 0.47, 5, 9), (720, (0.0, 0.0, 0.762), 0.44, 6, 9)]


def beat_camera(scene, frame):
    """Test camera at a film frame, interpolated from CAM_BEATS (close to the final view)."""
    b = CAM_BEATS
    if frame <= b[0][0]:
        k = b[0]; return look_at_camera(scene, k[1], k[2], k[3], k[4])
    for a, c in zip(b, b[1:]):
        if a[0] <= frame <= c[0]:
            u = (frame - a[0]) / (c[0] - a[0]); u = u * u * (3 - 2 * u)
            t = Vector(a[1]).lerp(Vector(c[1]), u)
            w = math.exp(math.log(a[2]) * (1 - u) + math.log(c[2]) * u)
            return look_at_camera(scene, t, w, a[3] + (c[3] - a[3]) * u, a[4] + (c[4] - a[4]) * u)
    k = b[-1]; return look_at_camera(scene, k[1], k[2], k[3], k[4])


def test_light(scene, tod=0):
    """Neutral-ish test light so assets can be judged. tod 0 cold wasteland, 2 golden, 3 chest shade."""
    w = bpy.data.worlds.get("W_test") or bpy.data.worlds.new("W_test")
    scene.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    col, st, scol, se, srot = {0: ((0.30, 0.36, 0.44), 0.8, (0.85, 0.92, 1.0), 2.0, (50, 0, 40)),
                               2: ((0.55, 0.46, 0.33), 0.8, (1.0, 0.72, 0.42), 4.0, (68, 0, 215)),
                               3: ((0.20, 0.25, 0.28), 0.35, (1.0, 0.80, 0.55), 3.0, (50, 0, 60))}[tod]
    bg.inputs[0].default_value = (*col, 1); bg.inputs[1].default_value = st
    ob = bpy.data.objects.get("SUN_test")
    if ob is None:
        ob = bpy.data.objects.new("SUN_test", bpy.data.lights.new("SUN_test", "SUN")); scene.collection.objects.link(ob)
    ob.data.energy = se; ob.data.color = scol; ob.data.angle = 0.05
    ob.rotation_euler = [math.radians(a) for a in srot]


def render_still(scene, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    scene.render.filepath = path; scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)
    print("REFUGE STILL", path)


# ------------------------------------------------------------------ handoff
def collection(name, parent=None):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name); (parent or bpy.context.scene.collection).children.link(c)
    return c


def placeholder_material(name, color=(0.5, 0.5, 0.5), rough=0.6, metallic=0.0):
    """Get or make a material with a contract name (seat 7's real one replaces it by name in the master)."""
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name); m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metallic
    return m


def tris(col):
    dg = bpy.context.evaluated_depsgraph_get(); n = 0
    for o in col.all_objects:
        if o.type in {"MESH", "CURVE", "FONT", "SURFACE"}:
            try:
                me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); n += len(me.loop_triangles); o.evaluated_get(dg).to_mesh_clear()
            except Exception:
                pass
    return n


def append_collection(blend, name, link_to=None):
    """Append one collection from a handoff .blend; remap CTRL and everything in its EXT_* stand-ins and shared materials by name."""
    before = {k: set(getattr(bpy.data, k).keys()) for k in ("objects", "materials")}
    with bpy.data.libraries.load(blend, link=False) as (src, dst):
        if name not in src.collections:
            raise KeyError("%s not in %s: %s" % (name, blend, list(src.collections)))
        dst.collections = [name]
    c = dst.collections[0]
    (link_to or bpy.context.scene.collection).children.link(c)
    fix_duplicates(before)
    return c


def fix_duplicates(before=None):
    """CTRL.001 -> CTRL etc. Objects flagged with custom prop refuge_ext=True are stand-ins for another seat's object."""
    for o in list(bpy.data.objects):
        base = o.name.rsplit(".", 1)[0] if o.name[-4:-3] == "." and o.name[-3:].isdigit() else o.name
        if base == "CTRL" and o.name != "CTRL" and bpy.data.objects.get("CTRL"):
            o.user_remap(bpy.data.objects["CTRL"]); bpy.data.objects.remove(o)
    for o in list(bpy.data.objects):
        if o.get("refuge_ext"):
            base = o.name.rsplit(".", 1)[0] if o.name[-4:-3] == "." and o.name[-3:].isdigit() else o.name
            real = [r for r in bpy.data.objects if not r.get("refuge_ext") and r.name.split(".")[0] == base]
            if real:
                o.user_remap(real[0]); bpy.data.objects.remove(o)
    for m in list(bpy.data.materials):
        if m.name[-4:-3] == "." and m.name[-3:].isdigit() and m.name.startswith("M_"):
            real = bpy.data.materials.get(m.name[:-4])
            if real:
                m.user_remap(real); bpy.data.materials.remove(m)


# ------------------------------------------------------------------ stand-ins (rough shapes at the contract positions)
def tube(name, pts, r, mat=None, col=None):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.resolution_u = 12
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu); (col or bpy.context.scene.collection).objects.link(o)
    if mat: cu.materials.append(mat)
    return o


def box(name, c, size, rot=(0, 0, 0), mat=None, col=None):
    x, y, z = [s / 2 for s in size]
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    o = bpy.data.objects.new(name, me); o.location = c; o.rotation_euler = [math.radians(a) for a in rot]
    (col or bpy.context.scene.collection).objects.link(o)
    if mat: me.materials.append(mat)
    return o


def standins(ext=True, parts=("robot", "hoses", "nest", "ground")):
    """Grey stand-ins at contract positions for tests. ext=True flags them so the master throws them away."""
    col = collection("EXT_standins")
    W = placeholder_material("X_white", (0.62, 0.60, 0.54)); D = placeholder_material("X_dark", (0.06, 0.065, 0.07)); Y = placeholder_material("X_yellow", (0.75, 0.42, 0.03))
    O = placeholder_material("X_orange", (0.6, 0.2, 0.04)); G = placeholder_material("X_ground", (0.09, 0.09, 0.095)); S = placeholder_material("X_straw", (0.45, 0.34, 0.17))
    obs = []
    if "hoses" in parts:
        obs += [tube("HOSE_main", HOSE_MAIN, HOSE_MAIN_R, D, col), tube("HOSE_orange", HOSE_ORANGE, HOSE_ORANGE_R, O, col), tube("CABLE_black", CABLE_BLACK, CABLE_BLACK_R, D, col)]
    if "robot" in parts:
        obs += [box("SI_head", HEAD_C, (0.34, 0.27, 0.34), (0, 12, 0), W, col), box("SI_shoulder", SHOULDER_C, (0.46, 0.26, 0.32), (0, 0, 0), W, col),
                box("SI_joint", JOINT_C, (0.28, 0.12, 0.28), (0, 45, 0), D, col), box("SI_arm", (-1.32, -0.28, 0.45), (0.14, 0.14, 0.95), (0, 20, 0), D, col),
                box("SI_neck", (-0.82, 0.06, 1.46), (0.15, 0.15, 0.22), (0, 25, 0), D, col), box("SI_torso", (-0.62, 0.10, 1.00), (0.75, 0.46, 0.40), (0, 40, 0), W, col),
                box("SI_backwall", (0.0, 0.30, 0.80), (0.62, 0.03, 0.55), (0, 0, 0), D, col), box("SI_bowl", (0.0, 0.05, 0.42), (0.62, 0.50, 0.12), (0, 0, 0), D, col),
                box("SI_connector", (-0.315, 0.005, 0.950), (0.08, 0.08, 0.07), (0, 45, 0), Y, col), box("SI_bolt", BOLT_TIP + Vector((0, 0, 0.008)), (0.014, 0.014, 0.016), (0, 0, 0), D, col),
                box("SI_boltarm", (-0.24, -0.01, 0.990), (0.16, 0.03, 0.02), (0, 15, 0), D, col), box("SI_pelvis", (0.62, 0.05, 0.22), (0.55, 0.40, 0.40), (0, 25, 0), D, col),
                box("SI_soilheap", (0.42, 0.02, 0.42), (0.30, 0.34, 0.26), (0, 0, 0), G, col), box("SI_strut1", (0.72, 0.12, 0.78), (0.05, 0.04, 0.60), (0, 38, 0), D, col)]
        for i in range(4):
            top = Vector((-0.56, -0.22, 0.98)).lerp(Vector((-0.16, -0.24, 0.56)), i / 3)
            obs.append(box("SI_rib%d" % (i + 1), top + Vector((-0.07, -0.01, -0.19)), (0.075, 0.018, 0.42), (0, 20, 0), W, col))
    if "nest" in parts:
        import bmesh
        me = bpy.data.meshes.new("SI_nest"); bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=0.09); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 0.004], context="VERTS"); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new("SI_nest", me); o.location = (0, 0, NEST_RIM_Z); col.objects.link(o); me.materials.append(S); obs.append(o)
    if "ground" in parts:
        obs.append(box("SI_ground", (0, 20, -0.05), (120, 60, 0.1), (0, 0, 0), G, col))
    if ext:
        for o in obs: o["refuge_ext"] = True
    return col
