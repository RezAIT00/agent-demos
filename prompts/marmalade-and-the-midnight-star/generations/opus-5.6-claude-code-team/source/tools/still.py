"""Render still pictures: frames of a shot, or an asset on the neutral set. The paths of the pictures are printed on lines starting with "->".

  python tools/still.py SH030 --frame 641                         full size, raytraced, 32 samples
  python tools/still.py SH030 --frame 641 --size half             a quarter of the pixels: use this while working
  python tools/still.py SH030 --frames 625-816:24 --size half     several frames, plus one contact sheet of them
  python tools/still.py SH030 --frame 641 --modules camera,hero   only these modules, plain defaults for the rest
  python tools/still.py SH100 --frame 1900 --set PRP_star.glow=8  try a control value without touching any file
  python tools/still.py --asset PRP_star                          four lit views on the neutral set, as one sheet
  python tools/still.py --asset CHR_pip --views front,face --size full     views: front, 34, side, back, 34back, top, low, face
  python tools/still.py --asset CHR_pip --faces                   a close-up of every face shape
  python tools/still.py --asset CHR_pip --pose my_pose.py          a file with pose(rig, frame) that keys or sets bones first
  python tools/still.py --lineup                                  the whole cast side by side at true size (or --lineup CHR_pip,CHR_hoot)

The shot is assembled first if anything it depends on has changed. Add --tag 09 to keep your pictures apart from others'. --bg works as everywhere.
"""
import argparse
import sys
from pathlib import Path

import _jobs
import _film as F

STILLS = F.ROOT / "renders" / "stills"


def controls(items, prefix=None):
    out = {}
    for it in items or []:
        for part in it.split(","):
            k, _, v = part.partition("=")
            if not v:
                raise SystemExit(f"--set needs NAME=VALUE, got '{part}'")
            out[k if "." in k or not prefix else f"{prefix}.{k}"] = float(v)
    return out


def against_old_picture(p, rep):
    """A picture of this name exists already: say what the new one will show besides what somebody meant to change."""
    R = F._rides
    old = R.picture(p)
    if not old:
        return
    made, deps, exact = old
    diff = R.compare(deps, rep["deps"]) if exact else R.since(rep["deps"], made)
    F.say(f"[film] {p.name} of {R.clock(made)} is replaced. " + (f"{len(diff)} files differ from what it was made from" if exact else f"{len(diff)} files were saved after it (what it was made from is not known)")
          + (" (file, saved at, owner):" if diff else ""))
    for x in R.lines(diff):
        F.say(f"[film] {x}")


def fingerprint(rep, a, scale, samples):
    """Everything that decides what a still looks like: what the shot was made from, how it was assembled, and the settings of the render."""
    import hashlib
    import json
    import render_film
    return hashlib.sha1(json.dumps([rep.get("deps"), rep.get("quality"), a.quality, sorted(a.modules or []), a.preset, a.size, scale, samples, bool(a.mb), sorted((controls(a.set) or {}).items()), render_film.settings(samples)], sort_keys=True).encode()).hexdigest()


