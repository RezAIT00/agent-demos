"""Shared by the command-line tools: keeping assets and shots up to date, and drawing on pictures."""
import json
import os
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")      # before numpy: it reserves 32 MB for each of 24 threads, 770 MB in every waiting tool, and the page file on C: grows to hold it

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True

import _blq as q                         # noqa: E402
import _clean                            # noqa: E402
import _deps                             # noqa: E402
import _freeze                           # noqa: E402
import _rides                            # noqa: E402
import _win                              # noqa: E402
from core import registry, shots         # noqa: E402

_freeze.take_word(sys.argv)
LOCKS = ROOT / "build" / "locks"
say, rel = q.say, q.rel


def file_lock(name, what):
    """One worker at a time for a named thing (one shot being assembled, one playblast folder being written)."""
    LOCKS.mkdir(parents=True, exist_ok=True)
    return _win.FileLock(LOCKS / f"{name}.lock").acquire(
        3600, what, poll=0.2, on_wait=lambda: say(f"[film] somebody else is {what}; waiting for that to finish"))


# ------------------------------------------------------------------ assets
def asset_state(aid, quality):
    """('ok' | 'stale' | 'missing' | 'standin', details)"""
    a = registry.get(aid)
    p = _deps.ASSETS / f"{aid}__{quality}.blend"
    if a.source() is None:
        return ("ok", "built, but its source is gone") if p.exists() else ("standin", f"no module in assets/{a.owner:02d}/")
    if not p.exists():
        return "missing", "never built"
    ch = _deps.changed(_deps.read(f"{p}.json") or {"deps": {"?": "?"}})
    return ("stale", "changed: " + ", ".join(ch[:4])) if ch else ("ok", "")


def failed_before(aid, quality):
    """The reason why the last build failed, if nothing it was made from has changed since."""
    d = _deps.read(_deps.ASSETS / f"{aid}__{quality}.fail.json")
    return d["reason"] if d and d.get("deps") and not _deps.changed(d) else None


def build_asset(aid, quality, force=False, timeout=None):
    """Build if needed. Returns (ok, what happened)."""
    st, why = asset_state(aid, quality)
    if st == "standin":
        return True, f"{aid}: {why}; the stand-in is used"
    if st == "ok" and not force:
        return True, f"{aid} {quality}: up to date"
    if _freeze.refuses():
        return False, f"{aid} {quality} is not built ({why or 'up to date'}). {_freeze.SENTENCE}"
    with file_lock(f"asset-{aid}-{quality}", f"building {aid} {quality}"):
        st, why = asset_state(aid, quality)
        if st == "ok" and not force:
            return True, f"{aid} {quality}: up to date"
        final = _deps.ASSETS / f"{aid}__{quality}.blend"
        final.parent.mkdir(parents=True, exist_ok=True)
        tmp = final.with_name(f"tmp{os.getpid()}_{final.name}")
        r = q.run_blender("tools/_bl_build.py", [aid, quality, tmp], label=f"build-{aid}-{quality}", timeout_min=timeout)
        note = final.with_name(f"{aid}__{quality}.fail.json")
        try:
            if not r.ok or not tmp.exists():
                if r.rc not in (q.RC_CANCEL, q.RC_CALLER, q.RC_QUEUE):
                    deps = (_deps.read(f"{tmp}.fail") or {}).get("deps") or _deps.stamps([registry.get(aid).source().relative_to(ROOT).as_posix()])
                    _deps.write(note, dict(reason=r.reason, deps=deps))
                return False, f"{aid} {quality}: build failed: {r.reason}"
            note.unlink(missing_ok=True)
            _win.replace_retry(tmp, final)
            _win.replace_retry(f"{tmp}.json", f"{final}.json")
            if _freeze.on():                                       # with the word of 00: this asset and what it was made from count as frozen from now on
                _freeze.accept([rel(final).replace("\\", "/"), *_freeze.strangers(_deps.read(f"{final}.json"))])
        finally:
            for t in (tmp, Path(f"{tmp}.json"), Path(f"{tmp}.fail")):
                t.unlink(missing_ok=True)
    return True, f"{aid} {quality}: built"


# ------------------------------------------------------------------ shots
def shot_blend(sid, modules=None, quality=None):
    """SH010.blend is always the shot itself: all modules, every asset in the quality of core/shots.py. Everything else has its own name: SH010_q-proxy_only-hero.blend.
    A finished shot that is frozen (tools/_freeze.py): the held file its pictures were made from."""
    if not modules and not quality and _freeze.held(shots.shot(sid).id):
        return _freeze.held(shots.shot(sid).id)
    return _deps.SHOTS / (sid + (f"_q-{quality}" if quality else "") + (f"_only-{'-'.join(modules)}" if modules else "") + ".blend")


