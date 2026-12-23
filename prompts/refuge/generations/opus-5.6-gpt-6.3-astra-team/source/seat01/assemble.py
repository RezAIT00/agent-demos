"""SEAT 01: builds master/master.blend from scratch.

  blender -b --factory-startup -noaudio --enable-autoexec --python seat01/assemble.py [-- options]
  options: --light <file> other light file   --birds <file> other birds file   --extra <file> added objects (NEST_fine)   --out <file>   other output file      --skip 4,8   leave these seats out (stand-ins instead)
           --pack         pack images (frozen render copies)
           --profile      time every seat's evaluation separately      --nosave

For every seat: probe the handoff file in a separate Blender (a broken file can not crash the build), append its collection, or fall
back to the last good copy, or to stand-ins for that seat's parts only. Prints a table, writes master/manifest.json.
"""
import sys, os, re, json, time, shutil, subprocess, traceback, math
sys.path.insert(0, r"{{FOLDER}}/common"); sys.path.insert(0, r"{{FOLDER}}/seat01")
import bpy
from mathutils import Vector
import refuge_common as rc

ROOT = rc.ROOT; MASTER = ROOT + "/master"; CACHE = MASTER + "/cache"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

# seat, file, collection, stand-in objects it replaces, contract names (checked)
TABLE = [
    (2, "seat02/out/cavity.blend", "CAVITY", ["HOSE_main", "HOSE_orange", "CABLE_black", "SI_connector", "SI_bolt", "SI_boltarm", "SI_backwall", "SI_bowl", "SI_torso"],
     ["HOSE_main", "HOSE_orange", "CABLE_black", "CONNECTOR", "BOLT_drip", "AMBER_lamp"]),
    (6, "seat06/out/robot.blend", "ROBOT", ["SI_head", "SI_shoulder", "SI_joint", "SI_arm", "SI_neck", "SI_pelvis", "SI_strut1", "SI_rib1", "SI_rib2", "SI_rib3", "SI_rib4"],
     ["HEAD_*", "SHOULDER_*", "ARM_*", "RIB_1", "RIB_2", "RIB_3", "RIB_4", "PELVIS_*", "NECK_*"]),
    (8, "seat08/out/world.blend", "WORLD", ["SI_ground", "SI_soilheap", "SI_hills"], ["GROUND_near", "GROUND_far", "HILLS_*", "SOIL_heap", "COVER_*", "FG_leaves"]),
    (4, "seat04/out/growth.blend", "GROWTH", ["SI_tree_hero", "SI_tree_2", "SI_tree_bg1", "SI_tree_bg2", "SI_tree_bg3", "SI_tree_bg4"], ["MOSS_*", "BIRCH_hero", "BIRCH_2", "BIRCH_bg_*"]),
    (3, "seat03/out/birds.blend", "BIRDS", ["SI_birdA", "SI_birdB", "SI_nest"], ["BIRD_A_rig", "BIRD_B_rig", "NEST", "TUFT"]),
    (5, "seat05/out/drop.blend", "DROP", ["SI_drop"], ["DROP_main", "SPLASH_*", "BEADS_*"]),
    (5, "seat05/out/light.blend", "LIGHT", ["SUN_test"], ["SUN_key", "AMBER_light"]),
]
if "--light" in ARGS:          # another light file of seat 5, e.g. --light seat05/out/light_end.blend (for master_C2)
    TABLE = [(t[0], ARGS[ARGS.index("--light") + 1]) + t[2:] if t[2] == "LIGHT" else t for t in TABLE]
if "--birds" in ARGS:          # another birds file of seat 3 (for master_D)
    TABLE = [(t[0], ARGS[ARGS.index("--birds") + 1]) + t[2:] if t[2] == "BIRDS" else t for t in TABLE]
EXTRA = ARGS[ARGS.index("--extra") + 1] if "--extra" in ARGS else None      # one more file whose objects are simply added (nest_fine.blend)
LOG = []


def say(*a):
    s = " ".join(str(x) for x in a); LOG.append(s); print("S1", s, flush=True)


def base(n):
    return re.sub(r"(\.\d{3,})+$", "", n)


def fcs(ob):
    try:
        return rc._fcurves(ob)
    except Exception:
        return []