def shot_stills(a):
    s = F.shots.shot(a.shot)
    if s.id == "SH150" and (a.frames and min(F.parse_frames(a.frames)) >= 3073):
        s = F.shots.shot("SH150B")
    frames = F.parse_frames(a.frames) or [s.first]
    bad = [f for f in frames if f not in s.frames]
    if bad:
        raise SystemExit(f"frame {bad[0]} is not in {s.id} ({s.first}-{s.last}); shots use global frame numbers")
    ok, blend, rep = F.assemble(s.id, a.quality, a.modules, a.force, a.rebuild)
    if not ok:
        F.say(f"FAILED: {s.id} could not be assembled: {rep.get('reason')}")
        return 1
    tag = f"_{a.tag}" if a.tag else f"_{a.quality}" if a.quality else ""      # a preview in proxy never lies under the usual name
    ext = "jpg" if a.preset == "draft" else "png"
    scale = {"full": 100, "half": 50, "quarter": 25}[a.size]
    many = len(frames) > 6
    hold = (F._deps.SHOTS / f"{blend.stem}.hold{F.os.getpid()}.blend")      # a second name for this version: the picture shows what is listed here, even if somebody assembles the shot while it waits for the card
    hold.unlink(missing_ok=True)
    try:
        F.os.link(blend, hold)
    except OSError:
        import shutil
        shutil.copy2(blend, hold)
    if hold.stat().st_mtime == blend.stat().st_mtime:
        rep = F._deps.read(f"{blend}.json") or rep
    if F.incomplete(rep) and not a.allow_incomplete:
        hold.unlink(missing_ok=True)
        for k, v in (rep.get("broken") or {}).items():
            F.say(f"NOTE: module {k} of {s.id} is broken: {v}")
        F.say(f"FAILED: {s.id} IS INCOMPLETE: {F.incomplete(rep)}. No picture is made of it; --allow-incomplete makes one all the same")
        return 3
    tag += F.mark(rep)                                                       # _INCOMPLETE-fx: such a picture never lies under the name that was asked for
    out = STILLS / f"{s.id}_f{{f:04d}}{tag}.{ext}"
    if a.tag and not many:
        for f in frames:
            against_old_picture(Path(str(out).format(f=f)), rep)
    scale_, samples = scale, a.samples or (16 if a.size != "full" else None)
    how, taken = fingerprint(rep, a, scale_, samples), []
    for f in frames if not a.fresh and not F.incomplete(rep) else []:                # another tag, or the same one: the same file with the same settings gives the same picture
        p, new = F._rides.same_picture(STILLS, f"{s.id}_f{f:04d}", how, ext), Path(str(out).format(f=f))
        if p:
            if p != new:
                import shutil
                half = new.with_name(f"tmp{F.os.getpid()}_{new.name}")
                shutil.copyfile(p, half)
                F._win.replace_retry(half, new)
            F._rides.note_picture(new.name, hold.stat().st_mtime, rep["deps"], how)
            taken.append(f)
            F.say(f"[film] f{f} is there already as {p.name}, same shot file and same settings: " + ("nothing to render" if p == new else "copied, not rendered again") + " (--fresh renders it all the same)")
    try:
        stats, err = ({}, None) if len(taken) == len(frames) else F.render_frames(hold, [f for f in frames if f not in taken], out, a.preset, samples=samples, scale=scale, mb=a.mb or None, controls=controls(a.set),
                                     budget_s=150 if many else None, group=12, label=f"still-{s.id}" + (f"-{a.tag}" if a.tag else "") + F.mark(rep), quality=a.quality or "table", modules=a.modules)
        made_of = hold.stat().st_mtime
        if blend.exists() and blend.stat().st_mtime > made_of:
            F.say(f"[film] note: {s.id} was assembled again at {F._rides.clock(blend.stat().st_mtime)}; this shows the version of {F._rides.clock(made_of)}, as listed above")
    finally:
        hold.unlink(missing_ok=True)
    for f in sorted(stats):
        F._rides.note_picture(Path(str(out).format(f=f)).name, made_of, rep["deps"], None if F.incomplete(rep) else how)
    got = sorted(set(stats) | set(taken))
    paths = [Path(str(out).format(f=f)) for f in got]
    F.stamp_incomplete(paths, rep)
    if len(got) > 1:
        from PIL import Image
        sheet = F.grid([Image.open(p) for p in paths], [f"{s.id}  f{f}" for f in got], title=None)
        paths.append(F.save_picture(sheet, STILLS / f"{s.id}_sheet{tag}.jpg"))
    F.show_paths(*(paths if len(paths) < 14 else paths[-1:]))
    if stats:
        F.say(f"{sum(stats.values()) / len(stats):.1f} s per frame ({a.size}, {a.preset})")
    for k, v in (rep.get("broken") or {}).items():
        F.say(f"NOTE: module {k} of {s.id} is broken, the default was used: {v}")
    if err:
        F.say(f"FAILED: {err}")
        return 1
    if F.incomplete(rep):
        F.say(f"{s.id} IS INCOMPLETE: {F.incomplete(rep)}. These pictures are not to be judged")
        return 3
    return 0