def shot_state(sid, quality=None, modules=None):
    p = shot_blend(sid, modules, quality)
    if not p.exists():
        return "missing", "never assembled"
    rep = _deps.read(f"{p}.json")
    if not rep:
        return "stale", "no report"
    if not modules and not quality and _freeze.held(sid):
        return "ok", ""
    if rep.get("quality") != quality or rep.get("only_modules") != modules:
        return "stale", "assembled with other options"
    if rep.get("recorded") != (quality or "table"):
        return "stale", "the file does not say in which quality it was assembled"
    ch = _deps.changed(rep)
    return ("stale", "changed: " + ", ".join(ch[:4]) + (" ..." if len(ch) > 4 else "")) if ch else ("ok", "")


def stale_assets(shot, quality=None):
    """Assets of a shot whose source is newer than their built file, or that were never built."""
    out = []
    for aid in shot.asset_ids:
        if registry.get(aid).source() is None:
            continue
        want = quality or shot.quality_of(aid)
        have = _deps.best_built(aid, want)
        if not have:
            out.append((aid, None, "never built"))
        else:
            st, why = asset_state(aid, have)
            if st == "stale":
                out.append((aid, have, why))
    return out


def assemble(sid, quality=None, modules=None, force=False, rebuild=False, timeout=None):
    """Bring build/shots/<sid>.blend up to date. Returns (ok, blend path, report). SH010 and SH020 are finished: while the freeze before the film lasts, this gives their held files and never makes new ones."""
    sid = shots.shot(sid).id
    h = _freeze.held(sid)
    if h:
        if quality or modules or force or not h.exists():
            return False, h, {"reason": _freeze.held_sentence(sid)}
        say(f"[film] {sid} is finished and frozen: the held file {rel(h)} of {time.strftime('%d %b %H:%M', time.localtime(h.stat().st_mtime))} is used, nothing is assembled")
        return True, h, _deps.read(f"{h}.json")
    ok, blend, rep = _assemble(sid, quality, modules, force, rebuild, timeout)
    odd = _freeze.not_as_frozen(rep) if ok else None
    if odd:
        say(f"[film] {'!' * 100}\n[film] {sid} is {odd}\n[film] {'!' * 100}")
    return ok, blend, rep


def _assemble(sid, quality, modules, force, rebuild, timeout):
    shot = shots.shot(sid)
    blend = shot_blend(shot.id, modules, quality)
    old = stale_assets(shot, quality)
    if old and rebuild:
        for aid, qual, _ in old:
            ok, msg = build_asset(aid, qual or shot.quality_of(aid))
            say(f"[film] {msg}")
    else:
        never = [aid for aid, qual, _ in old if qual is None]
        known = {aid: failed_before(aid, "proxy") for aid in never}
        for aid in [x for x in never if known[x]]:
            say(f"[film] note: {aid} ({registry.get(aid).owner:02d}) does not build yet, the stand-in is used: {known[aid]}")
        with ThreadPoolExecutor(3) as pool:                    # first build of modules that have just appeared; nobody waits longer than three minutes for one
            for ok, msg in pool.map(lambda x: build_asset(x, "proxy", timeout=3), [x for x in never if not known[x]]):
                say(f"[film] {msg}" + ("" if ok else "; the stand-in is used"))
        late = [aid for aid, qual, _ in old if qual]
        if late:
            say(f"[film] note: source newer than the built file for {', '.join(late[:8])}{' ...' if len(late) > 8 else ''} (their owners rebuild with build.py; or use --rebuild)")
    st, why = shot_state(shot.id, quality, modules)
    if st == "ok" and not force:
        try:
            os.utime(f"{blend}.json")                              # still in use: _clean.py sweeps private versions an hour after their last use
        except OSError:
            pass
        return True, blend, _deps.read(f"{blend}.json")
    with file_lock(f"assemble-{blend.stem}", f"assembling {shot.id}"):
        st, why = shot_state(shot.id, quality, modules)
        if st == "ok" and not force:
            return True, blend, _deps.read(f"{blend}.json")
        say(f"[film] assembling {shot.id} ({why or 'forced'})")
        before, last, told = rides_before(blend, shot.id if not modules and not quality else None)
        try:
            _clean.room(_clean.PER_ASSEMBLY)
        except Exception as e:                                     # tidying up is never a reason to fail
            say(f"[film] note: making room failed ({type(e).__name__}: {e}); tell 01")
        tmp = blend.with_name(f"tmp{os.getpid()}_{blend.name}")
        a = [shot.id, tmp] + (["--quality", quality] if quality else []) + (["--modules", ",".join(modules)] if modules else [])
        r = q.run_blender("tools/_bl_assemble.py", a, label=f"assemble-{shot.id}" + ("-part" if modules or quality else ""), timeout_min=timeout)
        try:
            if not r.ok or not tmp.exists():
                return False, blend, {"reason": r.reason}
            _win.replace_retry(tmp, blend)
            _win.replace_retry(f"{tmp}.json", f"{blend}.json")
            rides_after(blend, shot.id if not modules and not quality else None, before, last, told)
            fewer(blend, shot.id if not modules and not quality else None)
        finally:
            for t in (tmp, Path(f"{tmp}.json"), Path(f"{tmp}1")):
                t.unlink(missing_ok=True)
            q._tidy_shots()
    return True, blend, _deps.read(f"{blend}.json")