# ------------------------------------------------------------------ probing in a child Blender
def probe_child(path, coll):
    r = {"ok": False}
    try:
        s = rc.reset(); c = load_collection(s, path, coll); clean_ids(s, 0, rc.ensure_ctrl(s))
        t0 = time.time()
        for fr in (1, 100, 380, 600):
            s.frame_set(fr); dg = bpy.context.evaluated_depsgraph_get()
            n = sum(1 for _ in dg.object_instances)
        r = {"ok": True, "objects": len(c.all_objects), "instances_f600": n, "eval": (time.time() - t0) / 4}
    except Exception as e:
        r["error"] = repr(e)[:400]
    print("PROBE_JSON" + json.dumps(r), flush=True)


def probe_all(items):
    """returns {file: result}; parallel, cached by time and size"""
    fn = CACHE + "/probe.json"
    try:
        db = json.load(open(fn))
    except Exception:
        db = {}
    jobs = {}; res = {}
    for path, coll in items:
        st = os.stat(path); key = "%s|%s|%d|%d" % (path, coll, st.st_mtime_ns, st.st_size)
        if key in db and db[key].get("ok"):
            res[path, coll] = db[key]; continue
        cmd = [bpy.app.binary_path, "-b", "--factory-startup", "-noaudio", "--enable-autoexec", "--python", os.path.abspath(__file__), "--", "--probe", path, coll]
        log = open(CACHE + "/probe_%s.log" % re.sub(r"\W+", "_", os.path.basename(path) + coll), "w+", errors="replace")
        jobs[path, coll] = (key, subprocess.Popen(cmd, stdout=log, stderr=subprocess.STDOUT), log)
    t0 = time.time()
    for k, (key, p, log) in jobs.items():
        try:
            p.wait(timeout=max(5, 150 - (time.time() - t0)))
        except subprocess.TimeoutExpired:
            p.kill()
        log.seek(0); m = re.search(r"PROBE_JSON(\{.*\})", log.read()); log.close()
        r = json.loads(m.group(1)) if m else {"ok": False, "error": "child Blender died or timed out (code %s)" % p.returncode}
        db[key] = r; res[k] = r
    with open(fn + ".tmp", "w") as h:
        json.dump(db, h, indent=0)
    os.replace(fn + ".tmp", fn)
    return res


# ------------------------------------------------------------------ appending
def load_collection(scene, path, name):
    with bpy.data.libraries.load(path, link=False) as (src, dst):
        if name not in src.collections:
            raise KeyError("collection %s missing, file has %s" % (name, list(src.collections)[:12]))
        dst.collections = [name]
    c = dst.collections[0]
    if c is None:
        raise RuntimeError("collection %s did not load" % name)
    scene.collection.children.link(c)
    return c


def clean_ids(scene, seat, ctrl):
    """after each append: one CTRL, one scene, one camera, no foreign lights, contract materials by name"""
    for o in list(bpy.data.objects):
        if base(o.name) == "CTRL" and o is not ctrl and o != ctrl:
            if seat == 3:
                adopt_nest_dip(o, ctrl)
            for c in list(o.users_collection):
                c.objects.unlink(o)
            o.user_remap(ctrl); bpy.data.objects.remove(o)
    for s in list(bpy.data.scenes):
        if s != scene:
            say("  seat %02d brought a stray scene '%s': removed" % (seat, s.name)); s.user_remap(scene); bpy.data.scenes.remove(s)
    cam = bpy.data.objects.get("CAM_main")
    for o in list(bpy.data.objects):
        if o.type == "CAMERA" and o != cam:
            say("  seat %02d brought camera '%s': %s" % (seat, o.name, "remapped to CAM_main" if cam else "removed"))
            for c in list(o.users_collection):
                c.objects.unlink(o)
            if cam:
                o.user_remap(cam)
            bpy.data.objects.remove(o)
        elif o.type == "LIGHT" and seat not in (0, 5) and not o.get("s1_keep"):
            say("  seat %02d brought light '%s': removed (seat 5 owns light)" % (seat, o.name)); bpy.data.objects.remove(o)
    for m in list(bpy.data.materials):
        b = base(m.name)
        if b != m.name and b.startswith("M_"):
            real = bpy.data.materials.get(b)
            if real:
                m.user_remap(real); bpy.data.materials.remove(m)
            else:
                m.name = b


def adopt_nest_dip(src, ctrl):
    want = [(round(a, 2), round(b, 4)) for a, b in rc.CONTROLS["nest_dip"]]
    for fc in fcs(src):
        if fc.data_path == '["nest_dip"]':
            keys = [(round(k.co[0], 2), round(k.co[1], 4)) for k in fc.keyframe_points]
            if keys and keys != want:
                for f2 in fcs(ctrl):
                    if f2.data_path == fc.data_path:
                        f2.keyframe_points.clear()
                        for k in fc.keyframe_points:
                            n = f2.keyframe_points.insert(k.co[0], k.co[1]); n.interpolation = k.interpolation
                            n.handle_left_type, n.handle_right_type = k.handle_left_type, k.handle_right_type; n.handle_left, n.handle_right = k.handle_left, k.handle_right
                        f2.update(); say("  took the refined nest_dip curve of seat 3 (%d keys)" % len(keys))


