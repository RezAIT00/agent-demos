"""Run a script inside Blender through the film's queue. This is the only way anyone starts Blender.

  python tools/bl.py my_test.py                         a build job (4 at a time)
  python tools/bl.py --threads 8 window.py              a small picture rendered on the processor: 8 threads instead of 2, alone among the builds
  python tools/bl.py --gpu my_render.py -- --frame 12   a GPU job (4 at a time): anything that renders or touches the gpu module
  python tools/bl.py --blend build/shots/SH010.blend look.py
  python tools/bl.py --expr "import bpy; print(bpy.app.version_string)"
  python tools/bl.py --bg long_job.py                   returns at once with a job id; wait with tools/wait.py
  python tools/bl.py --status                           who is running, who is waiting, free RAM, recent background jobs
  python tools/bl.py --history 60                       the last 60 minutes in numbers: load, waiting times, how long RAM held jobs back
  python tools/bl.py --cancel 1766400012                stop a job you started: a queue number (#...) or a background job id
  python tools/bl.py --iam 07                           once: show your number instead of your session in the lists

Turns are shared between agents: whoever has the fewest jobs running and used the least lately goes first. Queue as many jobs as you like,
you cannot block anybody. The orchestrator can put work in front: --first SH010 (every job with that text in its name), --first none.

Inside the script `core`, `lib`, `assets`, `shots` are importable, sys.argv[1:] are the arguments after `--`, and
print("[film] text") marks a line as important. ROOT is the working directory.
Exit codes: 0 ok, 1 script error, 2 bad arguments, 75 still running (wait.py), 124 time limit, 125 no turn in time, 130 cancelled,
131 the calling shell ended.
"""
import argparse
import sys
import time

import _jobs
import _blq as q


def main():
    argv = sys.argv[1:]
    tail = []
    if "--" in argv:
        i = argv.index("--")
        argv, tail = argv[:i], argv[i + 1:]
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("script", nargs="?")
    ap.add_argument("args", nargs="*", help="arguments for the script (put them after --)")
    ap.add_argument("--gpu", action="store_true", help="use a GPU slot (needed for every render)")
    ap.add_argument("--alone", action="store_true", help="have the graphics card for this job alone; everybody waits. Only 01, and only to measure or to render the film")
    ap.add_argument("--threads", type=int, help="for a picture rendered on the processor: up to 8 instead of 2; it then runs alone among the builds, so keep it short")
    ap.add_argument("--flags", default="", help='more switches for Blender itself, for example --flags="--log cycles --log-level debug"')
    ap.add_argument("--blend", help="open this .blend first")
    ap.add_argument("--allow-incomplete", action="store_true", help="render a shot file in which a module is missing all the same")
    ap.add_argument("--expr", help="run this Python text instead of a script")
    ap.add_argument("--timeout", type=float, help="minutes Blender may run (default: build 20, gpu 10). Queue time does not count")
    ap.add_argument("--max-wait", type=float, default=120, help="minutes to wait for a turn (default 120)")
    ap.add_argument("--label", help="name shown in the queue and in the log file")
    ap.add_argument("--bg", action="store_true", help="run in the background and return a job id")
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--history", type=float, nargs="?", const=60, metavar="MINUTES")
    ap.add_argument("--cancel", metavar="ID")
    ap.add_argument("--iam", metavar="NN", type=int)
    ap.add_argument("--first", metavar="TEXT")
    a = ap.parse_args(argv)
    if a.status:
        print(q.status())
        recent = sorted(_jobs.JOBS.glob("*/cmd.json"), key=lambda p: p.stat().st_mtime)[-8:]
        for p in recent:
            st = _jobs.state(p.parent.name)
            print(f"  job {p.parent.name}: " + ("running" if st["rc"] is None else "died" if st.get("died") else f"finished, code {st['rc']}"))
        return 0
    if a.iam:
        q.i_am(a.iam)
        print(f"this session is agent {a.iam:02d}")
        return 0
    if a.first:
        q.QDIR.mkdir(parents=True, exist_ok=True)
        q.FIRST.unlink(missing_ok=True) if a.first == "none" else q.FIRST.write_text(a.first, "utf-8")
        print("nothing goes first" if a.first == "none" else f"jobs with '{a.first}' in their name go first")
        return 0
    if a.history:
        print(q.history(a.history))
        return 0
    if a.cancel:
        if (_jobs.JOBS / a.cancel).is_dir():
            (_jobs.JOBS / a.cancel / "cancel").write_text("x")
            print(f"cancel sent to background job {a.cancel}")
            return 0
        ok = q.cancel(a.cancel.lstrip("#"))
        print(f"cancel sent to #{a.cancel.lstrip('#')}" if ok else f"no queued or running job {a.cancel}")
        return 0 if ok else 1
    if a.expr is None and not a.script:
        ap.print_help()
        return 2
    if a.bg:
        full = [x for x in sys.argv[1:]]
        full.remove("--bg")
        _jobs.announce(_jobs.launch(__file__, full))
        return 0
    if a.expr is not None:
        f = q.ROOT / "build" / "logs" / f"expr_{int(time.time() * 1000)}.py"
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(a.expr, "utf-8")
        script, label = f, a.label or "expr"
    else:
        script, label = a.script, a.label
    if a.allow_incomplete:
        q.os.environ["FILM_ALLOW_INCOMPLETE"] = "1"
    r = q.run_blender(script, a.args + tail, pool="gpu" if a.gpu else "build", blend=a.blend, timeout_min=a.timeout, label=label,
                      show="all", max_wait_min=a.max_wait, alone=a.alone and a.gpu, flags=a.flags.split(), threads=a.threads)
    if a.expr is not None:
        f.unlink(missing_ok=True)
    return r.rc if 0 <= r.rc < 256 else 1


if __name__ == "__main__":
    sys.exit(main())
