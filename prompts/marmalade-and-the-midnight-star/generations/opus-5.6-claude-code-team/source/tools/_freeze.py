"""The freeze before the film (order of 00, 23 Dec; board/FREEZE.md). While it is on:

  1. no asset is built, unless the command says --word-of-00 "<what 00 allowed>";
  2. SH010 and SH020 are never assembled again: every tool that asks for them gets the held file their finished pictures were made from;
  3. a shot that is assembled from a file of lib/, core/ or assets/ that is not as it was when the freeze began says so, and the film refuses it until 00 has allowed the change (tools/film_lock.py --accept).

Files of a single shot (shots/SH###/) are free. Every tool that imports _film.py knows the switch; each use is written to build/logs/word_of_00.txt. Handled with tools/film_lock.py."""
import json
import os
import sys
import time
from pathlib import Path

import _deps

ROOT = _deps.ROOT
FILE = Path(os.environ.get("FILM_FREEZE") or ROOT / "build" / "locks" / "film_freeze.json")           # another one only in the tests
LOG = FILE.parent.parent / "logs" / "word_of_00.txt"
SWITCH, ENV = "--word-of-00", "FILM_WORD_OF_00"
SENTENCE = f'FROZEN before the film (board/FREEZE.md): nobody builds or lands an asset, or changes lib/, core/ or assets/, without the word of 00. With his word: {SWITCH} "<what he allowed>"'
TOPS = ("lib/", "core/", "assets/", "build/assets/")
_known = [None, None]


def take_word(argv):
    """The switch works with every tool: it is taken out of the command line here, before the tool reads it, and goes on to whatever the tool starts."""
    if SWITCH not in argv:
        return
    i = argv.index(SWITCH)
    why = argv[i + 1].strip() if i + 1 < len(argv) else ""
    if not why or why.startswith("--"):
        raise SystemExit(f'{SWITCH} needs what 00 allowed, in quotes: {SWITCH} "lantern of SH090, 00 at 08:42"')
    del argv[i:i + 2]
    os.environ[ENV] = why
    if on():
        note(" ".join([Path(argv[0]).name, *argv[1:]]))


def word():
    return os.environ.get(ENV, "").strip()


def note(what):
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(f"{time.strftime('%d %b %H:%M:%S')}  {what}  WORD: {word()}\n")


def on():
    return FILE.exists()


def data():
    """What the freeze says. A file that cannot be read is still a freeze."""
    try:
        t = FILE.stat().st_mtime_ns
    except OSError:
        return {}
    if _known[0] != t:
        _known[:] = [t, _deps.read(FILE) or {}]
    return _known[1]


def refuses():
    """The sentence, when nothing may be built now, else None."""
    return SENTENCE if on() and not word() else None


def held(sid):
    """The held shot file of a finished shot, or None when it may be assembled like any other."""
    p = data().get("held", {}).get(sid) if on() and not word() else None
    return ROOT / p if p else None


def held_sentence(sid):
    return f'{sid} is finished and FROZEN (board/FREEZE.md): it is never assembled again, its pictures belong to {data().get("held", {}).get(sid)}. Only with the word of 00: {SWITCH} "<what he allowed>"'


def baseline():
    """{file: stamp} of everything the shots are made from, except the shots themselves."""
    out = {}
    for top in ("lib", "core", "assets"):
        for p in (ROOT / top).rglob("*"):
            if p.is_file() and "__pycache__" not in p.parts:
                r = p.relative_to(ROOT).as_posix()
                out[r] = _deps.stamp(r)
    for p in (ROOT / "build" / "assets").glob("*.blend"):
        if not p.name.startswith("tmp"):
            r = p.relative_to(ROOT).as_posix()
            out[r] = _deps.stamp(r)
    return out


def strangers(rep):
    """Files this shot (its report) was made from that are not as they were when the freeze began, and that 00 has not allowed since."""
    files = data().get("files") if on() else None
    if not files:
        return []
    return sorted(p for p, s in ((rep or {}).get("deps") or {}).items() if p.startswith(TOPS) and "#" not in p and s != files.get(p) and not (s is None and p not in files))


def clock(p):
    try:
        return time.strftime("saved %d %b %H:%M", time.localtime((ROOT / p).stat().st_mtime))
    except OSError:
        return "gone"


def not_as_frozen(rep):
    """One line for the film and for whoever assembles, or None."""
    x = strangers(rep)
    return f"not as frozen: {', '.join(f'{p} ({clock(p)})' for p in x[:5])}{' ...' if len(x) > 5 else ''}. If 00 allowed it: python tools/film_lock.py --accept {x[0]} {SWITCH} \"...\"" if x else None


def accept(paths):
    """These files count as frozen as they are now."""
    import _win
    if not on():
        return
    lock = _win.FileLock(FILE.with_suffix(".lock")).acquire(60, "the freeze", poll=0.1)
    try:
        d = _deps.read(FILE) or {}
        for p in paths:
            d.setdefault("files", {})[p] = _deps.stamp(p)
            d.setdefault("allowed", []).append([time.strftime("%d %b %H:%M"), p, word()])
        _deps.write(FILE, d)
    finally:
        lock.release()