def resolve_ext(scene):
    """stand-ins that seats shipped with their file: point their users at the real object, then drop them"""
    ours = {o for o in bpy.data.objects if o.get("s1_standin")}
    missing = set()
    for o in list(bpy.data.objects):
        if o.get("refuge_ext") and o not in ours:
            b = base(o.name)
            real = [r for r in bpy.data.objects if r != o and base(r.name) == b and (not r.get("refuge_ext") or r in ours)]
            for c in list(o.users_collection):
                c.objects.unlink(o)
            if real:
                o.user_remap(sorted(real, key=lambda r: r in ours)[0])
            elif o.users > 0 and not b.startswith("SI_"):
                missing.add(b)
            bpy.data.objects.remove(o)
    if missing:
        say("  stand-ins without a real counterpart:", sorted(missing))
    for c in list(bpy.data.collections):
        if base(c.name) == "EXT_standins" and not any(o.get("s1_standin") for o in c.all_objects):
            bpy.data.collections.remove(c)
    for o in list(bpy.data.objects):                      # free contract names
        b = base(o.name)
        if b != o.name and b not in bpy.data.objects:
            o.name = b


def tidy_helpers(scene):
    """objects that came along only as a driver / modifier target: use the twin that is in the scene, or keep them alive"""
    inside = set(scene.objects)
    for o in list(bpy.data.objects):
        if o in inside: continue
        twin = [r for r in inside if base(r.name) == base(o.name)]
        if twin:
            o.user_remap(twin[0]); n = o.name; bpy.data.objects.remove(o); say("  helper %s -> %s" % (n, twin[0].name))
        elif o.users == 0:
            o.use_fake_user = True                          # only a driver points at it: keep it through the purge


def missing_drivers(scene):
    bad = []; ctrl = bpy.data.objects.get("CTRL"); scripted = set()
    pools = [bpy.data.objects, bpy.data.meshes, bpy.data.curves, bpy.data.shape_keys, bpy.data.materials, bpy.data.node_groups, bpy.data.worlds, bpy.data.lights, bpy.data.armatures, bpy.data.cameras]
    n = 0
    for pool in pools:
        for idb in pool:
            for x in [idb, getattr(idb, "node_tree", None)]:
                ad = getattr(x, "animation_data", None) if x else None
                if not ad:
                    continue
                for fc in ad.drivers:
                    n += 1; d = fc.driver
                    if not d.is_valid:
                        bad.append("%s.%s invalid" % (idb.name, fc.data_path))
                    for v in d.variables:
                        for t in v.targets:
                            if t.id is None:
                                bad.append("%s.%s has no target" % (idb.name, fc.data_path))
                            elif isinstance(t.id, bpy.types.Object) and base(t.id.name) == "CTRL" and t.id != ctrl:
                                bad.append("%s.%s uses %s" % (idb.name, fc.data_path, t.id.name))
                    if d.type == "SCRIPTED" and not getattr(d, "is_simple_expression", True):
                        scripted.add(d.expression)
    return n, bad, scripted


def add_extra(scene, path, ctrl):
    """append every object of a small extra file into its own collection; whatever it brought along of our own scene points at the real thing"""
    old = set(bpy.data.objects)
    with bpy.data.libraries.load(path, link=False) as (src, dst):
        names = [n for n in src.objects if "fine" in n.lower()]; dst.objects = names
    if not names: raise RuntimeError("no object with 'fine' in its name in " + path)
    c = bpy.data.collections.new("NEST_FINE"); scene.collection.children.link(c); new = [o for o in dst.objects if o]
    for o in new: c.objects.link(o)
    clean_ids(scene, 0, ctrl)                             # 0: must not touch the lamps that are already in
    for o in list(bpy.data.objects):                      # parents and targets that came along: use ours
        b = base(o.name)
        if o not in old and o not in new and b != o.name and bpy.data.objects.get(b): o.user_remap(bpy.data.objects[b]); bpy.data.objects.remove(o)
    return [o.name for o in new]


