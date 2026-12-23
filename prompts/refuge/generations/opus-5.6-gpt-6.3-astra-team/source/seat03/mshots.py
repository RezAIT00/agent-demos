"""stills from the master scene with my newest BIRDS collection put in, in memory only (the master file is never saved):
blender -b --factory-startup --enable-autoexec -noaudio master/master.blend --python seat03/mshots.py -- percent f1,f2,.. [dry]"""
import sys, time, re, os
sys.dont_write_bytecode = True
sys.path.insert(0, r"{{FOLDER}}/common")
import bpy, refuge_common as rc
a = sys.argv[sys.argv.index("--") + 1:]; s = bpy.context.scene; dry = "dry" in a
W = rc.ROOT + "/seat03/tests/next_mshots.txt"      # newest wish wins
if os.path.exists(W) and not dry: a = open(W).read().split(); os.remove(W)
base = lambda n: re.sub(r"(\.\d{3,})+$", "", n)
# take the whole BIRDS collection out of the scene and put my newest one in (meshes, drivers, nest, actions), in memory only
old = bpy.data.collections["BIRDS"]; par = [c for c in [s.collection] + list(bpy.data.collections) if old.name in c.children][0]; ctrl = s.objects["CTRL"]
for o in list(old.all_objects): bpy.data.objects.remove(o)
par.children.unlink(old); bpy.data.collections.remove(old)
with bpy.data.libraries.load(os.environ.get("BIRDS_FILE", rc.ROOT + "/seat03/out/birds.blend"), link=False) as (x, y): y.collections = ["BIRDS"]
new = y.collections[0]; par.children.link(new)
for o in list(bpy.data.objects):
    if base(o.name) == "CTRL" and o != ctrl: o.user_remap(ctrl); bpy.data.objects.remove(o)
for m in list(bpy.data.materials):
    b = base(m.name)
    if b != m.name and b.startswith("M_") and bpy.data.materials.get(b): m.user_remap(bpy.data.materials[b])
# focus: what the camera script gives when the focus follows the birds after f514
F = rc.ROOT + "/seat03/tests/eyes/focus.json"
if os.path.exists(F) and "oldfocus" not in a:
    import json
    cd = s.camera.data; Z = json.load(open(F))
    def focus(sc, dg=None):
        k = str(sc.frame_current)
        if k in Z: cd.dof.focus_distance, cd.dof.aperture_fstop = Z[k]
    if cd.animation_data: 
        ac = cd.animation_data.action
        for fc in [f for l in ac.layers for st in l.strips for bag in st.channelbags for f in bag.fcurves]:
            if fc.data_path.startswith("dof."): fc.mute = True
    bpy.app.handlers.frame_change_post.append(focus); print("M3 focus follows the birds")
print("M3 birds from", os.environ.get("BIRDS_FILE", "out/birds.blend"), "replaced BIRDS", len(new.all_objects), "objects, CTRL users", ctrl.users)
s.frame_set(690); r = s.objects["BIRD_A_rig"]; r = r.evaluated_get(bpy.context.evaluated_depsgraph_get()); print("M3 A beak tip f690", [round(v, 4) for v in (r.matrix_world @ r.pose.bones["beak_tip"].head)])
def close_on(w, size=(860, 645)):
    """render only a window around one bird, at the chosen size: .. on B"""
    from bpy_extras.object_utils import world_to_camera_view as wc
    dg = bpy.context.evaluated_depsgraph_get(); u = []; X, Y = 1920 * s.render.resolution_percentage / 100, 1080 * s.render.resolution_percentage / 100
    for o in bpy.data.objects:
        if o.type == "MESH" and base(o.name) in ("BIRD_%s_body" % w, "BIRD_%s_wing.R" % w, "BIRD_%s_wing.L" % w):
            e = o.evaluated_get(dg); u += [wc(s, s.camera, e.matrix_world @ v.co) for v in list(e.data.vertices)[::20]]
    cx, cy = (min(p.x for p in u) + max(p.x for p in u)) / 2, (min(p.y for p in u) + max(p.y for p in u)) / 2; hx, hy = size[0] / X / 2, size[1] / Y / 2; cx, cy = min(max(cx, hx), 1 - hx), min(max(cy, hy), 1 - hy)
    r = s.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = cx - hx, cx + hx, cy - hy, cy + hy


if not dry:
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "OPTIX"; p.get_devices()
    for d in p.devices: d.use = d.type == "OPTIX"
    s.render.engine = "CYCLES"; c = s.cycles; c.samples = 32; c.use_adaptive_sampling = True; c.adaptive_min_samples = 4; c.adaptive_threshold = .05; c.use_denoising = True; c.denoiser = "OPTIX"; c.seed = 42      # seat 10's ENGINE.md
    c.max_bounces = 4; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 4; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.use_light_tree = True
    s.render.use_motion_blur = True; s.render.motion_blur_shutter = .42
    print("M3 engine", s.render.engine, s.cycles.samples, "blur", s.render.use_motion_blur, s.render.motion_blur_shutter, "cam", s.camera.name, s.view_settings.view_transform, s.view_settings.look)
    s.cycles.device = "GPU"; s.render.resolution_percentage = int(a[0]); s.render.image_settings.file_format = "PNG"; s.render.use_persistent_data = True
    for f in a[1].split(","):
        t = time.time(); s.frame_set(int(f)); close_on(a[a.index("on") + 1]) if "on" in a else None; s.render.filepath = rc.ROOT + "/seat03/tests/m_%s.png" % f; bpy.ops.render.render(write_still=True); print("M3 frame", f, "%.1f s" % (time.time() - t), flush=True)
