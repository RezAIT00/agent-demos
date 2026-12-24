"""What rides along: which modules and assets differ from what a shot was assembled with last time, or from what a picture was made from (00, 22 Dec).

    compare(old, new)      [(file, "changed" | "new here" | "no longer used" | "gone")]   old, new: the deps of two reports; without new: the disk as it is now
    lines(diff)            one line each: file, when it was saved, who owns it. Newest first
    since(deps, when)      for pictures without a note of what they were made from: files saved after that moment
Tested by guard_test.py."""
import json
import re
import time
from pathlib import Path

import _deps

ROOT = _deps.ROOT
LOG = ROOT / "build" / "logs" / "assembled"            # <shot>.jsonl: every assembly of the last days and what was new in it
PICTURES = ROOT / "build" / "logs" / "pictures"        # <picture>.json: what a still was made from
KEEP = 60                                              # assemblies remembered per shot
SHOW = 40                                              # lines on the screen; the rest is counted, never dropped silently


def owner(path):
    """Two digits, or ?? when nobody is named."""
    p = path.split("#")[0]
    if m := re.match(r"assets/(\d\d)/", p):
        return m.group(1)
    from core import defaults_info, registry
    if m := re.match(r"build/assets/(\w+?)__\w+\.blend", p):
        a = registry.ASSETS.get(m.group(1))
        return f"{a.owner:02d}" if a else "??"
    if m := re.match(r"shots/\w+/(\w+)\.py", p):
        if m.group(1) in defaults_info.OWNER:
            return f"{defaults_info.OWNER[m.group(1)]:02d}"
    if p.startswith("core/"):
        return "01"
    try:
        head = (ROOT / p).read_text("utf-8")[:300]
    except (OSError, ValueError):
        return "??"
    m = re.match(r'\s*"""\s*(\d\d)\b', head) or re.search(r"owner (\d\d)\b", head) or re.search(r"\b(0\d|1[0-2])\b", head)      # lib/: the first line says whose it is
    return m.group(1) if m else "??"


def saved(path):
    """When the file was last written, or None."""
    try:
        return (ROOT / path.split("#")[0]).stat().st_mtime
    except OSError:
        return None


def compare(old, new=None):
    out = []
    for p in sorted(set(old) | set(new or ())):
        now = _deps.stamp(p) if new is None else new.get(p)
        if p not in old:
            word = "new here"
        elif new is not None and p not in new:
            word = "no longer used"
        elif now == old[p]:
            continue
        else:
            word = "gone" if now is None else "new here" if old[p] is None else "changed"
        if not (now is None and old.get(p) is None):              # looked for and not there, then as now
            out.append((p, word))
    return out


def since(deps, when):
    return [(p, "saved, but perhaps not this line" if "#" in p else "changed") for p in deps if (saved(p) or 0) > when]


def lines(diff, show=SHOW):
    rows = sorted(((saved(p) or 0, p, w) for p, w in diff), reverse=True)
    out = []
    for t, p, w in rows:
        name = p.replace("core/shots.py#", "core/shots.py, line of ")
        out.append(f"  {name:<44} {clock(t) if t else '--:--:--'}  {owner(p)}" + ("" if w == "changed" else f"  {w}"))
    if len(out) > show:
        out[show:] = [f"  ... and {len(out) - show} more"]
    return out


def clock(t):
    """Time of day; with the date when it was not today."""
    a, b = time.localtime(t), time.localtime()
    return time.strftime("%H:%M:%S" if a[:3] == b[:3] else "%d.%m. %H:%M", a)


# ------------------------------------------------------------------ memory
def history(sid):
    try:
        rows = (LOG / f"{sid}.jsonl").read_text("utf-8").splitlines()
    except OSError:
        return []
    out = []
    for r in rows:
        try:
            out.append(json.loads(r))
        except ValueError:                             # a line cut off by a crash
            pass
    return out


def remember(sid, when, diff, deps):
    """diff None: what this assembly was compared with is not known."""
    LOG.mkdir(parents=True, exist_ok=True)
    rows = history(sid)[-(KEEP - 1):] + [dict(time=when, new=diff, deps=deps)]
    _write(LOG / f"{sid}.jsonl", "".join(json.dumps(r) + "\n" for r in rows))


FEWER = 0.8                                            # less than this part of what the last complete assembly had is worth a warning


def note_counts(sid, counts, incomplete=""):
    """Add to the newest assembly how much was in it, and whether a module was missing."""
    rows = history(sid)
    if rows and counts:
        rows[-1].update(counts=counts, incomplete=incomplete)
        _write(LOG / f"{sid}.jsonl", "".join(json.dumps(r) + "\n" for r in rows))


def fewer(sid, counts):
    """One line for each kind of thing of which there is far less than in the last complete assembly."""
    old = next((r for r in reversed(history(sid)) if r.get("counts") and not r.get("incomplete")), None)
    return [f"{counts.get(k, 0)} {k}, the last complete assembly of {clock(old['time'])} had {n}" for k, n in old["counts"].items() if n >= 5 and counts.get(k, 0) < FEWER * n] if old and counts else []


def note_picture(name, when, deps, how=None):
    """how: fingerprint of everything that decides what the picture looks like, for same_picture()."""
    PICTURES.mkdir(parents=True, exist_ok=True)
    _write(PICTURES / f"{name}.json", json.dumps(dict(assembled=when, made=time.time(), how=how, deps=deps)))


def same_picture(folder, start, how, ext):
    """A finished picture (SH080_f1594*.png in this folder) with the same fingerprint, or None. Only one that has not been touched since it was noted: the note is written right after the picture."""
    for p in sorted(Path(folder).glob(f"{start}*.{ext}"), key=lambda p: -p.stat().st_mtime):
        n = _deps.read(PICTURES / f"{p.name}.json")
        if n and n.get("how") == how and 0 <= n["made"] - p.stat().st_mtime < 120:
            return p
    return None


def picture(path):
    """(when it was made, [(file, word)] that differ now, exact?) for a picture on disk, or None."""
    path = Path(path)
    try:
        made = path.stat().st_mtime
    except OSError:
        return None
    n = _deps.read(PICTURES / f"{path.name}.json")
    return (made, n["deps"], True) if n and abs(n["made"] - made) < 120 else (made, None, False)


def _write(p, text):
    import os
    tmp = p.with_name(f"{p.name}.{os.getpid()}.tmp")
    tmp.write_text(text, "utf-8")
    os.replace(tmp, p)