def dark_eyes(k=(0.10, 0.085, 0.07)):
    """director 15:09: iris almost black. Multiply between the colour attribute 'pigment' and S7_wet_eye, for Base Color and Emission Color"""
    n = 0
    for m in [m for m in bpy.data.materials if base(m.name) == "S9_Cornea | tear film"]:
        nt = m.node_tree; eye = nt.nodes["S7_wet_eye"]
        for sock in ("Base Color", "Emission Color"):
            l = eye.inputs[sock].links[0]; src = l.from_socket; a = l.from_node
            assert a.type in {"VERTEX_COLOR", "ATTRIBUTE"} and "pigment" in (getattr(a, "layer_name", ""), getattr(a, "attribute_name", "")), (sock, a.type, a.name)
            x = nt.nodes.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.clamp_result = False; x.clamp_factor = True; x.name = "S1_dark_eye " + sock; x.location = (eye.location.x - 220, eye.location.y - 200 * n)
            fac = next(i for i in x.inputs if i.identifier == "Factor_Float"); A = next(i for i in x.inputs if i.identifier == "A_Color"); B = next(i for i in x.inputs if i.identifier == "B_Color"); R = next(o for o in x.outputs if o.identifier == "Result_Color")
            fac.default_value = 1.0; B.default_value = (*k, 1.0); nt.links.new(src, A); nt.links.new(R, eye.inputs[sock]); n += 1
    if n != 2: raise RuntimeError("dark eyes: %d inputs changed, expected 2" % n)
    say("dark eyes: S9_Cornea | tear film, pigment x", k, "on", n, "inputs")


def link_new_bird_parts(scene):
    """seat 5's lists hold MESH and CURVE objects only: hair and other new parts get the same light lists as the body or nest they sit on"""
    done = []
    for o in scene.objects:
        ref = "BIRD_%s_body" % o.name[5] if o.name.startswith(("BIRD_A_", "BIRD_B_")) else "NEST" if "fine" in o.name.lower() else None
        r = bpy.data.objects.get(ref) if ref else None
        if not r or o == r or o.type not in {"CURVES", "MESH", "CURVE", "POINTCLOUD"}: continue
        for c in r.users_collection:
            if c.name.startswith("S5_") and o.name not in c.objects: c.objects.link(o); done.append((o.name, c.name))
        for c in bpy.data.collections:                    # lists that are not in the scene
            if c.name.startswith("S5_") and r.name in c.objects and o.name not in c.objects: c.objects.link(o); done.append((o.name, c.name))
        if ("fuzz" in o.name.lower() or "fine" in o.name.lower()) and "refuge_nowire" not in o.keys(): o["refuge_nowire"] = True
    return done


