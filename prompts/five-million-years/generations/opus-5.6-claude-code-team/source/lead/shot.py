"""Joined scene. Renders stills or runs of frames.

python shared/run_blender.py --who <you> -- lead/shot.py --t 12.5 --quality preview --parts land,life,sea,sky --scale 50
   --t 0,5,9,12.5,17,22     several stills in one go
   --run 11 12 30           every frame from 11 s to 12 s at 30 fps (add --out name)
   --shots "9 0 .5 .5 1; 12.5 .2 .7 .4 .9"   several crops from one start (much quicker than one run each)
   --samples N   --crop x0 x1 y0 y1 (0..1, from top left)   --exr   --no-denoise
Pictures go to renders/<out>/t_<seconds>.png (out defaults to "still_<who>").
"""
import sys, os, time, argparse, traceback, importlib.util, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import common as C
import bpy, numpy as np, math
T = C.T
C.low_priority()

ap = argparse.ArgumentParser()
ap.add_argument("--t", default="12.5")
ap.add_argument("--run", nargs=3, type=float)
ap.add_argument("--quality", default="preview", choices=["draft", "preview", "final"])
ap.add_argument("--parts", default="land,life,sea,sky")
ap.add_argument("--scale", type=float, default=50)
ap.add_argument("--samples", type=int); ap.add_argument("--thr", type=float)
ap.add_argument("--out", default="still")
ap.add_argument("--crop", nargs=4, type=float)
ap.add_argument("--shots", help='several crops in one go: "t x0 x1 y0 y1; t x0 x1 y0 y1; ..." -> renders/<out>/0.png, 1.png, ...')
ap.add_argument("--exr", action="store_true")
ap.add_argument("--no-denoise", action="store_true")
ap.add_argument("--resume", action="store_true", help="skip frames that already exist")
ap.add_argument("--no-haze", action="store_true")
ap.add_argument("--set", default="", help="key=value,... passed to parts through common.OPT")
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
a = ap.parse_args(argv)
C.OPT = dict(kv.split("=") for kv in a.set.split(",") if kv)

FILES = {"land": "land/land.py", "life": "life/life.py", "sea": "lead/sea.py", "sky": "lead/sky.py", "stand": "lead/standland.py"}


def load(name):
    p = os.path.join(C.ROOT, FILES[name])
    d = os.path.dirname(p)
    if d not in sys.path:
        sys.path.append(d)
    spec = importlib.util.spec_from_file_location("part_" + name, p)
    m = importlib.util.module_from_spec(spec); sys.modules["part_" + name] = m
    spec.loader.exec_module(m)
    return m


scene = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
C.use_gpu(scene)
r, cy = scene.render, scene.cycles
r.resolution_x, r.resolution_y = T.RES
r.resolution_percentage = int(a.scale)
r.use_persistent_data = True
r.film_transparent = False
r.use_motion_blur = False
r.use_simplify = False
cy.samples = a.samples or {"draft": 24, "preview": 64, "final": 128}[a.quality]
cy.use_adaptive_sampling = True
cy.adaptive_threshold = a.thr or {"draft": 0.06, "preview": 0.03, "final": 0.015}[a.quality]
cy.adaptive_min_samples = min(cy.samples, 24)
cy.use_denoising = not a.no_denoise
cy.denoising_input_passes = "RGB_ALBEDO_NORMAL"
cy.denoising_prefilter = "ACCURATE"
cy.max_bounces = 6
cy.diffuse_bounces = 2
cy.glossy_bounces = 2
cy.transmission_bounces = 3
cy.volume_bounces = 2
cy.transparent_max_bounces = 16
cy.caustics_reflective = False
cy.caustics_refractive = False
cy.sample_clamp_indirect = 6.0
cy.sample_clamp_direct = 0.0
cy.blur_glossy = 1.0
cy.use_light_tree = True
cy.volume_step_rate = 1.0
cy.use_auto_tile = False
cy.debug_use_spatial_splits = False
cy.seed = 0
if C.OPT.get("biased"):
    cy.volume_biased = True; cy.volume_step_rate = float(C.OPT["biased"]); cy.volume_max_steps = 256
if C.OPT.get("vb"):
    cy.volume_bounces = int(C.OPT["vb"])
vs = scene.view_settings
scene.display_settings.display_device = "sRGB"
vs.view_transform = "AgX"
vs.look = "AgX - High Contrast"
vs.exposure, vs.gamma = 0.6, 1.0
im = r.image_settings
if a.exr:
    im.file_format = "OPEN_EXR"; im.color_depth = "16"; im.exr_codec = "DWAA"; im.color_mode = "RGB"
