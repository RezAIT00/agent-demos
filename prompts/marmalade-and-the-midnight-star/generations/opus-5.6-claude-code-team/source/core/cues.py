"""Sound cues. Whoever animates something that makes a noise registers it, 11-SOUND builds the effects track from build/cues.json.

    from core import cues
    cues.add(561, "sneeze", pos=(0, -14.5, 1.0), strength=1.0)
    cues.add(641, "lamp_lit", pos=lamp.location, strength=0.7, note="D")      extra fields are kept

A shot's cues are replaced as a whole each time the shot is assembled, so a cue never survives after its line is deleted.
"""
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FOLDER = ROOT / "build" / "cues"
FILE = ROOT / "build" / "cues.json"

_now = {"shot": None, "module": None}
_list = []


def begin(shot_id):
    """Called by assemble.py: start a fresh list for this shot."""
    _now["shot"], _now["module"] = shot_id, None
    _list.clear()


def module(name):
    _now["module"] = name


def drop(name):
    """Forget the cues of a module that failed half way."""
    _list[:] = [c for c in _list if c["module"] != name]


def add(frame, name, pos=(0.0, 0.0, 0.0), strength=1.0, **extra):
    if not 1 <= frame <= 3360:
        raise ValueError(f"cue '{name}' at frame {frame}: outside the film")
    _list.append(dict(frame=float(frame), name=str(name), pos=[round(float(v), 3) for v in pos], strength=max(0.0, min(1.0, float(strength))),
                      shot=_now["shot"], module=_now["module"], **extra))


def save():
    """Write build/cues/<shot>.json and rebuild build/cues.json from all shots."""
    FOLDER.mkdir(parents=True, exist_ok=True)
    _replace(FOLDER / f"{_now['shot']}.json", sorted(_list, key=lambda c: c["frame"]))
    merge()
    return len(_list)


def merge():
    everything = []
    for p in sorted(FOLDER.glob("SH*.json")):
        try:
            everything += json.loads(p.read_text("utf-8"))
        except (OSError, ValueError):
            pass
    everything.sort(key=lambda c: (c["frame"], c["name"]))
    _replace(FILE, everything)
    return everything


def load():
    return json.loads(FILE.read_text("utf-8")) if FILE.exists() else []


def _replace(path, data):
    tmp = path.with_name(f"{path.name}.{os.getpid()}.tmp")
    tmp.write_text("[\n" + ",\n".join(json.dumps(c) for c in data) + "\n]\n", "utf-8")
    for _ in range(100):
        try:
            os.replace(tmp, path)
            return
        except PermissionError:
            import time
            time.sleep(0.1)
    os.replace(tmp, path)