# ------------------------------------------------------------------ stand-ins
def make_standins(scene, drop):
    """grey shapes for everything that no seat delivered"""
    col = rc.standins(ext=True)
    G = rc.placeholder_material("X_leaf", (0.12, 0.22, 0.04)); B = rc.placeholder_material("X_bark", (0.55, 0.53, 0.48)); H = rc.placeholder_material("X_hill", (0.10, 0.11, 0.12))
    OA = rc.placeholder_material("X_birdA", (0.6, 0.2, 0.03)); OB = rc.placeholder_material("X_birdB", (0.4, 0.33, 0.25)); U = rc.placeholder_material("X_blue", (0.06, 0.16, 0.4))
    import bmesh, random
    rnd = random.Random(3)

    def mesh(name, parts, mats, loc=(0, 0, 0)):
        bm = bmesh.new()
        for kind, c, sc, rot, mi in parts:
            before = set(bm.faces)
            if kind == "s":
                r = bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1)
            else:
                r = bmesh.ops.create_cone(bm, segments=10, radius1=1, radius2=0.35, depth=2, cap_ends=True)
            from mathutils import Matrix, Euler
            bmesh.ops.transform(bm, verts=r["verts"], matrix=Matrix.Translation(c) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*sc, 1)))
            for fa in set(bm.faces) - before:
                fa.material_index = mi
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        for m in mats: me.materials.append(m)
        o = bpy.data.objects.new(name, me); o.location = loc; col.objects.link(o); return o

    def tree(name, loc, h, r, lo):
        parts = [("c", (0, 0, h / 2), (r, r, h / 2), (0, 0, 0), 0)]
        for i in range(26):
            z = h * rnd.uniform(0.35, 1.0); a = rnd.uniform(0, 6.28); q = h * 0.16 * (1.1 - z / h) + 0.12
            parts.append(("s", (math.cos(a) * q, math.sin(a) * q, z), (0.13, 0.13, 0.09), (0, 0, 0), 1))
        o = mesh(name, parts, [B, G], loc)
        for i in range(3):
            rc.drive(o, "scale", "growth", "max(0.0001, min(1.0, (v-%.3f)/%.3f))" % (lo, 1.0 - lo), index=i)
        return o
    tree("SI_tree_hero", rc.SEEDLING, 2.6, 0.045, 0.42)
    tree("SI_tree_2", (0.95, 0.75, 0), 3.2, 0.05, 0.62); tree("SI_tree_bg1", (-1.9, 1.6, 0), 4, 0.05, 0.66); tree("SI_tree_bg2", (1.9, 2.4, 0), 4.5, 0.06, 0.66)
    tree("SI_tree_bg3", (-2.9, 3.5, 0), 5, 0.06, 0.66); tree("SI_tree_bg4", (0.3, 4.5, 0), 5, 0.06, 0.66)
    mesh("SI_hills", [("s", (-14, 45, -2), (22, 10, 6), (0, 0, 0), 0), ("s", (18, 55, -2), (26, 10, 8), (0, 0, 0), 0)], [H])
    drop_o = mesh("SI_drop", [("s", (0, 0, 0), (0.0028, 0.0028, 0.0035), (0, 0, 0), 0)], [rc.placeholder_material("X_water", (0.7, 0.8, 0.9))])
    for fr in range(1, 34):
        t = max(0, fr - 22) / 10; drop_o.location = rc.BOLT_TIP.lerp(rc.IMPACT, min(1, t * t)) - Vector((0, 0, 0.003)); drop_o.scale = [min(1, 0.4 + fr / 30) if fr < 33 else 0] * 3
        drop_o.keyframe_insert("location", frame=fr); drop_o.keyframe_insert("scale", frame=fr)
    for nm, feet, d, st, f0, f1, m in (("SI_birdA", rc.BIRD_A_FEET, rc.BIRD_A_DIR, (-0.9, -0.35, 1.0), 489, 505, OA), ("SI_birdB", rc.BIRD_B_FEET, rc.BIRD_B_DIR, (0.8, -0.25, 1.15), 557, 570, OB)):
        o = mesh(nm, [("s", (0.0, 0, 0.042), (0.037, 0.023, 0.026), (0, -35, 0), 0), ("s", (0.024, 0, 0.082), (0.018, 0.015, 0.016), (0, 0, 0), 1), ("c", (0.046, 0, 0.082), (0.003, 0.003, 0.008), (0, 90, 0), 1),
                      ("s", (-0.055, 0, 0.012), (0.040, 0.008, 0.004), (0, -30, 0), 1), ("s", (-0.012, 0, 0.05), (0.034, 0.026, 0.018), (0, -35, 0), 1)], [m, U], feet)
        o.rotation_euler = (0, 0, math.atan2(d.y, d.x))
        for fr in (f0, f1):
            o.location = Vector(st) if fr == f0 else feet; o.keyframe_insert("location", frame=fr)
        o.hide_render = o.hide_viewport = True; [o.keyframe_insert(p, frame=1) for p in ("hide_render", "hide_viewport")]
        o.hide_render = o.hide_viewport = False; [o.keyframe_insert(p, frame=f0) for p in ("hide_render", "hide_viewport")]
    ne = bpy.data.objects.get("SI_nest")
    if ne:
        for i in range(3): rc.drive(ne, "scale", "nest_build", "max(0.0001, v)", index=i)
    for o in list(col.objects):
        o["refuge_ext"] = True; o["s1_standin"] = True
        if base(o.name) in drop:
            bpy.data.objects.remove(o)
    if "SUN_test" not in drop:
        rc.test_light(scene, 0); L = bpy.data.objects["SUN_test"]; L["s1_standin"] = True; L["s1_keep"] = True
    return [o.name for o in col.objects]


# ------------------------------------------------------------------ statistics
def stats(scene, frames=(1, 181, 380, 600)):
    owner = {}
    for c in scene.collection.children:
        for o in c.all_objects: owner[o.name] = c.name
    out = {}
    for fr in frames:
        scene.frame_set(fr); dg = bpy.context.evaluated_depsgraph_get(); seen = {}; tab = {}; cache = {}
        for ins in dg.object_instances:
            o = ins.object
            if o.type not in {"MESH", "CURVE", "CURVES", "SURFACE", "FONT", "POINTCLOUD"}: continue
            root = ins.parent if ins.is_instance and ins.parent else o
            c = owner.get(root.name, "?"); t = tab.setdefault(c, [0, 0, 0])
            if ins.is_instance: t[1] += 1
            d = o.data; k = d.as_pointer() if d else 0
            if k not in cache:
                try:
                    cache[k] = len(d.loop_triangles) if o.type == "MESH" else 0
                    if o.type == "MESH" and cache[k] == 0 and len(d.polygons):
                        cache[k] = sum(len(p.vertices) - 2 for p in d.polygons) if len(d.polygons) < 4000 else len(d.loops) - 2 * len(d.polygons)
                except Exception:
                    cache[k] = 0
            t[2] += cache[k]
            if (c, k) not in seen:
                seen[c, k] = 1; t[0] += cache[k]
        out[fr] = tab
    return out


