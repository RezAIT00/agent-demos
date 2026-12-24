"""Build build/shots/<SH###>.blend: load the shot's assets, then run camera, light, hero, ensemble, fx, then the grade.

  python tools/assemble.py SH030                 only if something it depends on has changed
  python tools/assemble.py SH030 --force         in any case
  python tools/assemble.py SH010-SH030,SH100     several; also: all
  python tools/assemble.py SH030 --rebuild       first rebuild this shot's assets whose source has changed
  python tools/assemble.py SH030 --quality proxy the light version of every asset (faster to load and render)
  python tools/assemble.py SH030 --modules camera,hero     your modules only, the rest from the plain defaults (its own file, SH030_only-camera-hero.blend)
  python tools/assemble.py SH030 --what          assemble nothing, only say what the last assembly brought and what has changed since then
  python tools/assemble.py SH030 --what 19:34    everything that has changed since that time of today, however many assemblies lie between
  python tools/assemble.py all --bg              in the background; wait with tools/wait.py

The freeze before the film (board/FREEZE.md): SH010 and SH020 are finished and not assembled again; with the word of 00: --word-of-00 "<what he allowed>".

Every assembly says first what has changed since the last one, one line each: file, when it was saved, number of its owner.

still.py and playblast.py call this by themselves, so you rarely need it. A missing module is replaced by core/defaults.py. A module that fails
is reported by file and line and replaced by the default too, and this tool then ends with code 3: the shot file exists, but look at the message.
"""
import argparse
import sys
import time

import _jobs
import _film as F


def report_line(rep):
    b = rep.get("broken") or {}
    return "; ".join(f"BROKEN {k}: {v}" for k, v in b.items())


def what(sid, when):
    R, rows = F._rides, F._rides.history(sid)
    blend = F.shot_blend(sid)
    rep = F._deps.read(f"{blend}.json") if blend.exists() else None
    deps = rep["deps"] if rep and rep.get("deps") else rows[-1]["deps"] if rows else None
    if not deps:
        F.say(f"{sid}: never assembled")
        return 0
    if when == "last":
        t = blend.stat().st_mtime if rep else rows[-1]["time"]
        if rows and rows[-1]["new"] is not None and abs(rows[-1]["time"] - t) < 5:
            F.say(f"{sid}: the assembly of {R.clock(t)} brought {len(rows[-1]['new'])} changes")
            for x in R.lines(rows[-1]["new"], 999):
                F.say(x)
    else:
        try:
            h, m = (int(x) for x in when.split(":")[:2])
            t = time.mktime((*time.localtime()[:3], h, m, 0, 0, 0, -1))
        except ValueError:
            raise SystemExit(f"--what: '{when}' is not a time like 19:34") from None
        old = [r for r in rows if r["time"] <= t]
        deps, t = (old[-1]["deps"], old[-1]["time"]) if old else (deps, t)
        if not old:
            F.say(f"{sid}: no assembly from before {when} is remembered, so this goes by the time of saving")
            diff = R.since(deps, t)
    if when == "last" or old:
        diff = R.compare(deps)
    F.say(f"{sid}: {len(diff)} changed since " + (f"the assembly of {R.clock(t)}" if when == "last" or old else when) + ("" if diff else ", nothing would ride along"))
    for x in R.lines(diff, 999):
        F.say(x)
    return 0


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("shot", help="SH030, SH010-SH050, SH010,SH040 or all")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--rebuild", action="store_true", help="first rebuild assets whose source changed")
    ap.add_argument("--quality", choices=F._deps.QUALITIES)
    ap.add_argument("--modules", type=F.modules_arg, help="use only these shot modules")
    ap.add_argument("--bg", action="store_true", help="run in the background and print a job id")
    ap.add_argument("--what", nargs="?", const="last", metavar="HH:MM", help="only say what has changed, since the last assembly or since a time of today")
    a = ap.parse_args()
    if a.what:
        return max(what(sid, a.what) for sid in F.parse_shots(a.shot))
    worst, done = 0, []
    for sid in F.parse_shots(a.shot):
        if len(F.parse_shots(a.shot)) > 1 and F._freeze.held(sid):       # `all --force` before the film: the others are what is meant
            done.append(f"{sid}: finished and frozen, left alone")
            continue
        ok, blend, rep = F.assemble(sid, a.quality, a.modules, a.force, a.rebuild)
        if not ok:
            worst = 1
            done.append(f"{sid}: FAILED, {rep.get('reason')}")
        else:
            b = report_line(rep)
            worst = worst or (3 if b else 0)
            done.append(f"{sid}: {F.rel(blend)}" + (f"   {b}" if b else ""))
    for d in done:
        F.say(d)
    return worst


if __name__ == "__main__":
    F.friendly(main)
