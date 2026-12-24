"""Sweeping up. sweep() runs by itself every 15 minutes from the queue and removes only rubbish: files of processes that have died, old logs, finished
background jobs. clean() (tools/disk.py --clean) also removes old previews that can be made again. Nothing outside ROOT is ever touched, links are never
followed, and only the folders named here are looked at.
"""
import json
import os
import re
import shutil
import time
from pathlib import Path

try:
    from . import _win
except ImportError:
    import _win

ROOT = Path(__file__).resolve().parent.parent
B, R = ROOT / "build", ROOT / "renders"
HOUR = 3600.0


def inside(p):
    """Is this really inside ROOT, also after following links on the way to it?"""
    try:
        rel = Path(p).resolve().relative_to(ROOT)
        return len(rel.parts) >= 2 and rel.parts[0] in ("build", "renders", "review")
    except (ValueError, OSError):
        return False


def is_link(p):
    return os.path.islink(p) or os.path.isjunction(p)


def size(p):
    """Bytes of a file or folder. A file with several names (hard links of the playblast frames) is counted once per call."""
    p = Path(p)
    if is_link(p):
        return 0
    if p.is_file():
        return p.stat().st_size
    seen, n = set(), 0
    for d, dirs, files in os.walk(p):
        dirs[:] = [x for x in dirs if not is_link(os.path.join(d, x))]
        for f in files:
            try:
                st = os.stat(os.path.join(d, f), follow_symlinks=False)
            except OSError:
                continue
            if st.st_nlink > 1:
                if (st.st_dev, st.st_ino) in seen:
                    continue
                seen.add((st.st_dev, st.st_ino))
            n += st.st_size
    return n


def newest(p):
    """Time of the last change in a file or folder."""
    p = Path(p)
    try:
        t = p.stat().st_mtime
        return t if p.is_file() else max([t] + [q.stat().st_mtime for q in p.iterdir()])
    except OSError:
        return time.time()


def remove(p, log=None, dry=False):
    p = Path(p)
    if not inside(p) or is_link(p) or not p.exists():
        return 0
    n = size(p)
    if not dry:
        try:
            shutil.rmtree(p) if p.is_dir() else p.unlink()
        except OSError:
            return 0                                                # somebody has it open: next time
    if log is not None:
        log.append((p.relative_to(ROOT).as_posix(), n))
    return n


def _dead(pid):
    return pid not in _TABLE


_TABLE = {}


def leftovers():
    """Temporary files whose maker has ended. Their names carry its process number."""
    global _TABLE
    _TABLE = _win.process_table()
    now = time.time()
    places = [(B / "assets", r"tmp(\d+)_"), (B / "shots", r"tmp(\d+)_"), (B / "shots", r".*\.(?:hold|final)(\d+)\.blend"), (B / "standins", r"tmp(\d+)_"), (B / "sets", r"tmp(\d+)_"), (B / "validate", r"tmp_.*_(\d+)\.json"),
              (B / "jobs" / "render", r"(\d+)_\d+"), (B / "jobs" / "render", r"asset_.*_(\d+)$"), (R / "stills", r"tmp(\d+)_"), (R / "playblast", r"tmp(\d+)_"), (ROOT / "review" / "sheets", r"tmp(\d+)_"),
              (B / "cues", r".*\.(\d+)\.tmp"), (B / "logs", r"expr_()\d+\.py")]
    for folder, pat in places:
        if not folder.is_dir():
            continue
        for p in folder.iterdir():
            m = re.match(pat, p.name)
            if m and now - newest(p) > 600 and (not m.group(1) or _dead(int(m.group(1)))):
                yield p


SHOT_FILES_GB = 20.0        # ceiling for build/shots and build/sets together (orchestrator, 22 Dec 19:26; 5 while the drive was nearly full)

SHOT_IDS = {f"SH{n:03d}" for n in range(10, 170, 10)} | {"SH150B"}      # the shots themselves always stay: making one again costs everybody who looks at it 10 to 20 s
PRIVATE = 12                # private versions of shots (_only-, _q-) kept in the whole folder (2 while the drive was nearly full)
IDLE_H = 6                  # private versions and sets of another quality go so many hours after their last use
PER_ASSEMBLY = 130 << 20    # one more shot file; most of the time it replaces an older one


def shot_files():
    """[(rank, last use, size, file, its note)]: private versions first, then asset sets of another quality, the usual sets, the shots themselves."""
    out, seen = [], set()
    for p in [*(B / "shots").glob("*.blend"), *(B / "sets").glob("*.blend")]:
        try:
            st = p.stat()
        except OSError:
            continue
        n = 0 if (st.st_dev, st.st_ino) in seen else st.st_size       # .hold files are hard links: they take space only when the shot has been written again
        seen.add((st.st_dev, st.st_ino))
        note = Path(f"{p}.json") if p.parent.name == "shots" else p.with_suffix(".json")
        try:
            used = max(st.st_mtime, note.stat().st_mtime)              # the note is touched at every use
        except OSError:
            used = st.st_mtime
        rank = 9 if st.st_nlink > 1 or re.match(r"tmp\d+_|.*\.(hold|final)\d+\.blend", p.name) else 3 if p.parent.name == "shots" and not re.search("_only-|_q-", p.name) else 0 if p.parent.name == "shots" else 2 if "__table" in p.name else 1
        out.append((rank, used, n, p, note))
    return sorted(out, key=lambda x: x[:2])


