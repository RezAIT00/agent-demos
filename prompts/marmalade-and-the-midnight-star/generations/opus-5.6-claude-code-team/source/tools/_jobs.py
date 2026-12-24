"""Background jobs: any tool started with --bg runs in a detached worker that survives the calling shell.

    build/jobs/<id>/cmd.json    what to run
    build/jobs/<id>/out.log     everything the tool printed
    build/jobs/<id>/done.json   written at the end: {"rc": 0, "seconds": 12.3}
    build/jobs/<id>/alive.lock  OS-locked by the worker while it lives
"""
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

try:
    from . import _win
except ImportError:
    import _win

ROOT = Path(__file__).resolve().parent.parent
JOBS = ROOT / "build" / "jobs"


def launch(tool, args):
    """Start `python tool args` as a detached background job and return its id."""
    name = re.sub(r"[^A-Za-z0-9]+", "-", Path(tool).stem + "-" + "-".join(a for a in args if not a.startswith("-")))[:40].strip("-")
    for n in range(1000):
        jid = f"{datetime.now():%H%M%S}-{name}" + (f"-{n}" if n else "")
        d = JOBS / jid
        try:
            d.mkdir(parents=True)
            break
        except FileExistsError:
            continue
    (d / "cmd.json").write_text(json.dumps({"tool": str(tool), "args": list(args), "cwd": os.getcwd(), "t": time.time()}))
    cmd = [sys.executable, str(Path(__file__).resolve()), "run", jid]
    flags = _win.NO_WINDOW | _win.NEW_GROUP | _win.BELOW_NORMAL
    kw = dict(stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, cwd=str(ROOT), close_fds=True)
    try:
        subprocess.Popen(cmd, creationflags=flags | _win.BREAKAWAY, **kw)
        how = "breakaway"
    except OSError:
        subprocess.Popen(cmd, creationflags=flags, **kw)   # the caller's job object does not allow breaking away
        how = "same job"
    t0 = time.time()
    while time.time() - t0 < 10 and not (d / "alive.lock").exists():
        time.sleep(0.05)
    if not (d / "alive.lock").exists():
        print(f"[bg] FAILED: the worker for {jid} did not start")
        sys.exit(1)
    (d / "how.txt").write_text(how)
    return jid


def announce(jid):
    print(f"[bg] started job {jid}")
    print(f"[bg] wait for it:  python tools/wait.py {jid}            (returns after at most 110 s; code 75 = still running, call again)")
    print(f"[bg]               python tools/wait.py {jid} --timeout 0  (no limit: use it as a background shell command)")


def handle_bg(tool, argv):
    """Call first in every long-running tool: with --bg in argv, launch the job and exit."""
    if "--bg" in argv:
        args = [a for a in argv if a != "--bg"]
        announce(launch(tool, args))
        sys.exit(0)


def state(jid):
    d = JOBS / jid
    if (d / "done.json").exists():
        try:
            return json.loads((d / "done.json").read_text())
        except ValueError:
            pass
    if _win.is_locked(d / "alive.lock"):
        return {"rc": None}
    time.sleep(0.3)
    if (d / "done.json").exists():
        return json.loads((d / "done.json").read_text())
    return {"rc": -1, "died": True}


def _run(jid):
    d = JOBS / jid
    lock = _win.FileLock(d / "alive.lock")
    lock.acquire(5)
    _win.die_together()
    c = json.loads((d / "cmd.json").read_text())
    t0 = time.time()
    env = dict(os.environ, FILM_JOB_ID=jid, PYTHONIOENCODING="utf-8", PYTHONUNBUFFERED="1")
    with open(d / "out.log", "wb") as f:
        p = subprocess.Popen([sys.executable, c["tool"]] + c["args"], stdout=f, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                             cwd=c["cwd"], env=env, creationflags=_win.NO_WINDOW | _win.BELOW_NORMAL)
        while p.poll() is None:
            if (d / "cancel").exists():
                p.kill()
                p.wait()
                f.write(b"\n[bg] cancelled\n")
                break
            time.sleep(0.3)
    tmp = d / "done.tmp"
    tmp.write_text(json.dumps({"rc": p.returncode, "seconds": round(time.time() - t0, 1)}))
    os.replace(tmp, d / "done.json")
    lock.release()


if __name__ == "__main__" and len(sys.argv) > 2 and sys.argv[1] == "run":
    _run(sys.argv[2])
