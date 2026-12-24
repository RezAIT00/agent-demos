"""Inside Blender: assemble one shot. Called by assemble.py.

Order: assets, then camera, light, hero, ensemble, fx, then the grade. A module that is missing is replaced by core/defaults.py. A module that
fails is reported by file and line, and the shot is assembled again from the start with the plain default in its place, so that nothing it did
before failing is left behind. Such a file is marked INCOMPLETE (scene["film_incomplete"], "incomplete" in its report): every picture of it carries the
word, the final render refuses it, and the sound cues of the last complete assembly stay.
"""
import argparse
import importlib.util
import os
import sys
import time
import traceback
from pathlib import Path

import bpy

from core import anim, assets, cues, defaults, registry, render, shots
from tools import _bl_boot, _deps, _linking

ROOT = Path(os.environ["FILM_ROOT"])


class Broken(Exception):
    def __init__(self, name, line):
        self.name, self.line = name, line


def where(exc):
    f, line, func, msg = (_bl_boot.film_error_line(exc).split("|", 3) + ["", "", ""])[:4]
    try:
        f = Path(f).resolve().relative_to(ROOT).as_posix()
    except ValueError:
        pass
    return f"{f}:{line} in {func}: {msg}"


def load_module(path, shot):
    name = f"shot_{shot.folder}_{path.stem}"
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    sys.modules[name] = m
    sys.path.insert(0, str(path.parent))
    try:
        spec.loader.exec_module(m)
        if not hasattr(m, "apply"):
            raise AttributeError(f"{path.name} has no function apply(shot, scene, objs)")
    finally:
        sys.path.remove(str(path.parent))
    return m


def forget_modules():
    """Library modules may keep references to datablocks of the scene we are about to throw away."""
    _deps.imported()                                         # but remember that they were used: the shot is out of date when they change
    for n in [n for n in sys.modules if n.split(".")[0] in ("lib", "assets", "shots") or n.startswith("shot_")]:
        del sys.modules[n]


def hide_unplaced(shot, objs):
    """A prop that no module has touched would lie at the foot of the tree, in the middle of the picture."""
    left = []
    for aid in shot.asset_ids:
        a, o = registry.get(aid), objs.get(aid)
        if o is None or a.kind != "prop" or any(a.place) or a.controls or shot.set != "valley":
            continue
        if o.parent or len(o.constraints) or o.animation_data and (o.animation_data.action or len(o.animation_data.drivers)) or any(abs(x) > 1e-6 for x in (*o.location, *o.rotation_euler)):
            continue
        anim.show(o, shot.first, False)
        left.append(aid)
    if left:
        print(f"[film] {shot.id}: not placed by any module, so hidden: {', '.join(left)}")


