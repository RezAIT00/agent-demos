"""Renders frames of Backyard POV from the downloadable Blender scene and finishes them with the film's own eye step (source/post).

  python film_frame.py 603 --scene path/to/backyard-pov-scene --blender path/to/blender

Frames run from 1 to 1800, 30 per second. Each one gives two files in --out (default: film-frames):
  f0603.exr   what Blender renders: linear light, before the eye
  f0603.png   the finished frame: glare, exposure, soft edges, blinks, colour, grain

Needs Blender 5.2 or newer, about 19 GB of free memory, and Python with numpy, scipy, opencv-python and OpenEXR.
A frame that already has its .exr is not rendered again. Nothing in source/ is changed."""
import argparse, os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, "..", "source")
BRIGHTNESS = os.path.join(HERE, "brightness.json")


def render(frames, out):
    """Runs inside Blender, with the film's own render settings, which are saved in the scene."""
    import bpy
    scene = bpy.context.scene
    cycles = bpy.context.preferences.addons["cycles"].preferences
    scene.cycles.device = "CPU"
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            cycles.compute_device_type = kind
        except TypeError:       # not available in this build of Blender
            continue
        cycles.refresh_devices()
        if any(d.type == kind for d in cycles.devices):
            for d in cycles.devices:
                d.use = d.type == kind
            scene.cycles.device = "GPU"
            break
    print("Rendering on", [d.name for d in cycles.devices if d.use] if scene.cycles.device == "GPU" else "the CPU", flush=True)
    image = scene.render.image_settings
    image.file_format, image.color_mode, image.color_depth, image.exr_codec = "OPEN_EXR", "RGB", "16", "ZIP"
    for f in frames:
        scene.frame_set(f)
        scene.render.filepath = os.path.join(out, f"f{f:04d}.part.exr")
        bpy.ops.render.render(write_still=True)
        os.replace(scene.render.filepath, os.path.join(out, f"f{f:04d}.exr"))
        print("Rendered frame", f, flush=True)


def finish(frames, out):
    """Runs in normal Python: what the film did to every rendered frame, except the calming of plain walls over time."""
    os.environ["BACKYARD_CORE"] = os.path.abspath(os.path.join(SOURCE, "core"))
    os.environ["BACKYARD_TABLE"] = BRIGHTNESS
    import cv2
    import numpy as np
    import OpenEXR
    sys.dont_write_bytecode = True
    sys.path.insert(0, os.path.join(SOURCE, "post"))
    import adapt, eye
    for f in frames:
        linear = OpenEXR.File(os.path.join(out, f"f{f:04d}.exr")).channels()["RGB"].pixels
        linear = np.maximum(np.nan_to_num(linear, nan=0, posinf=65504), 0).astype(np.float32)
        seen = np.rint(eye.finish(linear, adapt.state(f))[:, :, ::-1] * 255).astype(np.uint8)
        path = os.path.join(out, f"f{f:04d}.png")
        cv2.imencode(".png", seen)[1].tofile(path)     # cv2.imwrite fails silently, for example in folders with an umlaut
        print(path, flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("frames", nargs="+", type=int)
    p.add_argument("--scene", required=True, help="the unzipped folder backyard-pov-scene")
    p.add_argument("--blender", default="blender", help="the Blender program (default: the one on the PATH)")
    p.add_argument("--out", default="film-frames")
    a = p.parse_args()
    if any(not 1 <= f <= 1800 for f in a.frames):
        p.error("frames run from 1 to 1800")
    scene, blender = os.path.join(a.scene, "backyard-pov.blend"), shutil.which(a.blender)
    if not os.path.exists(scene):
        p.error(f"no backyard-pov.blend in {a.scene}")
    if not blender:
        p.error(f"can't find Blender at {a.blender}, give its path with --blender")
    out = os.path.abspath(a.out)
    os.makedirs(out, exist_ok=True)
    todo = [f for f in a.frames if not os.path.exists(os.path.join(out, f"f{f:04d}.exr"))]
    if todo:
        subprocess.run([blender, "-b", "-Y", "--factory-startup", scene, "--python-exit-code", "1",
                        "--python", os.path.abspath(__file__), "--", out, *map(str, todo)], check=True)
    finish(a.frames, out)


if __name__ == "__main__":
    if "bpy" in sys.modules:
        args = sys.argv[sys.argv.index("--") + 1:]
        render([int(f) for f in args[1:]], args[0])
    else:
        main()
