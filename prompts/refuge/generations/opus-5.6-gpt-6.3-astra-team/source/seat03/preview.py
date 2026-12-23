"""flip-book: blender -b --factory-startup -noaudio seat03/out/birds.blend --python seat03/preview.py -- <outdir> <f0> <f1> <step> [wb|eevee|cycles] [percent] [cam: beat|top|side|closeA|closeB]"""
import sys, os
sys.dont_write_bytecode = True
sys.path.insert(0, r"{{FOLDER}}/common")
import bpy, refuge_common as rc, json, math
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
# args: engine percent name:f0:f1:step:cam ...   (all sheets in ONE launch / one queue turn)
NX = rc.ROOT + "/seat03/tests/next_segs.txt"          # newest wish list wins, so one queue ticket always renders the latest request
if os.path.exists(NX):
    a = open(NX).read().split(); os.remove(NX)
eng, pct, segs = a[0], int(a[1]), [x.split(":") for x in a[2:]]
open(rc.ROOT + "/seat03/tests/rendered.txt", "w").write(" ".join(a))
s = bpy.context.scene; rc.ensure_ctrl(s); rc.standins(parts=("hoses",))
for o in bpy.data.collections["EXT_standins"].objects: o.hide_render = False
s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = 1920, 1080, pct
s.render.image_settings.file_format = "PNG"; s.view_settings.view_transform = "Standard"
if eng == "wb":
    s.render.engine = "BLENDER_WORKBENCH"; sh = s.display.shading; sh.light = "STUDIO"; sh.color_type = "MATERIAL"; sh.show_cavity = True; sh.show_shadows = True
    s.display.render_aa = "5"
elif eng == "eevee":
    s.render.engine = "BLENDER_EEVEE"; rc.test_light(s, 3); s.eevee.taa_render_samples = 16; s.view_settings.view_transform = "AgX"
else:
    rc.preview_setup(s, 24, pct); rc.test_light(s, 3)
s.render.use_motion_blur = eng != "wb"; s.render.motion_blur_shutter = 0.5
path = rc.ROOT + "/seat01/out/camera.json"
CJ = {k["f"]: k for k in json.load(open(path))["frames"]} if os.path.exists(path) else {}
from mathutils import Matrix
def film_cam(f):
    k = CJ.get(int(f))
    if not k: return rc.beat_camera(s, f)
    c = rc.look_at_camera(s, (0, 0, .75), .5, name="CAM_film"); m = Matrix(k["matrix"])
    if int(f) + 1 in CJ and f != int(f): m = m.lerp(Matrix(CJ[int(f) + 1]["matrix"]), f - int(f))
    c.matrix_world = m; c.data.lens = k["lens"]; s.camera = c
for name, f0, f1, st, cam in segs:
    out = rc.ROOT + "/seat03/tests/" + name; st = float(st); f1 = float(f1)
    os.makedirs(out, exist_ok=True)
    for x in os.listdir(out):
        if x.endswith(".png"): os.remove(os.path.join(out, x))
    n = 0; f = float(f0)
    while f <= f1 + 1e-6:
        s.frame_set(int(f), subframe=f - int(f))
        if cam == "beat": film_cam(f)
        elif cam == "top": rc.look_at_camera(s, (0, 0, .75), .42, 0, 89)
        elif cam == "side": rc.look_at_camera(s, (0, 0, .75), .42, 80, 8)
        elif cam == "wide": rc.look_at_camera(s, (-0.15, -0.1, .82), 1.1, 4, 14)
        elif cam == "closeA": rc.look_at_camera(s, (-.05, -.06, .755), .20, 5, 8)
        elif cam == "closeB": rc.look_at_camera(s, (.07, .01, .755), .20, 5, 8)
        s.render.filepath = os.path.join(out, "%04d.png" % n); bpy.ops.render.render(write_still=True); n += 1; f += st
    print("FLIP done", n)