def asset_stills(a):
    aid = F.registry.get(a.asset).id
    q = a.quality or "mid"
    ok, msg = F.build_asset(aid, q)
    F.say(f"[film] {msg}")
    if not ok:
        return 1
    views = "faces" if a.faces else (a.views or "front,34,side,back")
    tag = f"_{a.tag}" if a.tag else ""
    kind = "_faces" if a.faces else ""
    work = F.ROOT / "build" / "jobs" / "render" / f"asset_{aid}_{__import__('os').getpid()}"
    size = {"full": 1080, "half": 640, "quarter": 360}[a.size]
    import json
    args = [aid, q, views, str(size), str(a.samples or 32), str(work), json.dumps(controls(a.set, aid)), a.pose or "-", str(a.frame_for_pose or 1), "1" if a.standin else "0"]
    r = F.q.run_blender("tools/_bl_asset_still.py", args, pool="gpu", label=f"asset-{aid}")
    try:
        if not r.ok:
            return 1
        from PIL import Image
        files = sorted(work.glob("*.png"))
        ims = [Image.open(p) for p in files]
        cols = 6 if a.faces else min(4, len(ims))
        out = F.save_picture(F.grid(ims, [p.stem[3:] for p in files], cols=cols, width=2000 if a.size != "full" else min(4400, 1100 * cols)), STILLS / f"{aid}{kind}{tag}.png")
        for im in ims:
            im.close()
        F.show_paths(out)
    finally:
        import shutil
        shutil.rmtree(work, ignore_errors=True)
    return 0


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("shot", nargs="?")
    ap.add_argument("--frame", "--frames", dest="frames", help="641 or 625,641 or 625-816:24 (global numbers)")
    ap.add_argument("--asset", metavar="ID")
    ap.add_argument("--lineup", nargs="?", const="all", metavar="IDS", help="characters side by side")
    ap.add_argument("--views", help="for --asset: front,34,side,back,34back,top,low,face")
    ap.add_argument("--faces", action="store_true", help="for --asset: one close-up per face shape")
    ap.add_argument("--pose", metavar="FILE.py", help="for --asset: a file with pose(rig, frame), called before the pictures are taken")
    ap.add_argument("--pose-frame", dest="frame_for_pose", type=int, help="frame to look at after --pose (default 1)")
    ap.add_argument("--standin", action="store_true", help="for --asset: show the stand-in even if the real one is built")
    ap.add_argument("--size", choices=["full", "half", "quarter"], default=None, help="default: full for shots, half for assets")
    ap.add_argument("--preset", choices=["still", "draft", "final"], default="still")
    ap.add_argument("--samples", type=int)
    ap.add_argument("--mb", action="store_true", help="with motion blur")
    ap.add_argument("--quality", choices=F._deps.QUALITIES, help="asset quality; default is the one in the shot table (mid for --asset)")
    ap.add_argument("--set", action="append", metavar="NAME.PROP=VALUE", help="override a control, e.g. ENV_village.wave=0.4")
    ap.add_argument("--modules", type=F.modules_arg)
    ap.add_argument("--rebuild", action="store_true", help="first rebuild assets whose source changed")
    ap.add_argument("--force", action="store_true", help="assemble again in any case")
    ap.add_argument("--fresh", action="store_true", help="render it even if the same picture is there already under another tag")
    ap.add_argument("--tag", help="added to the file name")
    ap.add_argument("--allow-incomplete", action="store_true", help="make the picture even if a module of the shot is broken; the word INCOMPLETE is then in its name and in the picture")
    ap.add_argument("--bg", action="store_true")
    a = ap.parse_args()
    if sum(map(bool, (a.shot, a.asset, a.lineup))) != 1:
        ap.error("give a shot (SH030 --frame 641), --asset ID or --lineup")
    if a.lineup:
        out = STILLS / f"lineup{f'_{a.tag}' if a.tag else ''}.png"
        out.parent.mkdir(parents=True, exist_ok=True)
        tmp = out.with_name(f"tmp{F.os.getpid()}_{out.name}")
        r = F.q.run_blender("tools/_bl_lineup.py", [tmp, "" if a.lineup == "all" else a.lineup, a.quality or "mid", "1" if a.standin else "0"], pool="gpu", label="lineup")
        if not r.ok:
            return 1
        F._win.replace_retry(tmp, out)
        F.show_paths(out)
        return 0
    a.size = a.size or ("full" if a.shot else "half")
    return shot_stills(a) if a.shot else asset_stills(a)


if __name__ == "__main__":
    F.friendly(main)
