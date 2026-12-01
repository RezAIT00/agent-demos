"""Renders frames from build/final.blend. Resumable: finished frames are skipped.

usage: blender -b --factory-startup --python render.py -- --frames 0:2040:1 --out DIR [--scale 100] [--samples 96]
       [--threshold 0.03] [--shutter 0.5] [--list 12,300,640] [--overwrite]
"""
import os, sys, time, math, pickle, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bpy
import fx as FX

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--frames", default="")
ap.add_argument("--list", default="")
ap.add_argument("--out", required=True)
ap.add_argument("--scale", type=int, default=100)
ap.add_argument("--samples", type=int, default=0)
ap.add_argument("--threshold", type=float, default=0.0)
ap.add_argument("--shutter", type=float, default=0.0)
ap.add_argument("--no-mblur", action="store_true")
ap.add_argument("--no-volumes", action="store_true")
ap.add_argument("--overwrite", action="store_true")
a = ap.parse_args(argv)

bpy.ops.wm.open_mainfile(filepath=os.path.join(BUILD, "final.blend"))
sc = bpy.context.scene
setup_gpu(sc)
sc.render.resolution_percentage = a.scale
if a.samples:
    sc.cycles.samples = a.samples
    sc.cycles.adaptive_min_samples = min(24, max(8, a.samples // 3))
if a.threshold:
    sc.cycles.adaptive_threshold = a.threshold
import cameras as CAM
step = 1
if a.list:
    frames = [int(x) for x in a.list.split(",")]
else:
    s, e, step = [int(x) for x in a.frames.split(":")]
    frames = list(range(s, e, step))
if a.no_mblur:
    sc.render.use_motion_blur = False
if a.no_volumes:
    for name in ("haze_volume",):
        if name in bpy.data.objects:
            bpy.data.objects[name].hide_render = True
with open(os.path.join(BUILD, "plan.pkl"), "rb") as fh:
    plan = pickle.load(fh)
parts = FX.build_particles(plan)
objs = {ps.name: bpy.data.objects["fx_" + ps.name] for ps in parts}
a.out = os.path.abspath(a.out)
os.makedirs(a.out, exist_ok=True)
fps_eff = sc.render.fps / step
# first 60 fps frame of every shot after a camera cut
FIRSTS = {int(math.ceil(c * 60 - 1e-6)): c for c in CAM.CUTS[1:-1]}
RELEASED = set()


def release_for(f):
    """A cut that falls between two frames was baked one frame early: let the true last frames of that shot move."""
    for first, c in FIRSTS.items():
        key = int(round(c * 60)) - 1
        if int(round(c * 60)) == first or key in RELEASED or not first - 2 <= f <= first - 1:
            continue
        RELEASED.add(key)
        n = 0
        for action in bpy.data.actions:
            for layer in action.layers:
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        for fc in bag.fcurves:
                            if fc.data_path not in ("location", "rotation_quaternion", "rotation_euler", "scale"):
                                continue
                            for kp in fc.keyframe_points:
                                if abs(kp.co.x - key) < 0.1 and kp.interpolation == "CONSTANT":
                                    kp.interpolation = "LINEAR"
                                    n += 1
        print("released", n, "held keys at frame", key, "(cut at %.2f s falls between frames)" % c)


t_all = time.time()
done = 0
for f in frames:
    path = os.path.join(a.out, "f%05d.png" % f)
    if os.path.exists(path) and os.path.getsize(path) > 0 and not a.overwrite:
        continue
    t = time.time()
    sc.frame_set(f)
    # per-shot shutter, expressed in 60 fps frames and widened when frames are being skipped
    shutter = a.shutter if a.shutter else CAM.SHUTTER[CAM.NAMES[CAM.shot_index(f / 60)]] * step
    # The bake holds everything still on the last key before a cut (nothing may interpolate across it). So the last
    # frame of each shot takes its blur from the interval *before* it instead; other frames stop short of the cut.
    release_for(f)
    if f + 1 in FIRSTS:
        sc.render.motion_blur_position = "END"
        sc.render.motion_blur_shutter = min(shutter, 0.96)
    else:
        sc.render.motion_blur_position = "START"
        next_first = min([n for n in FIRSTS if n > f] or [10 ** 9])
        sc.render.motion_blur_shutter = min(shutter, max(0.05, next_first - 1 - f + 0.96))
    sc.render.use_motion_blur = not a.no_mblur
    sc.frame_set(f)
    FX.update(parts, objs, f, fps_eff)
    tmp = os.path.join(a.out, "tmp_%05d.png" % f)
    sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    os.replace(tmp, path)
    done += 1
    print("FRAME %d done in %.2f s (%d/%d, avg %.2f s)" % (f, time.time() - t, done, len(frames), (time.time() - t_all) / done), flush=True)
print("RENDER DONE", done, "frames in", round(time.time() - t_all, 1), "s")
