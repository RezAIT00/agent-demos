"""test on master.blend: rebuild LIGHT (and DROP) from the scripts, grade, render stills. args: frames pct tag spp [drop]"""
import sys, time, os
sys.path[:0] = [r"{{FOLDER}}/common", r"{{FOLDER}}/seat05"]
import bpy
a = sys.argv[sys.argv.index("--") + 1:]
if "wip" in a: sys.path.insert(0, r"{{FOLDER}}/seat05/wip")
MF = [x for x in a if x.endswith(".blend")]; bpy.ops.wm.open_mainfile(filepath=MF[0] if MF else r"{{FOLDER}}/master/master.blend")
import refuge_common as rc, light
s = bpy.context.scene; frames = [int(x) for x in a[0].split(",")]; pct = int(a[1]); tag = a[2]; spp = int(a[3])
nx = r"{{FOLDER}}/seat05/tests/next.txt"
if os.path.exists(nx):                       # change of mind while waiting in the queue: "frames pct tag"
    q = open(nx).read().split(); os.remove(nx); frames = [int(x) for x in q[0].split(",")]; pct = int(q[1]); tag = q[2]; a = a[:4] + q[3:]
rc.ensure_ctrl(s); rc.preview_setup(s, spp, pct)
def engine():
    c = s.cycles; c.max_bounces = 4; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 4; s.render.use_motion_blur = True; s.render.motion_blur_shutter = 0.42; s.camera = bpy.data.objects["CAM_main"]
if any(x.startswith("base:") for x in a):      # the master as it is, before anything is rebuilt
    light.bloom(s); engine()
    for fr in [int(x) for x in next(x for x in a if x.startswith("base:"))[5:].split(",")]: s.frame_set(fr); rc.render_still(s, r"{{FOLDER}}/seat05/tests/%s_base_%03d.png" % (tag, fr))
light.build_light(s)
if len(a) > 4 and "drop" in a[4]:
    import drop; drop.build_drop(s)
light.grade(s, comp="bloom" in a)
c = s.cycles; c.max_bounces = 4; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 4; s.render.use_motion_blur = True; s.render.motion_blur_shutter = 0.42
s.camera = bpy.data.objects["CAM_main"]
for fr in frames:
    if len(sys.argv) and "ab" in a: s.render.use_compositing = False; t = time.time(); s.frame_set(fr); rc.render_still(s, r"{{FOLDER}}/seat05/tests/%s_nb_%03d.png" % (tag, fr)); print("S5 T nobloom", fr, round(time.time() - t, 2)); s.render.use_compositing = True
    t = time.time(); s.frame_set(fr); rc.render_still(s, r"{{FOLDER}}/seat05/tests/%s_%03d.png" % (tag, fr)); print("S5 T", fr, round(time.time() - t, 2))
if "diag" in a:
    s.frame_set(380); s.render.resolution_percentage = 30; s.render.use_compositing = False
    L = [o for o in bpy.data.objects if o.type == "LIGHT"]; rim = bpy.data.objects["SUN_rim"]; gold = bpy.data.objects["SUN_gold"]
    def only(o):
        for x in L: x.hide_render = x is not o
    out = r"{{FOLDER}}/seat05/tests/diag_%s_380.png"
    only(rim); rc.render_still(s, out % "rim"); rim.light_linking.blocker_collection = None; rc.render_still(s, out % "rim_noblock")
    rim.light_linking.receiver_collection = None; rc.render_still(s, out % "rim_nolink"); only(gold); rc.render_still(s, out % "gold")

if "smear" in a:
    s.frame_set(47); r = s.render; r.resolution_percentage = 100; r.use_border = True; r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = .40, .56, .55, .90; r.use_compositing = False
    out = r"{{FOLDER}}/seat05/tests/smear_%s.png"; D = bpy.data.objects; dr = bpy.data.collections["DROP"]
    rc.render_still(s, out % "0base"); r.use_motion_blur = False; rc.render_still(s, out % "1noblur"); r.use_motion_blur = True
    dr.hide_render = True; rc.render_still(s, out % "2nodrop"); dr.hide_render = False
    L = [o for o in D if o.type == "LIGHT" and not o.hide_render]
    for o in L: o.visible_camera = o.visible_glossy = False
    rc.render_still(s, out % "3lightsunseen")
    for o in D:
        if o.name.startswith(("MIST_", "S5_")): o.hide_render = True
    rc.render_still(s, out % "4nomist")
if "coolab" in a:
    bpy.data.objects["SUN_rim_cool"].hide_render = True
    for fr in (181, 325): s.frame_set(fr); rc.render_still(s, r"{{FOLDER}}/seat05/tests/%s_nocool_%03d.png" % (tag, fr))

if "strip" in a:                              # motion check: small and coarse, every frame saved for a contact strip and a luma curve
    r = s.render; r.resolution_percentage = 25; r.use_compositing = False; s.cycles.samples = 10; r.use_persistent_data = True; t = time.time()
    fs = [int(x) for x in os.environ["S5_STRIP"].split(",")] if os.environ.get("S5_STRIP") else list(range(690, 712)) + [716, 720] + list(range(556, 591, 2))
    for fr in fs: s.frame_set(fr); rc.render_still(s, r"{{FOLDER}}/seat05/tests/strip/%s_%03d.png" % (tag, fr))
    print("S5 STRIP", len(fs), round(time.time() - t, 1))
