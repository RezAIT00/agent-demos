"""Inside Blender (the shot file is already open): render frames. Called by still.py, playblast.py and render_film.py with a JSON job file.

Job: frames, out (a pattern with {f:04d}), preset, solid, samples, scale, mb, rt, budget_s, group, stats, controls, shutter ({frame: exposure time} instead of the value of the shot),
log (a file that gets one line per frame: what it was really rendered with), whole (for the final render: refuse a file in which a module is missing).
Frames in an even step are rendered as an animation (about 25 % faster than one by one). Every picture is written under a temporary name
and renamed when complete. When budget_s is used up, or after 40 s when others are waiting, the job stops after the current group; the caller asks for the rest in a new job.
"""
import json
import os
import sys
import time
from pathlib import Path

import bpy

from core import anim, render

J = json.loads(Path(sys.argv[1]).read_text("utf-8"))
T0 = time.time()
scene = bpy.context.scene
if J.get("quality"):                                             # a preview in proxy once lay under the name of the shot, and Marmalade had no fur
    is_q, is_m = scene.get("film_quality"), scene.get("film_modules", "")
    if is_q != J["quality"] or is_m != (J.get("modules") or ""):
        raise SystemExit(f"refused: {Path(bpy.data.filepath).name} was assembled in quality '{is_q or 'unknown'}'" + (f" with only {is_m}" if is_m else "")
                         + f", asked for was '{J['quality']}'" + (f" with only {J['modules']}" if J.get("modules") else "") + ". Assemble it again: python tools/assemble.py " + scene.name)
if J.get("whole") and scene.get("film_incomplete"):                # the last door: render_film.py has looked before
    raise SystemExit(f"refused: {scene.name} was assembled without a working {scene['film_incomplete']}. Repair the module, then: python tools/assemble.py {scene.name}")
if J.get("solid"):
    render.solid(scene, J.get("scale") or 50)
else:
    render.setup(scene, J["preset"], J.get("samples"), J.get("scale"), J.get("mb"), J.get("rt"))
for spec, v in (J.get("controls") or {}).items():                # "PRP_star.glow": 3   for a look at one state
    name, prop = spec.rsplit(".", 1)
    ob = bpy.data.objects[f"CTRL_{name}"]
    for fc in (ob.animation_data and ob.animation_data.drivers or []):
        pass
    if ob.animation_data:
        ob.animation_data_clear()
    ob[prop] = float(v)
    ob.update_tag()
if not J.get("solid"):
    render.no_viewport_copies()
TMP = Path(J["tmp"])
TMP.mkdir(parents=True, exist_ok=True)
EXT = {"JPEG": ".jpg", "PNG": ".png"}[scene.render.image_settings.file_format]
stats = {}
mark = [time.time()]


def put(src, dst):
    dst = Path(dst)
    dst.parent.mkdir(parents=True, exist_ok=True)
    for i in range(200):
        try:
            os.replace(src, dst)
            return
        except PermissionError:                                  # a viewer or another tool has it open for a moment
            time.sleep(0.05)
    os.replace(src, dst)


def written(*_):
    f = scene.frame_current
    now = time.time()
    if J.get("log"):                                             # before the picture gets its name: a picture without a line cannot happen, whenever this process is killed
        with open(J["log"], "a", encoding="utf-8") as o:
            o.write(json.dumps(dict(f=f, shot=scene.name, shutter=round(scene.render.motion_blur_shutter, 4) if scene.render.use_motion_blur else 0, samples=scene.cycles.samples,
                                    seconds=round(now - mark[0], 2), at=time.strftime("%Y-%m-%d %H:%M:%S"))) + "\n")
    put(TMP / f"{f:04d}{EXT}", J["out"].format(f=f))
    stats[f] = round(now - mark[0], 2)
    mark[0] = now


def groups(frames, most):
    """Split into runs with one step, at most `most` long: (first, last, step)."""
    frames = sorted(frames)
    i = 0
    while i < len(frames):
        j, step = i, None
        while j + 1 < len(frames) and j - i + 1 < most and (step is None or frames[j + 1] - frames[j] == step):
            step = frames[j + 1] - frames[j]
            j += 1
        yield frames[i], frames[j], step or 1
        i = j + 1


def by_shutter(runs):
    """An animation render reads the exposure time once, at its start, and does not look at the curve of the shot (measured: review/bench/shutter_probe.py).
    So frames with another value become a render of their own, and the curve is switched off in here. Yields (first, last, step, exposure time)."""
    runs = list(runs)
    if J.get("solid") or not scene.render.use_motion_blur:
        yield from ((*r, None) for r in runs)
        return
    given = {int(k): v for k, v in (J.get("shutter") or {}).items()}
    at = {f: given.get(f, round(render.shutter_at(scene, f), 4)) for a, b, step in runs for f in range(a, b + 1, step)}
    for fc in anim.fcurves(scene):
        if fc.data_path == "render.motion_blur_shutter":
            fc.mute = True
    for a, b, step in runs:
        i = a
        while i <= b:
            v, j = at[i], i
            while j + step <= b and abs(at[j + step] - v) < 1e-4:
                j += step
            yield i, j, step, v
            i = j + step


def save_stats(done):
    p = Path(J["stats"])
    t = p.with_suffix(".tmp")
    t.write_text(json.dumps({"stats": stats, "done": done, "seconds": round(time.time() - T0, 1)}), "utf-8")
    put(t, p)


bpy.app.handlers.render_write.append(written)
scene.render.filepath = str(TMP / "####")
todo = list(J["frames"])
print(f"loaded {bpy.data.filepath} in {time.time() - T0:.1f} s, {len(todo)} frames to do")
for a, b, step, shutter in by_shutter(groups(todo, J.get("group") or 24)):
    scene.frame_start, scene.frame_end, scene.frame_step = a, b, step
    if shutter is not None:
        scene.render.motion_blur_shutter = shutter
        if abs(shutter - render.SHUTTER) > 1e-4:
            print(f"[film] f{a}-{b}: exposure time {shutter:.3f}")
    bpy.ops.render.render(animation=True)
    save_stats(False)
    spent = time.time() - T0
    if J.get("budget_s") and len(stats) < len(todo):
        rest = [v for k, v in stats.items()][1:] or list(stats.values())
        nxt = (sum(rest) / len(rest)) * min(J.get("group") or 24, len(todo) - len(stats))
        if spent + nxt * 0.5 > J["budget_s"] or spent > 40 and Path(J["ask"]).exists():     # the time is up, or somebody else is waiting
            break
missing = [f for f in stats if not Path(J["out"].format(f=f)).exists()]
if missing:
    raise SystemExit(f"rendered but not on disk: {missing[:8]}")
save_stats(True)
for p in TMP.glob("*"):
    p.unlink()
TMP.rmdir()