def image_mb():
    rows = []
    for im in bpy.data.images:
        if im.source in {"VIEWER", "GENERATED"} and im.type != "IMAGE": continue
        w, h = im.size; mb = w * h * (16 if im.is_float else 4) / 1048576
        miss = im.source == "FILE" and not im.packed_file and not os.path.exists(bpy.path.abspath(im.filepath))
        rows.append((mb, im.name, miss))
    return sorted(rows, reverse=True)


def timing(scene, frames=(3, 45, 100, 150, 185, 230, 300, 303, 380, 381, 500, 566, 600, 640, 701)):
    r = []
    for fr in frames:
        t = time.time(); scene.frame_set(fr); bpy.context.evaluated_depsgraph_get(); r.append((time.time() - t, fr))
    return sum(a for a, _ in r) / len(r), max(r)


def too_early(scene):
    """things that must not exist yet: moss at f30, trees and seedling at f190, nest and birds at f250"""
    out = []
    for fr, pats in ((30, ("MOSS_", "SPLASH_")), (190, ("BIRCH_",)), (250, ("NEST", "BIRD_", "TUFT"))):
        scene.frame_set(fr); dg = bpy.context.evaluated_depsgraph_get()
        for ins in dg.object_instances:
            o = ins.object; root = ins.parent if ins.is_instance and ins.parent else o
            if o.type not in {"MESH", "CURVE", "CURVES"} or root.hide_render or not base(root.name).startswith(pats): continue
            if o.type == "MESH" and not len(o.data.polygons): continue
            size = max((ins.matrix_world.to_3x3() @ Vector([a - b for a, b in zip(o.bound_box[6], o.bound_box[0])])))
            if abs(size) > 0.002: out.append("%s f%d" % (root.name, fr))
    return sorted(set(out))


def clearance(scene, col_names, warn=0.10):
    """nearest real surface to the camera along the path (static at four times)"""
    from mathutils.bvhtree import BVHTree
    cam = bpy.data.objects["CAM_main"]; low = []
    P = {}
    for f in range(1, 721, 3):
        scene.frame_set(f); P[f] = cam.matrix_world.translation.copy()
    for fr, rng in ((30, range(1, 190)), (240, range(190, 300)), (360, range(300, 450)), (600, range(450, 721))):
        scene.frame_set(fr); dg = bpy.context.evaluated_depsgraph_get()
        for cn in col_names:
            c = bpy.data.collections.get(cn)
            if not c: continue
            for o in c.all_objects:
                if o.type != "MESH" or o.hide_render: continue
                try:
                    e = o.evaluated_get(dg); me = e.data
                    if not me or not len(me.polygons) or len(me.polygons) > 400000: continue
                    bb = [e.matrix_world @ Vector(v) for v in e.bound_box]; lo = [min(v[i] for v in bb) - 0.3 for i in range(3)]; hi = [max(v[i] for v in bb) + 0.3 for i in range(3)]
                    near = [f for f in P if f in rng and all(lo[i] <= P[f][i] <= hi[i] for i in range(3))]
                    if not near: continue
                    t = BVHTree.FromObject(o, dg); inv = e.matrix_world.inverted()
                    for f in near:
                        h = t.find_nearest(inv @ P[f])
                        if h[0] is not None:
                            low.append(((e.matrix_world @ h[0] - P[f]).length, f, o.name))
                except Exception:
                    pass
    low.sort(); return [x for x in low if x[0] < warn][:8], (low[0] if low else None)


