"""What a built file was made from, so tools know when it is out of date. Works inside Blender and in plain Python."""
import hashlib
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "build" / "assets"
SHOTS = ROOT / "build" / "shots"
# files that do not change what a build contains
IGNORE = ("tools/", "core/README", "core/examples", "core/validate", "core/shots.py", "core/render.py")      # render.py is applied again before every render


_table = {}


def _entry(sid):
    """Fingerprint of one line of the shot table, so that a change for SH010 does not make sixteen other shots out of date."""
    p = ROOT / "core" / "shots.py"
    key = p.stat().st_mtime_ns
    if key not in _table:
        import importlib.util
        spec = importlib.util.spec_from_file_location("core._shots_now", p)      # the file as it is now, not the module this process may have loaded an hour ago
        m = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = m
        try:
            spec.loader.exec_module(m)
        finally:
            del sys.modules[spec.name]
        text = p.read_text("utf-8")
        _table[key] = m, text[text.index("def light_state"):]
    m, rest = _table[key]
    s = m.shot(sid)
    light = [a for a in s.asset_ids if s.quality_of(a) == "light"]           # decided when it is asked, not written in the table
    return hashlib.sha1((repr(s) + rest + (" light " + " ".join(light) if light else "")).encode()).hexdigest()[:16]


def stamp(path):
    """A short fingerprint: content hash for small source files, size and time for big ones, None when missing. core/shots.py#SH010 is the line of that shot in the table."""
    if "#" in str(path):
        try:
            return _entry(str(path).split("#")[1])
        except Exception:                            # the table is being edited or has a typo
            return None
    p = ROOT / path
    try:
        st = p.stat()
    except OSError:
        return None
    if st.st_size > 2_000_000 or p.suffix == ".blend":
        return f"{st.st_size}-{st.st_mtime_ns}"
    return hashlib.sha1(p.read_bytes()).hexdigest()[:16]


_before, _since = {}, None


def begin(paths=()):
    """Called by a build before it reads anything: remembers every source file as it is now. stamps() then records what the build has read, not what somebody has saved
    in the meantime (09, 22 Dec: a shot with the old acting counted as fresh for ever)."""
    global _since
    import time
    _since = time.time_ns()
    for top in ("core", "lib", "shots", "assets"):
        for p in (ROOT / top).rglob("*.py"):
            r = p.relative_to(ROOT).as_posix()
            _before[r] = stamp(r)
    for p in paths:
        _before[str(p).replace("\\", "/")] = stamp(p)


def stamps(paths):
    out = {}
    for p in sorted({str(p).replace("\\", "/") for p in paths}):
        out[p] = _before[p] if p in _before else stamp(p)
        if _since and p not in _before and out[p]:                     # not known at the start: a file written since then may have been read before or after
            try:
                if (ROOT / p.split("#")[0]).stat().st_mtime_ns > _since:
                    out[p] = "written while this was built"
            except OSError:
                pass
    return out


WORLD_DATA = {"assets/06/ground.npz", "assets/06/perches.json", "assets/06/garland.json"}
_seen = set()


def imported():
    """Every film module this Blender process has loaded so far, relative to ROOT, plus the data files of world.py that were used, anything named in DEPS, and film
    modules that were looked for and do not exist yet. Remembers what earlier calls found, so call it before modules are thrown away."""
    root = str(ROOT).lower() + os.sep
    out = _seen
    out |= getattr(sys, "_film_missing", set())
    out |= getattr(sys.modules.get("core.world"), "READ", set())
    for m in list(sys.modules.values()):
        f = getattr(m, "__file__", None)
        if f and os.path.abspath(f).lower().startswith(root):
            r = os.path.relpath(f, ROOT).replace("\\", "/")
            if not r.startswith(IGNORE) and r[0] not in "<[":
                out.add(r)
            for d in getattr(m, "DEPS", ()) or ():
                out.add(str(d).replace("\\", "/"))
    return set(out)


WISH = {"hero": ("hero", "mid", "proxy"), "mid": ("mid", "hero", "proxy"), "proxy": ("proxy", "mid", "hero"), "light": ("light", "mid", "hero", "proxy")}
# `light`: villagers of 04 who never come nearer than 10 m (10, 22 Dec). Only a few assets have it, so it stands here and not in registry.QUALITIES, the three that every asset must have
# (a change of registry.py would also make every built file and every shot out of date). Nobody gets it who did not ask for it.
QUALITIES = ("proxy", "light", "mid", "hero")                # from coarse to fine


def qualities_of(aid):
    """The qualities this asset should have: the three usual ones, and `light` once somebody has built it."""
    return [q for q in QUALITIES if q != "light" or (ASSETS / f"{aid}__light.blend").exists()]


def best_built(aid, quality):
    """The built quality to use for this wish, or None: the wished one whenever it exists, even when a preview in another quality is newer (building a proxy to look at it
    must never change a shot). Only while the wished one was never built: the next better one, then the next lower one."""
    return next((q for q in WISH[quality] if (ASSETS / f"{aid}__{q}.blend").exists()), None)


def write(report_path, data):
    tmp = Path(str(report_path) + f".{os.getpid()}.tmp")
    tmp.write_text(json.dumps(data, indent=1), "utf-8")
    for _ in range(100):
        try:
            os.replace(tmp, report_path)
            return
        except PermissionError:
            import time
            time.sleep(0.1)
    os.replace(tmp, report_path)


def read(report_path):
    try:
        return json.loads(Path(report_path).read_text("utf-8"))
    except (OSError, ValueError):
        return None


def changed(report):
    """Which recorded inputs differ from the files on disk now."""
    return [p for p, s in (report or {}).get("deps", {}).items() if stamp(p) != s and ("shots.py" in p or not p.startswith(IGNORE))]
