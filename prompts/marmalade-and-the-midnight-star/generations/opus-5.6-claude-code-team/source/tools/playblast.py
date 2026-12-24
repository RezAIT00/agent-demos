"""Make a preview movie of a shot, some shots or the whole film: half size, few samples, frame numbers burned in, current sound underneath.

  python tools/playblast.py SH030                     lit, half size, every frame          renders/playblast/SH030.mp4
  python tools/playblast.py SH030 --look solid        no lights, no shaders: 5 x faster, for judging motion       SH030_solid.mp4
  python tools/playblast.py SH030 --step 4            every fourth frame, held (timing and sound stay right)
  python tools/playblast.py SH030 --frames 640-700    part of it
  python tools/playblast.py SH030 --bg                in the background; wait with tools/wait.py. Use this for anything longer than two minutes
  python tools/playblast.py SH010-SH030 / all         several shots, cut together as film.mp4 (or --out NAME)

Next to every movie it writes a contact sheet <name>_sheet.jpg, which you can open with the Read tool. Frames that are already up to date are
not rendered again, so a stopped playblast goes on where it was. Work longer than two minutes is given to the GPU queue in parts, so that
others get their turns in between: a long playblast is slower than the sum of its frames. Use --step 4 or --look solid while you iterate.
"""
import argparse
import hashlib
import json
import os
import shutil
import sys
import time

import _jobs
from pathlib import Path

import _film as F
import _video as V

OUT = F.ROOT / "renders" / "playblast"


def shot_frames(sid, a, want):
    """Bring the frame folder of one shot up to date. Returns (folder, extension, error or None, report)."""
    ok, blend, rep = F.assemble(sid, a.quality, a.modules, False, a.rebuild)
    if not ok:
        return None, None, f"{sid} could not be assembled: {rep.get('reason')}", {}
    look = dict(look=a.look, scale=50 if a.size == "half" else 25 if a.size == "quarter" else 100, samples=a.samples, **({"rev": 7} if a.look == "solid" else {"render": F._deps.stamp("core/render.py")}), **({"mb": True} if getattr(a, "mb", False) else {}))      # rev: count up when the look itself changes
    name = f"{sid}_{a.look}" + ("" if a.size == "half" else f"_{a.size}") + ("_mb" if getattr(a, "mb", False) else "") + (f"_{a.tag}" if a.tag else "") + (f"_q-{a.quality}" if a.quality else "") + (f"_only-{'-'.join(a.modules)}" if a.modules else "")
    folder = OUT / "frames" / name
    with F.file_lock(f"playblast-{name}", f"rendering the playblast frames of {sid} ({a.look})"):
        ok, blend, rep = F.assemble(sid, a.quality, a.modules)       # may have changed while we waited for the lock
        if not ok:
            return None, None, f"{sid} could not be assembled: {rep.get('reason')}", {}
        if F.incomplete(rep) and not getattr(a, "allow_incomplete", False):
            return None, None, f"{sid} IS INCOMPLETE: {F.incomplete(rep)}; nothing is rendered of it without --allow-incomplete", rep
        key = hashlib.sha1(json.dumps([rep.get("deps"), rep.get("quality"), look], sort_keys=True).encode()).hexdigest()
        kf = folder / "key.txt"
        if a.fresh or not kf.exists() or kf.read_text() != key:
            shutil.rmtree(folder, ignore_errors=True)
            folder.mkdir(parents=True, exist_ok=True)
            kf.write_text(key)
        todo = [f for f in want if not (folder / f"f_{f:04d}.jpg").exists()]
        err = None
        if todo:
            # keep this version of the shot file for all parts, even if somebody assembles the shot again meanwhile (a hard link costs nothing)
            hold = (F._deps.SHOTS / f"{blend.stem}.hold{os.getpid()}.blend")
            try:
                try:
                    os.link(blend, hold)
                except OSError:
                    shutil.copy2(blend, hold)
                t0 = time.time()

                def tell(stats, left):
                    if left:
                        F.say(f"[film] {sid}: {len(stats)} of {len(todo)} frames, about {F.q.hms(len(left) * sum(stats.values()) / len(stats))} of rendering left")

                def newer():
                    """The shot was assembled again while this job waits for a turn: take the new file, and all frames from it, so that no old version stays on the drive and none is mixed into a movie."""
                    nonlocal todo
                    try:
                        if blend.stat().st_ino == hold.stat().st_ino:
                            return None
                        now = F._deps.read(f"{blend}.json") or {}
                        if not now.get("deps") or now["deps"] == rep.get("deps"):        # its note comes a moment after it
                            return None
                        if F.incomplete(now):                                            # better the older one that is whole
                            return None
                        tmp = F._deps.SHOTS / f"tmp{os.getpid()}_{blend.name}"
                        os.link(blend, tmp)
                        F._win.replace_retry(tmp, hold)
                    except OSError:
                        return None
                    rep.clear()
                    rep.update(now)
                    shutil.rmtree(folder, ignore_errors=True)
                    folder.mkdir(parents=True, exist_ok=True)
                    kf.write_text(hashlib.sha1(json.dumps([rep.get("deps"), rep.get("quality"), look], sort_keys=True).encode()).hexdigest())
                    todo = list(want)
                    F.say(f"[film] {sid} was assembled again while this waited: it takes the new file ({time.strftime('%H:%M', time.localtime(blend.stat().st_mtime))}), all {len(todo)} frames")
                    return todo
                stats, err = F.render_frames(hold, todo, folder / "f_{f:04d}.jpg", "draft", solid=a.look == "solid", mb=getattr(a, "mb", False) or None, samples=a.samples, scale=look["scale"], budget_s=165, group=16,
                                             label=f"{getattr(a, 'label', None) or 'playblast'}-{sid}", on_chunk=tell, newer=newer, quality=a.quality or "table", modules=a.modules)
                if stats:
                    F.say(f"[film] {sid}: {len(stats)} frames, {sum(stats.values()) / len(stats):.2f} s each, {F.q.hms(time.time() - t0)} in all")
                try:
                    if blend.stat().st_ino != hold.stat().st_ino:
                        F.say(f"[film] note: {sid} was assembled again at {time.strftime('%H:%M', time.localtime(blend.stat().st_mtime))}; this shows the version of {time.strftime('%H:%M', time.localtime(hold.stat().st_mtime))}")
                except OSError:
                    pass
            finally:
                hold.unlink(missing_ok=True)
        else:
            F.say(f"[film] {sid}: all {len(want)} frames are up to date")
    return folder, "jpg", err, rep