def assemble(shot, args, skip, report):
    forget_modules()
    t = time.time()
    key = assets._set_key(shot, args.quality)
    objs = assets.open_set(shot, args.quality, report["assets"])
    if objs is None:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    report["load_seconds"] = time.time() - t
    scene = bpy.context.scene
    scene.name = shot.id
    render.base(scene)
    render.setup(scene, "still", faint_light=True)          # what counts as faint is decided at every render, not kept in the shot file
    scene.frame_start, scene.frame_end = shot.first, shot.last
    scene["film_shot"] = shot.id
    cues.begin(shot.id)
    mods = {}
    for name in defaults.ORDER:                              # import everything first: a typo should not cost a whole assembly
        path = ROOT / "shots" / shot.folder / f"{name}.py"
        if name in skip or not path.exists() or args.modules and name not in args.modules:
            continue
        try:
            mods[name] = load_module(path, shot)
        except BaseException as e:
            raise Broken(name, where(e))
    t = time.time()
    if objs is None:
        objs = assets.load_all(shot, scene, args.quality, report["assets"])
        assets.save_set(shot, objs, key, args.quality, report["assets"])
    scene.frame_set(shot.first)
    report["load_seconds"] = round(report["load_seconds"] + time.time() - t, 1)
    for name in defaults.ORDER:
        cues.module(name)
        t = time.time()
        if name in mods:
            try:
                mods[name].apply(shot, scene, objs)
            except BaseException as e:
                traceback.print_exc()
                raise Broken(name, where(e))
            state = "ok"
        else:
            try:
                defaults.MODULES[name](shot, scene, objs)
            except Exception as e:
                traceback.print_exc()
                print(f"[film] WARNING the default {name} for {shot.id} failed (01's bug): {where(e)}")
            state = "BROKEN, default used" if name in skip else "default"
        report["modules"][name] = {"state": state, "seconds": round(time.time() - t, 1)}
    hide_unplaced(shot, objs)
    if scene.camera is None:
        print(f"[film] WARNING camera.py of {shot.id} set no scene.camera; using the default camera")
        defaults.camera(shot, scene, objs)
        report["modules"]["camera"]["state"] = "no scene.camera, default used"
    grade = ROOT / "lib" / "grade.py"
    if grade.exists():
        try:
            import lib.grade as g
            g.apply(scene, shot)
            report["grade"] = "ok"
        except BaseException as e:
            traceback.print_exc()
            report["grade"] = f"BROKEN {where(e)}"
            print(f"[film] WARNING lib/grade.py failed (02): {where(e)}; rendering without a grade")
            scene.compositing_node_group = None
    else:
        report["grade"] = "missing"
    return scene, objs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("shot")
    ap.add_argument("out")
    ap.add_argument("--quality")
    ap.add_argument("--modules", type=lambda s: s.split(","))
    args = ap.parse_args(sys.argv[1:])
    shot = shots.shot(args.shot)
    if (f"_q-{args.quality}" in Path(args.out).name) != bool(args.quality) or not args.quality and "_q-" in Path(args.out).name:
        raise SystemExit(f"{Path(args.out).name} is not a name for quality '{args.quality or 'table'}': only the usual quality may be written to {shot.id}.blend")
    t0 = time.time()
    entry = f"core/shots.py#{shot.id}"
    _deps.begin([entry, *_deps.WORLD_DATA, *(assets.built_path(a, q).relative_to(ROOT).as_posix() for a in shot.asset_ids for q in _deps.QUALITIES)])
    skip, broken = set(), {}
    while True:
        report = dict(shot=shot.id, assets={}, modules={}, broken=broken, quality=args.quality, only_modules=args.modules)
        try:
            scene, objs = assemble(shot, args, skip, report)
            break
        except Broken as b:
            skip.add(b.name)
            broken[b.name] = b.line
            print("[film] " + "!" * 100)
            print(f"[film] BROKEN MODULE  shots/{shot.folder}/{b.name}.py  (owner {defaults.OWNER[b.name]:02d})")
            print(f"[film]   {b.line}")
            print(f"[film]   skipped: {shot.id} is assembled with the plain default {b.name} instead")
            print("[film] " + "!" * 100)
    scene.frame_start, scene.frame_end = shot.first, shot.last
    scene.frame_set(shot.first)
    m = scene.timeline_markers.new(shot.id, frame=shot.first)
    m.camera = scene.camera
    report["incomplete"] = [n for n in defaults.ORDER if n in broken] + ["grade"] * str(report["grade"]).startswith("BROKEN")
    scene["film_incomplete"] = ",".join(report["incomplete"])
    report["counts"] = dict(objects=len(bpy.data.objects), lamps=sum(o.type == "LIGHT" for o in scene.objects), cues=len(cues._list), moving=len(bpy.data.actions))
    if not args.modules and not args.quality:
        if broken:                                           # 22 Dec 20:40: fx.py of SH100 had a typo, and 50 of its 61 cues were gone from the sound as well
            print(f"[film] {shot.id}: the sound cues stay as they were at the last complete assembly")
        else:
            report["cues"] = cues.save()
    scene["film_quality"], scene["film_modules"] = args.quality or "table", ",".join(args.modules or [])      # the renderer refuses a file that is not what it was asked for
    report["recorded"] = scene["film_quality"]
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.file.make_paths_absolute()                       # the file is renamed, linked and opened from elsewhere
    bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True, relative_remap=False)
    deps = _deps.imported()
    deps |= {f"shots/{shot.folder}/{n}.py" for n in defaults.ORDER} | {"lib/grade.py", entry} | _deps.WORLD_DATA
    for aid in shot.asset_ids:                               # the wished built file makes the shot out of date when it changes; the others only while it does not exist
        want = report["assets"].get(aid, {}).get("wanted")
        for q in [want] if want and assets.built_path(aid, want).exists() else registry.QUALITIES:
            deps.add(assets.built_path(aid, q).relative_to(ROOT).as_posix())
    for k in objs:                                           # Cast.light in lib/ensemble.py loads a light version beside the usual one, as CRD_05@light
        aid, at, q = str(k).partition("@")
        if at and q in _deps.QUALITIES and assets.built_path(aid, q).exists():
            deps.add(assets.built_path(aid, q).relative_to(ROOT).as_posix())
    report["deps"] = _deps.stamps(deps)
    report["linking"] = _linking.faults(bpy.data)             # after imported(): the check is no part of the picture
    stand = [k for k, v in report["assets"].items() if v["source"] == "standin"]
    report["standins"] = stand
    report["seconds"] = round(time.time() - t0, 1)
    report["objects"] = len(bpy.data.objects)
    report["mb"] = round(out.stat().st_size / 1048576, 1)
    _deps.write(str(out) + ".json", report)
    slow = sorted(report["assets"].items(), key=lambda kv: -kv[1]["seconds"])[:3]
    state = ", ".join(f"{k} {v['state']}" for k, v in report["modules"].items())
    print(f"[film] {shot.id}: {state}; grade {report['grade'].split()[0]}")
    for x in report["linking"]:
        print(f"[film] FAULT in the light of {shot.id} (08): {x}")
    if report["incomplete"]:
        print(f"[film] {shot.id} IS INCOMPLETE: {', '.join(report['incomplete'])}. Nothing made from this file is to be judged")
    print(f"[film] {shot.id}: {len(report['assets']) - len(stand)} built assets, {len(stand)} stand-ins; {report['objects']} objects, {report['mb']} MB, {report['seconds']} s ({report['load_seconds']} s of it for the assets"
          + (": " + ", ".join(f"{k} {v['seconds']:.1f} s" for k, v in slow) if slow and slow[0][1]["seconds"] else ", unchanged since last time") + ")")


main()