else:
    im.file_format = "PNG"; im.color_depth = "8"; im.color_mode = "RGB"; im.compression = 30

cam = bpy.data.cameras.new("cam"); camo = bpy.data.objects.new("cam", cam)
scene.collection.objects.link(camo); scene.camera = camo
cam.sensor_fit = "VERTICAL"; cam.sensor_height = T.SENSOR; cam.sensor_width = T.SENSOR
cam.clip_start, cam.clip_end = 5.0, 1.0e7


def set_camera(t):
    from mathutils import Vector
    p, q, f = T.camera(t)
    camo.location = p
    camo.rotation_mode = "QUATERNION"
    camo.rotation_quaternion = Vector(q - p).to_track_quat("-Z", "Y")
    cam.lens = f


if a.crop:
    r.use_border = True; r.use_crop_to_border = True
    r.border_min_x, r.border_max_x = a.crop[0], a.crop[1]
    r.border_min_y, r.border_max_y = 1 - a.crop[3], 1 - a.crop[2]

ts = [float(x) for x in a.t.split(",")]
if a.run:
    t0, t1, fps = a.run
    ts = [t0 + i / fps for i in range(int(round((t1 - t0) * fps)))]

shots = [[float(v) for v in q.split()] for q in a.shots.split(";") if q.strip()] if a.shots else None
if shots:
    ts = [q[0] for q in shots]


def set_crop(q):
    r.use_border = True; r.use_crop_to_border = True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = q[0], q[1], 1 - q[3], 1 - q[2]


parts = {}
set_camera(ts[0])
for name in [p for p in a.parts.split(",") if p]:
    s = time.time()
    try:
        m = load(name); m.build(scene, a.quality); parts[name] = m
        print(f"BUILD {name}: {time.time() - s:.1f} s", flush=True)
    except Exception:
        print(f"PART FAILED (build) {name}"); traceback.print_exc()

if not a.no_haze:
    import haze
    haze.build(scene)

out = os.path.join(C.ROOT, "renders", a.out); os.makedirs(out, exist_ok=True)
ext = "exr" if a.exr else "png"
from concurrent.futures import ThreadPoolExecutor
pool, ready = ThreadPoolExecutor(1), None


def prepare(t):
    """numpy work for the next frame, done in a thread while this one renders. A part may offer prepare(t): it must not touch bpy."""
    for name, m in list(parts.items()):
        if hasattr(m, "prepare"):
            try:
                m.prepare(t)
            except Exception:
                print(f"prepare failed in {name} at t={t} (update will do it)"); traceback.print_exc()


if "api" in sys.modules and hasattr(sys.modules["api"], "SHORE"): sys.modules["api"].SHORE = True      # see land/shore.py
cam_only = [o for o in scene.objects if o.type == "CAMERA" and o is not camo]
place = lambda t: os.path.join(out, f"t_{t:07.4f}.{ext}")
if a.resume and not shots:
    ts = [t for t in ts if not (os.path.exists(place(t)) and os.path.getsize(place(t)) > 1000)]
for i, t in enumerate(ts):
    path = place(t)
    if shots:
        path = os.path.join(out, f"{i}.{ext}"); set_crop(shots[i][1:])
    log = []
    s0 = time.time()
    if ready:
        ready.result(); log.append(f"wait {time.time() - s0:.2f}")
    set_camera(t)
    for name, m in list(parts.items()) if not (shots and i and ts[i - 1] == t) else []:
        s = time.time()
        try:
            m.update(scene, t, a.quality)
        except Exception:
            print(f"PART FAILED (update) {name} at t={t}"); traceback.print_exc()
        log.append(f"{name} {time.time() - s:.2f}")
    if not a.no_haze:
        haze.wrap_all(); haze.update(t)
    set_camera(t); scene.camera = camo
    part = os.path.join(out, f"_part_{os.getpid()}.{ext}"); r.filepath = part      # a frame gets its name only when it is complete
    s = time.time()
    ready = pool.submit(prepare, ts[i + 1]) if i + 1 < len(ts) and ts[i + 1] != t else None
    bpy.ops.render.render(write_still=True); os.replace(part, path)
    print(f"FRAME t={t:.4f} | update: {', '.join(log)} | render {time.time() - s:.1f} s | total {time.time() - s0:.1f} s -> {path}", flush=True)
print("ALL DONE", flush=True)