def true_frame(path, f):
    """The frame a picture really shows (f_0559.jpg is f559, also when it is held for f562)."""
    try:
        return int(Path(path).stem[2:])
    except (TypeError, ValueError):
        return f


def spread(real, n):
    """n entries of a list, evenly spread, first and last included, none twice."""
    n = min(n, len(real))
    return [real[round(i * (len(real) - 1) / max(1, n - 1))] for i in range(n)]


def burn(im, sid, f, shown=None):
    """shown: the frame that is really in the picture, when it is held."""
    from core import world
    bar, beat = world.bar_beat(f)
    t = (f - 1) / 24
    return F.label(im, f"{sid}  f{f:04d}{f' ({shown:04d})' if shown not in (None, f) else ''}   {int(t // 60)}:{t % 60:05.2f}   bar {bar} beat {int(beat)}", max(12, im.height // 24))


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("shot", help="SH030, SH010-SH050, SH010,SH040 or all")
    ap.add_argument("--look", choices=["lit", "solid"], default="lit")
    ap.add_argument("--step", type=int, default=1, help="render every Nth frame and hold it")
    ap.add_argument("--frames", help="640-700 (global numbers)")
    ap.add_argument("--size", choices=["half", "quarter", "full"], default="half")
    ap.add_argument("--samples", type=int, default=8)
    ap.add_argument("--mb", action="store_true", help="with motion blur and the shutter of the shot, as in the final render (lit look only)")
    ap.add_argument("--quality", choices=F._deps.QUALITIES)
    ap.add_argument("--modules", type=F.modules_arg, help="only these shot modules, plain defaults for the rest")
    ap.add_argument("--rebuild", action="store_true", help="first rebuild assets whose source changed")
    ap.add_argument("--fresh", action="store_true", help="render every frame again")
    ap.add_argument("--no-audio", action="store_true")
    ap.add_argument("--tag", help="added to the file name, to keep yours apart")
    ap.add_argument("--allow-incomplete", action="store_true", help="render a shot even if one of its modules is broken; every frame then carries the word INCOMPLETE")
    ap.add_argument("--out", help="name of the movie without .mp4")
    ap.add_argument("--bg", action="store_true")
    a = ap.parse_args()
    from PIL import Image
    ids = F.parse_shots(a.shot)
    if a.frames:
        lim = F.parse_frames(a.frames)
        ids = [s for s in ids if any(f in F.shots.shot(s).frames for f in (lim[0], lim[-1])) or lim[0] <= F.shots.shot(s).first <= lim[-1]]
        if not ids:
            raise SystemExit(f"frames {a.frames} are not in {a.shot}; shots use global frame numbers")
    plan, problems, notes, holes = [], [], [], {}
    for sid in ids:
        s = F.shots.shot(sid)
        span = [f for f in s.frames if not a.frames or lim[0] <= f <= lim[-1]]
        want = span[::a.step]
        folder, ext, err, rep = shot_frames(sid, a, want)
        if err:
            problems.append(f"{sid}: {err}")
        holes[sid] = F.incomplete(rep)
        for k, v in (rep.get("broken") or {}).items():
            notes.append(f"{sid}: module {k} is broken, the default was used: {v}")
        plan += [(sid, f, folder / f"f_{want[(f - span[0]) // a.step]:04d}.jpg" if folder else None) for f in span]
    have = [p for p in plan if p[2] and p[2].exists()]
    if not have:
        for p in problems:
            F.say(f"FAILED: {p}")
        return 1
    size = Image.open(have[0][2]).size
    black = Image.new("RGB", size, (60, 0, 0))

    def pictures():
        last, im = None, None
        for sid, f, p in plan:
            if p != last or im is None:
                last, im = p, (Image.open(p).convert("RGB") if p and p.exists() else black)
            yield burn(im.copy(), sid + (f" [{a.quality}]" if a.quality else "") + (f"  INCOMPLETE: {holes[sid]}" if holes.get(sid) else ""), f, true_frame(p, f))
    if a.out:
        name = a.out
    else:
        base = ids[0] if len(ids) == 1 else "SH150_both" if ids == ["SH150", "SH150B"] else "film" if ids == F.shots.IDS else f"{ids[0]}-{ids[-1]}"
        name = base + ("" if a.look == "lit" else "_solid") + (f"_{a.tag}" if a.tag else "") + (f"_{a.quality}" if a.quality and not a.tag else "")      # with a --tag it is private anyway
    gone = sorted({m for x in holes.values() if x for m in x.split(",")})
    name += f"_INCOMPLETE-{'-'.join(gone)}" if gone else ""
    mp4 = OUT / f"{name}.mp4"
    err = V.write_mp4(pictures(), size, mp4, first=plan[0][1], count=len(plan), audio=not a.no_audio and not plan[0][0].startswith("TST"))
    if err:
        problems.append(f"movie not written: {err}")
    pick = spread([p for p in plan if true_frame(p[2], p[1]) == p[1]], 24 if len(ids) < 4 else 60)      # only frames that were rendered, never held ones
    sheet = F.save_picture(F.grid([Image.open(p[2]) if p[2] and p[2].exists() else black for p in pick], [f"{p[0]} f{p[1]}" for p in pick]), OUT / f"{name}_sheet.jpg")
    F.show_paths(*([] if err else [mp4]), sheet)
    snd = V.audio_file()
    F.say(f"{len(plan)} frames = {len(plan) / 24:.2f} s, " + ("no sound file yet" if not snd else f"sound: {F.rel(snd)}" if not a.no_audio else "without sound"))
    for x in notes:
        F.say(f"NOTE: {x}")
    for x in problems:
        F.say(f"FAILED: {x}")
    return 1 if problems else 3 if gone else 0


if __name__ == "__main__":
    F.friendly(main)