def incomplete(rep):
    """"fx" or "hero,fx" when these modules (or the grade) could not be used and the plain default stands in their place, else ""."""
    rep = rep or {}
    if "incomplete" in rep:
        return ",".join(rep["incomplete"] or [])
    return ",".join([*(rep.get("broken") or {}), *(["grade"] if str(rep.get("grade", "")).startswith("BROKEN") else [])])      # assembled before 22 Dec 20:55


def mark(rep):
    """What is added to the label of a job and to the name of a picture: "_INCOMPLETE-fx" or ""."""
    x = incomplete(rep)
    return f"_INCOMPLETE-{x.replace(',', '-')}" if x else ""


def stamp_incomplete(paths, rep):
    """The word into the picture itself: names get lost when pictures are pasted into sheets."""
    x = incomplete(rep)
    if x:
        from PIL import Image
        for p in paths:
            im = Image.open(p).convert("RGB")
            save_picture(label(im, f"INCOMPLETE: {x}", max(16, im.height // 14), bottom=True), p)


def fewer(blend, sid):
    """Compare what is in the shot with the last complete assembly: far less of it is a mistake more often than a wish. Never a reason to fail."""
    try:
        rep = _deps.read(f"{blend}.json") or {}
        x = incomplete(rep)
        if sid:
            for line in _rides.fewer(sid, rep.get("counts") or {}):
                say(f"[film] WARNING {sid}: {line}")
            _rides.note_counts(sid, rep.get("counts"), x)
        for line in rep.get("linking") or []:
            say(f"[film] FAULT in the light of {sid or blend.stem} (08): {line}")
        if x:
            say(f"[film] {'!' * 100}\n[film] {sid or blend.stem} IS INCOMPLETE: {x}. Pictures of it carry that word, the final render refuses it\n[film] {'!' * 100}")
    except Exception as e:
        say(f"[film] note: the comparison with the last assembly failed ({type(e).__name__}: {e}); tell 01")


def rides_before(blend, sid):
    """Say what has changed since the last assembly, one line each. Returns (its files, when it was, what was said). Never a reason to fail."""
    try:
        rep = _deps.read(f"{blend}.json") if blend.exists() else None
        if rep and rep.get("deps"):
            deps, t = rep["deps"], blend.stat().st_mtime
        else:                                                      # swept away or never made
            old = _rides.history(sid)[-1:] if sid else []
            if not old:
                return None, None, []
            deps, t = old[0]["deps"], old[0]["time"]
        diff = _rides.compare(deps)
        say(f"[film] since the assembly of {_rides.clock(t)}: " + (f"{len(diff)} changed (file, saved at, owner)" if diff else "nothing has changed"))
        for x in _rides.lines(diff):
            say(f"[film] {x}")
        return deps, t, diff
    except Exception as e:
        say(f"[film] note: the list of changes failed ({type(e).__name__}: {e}); tell 01")
        return None, None, []


def rides_after(blend, sid, before, last, told):
    """What came to light while it was assembled: files saved meanwhile, modules used for the first time. Then remember the assembly."""
    try:
        deps = (_deps.read(f"{blend}.json") or {}).get("deps") or {}
        diff = _rides.compare(before, deps) if before else None
        more = [x for x in diff or [] if x[0] not in {p for p, _ in told}]
        for x in _rides.lines(more):
            say(f"[film] {x}  (found while assembling)")
        if sid:
            _rides.remember(sid, blend.stat().st_mtime, diff, deps)
    except Exception as e:
        say(f"[film] note: the list of changes failed ({type(e).__name__}: {e}); tell 01")


def modules_arg(text):
    from core import defaults_info
    out = [m.strip() for m in text.split(",") if m.strip()]
    bad = [m for m in out if m not in defaults_info.ORDER]
    if bad or not out:
        raise SystemExit(f"--modules: '{', '.join(bad)}' is not a shot module, use {', '.join(defaults_info.ORDER)}")
    return out


def friendly(main):
    """Run a tool; a wrong shot or asset name is one line, not a traceback."""
    try:
        sys.exit(main())
    except KeyError as e:
        if e.args and str(e.args[0]).startswith(("no shot", "unknown asset")):
            say(f"FAILED: {e.args[0]}")
            sys.exit(2)
        raise


def parse_shots(text):
    """'SH010', '10', 'SH010-SH030', 'SH010,SH040' or 'all' -> list of shot ids. SH150 always brings SH150B along."""
    if text.lower() in ("all", "film"):
        return list(shots.IDS)
    out = []
    for part in text.split(","):
        a, _, b = part.partition("-")
        if b:
            i, j = shots.IDS.index(shots.shot(a).id), shots.IDS.index(shots.shot(b).id)
            out += shots.IDS[i:j + 1]
        else:
            out.append(shots.shot(a).id)
    if "SH150" in out and "SH150B" not in out:
        out.insert(out.index("SH150") + 1, "SH150B")
    return list(dict.fromkeys(out))


def parse_frames(text, default=None):
    """'561', '481,561,600', '481-624', '481-624:12' -> list of frames"""
    if not text:
        return default
    out = []
    for part in str(text).split(","):
        rng, _, step = part.partition(":")
        a, _, b = rng.partition("-")
        out += list(range(int(a), int(b or a) + 1, int(step or 1)))
    return out


# ------------------------------------------------------------------ pictures
_fonts = {}


def font(size):
    from PIL import ImageFont
    if size not in _fonts:
        for name in ("consola.ttf", "arial.ttf"):
            try:
                _fonts[size] = ImageFont.truetype(os.path.join(os.environ.get("WINDIR", "C:/Windows"), "Fonts", name), size)
                break
            except OSError:
                continue
        else:
            _fonts[size] = ImageFont.load_default()
    return _fonts[size]


def label(im, text, size=None, xy=(6, 4), bottom=False):
    """Small white text on a dark plate, top left (or bottom left)."""
    from PIL import ImageDraw
    size = size or max(11, im.height // 26)
    d = ImageDraw.Draw(im)
    if bottom:
        xy = (xy[0], im.height - xy[1] - round(size * 1.25))
    x0, y0, x1, y1 = d.textbbox(xy, text, font=font(size))
    d.rectangle((x0 - 4, y0 - 3, x1 + 4, y1 + 3), fill=(12, 14, 24))
    d.text(xy, text, font=font(size), fill=(255, 255, 255))
    return im


def grid(images, labels, cols=None, width=1920, gap=4, title=None, bottom=False):
    """A contact sheet from PIL images."""
    from PIL import Image
    n = len(images)
    if not n:
        raise ValueError("no pictures for the sheet")
    ar = images[0].width / images[0].height
    if cols is None:                              # about as wide as tall-ish 16:10
        cols = max(1, min(n, round((n * 1.6 / ar) ** 0.5)))
    rows = -(-n // cols)
    w = (width - gap * (cols + 1)) // cols
    h = round(w / ar)
    top = 30 if title else 0
    sheet = Image.new("RGB", (width, top + rows * (h + gap) + gap), (24, 26, 34))
    for i, (im, lb) in enumerate(zip(images, labels)):
        t = im.convert("RGB").resize((w, h), Image.LANCZOS)
        if lb:
            label(t, lb, max(11, h // 14), bottom=bottom)
        sheet.paste(t, (gap + (i % cols) * (w + gap), top + gap + (i // cols) * (h + gap)))
    if title:
        label(sheet, title, 18, (8, 5))
    return sheet


def save_picture(im, path):
    """Save without leaving a half-written file for somebody else to open."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f"tmp{os.getpid()}_{path.name}")
    im.save(tmp, quality=92) if path.suffix.lower() in (".jpg", ".jpeg") else im.save(tmp)
    _win.replace_retry(tmp, path)
    return path


def show_paths(*paths):
    for p in paths:
        say(f"-> {Path(p).resolve()}")


# ------------------------------------------------------------------ rendering
PART_S = 6 * 60          # so long a part of a long render may last while others wait; one that loads quickly makes room sooner: after seven times its loading


def render_frames(blend, frames, out, preset="still", solid=False, samples=None, scale=None, mb=None, rt=None, controls=None, budget_s=None, group=None,
                  label="render", timeout=None, on_chunk=None, extra_env=None, tries=2, watch=None, quality=None, modules=None, alone=False, shutter=None, log=None, newer=None, whole=False, hurry=None, careful=False, max_wait_min=120, expect_s=None, threads=None):
    """Render frames of a .blend through the GPU queue. Splits long work into jobs of about budget_s seconds, so that others get turns in between.
    quality, modules: what the shot file must have been assembled with, otherwise Blender refuses it ("table" = as in core/shots.py; None = do not look).
    shutter: {frame: exposure time} instead of what the shot has keyed. log: folder for a file with one line per frame, what it was really rendered with.
    whole: Blender refuses a shot file in which a module is missing.
    newer: called while the first job waits for its turn; it may swap the shot file for a newer one and then returns all frames to render. Once a frame is rendered the job keeps its file to the end.
    hurry, careful: see run_blender().
    Returns ({frame: seconds}, problem or None)."""
    left, stats, fails, n = sorted(set(frames)), {}, 0, 0
    came, run, load = time.time(), None, None                   # when this work came into the queue; of the part in work: since when Blender runs, and how long it took to its first picture
    work = ROOT / "build" / "jobs" / "render"
    work.mkdir(parents=True, exist_ok=True)
    key = f"{os.getpid()}_{threading.get_ident()}_{time.time_ns() % 10 ** 9}"
    ask = work / f"{key}.yield"                                 # its presence asks Blender to stop after the group in work

    def look(waiting=False):
        if waiting:
            nonlocal left
            if newer and n == 1 and not stats:               # only before the first frame: 08's street movie was thrown away three times by new assemblies (until 22 Dec 19:30, when space was short)
                got = newer()
                if got:
                    left = sorted(set(got))
                    write()
            return watch(True) if watch else None
        nonlocal run, load
        run = run or time.time()
        if budget_s and load is None and any(Path(str(out).format(f=f)).exists() and Path(str(out).format(f=f)).stat().st_mtime >= run for f in left):
            load = time.time() - run
        # room for others, but not before a part was worth its loading: 22 Dec, SH010 gave the card back after 16 pictures in 150 s, a third of it loading, and stood in line for 5 minutes again
        if budget_s and not ask.exists() and load and time.time() - run > max(40, min(PART_S, 7 * load)) and q.others_waiting("gpu"):
            ask.write_text("somebody else is waiting")
        return watch() if watch else None
    try:
        while left:
            n, run, load = n + 1, None, None
            job, st = work / f"{key}.json", work / f"{key}.stats.json"
            st.unlink(missing_ok=True)
            ask.unlink(missing_ok=True)
            tmp = work / f"{key}_frames"
            write = lambda: job.write_text(json.dumps(dict(frames=left, out=str(out), preset=preset, solid=solid, samples=samples, scale=scale, mb=mb, rt=rt, controls=controls, quality=quality, modules=",".join(modules or []),
                                           budget_s=budget_s and max(budget_s, PART_S), ask=str(ask), group=group, stats=str(st), tmp=str(tmp), shutter=shutter, whole=whole,
                                           log=str(Path(log) / f"{key}.part") if log else None)), "utf-8")
            write()
            r = q.run_blender("tools/_bl_render.py", [job], pool="gpu", kind="solid" if solid else None, blend=blend, label=label + (f"-part{n}" if n > 1 else ""), timeout_min=timeout, extra_env=extra_env, watch=look, alone=alone, since=came,
                              hurry=hurry, careful=careful, max_wait_min=max_wait_min, expect_s=expect_s, threads=threads)
            got = {int(k): v for k, v in (_deps.read(st) or {}).get("stats", {}).items()}
            stats.update(got)
            left = [f for f in left if f not in got]
            if r.ok and not got:
                return stats, "Blender ended without rendering anything"
            if not r.ok:
                fails += 1
                if r.rc in (q.RC_CANCEL, q.RC_CALLER, q.RC_QUEUE, q.RC_TURN, 2) or fails >= tries or (r.rc == 1 and not got):
                    return stats, r.reason
                say(f"[film] trying again from frame {left[0] if left else '-'}")
            if on_chunk:
                on_chunk(stats, left)
    finally:
        import shutil
        for p in (work / f"{key}.json", work / f"{key}.stats.json", ask):
            p.unlink(missing_ok=True)
        shutil.rmtree(work / f"{key}_frames", ignore_errors=True)
    return stats, None