def outdated(p, note, used):
    """A shot nobody has opened for 20 minutes and that something newer has overtaken: whoever wants it next has to assemble it anyway, so its file is of no use."""
    if time.time() - used < 1200:
        return False
    try:
        from . import _deps as d
    except ImportError:
        import _deps as d
    try:
        return bool(d.changed(json.loads(note.read_text("utf-8"))))
    except (OSError, ValueError):
        return False


def room(need=0, ceiling=SHOT_FILES_GB * 2 ** 30, log=None, dry=False):
    """Before a shot file or asset set is written (need = its bytes) and after every job that used one: keep build/shots and build/sets under the ceiling. Longest unused goes first.
    Never one of the 17 shots (unless it is out of date and unused for 20 minutes), a file with a second name (.hold: removing it frees nothing), a file that a running or waiting job needs, and nothing used in the last 45 seconds (its job may be about to queue; 10 for asset sets, they only save time). Returns the bytes in use afterwards."""
    global _TABLE
    try:
        from . import _blq as q
    except ImportError:
        import _blq as q
    _TABLE = _win.process_table()
    for p in [*(B / "shots").iterdir(), *(B / "sets").iterdir()] if (B / "sets").is_dir() and (B / "shots").is_dir() else []:
        m = re.match(r"tmp(\d+)_|.*\.(?:hold|final)(\d+)\.blend", p.name)
        if m and _dead(int(m.group(1) or m.group(2))):                # its maker crashed or was stopped
            remove(p, log, dry)
    files = shot_files()
    blends, making = q.files_in_use()

    def busy(p, used):
        return time.time() - used < (45 if p.parent.name == "shots" else 10) or os.path.normcase(str(p.resolve())) in blends
    if ceiling >= 2 ** 30:
        own = [x for x in files if x[0] == 0 and x[3].parent.name == "shots"]
        for x in own[:max(0, len(own) - PRIVATE)]:                    # longest unused first
            if not busy(x[3], x[1]) and remove(x[3], log, dry):
                remove(x[4], log, dry)
                files.remove(x)
    total = sum(x[2] for x in files)
    more = need + (len(making) * PER_ASSEMBLY if ceiling >= 2 ** 30 else 0)      # those who are assembling right now will write too: private versions make way for that as well
    if total + more <= ceiling:
        return total
    for rank, used, n, p, note in files:
        if total + (more if rank < 2 else need) <= ceiling:
            if rank >= 2:
                break
            continue
        if rank == 9 or rank == 3 and p.stem in SHOT_IDS and not outdated(p, note, used) or busy(p, used) or p.parent.name == "sets" and p.name.split("__")[0] in making:
            continue
        got = remove(p, log, dry)
        if got:
            remove(note, log, dry)
            total -= n
    return total


def sweep(log=None, dry=False):
    now = time.time()
    for p in list(leftovers()):
        remove(p, log, dry)
    logs = sorted((B / "logs").glob("*.log"), key=lambda p: p.stat().st_mtime) if (B / "logs").is_dir() else []
    for i, p in enumerate(reversed(logs)):                          # the newest 500, and nothing older than two days
        if i >= 500 or now - p.stat().st_mtime > 48 * HOUR:
            remove(p, log, dry)
    jobs = [d for d in (B / "jobs").iterdir() if (d / "done.json").exists()] if (B / "jobs").is_dir() else []
    jobs.sort(key=lambda d: d.stat().st_mtime, reverse=True)
    for i, d in enumerate(jobs):
        if i >= 120 or now - d.stat().st_mtime > 48 * HOUR:
            remove(d, log, dry)
    for rank, used, _n, p, note in shot_files():                    # private versions and sets of another quality are made again in seconds
        if rank < 2 and now - used > IDLE_H * HOUR:
            remove(p, log, dry)
            remove(note, log, dry)
    room(0, log=log, dry=dry)
    h = B / "queue" / "history.jsonl"
    if not dry and h.exists() and h.stat().st_size > 4_000_000:
        h.write_text("\n".join(h.read_text("utf-8").splitlines()[-6000:]) + "\n", "utf-8")


def previews():
    """Everything that a tool can make again, with the time of its last change."""
    for folder in (R / "stills", R / "playblast", ROOT / "review" / "sheets"):
        if folder.is_dir():
            for p in folder.iterdir():
                if p.name != "frames" and not re.match(r"animatic_", p.name):
                    yield p
    fr = R / "playblast" / "frames"
    if fr.is_dir():
        for p in fr.iterdir():
            if not p.name.startswith("_animatic_"):
                yield p


def clean(hours, log, dry=True, match=None):
    """Sweep, then remove previews older than this many hours. match: only names that contain this text."""
    if not match:
        sweep(log, dry)
    now = time.time()
    for p in list(previews()):
        if now - newest(p) > hours * HOUR and (not match or match.lower() in p.name.lower()):
            remove(p, log, dry)