# ------------------------------------------------------------------ build
def build():
    t0 = time.time(); os.makedirs(CACHE, exist_ok=True)
    out = ARGS[ARGS.index("--out") + 1] if "--out" in ARGS else MASTER + "/master.blend"
    skip = [int(x) for x in ARGS[ARGS.index("--skip") + 1].split(",")] if "--skip" in ARGS else []
    scene = rc.reset(); ctrl = bpy.data.objects["CTRL"]
    tmp = os.path.dirname(out) + "/_build_%d.blend" % os.getpid()
    bpy.ops.wm.save_as_mainfile(filepath=tmp)              # so that relative image paths are rebased on append
    scene = bpy.context.scene; ctrl = bpy.data.objects["CTRL"]
    from camera import build_camera
    build_camera(scene)

    man = {"time": time.strftime("%H:%M:%S"), "seats": {}}
    # seat 7 first, so its materials own the contract names
    mp = ROOT + "/seat07/out/materials.blend"; mats = []
    if os.path.exists(mp) and 7 not in skip:
        try:
            with bpy.data.libraries.load(mp, link=False) as (src, dst):
                dst.materials = [m for m in src.materials if m.startswith("M_")]
            mats = [m for m in dst.materials if m]
            for m in mats: m.use_fake_user = True; m["refuge_real"] = True
            clean_ids(scene, 7, ctrl)
        except Exception as e:
            say("seat 07 materials BROKEN:", repr(e)[:300])
    man["seats"]["07 materials"] = {"used": "%d materials" % len(mats) if mats else "none (seats' own placeholders)"}

    have = [(ROOT + "/" + f, c) for s, f, c, _, _ in TABLE if os.path.exists(ROOT + "/" + f) and s not in skip]
    nestf = ROOT + "/seat09/out/nest.blend"
    probes = probe_all(have + ([(nestf, "NEST")] if os.path.exists(nestf) and 9 not in skip else []))
    delivered = []; used_cols = []; dropped = set()
    for seat, f, coll, parts, names in TABLE:
        path = ROOT + "/" + f; key = "%02d %s" % (seat, coll); r = {"file": f}; man["seats"][key] = r
        good = CACHE + "/good_" + os.path.basename(f); src = None
        if seat in skip: r["used"] = "stand-in (skipped)"; continue
        if (path, coll) in probes:
            pr = probes[path, coll]
            if pr["ok"]: src = path; r["mtime"] = time.strftime("%H:%M:%S", time.localtime(os.path.getmtime(path))); r["probe"] = pr
            else: say("seat %02d %s BROKEN: %s" % (seat, f, pr.get("error")))
        if src is None and os.path.exists(good): src = good; say("seat %02d: using last good copy" % seat)
        if src is None: r["used"] = "stand-in"; continue
        try:
            c = load_collection(scene, src, coll)
            c.name = coll; clean_ids(scene, seat, ctrl)
            if coll == "BIRDS" and "--dark-eyes" in ARGS: dark_eyes()
            if seat == 5 and coll == "LIGHT":
                with bpy.data.libraries.load(src, link=False) as (s2, d2):
                    d2.worlds = [w for w in s2.worlds if w == "W_refuge"] or list(s2.worlds)[:1]
                if d2.worlds:
                    scene.world = d2.worlds[0]; clean_ids(scene, seat, ctrl)
            if src == path: shutil.copy2(path, good)
            r["used"] = "real" if src == path else "last good copy"; dropped |= set(parts); used_cols.append(coll)
        except Exception as e:
            traceback.print_exc(); say("seat %02d %s FAILED to append: %r" % (seat, f, e)); r["used"] = "stand-in (append failed)"
    if "BIRDS" not in used_cols and probes.get((nestf, "NEST"), {}).get("ok"):
        try:
            load_collection(scene, nestf, "NEST"); clean_ids(scene, 9, ctrl); dropped.add("SI_nest"); man["seats"]["09 NEST"] = {"used": "real (seat 3 has no birds.blend yet)"}; used_cols.append("NEST")
        except Exception as e:
            say("seat 09 nest failed:", repr(e))
    if EXTRA:
        say("extra file", EXTRA, "objects", add_extra(scene, EXTRA if ":" in EXTRA else ROOT + "/" + EXTRA, ctrl)); man["extra"] = {"file": EXTRA, "mtime": time.strftime("%H:%M:%S", time.localtime(os.path.getmtime(EXTRA if ":" in EXTRA else ROOT + "/" + EXTRA)))}
    left = make_standins(scene, dropped)
    resolve_ext(scene)
    clean_ids(scene, 0, ctrl)
    tidy_helpers(scene)
    # optional last word of a seat: seatNN/master_hook.py with apply(scene)
    for n in range(2, 11):
        hp = ROOT + "/seat%02d/master_hook.py" % n
        if os.path.exists(hp) and n not in skip:
            try:
                ns = {"__name__": "master_hook", "__file__": hp}; exec(compile(open(hp, encoding="utf-8").read(), hp, "exec"), ns); ns["apply"](scene); say("ran hook of seat %02d" % n)
            except Exception as e:
                traceback.print_exc(); say("hook of seat %02d FAILED: %r" % (n, e))
    if "--birds" in ARGS: say("light lists: added", link_new_bird_parts(scene))
    scene.camera = bpy.data.objects["CAM_main"]
    for s, f, coll, parts, names in TABLE:
        if coll in used_cols:
            allo = [o.name for o in bpy.data.collections[coll].all_objects]
            miss = [n for n in names if not any(x == n or (n.endswith("*") and x.startswith(n[:-1])) for x in allo)]
            if miss: say("  %s lacks contract names: %s" % (coll, miss)); man["seats"]["%02d %s" % (s, coll)]["missing"] = miss
    nd, bad, scripted = missing_drivers(scene)
    say("drivers: %d, bad: %d %s" % (nd, len(bad), bad[:12]))
    if scripted: say("drivers that need Python (use --enable-autoexec):", sorted(scripted)[:6])
    ph = sorted({m.name for m in bpy.data.materials if m.name.startswith("M_") and not m.get("refuge_real") and m.users})
    if mats and ph: say("contract-style materials NOT from seat 7:", ph)

    avg, worst = timing(scene); st = stats(scene); imgs = image_mb()
    say("per-frame evaluation: average %.3f s, worst %.3f s at f%d" % (avg, *worst))
    man.update(eval_avg=avg, eval_worst=worst, standins=left, images_mb=sum(r[0] for r in imgs), missing_images=[r[1] for r in imgs if r[2]])
    if "--profile" in ARGS or avg > 0.6:
        for lc in bpy.context.view_layer.layer_collection.children: lc.exclude = True
        for lc in bpy.context.view_layer.layer_collection.children:
            lc.exclude = False; a, w = timing(scene, (3, 150, 300, 303, 381, 566, 640)); say("   evaluation of %-14s %.3f s, worst %.3f at f%d" % (lc.name, a, *w)); lc.exclude = True
        for lc in bpy.context.view_layer.layer_collection.children: lc.exclude = False
    early = too_early(scene)
    if early: say("VISIBLE TOO EARLY (would show before it exists in the story):", early); man["too_early"] = early
    low, nearest = clearance(scene, [c for c in used_cols if c not in ("LIGHT", "DROP", "BIRDS")] + ["EXT_standins"])
    say("camera clearance: nearest surface", nearest, "| under 10 cm:", low)
    print("\n%-14s %-16s %10s %9s %12s" % ("collection", "frame", "uniq tris", "instances", "render tris"))
    for fr, tab in st.items():
        for c, (u, n, t) in sorted(tab.items()): print("%-14s f%-15d %10d %9d %12d" % (c, fr, u, n, t))
        print("%-14s f%-15d %10d %9d %12d" % ("TOTAL", fr, *[sum(v[i] for v in tab.values()) for i in range(3)]))
    print("images: %.0f MB in %d files; biggest: %s" % (man["images_mb"], len(imgs), [(r[1], round(r[0])) for r in imgs[:6]]))
    if man["missing_images"]: say("MISSING IMAGES:", man["missing_images"])
    print(); [print("%-14s %-30s %s" % (k, v.get("used"), v.get("mtime", ""))) for k, v in man["seats"].items()]
    man["stats"] = {str(k): v for k, v in st.items()}; man["log"] = LOG; man["clearance"] = [nearest, low]
    scene.frame_set(1)
    if "--nosave" not in ARGS:
        try:
            bpy.ops.file.make_paths_absolute()
        except Exception as e:
            say("paths:", e)
        bpy.data.orphans_purge(do_recursive=True)
        if "--pack" in ARGS:
            bpy.ops.file.pack_all(); say("packed all images: the file is self-contained")
        bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=False)
        prev = out.replace(".blend", "_prev.blend")
        for i in range(60):
            try:
                if os.path.exists(out): shutil.copy2(out, prev)
                os.replace(tmp, out); break
            except OSError:
                time.sleep(1)
        else:
            say("could NOT replace", out, "left as", tmp)
        json.dump(man, open(MASTER + "/manifest.json" if out.endswith("/master.blend") else out.replace(".blend", "_manifest.json"), "w"), indent=1, default=str)
        print("S1 saved %s, %.0f MB" % (out, os.path.getsize(out) / 1048576))
    else:
        os.path.exists(tmp) and os.remove(tmp)
    for x in (tmp + "1", tmp):
        if os.path.exists(x) and x != out: os.remove(x)
    print("S1 assemble took %.1f s" % (time.time() - t0))


if __name__ == "__main__":
    if "--probe" in ARGS:
        i = ARGS.index("--probe"); probe_child(ARGS[i + 1], ARGS[i + 2])
    else:
        build()
