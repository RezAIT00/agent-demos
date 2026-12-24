"""Prove that the guards of the queue act, with made-up readings instead of a full PC. No GPU, no Blender except one that takes 0.5 GB.

  python tools/guard_test.py            about 10 s, in a queue of its own

Checks: 8 GB of free RAM before any job, 6 or 12 GB that Windows must still be able to promise, renders and builds in turn, 12 GB before a third or fourth GPU job, 9 GB of graphics memory before a second render, nothing starts on a full disk, the ceiling of the shot files,
the loud message above the memory limit, own waiting jobs before own --bg jobs, a job that has waited 8 minutes, and who may ask a long render to stop.
"""
import argparse
import contextlib
import json
import io
import os
import shutil
import sys
import time

DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "build", "guard_test")
os.environ["FILM_QUEUE_DIR"] = os.path.join(DIR, "queue")
os.environ.pop("FILM_JOB_ID", None)
os.environ["FILM_FREEZE"] = os.path.join(DIR, "locks", "film_freeze.json")          # not the real freeze before the film; freeze() makes one of its own

import _blq as q                                                     # noqa: E402

q.log_disk = lambda *a, **k: None                                    # made-up readings do not belong in the real log

bad = []


def check(name, ok, seen=""):
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f": {seen}" if seen else ""))
    if not ok:
        bad.append(name)


@contextlib.contextmanager
def pc(ram_gb=40, vram_gb=30, disk_gb=50, promise_gb=60, limit_gb=95.6):
    """limit_gb: all that Windows can promise, page file included; None: it cannot be read."""
    old = q._win.free_ram_mb, q._win.free_vram_mb, q.free_disk_gb, q._win.free_commit_mb, q._win.commit_limit_mb
    q._win.free_ram_mb, q._win.free_vram_mb, q.free_disk_gb, q._win.free_commit_mb = (lambda: ram_gb * 1024), (lambda: vram_gb * 1024), (lambda: disk_gb), (lambda: promise_gb * 1024)
    q._win.commit_limit_mb = lambda: limit_gb and limit_gb * 1024
    try:
        yield
    finally:
        q._win.free_ram_mb, q._win.free_vram_mb, q.free_disk_gb, q._win.free_commit_mb, q._win.commit_limit_mb = old


def ticket(pool, label, agent, bg=False, age=0):
    os.environ["FILM_AGENT"] = str(agent)
    t = q.Ticket(pool, label, 1)                                     # expects 1 MB, so that only the made-up reading counts
    t.update(t_enq=t.d["t_enq"] - age, **({"job": "x"} if bg else {}))
    return t


def verdict():
    """validate.py says CLEAN only of what it has really looked at."""
    import validate as V
    said = []
    old, V.OUT, V.F.say = (V.OUT, V.F.say), V.Path(DIR) / "validate", lambda *a: said.append(" ".join(map(str, a)))
    warn, theirs = V.item("stale", "x", 5, level="warning"), V.item("module", "x", 9, "SH080")
    broke = [V.item("validate", "the check itself failed: killed", 1, "SH080"), theirs]
    try:
        for name, P, want, code, unseen, seen in (
                ("a check that broke off is no CLEAN for agent 05", V.only_of(broke, 5), "FAILED", 1, 0, 1), ("nor a shot that could not be assembled", V.only_of([V.item("assemble", "no", 1, "SH080")], 5), "FAILED", 1, 0, 1),
                ("what others have to repair stays out", V.only_of([theirs], 5), "CLEAN", 0, 0, 3), ("4 of 9 shots left out", [warn], "PARTLY CHECKED", 3, 4, 5), ("all left out", [warn], "NOT CHECKED", 3, 9, 0),
                ("all looked at", [warn], "CLEAN", 0, 0, 9), ("an error counts more than shots left out", [V.item("names", "x", 5, "SH080")], "FAILED", 1, 4, 5)):
            got = V.show(P, "try", unseen, seen)
            last = said[-1]
            check(f"validate.py: {name}: {want}", got == code and last.startswith(want), (got, last[:90]))
    finally:
        V.OUT, V.F.say = old


def shot_files():
    """The ceiling of build/shots and build/sets, with small made-up files in a folder of its own."""
    import subprocess
    import time
    from pathlib import Path
    import _clean as c
    import _deps as c_deps
    old, c.B = c.B, Path(DIR) / "b"
    dead = subprocess.Popen([sys.executable, "-c", "pass"])
    dead.wait()

    def make(name, age_min, kb=100):
        p = c.B / name
        p.parent.mkdir(parents=True, exist_ok=True)
        note = Path(f"{p}.json") if p.parent.name == "shots" else p.with_suffix(".json")
        for f in (p, note):
            f.write_bytes(b"x" * (kb * 1000 if f is p else 10))
            os.utime(f, (time.time() - 60 * age_min,) * 2)
        return p
    names = lambda: {p.name for p in c.B.rglob("*.blend")}                                          # noqa: E731
    try:
        make("shots/SH010.blend", 50), make("shots/SH020.blend", 59), make("shots/TST001.blend", 57), make("shots/SH010_only-hero.blend", 30), make("shots/SH020_q-proxy.blend", 40), make("shots/SH030_only-hero.blend", 55)
        make("sets/SH010__proxy.blend", 50), make("sets/SH010__table.blend", 58), make("sets/SH020__table.blend", 45)
        fresh = make("shots/SH040_only-hero.blend", 0.4)
        make(f"shots/SH010.hold{dead.pid}.blend", 0), make(f"sets/tmp{dead.pid}_SH010__table.blend", 0)
        os.link(c.B / "shots/SH010.blend", c.B / f"shots/SH010.hold{os.getpid()}.blend")
        os.environ["FILM_AGENT"] = "93"
        job = q.Ticket("gpu", "still-SH030", 1, c.B / "shots/SH030_only-hero.blend")               # waits for its turn, and needs the oldest private version
        total = c.room(0, ceiling=10e6)
        check("files of crashed jobs go at once, those of running jobs stay", not any(str(dead.pid) in n for n in names()) and f"SH010.hold{os.getpid()}.blend" in names())
        check("a hard link is not counted twice", abs(total - 1000e3) < 1000, f"{total / 1000:.0f} kB")
        c.room(100e3, ceiling=900e3)
        gone = {"SH010_only-hero.blend", "SH020_q-proxy.blend"}
        check("over the ceiling: private versions first, not the one a waiting job needs", not gone & names() and len(names()) == 9, ", ".join(sorted(names())))
        c.room(0, ceiling=650e3)
        check("then sets of another quality, then the usual ones, longest unused first", not {"SH010__proxy.blend", "SH010__table.blend"} & names() and "SH020__table.blend" in names(), ", ".join(sorted(names())))
        c.room(0, ceiling=0)
        check("never a shot itself, what a job needs or what was used a moment ago", names() == {"SH010.blend", "SH020.blend", f"SH010.hold{os.getpid()}.blend", "SH030_only-hero.blend", fresh.name}, ", ".join(sorted(names())))
        for sid, deps in (("SH050", {"core/shots.py#SH050": "older"}), ("SH060", {"core/shots.py#SH060": c_deps.stamp("core/shots.py#SH060")}), ("SH070", {"core/shots.py#SH070": "older"})):
            p = make(f"shots/{sid}.blend", 5 if sid == "SH070" else 25)
            Path(f"{p}.json").write_text(json.dumps({"deps": deps}))
            os.utime(f"{p}.json", (p.stat().st_mtime,) * 2)
        c.room(0, ceiling=0)
        check("a shot that is out of date and unused for 20 minutes goes, a fresh one and one in use stay", "SH050.blend" not in names() and {"SH060.blend", "SH070.blend"} <= names(), ", ".join(sorted(names())))
        for sid in "abc":
            make(f"shots/SH06{sid}_only-hero.blend", 3 + ord(sid))
        keep, c.PRIVATE = c.PRIVATE, 2
        c.room(0, ceiling=2 ** 30)
        c.PRIVATE = keep
        check("at most two private versions, besides those in use", sum("_only-" in n for n in names()) <= 4 and "SH06c_only-hero.blend" not in names(), ", ".join(sorted(names())))
        job.close()
    finally:
        c.B = old


def frames():
    """The final render finds every kind of broken frame, and does not start without its 40 GB."""
    import struct
    import zlib
    from pathlib import Path
    import render_film as R
    w, h = 64, 32

    def png(raw, bits=16):
        part = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d))      # noqa: E731
        return b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", w, h, bits, 2, 0, 0, 0)) + part(b"IDAT", zlib.compress(raw)) + part(b"IEND", b"")
    raw = b"".join(b"\0" + os.urandom(w * 6) for _ in range(h))
    good = png(raw)
    flip = bytearray(good)
    flip[len(good) // 2] ^= 1
    got = {}
    for n, (name, data) in enumerate({"good": good, "half": good[:len(good) // 2], "one bit": bytes(flip), "empty": b"", "lines missing": png(raw[:-400]), "8 bit": png(raw, 8), "black": png(bytes(len(raw)))}.items(), 1):
        p = Path(DIR) / f"f_{n:04d}.png"
        p.write_bytes(data)
        got[name] = R.fault(p)
        if name == "black":
            os.replace(p, p.with_name("f_3350.png"))
            dark = R.png_ok(p.with_name("f_3350.png"))
    check("a whole frame is accepted", got["good"] is None)
    # frames of another render are taken over only if they would come out the same today
    import json
    import _film as F
    base = Path(DIR) / "adopt"
    first = {sid: F.shots.shot(sid).first for sid in ("SH010", "SH020", "SH030", "SH040")}
    src = base / "b3"
    (src / "shots").mkdir(parents=True, exist_ok=True)
    rows = []
    for sid, f in first.items():
        (src / "shots" / f"{sid}.blend").write_bytes(b"x")
        (src / "shots" / f"{sid}.blend.json").write_text(json.dumps({"deps": {"lib/motion.py": "older" if sid == "SH020" else F._deps.stamp("lib/motion.py")}}), "utf-8")
        for k in range(4):
            (src / f"f_{f + k:04d}.png").write_bytes(good if k < 3 else good[:60])                   # the last one is broken
            rows.append(dict(f=f + k, shot=sid, shutter=0.2, seconds=9, at="2026-12-22 20:00:00"))
    (src / "frames.jsonl").write_text("".join(json.dumps(x) + "\n" for x in rows), "utf-8")
    (src / "settings.json").write_text(json.dumps({sid: "older" if sid == "SH030" else R.settings() for sid in first}), "utf-8")
    dst = base / "final"
    (dst / "shots").mkdir(parents=True, exist_ok=True)
    (dst / f"f_{first['SH040'] + 9:04d}.png").write_bytes(good)                                      # SH040 was begun here already
    log = R.FrameLog(dst)
    R.adopt(src, dst, list(first), log)
    have = sorted(p.name for p in dst.glob("*.png"))
    f = first["SH010"]
    check("frames of another render are taken over, broken ones not", have == [f"f_{f + k:04d}.png" for k in range(3)] + [f"f_{first['SH040'] + 9:04d}.png"] and (dst / "shots" / "SH010.blend").exists()
          and sorted(log.last) == [f, f + 1, f + 2] and log.shutter([f]) == {f: 0.2}, ", ".join(have))
    check("not when a file of the shot or the render settings have changed since, or the shot was begun here", not any((dst / "shots" / f"{sid}.blend").exists() for sid in ("SH020", "SH030", "SH040")))
    check("frames cut off, with one wrong bit, empty, with missing lines, in 8 bits or black are found", all(v for k, v in got.items() if k != "good"), "; ".join(f"{k}: {v}" for k, v in got.items() if v))
    check("black is right in the fade at the end", dark)
    check("the film needs 40 GB to start, less when frames are there, a rehearsal its own size and 10 GB", R.needed_gb("final", 3360, 3360) == 40 and 15 < R.needed_gb("final", 3360, 0) < 16 and 10 < R.needed_gb("rehearsal", 48, 48) < 10.5)


def keeps_its_file():
    """A playblast takes a newer shot file only as long as it has no frame."""
    import json as js
    from pathlib import Path
    import _film as F
    asked, real = [], F.q.run_blender

    def blender(script, args, watch=None, label="", **k):
        for _ in range(2):                                           # it waits for its turn; meanwhile the shot is assembled again and again
            watch(True)
        job = js.loads(Path(args[0]).read_text("utf-8"))
        Path(job["stats"]).write_text(js.dumps({"stats": {f: 1.0 for f in job["frames"][:4]}}), "utf-8")
        return F.q.Result(0, reason="")
    F.q.run_blender = blender
    try:
        got, err = F.render_frames("x.blend", range(1, 11), Path(DIR) / "f_{f:04d}.jpg", "draft", newer=lambda: asked.append(1) or list(range(1, 11)))
    finally:
        F.q.run_blender = real
    check("a playblast takes a newer shot only before its first frame, then it keeps its file to the end", len(asked) == 2 and sorted(got) == list(range(1, 11)) and not err, f"asked {len(asked)} times in {len(got)} frames, {err}")


def frame_log():
    """The final render writes down with which exposure time every frame was made, and a frame that is made again gets the same one."""
    import render_film as R
    d = R.F.Path(DIR) / "framelog"
    d.mkdir(parents=True)
    log = R.FrameLog(d)
    row = lambda f, v, at: json.dumps(dict(f=f, shot="SH010", shutter=v, samples=192, seconds=9.9, at=at)) + "\n"                       # noqa: E731
    (log.parts / "1.part").write_text(row(230, 0.5, "2026-12-22 10:00:00") + row(231, 0.4954, "2026-12-22 10:00:09"), "utf-8")
    (log.parts / "2.part").write_text(row(300, 0.25, "2026-12-22 10:00:04") + '{"f": 301, "shut', "utf-8")                       # killed in the middle of a line
    log.gather()
    check("each frame of the final render has its exposure time in the log, from both processes, half a line does no harm", log.shutter([230, 231, 300, 301]) == {230: 0.5, 231: 0.4954, 300: 0.25}
          and not list(log.parts.iterdir()), str(log.shutter([230, 231, 300, 301])))
    with open(log.path, "a", encoding="utf-8") as o:
        o.write('{"f": 300, "shu')                                                                                              # the PC went off
    log = R.FrameLog(d)
    (log.parts / "3.part").write_text(row(302, 0.25, "2026-12-22 11:00:00"), "utf-8")
    log = R.FrameLog(d)                                                                                                             # what a killed start has left behind
    again = R.FrameLog(d).shutter([230, 300, 302])
    log.forget([230, 231])
    check("a later start reads it again, --refresh of a shot forgets it", again == {230: 0.5, 300: 0.25, 302: 0.25} and R.FrameLog(d).shutter([230, 231, 300]) == {300: 0.25}, str(again))


def edits():
    """What somebody saves while a shot is being assembled must make that shot out of date, whichever version the assembly has read."""
    import time
    from pathlib import Path
    import _deps
    known, late = Path(DIR) / "known.py", Path(DIR) / "late.py"
    known.write_text("a = 1")
    late.write_text("a = 1")
    names = [p.resolve().relative_to(_deps.ROOT).as_posix() for p in (known, late)]
    old = dict(_deps._before), _deps._since
    try:
        time.sleep(0.05)
        _deps.begin(names[:1])
        quiet = _deps.changed({"deps": _deps.stamps(names)})
        time.sleep(0.05)
        for p in (known, late):
            p.write_text("a = 2")
        saved = _deps.changed({"deps": _deps.stamps(names)})
    finally:
        _deps._before.clear()
        _deps._before.update(old[0])
        _deps._since = old[1]
    check("a file saved while a shot is assembled makes the shot out of date", not quiet and sorted(saved) == sorted(names), f"{len(quiet)} before, {len(saved)} of 2 after")
    a, b = _deps.stamp("core/shots.py#SH010"), _deps.stamp("core/shots.py#SH020")
    check("every shot has its own line of the shot table", a and b and a != b and a == _deps.stamp("core/shots.py#SH010"))


def timing():
    """Nobody moves a beat unseen."""
    import copy
    import freeze as z
    was = json.loads(z.FILE.read_text("utf-8"))
    same = lambda: copy.deepcopy({k: was[k] for k in ("film", "shots", "light_events")})                        # noqa: E731

    def see(now=None, change=None):
        cues = copy.deepcopy(was["cues"])
        if change:
            change(cues)
        return z.problems(None, now or same(), cues.get)

    def shift(sid, name, by):
        def f(cues):
            for c in cues[sid]:
                if c[1] == name:
                    c[0] += by
        return f
    err = lambda P: [p for p in P if p[3] == "error"]                                                            # noqa: E731
    check("the timing of Gate A against itself: nothing to say", not see())
    check("a beat may move by one frame", not see(change=shift("SH020", "sneeze", 1)))
    P = see(change=shift("SH020", "sneeze", 2))
    check("a beat that moves by two frames is an error and has an owner", len(err(P)) == 1 and P[0][:3] == ("SH020", "hero", 561), P[0][4] if P else "")
    P = see(change=lambda c: c["SH150B"].remove(next(x for x in c["SH150B"] if x[1] == "wink")))
    check("a beat without its cue is an error", len(err(P)) == 1 and "no cue" in P[0][4])
    P = see(change=shift("SH070", "gulp", -9))
    check("any other cue that moves is a warning", not err(P) and len(P) == 1 and "gulp f1421 now f1412" in P[0][4], P[0][4] if P else "")
    check("a new cue is welcome", not see(change=lambda c: c["SH070"].append([1300, "sniff", "hero"])))
    t = same()
    t["shots"]["SH090"] = [1681, 1820]
    check("a shot that ends elsewhere is an error", len(err(see(t))) == 1, see(t)[0][4])
    t = same()
    t["film"]["tapped_lamps"][1][0] += 4
    check("so is a lamp he taps later", len(err(see(t))) == 1)
    P = err(z.problems())
    check("today's film is timed as at Gate A", not P, "; ".join(f"{p[0]}: {p[4]}" for p in P[:3]))


def sound():
    """A film whose sound is too loud, too soft or clips is not encoded."""
    import subprocess
    from pathlib import Path
    import encode as e
    e.F.say = lambda *x: None
    seen = {}
    for name, db in (("right", -14.0), ("clips", 3.0), ("soft", -17.5)):
        p = Path(DIR) / f"{name}.wav"                                   # two channels of a 1 kHz tone at x dB have about x LUFS
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=1000:duration=5:sample_rate=48000", "-af", f"volume={db + 18.06:.2f}dB:precision=float,pan=stereo|c0=c0|c1=c0", "-c:a", "pcm_f32le", str(p)])
        seen[name] = [x.split(",")[0] for x in e.sound_problems(p, True)]
    peak = e.sound_problems(Path(DIR) / "soft.wav", False)
    check("sound at -14 LUFS passes, clipped and soft sound does not", not seen["right"] and any("peak" in x for x in seen["clips"]) and len(seen["soft"]) == 1 and not peak, str(seen))


def wishes():
    """A freshly built proxy never replaces the quality a shot wants (it did on 22 December: shots with a furless cat)."""
    from pathlib import Path
    import _deps
    old, _deps.ASSETS = _deps.ASSETS, Path(DIR) / "assets"
    try:
        _deps.ASSETS.mkdir(parents=True, exist_ok=True)
        got = [_deps.best_built("CHR_x", "hero")]
        for name in ("proxy", "mid", "hero"):
            (_deps.ASSETS / f"CHR_x__{name}.blend").write_bytes(b"x")
            got.append(_deps.best_built("CHR_x", "hero"))
        os.utime(_deps.ASSETS / "CHR_x__hero.blend", (1, 1))              # hours older than the proxy
        got.append(_deps.best_built("CHR_x", "hero"))
        got.append(_deps.best_built("CHR_x", "proxy"))
    finally:
        _deps.ASSETS = old
    check("a new proxy never takes the place of the wished hero", got == [None, "proxy", "mid", "hero", "hero", "proxy"], " / ".join(map(str, got)))
    light_versions()
    rides_along()


def rides_along():
    """The list of what changed since the last assembly: right file, right owner, nothing invented, nothing left out."""
    from pathlib import Path
    import _deps
    import _rides as R
    base = Path(DIR) / "rides"
    keep = _deps.ROOT, R.ROOT, R.LOG, R.PICTURES
    _deps.ROOT = R.ROOT = base
    R.LOG, R.PICTURES = base / "log", base / "pictures"
    names = ["lib/fx_make.py", "lib/motion.py", "assets/06/ground.npz", "shots/SH120/hero.py", "build/assets/CRD_05__mid.blend", "lib/gone.py", "lib/same.py"]
    try:
        for n in names:
            (base / n).parent.mkdir(parents=True, exist_ok=True)
            (base / n).write_text('"""07. Effects', "utf-8")
        (base / "lib/motion.py").write_text('"""THE MOTION LIBRARY (owner 09). 24 poses', "utf-8")
        old = {n: _deps.stamp(n) for n in names + ["lib/never.py"]}
        first = R.compare(old)
        for n in names[:5]:
            with open(base / n, "a") as f:
                f.write("x")
            os.utime(base / n, (time.time() + 60, time.time() + 60))
        os.utime(base / "lib/same.py")                                         # saved again without a change
        (base / "lib/gone.py").unlink()
        diff = R.compare(old)
        who = {p: R.owner(p) for p, _ in diff}
        text = R.lines(diff)
        new = {n: _deps.stamp(n) for n in names[:5]} | {"lib/same.py": old["lib/same.py"], "lib/more.py": "abc"}
        two = dict(R.compare(old, new))
        cut = R.lines(diff, 2)
        for i in range(R.KEEP + 5):
            R.remember("SH120", i, diff, new)
        rows = R.history("SH120")
        pic = base / "SH120_f2353_after.png"
        nothing = R.picture(pic)
        pic.write_bytes(b"x")
        unknown = R.picture(pic)
        R.note_picture(pic.name, 5, old)
        known = R.picture(pic)
        os.utime(pic, (1, 1))
        other = R.picture(pic)                                                 # the note belongs to another picture of the same name
    finally:
        _deps.ROOT, R.ROOT, R.LOG, R.PICTURES = keep
    check("nothing changed, nothing listed", first == [], str(first))
    check("every changed file is listed once, with its owner", who == {"lib/fx_make.py": "07", "lib/motion.py": "09", "assets/06/ground.npz": "06", "shots/SH120/hero.py": "09", "build/assets/CRD_05__mid.blend": "04", "lib/gone.py": "??"}, str(who))
    check("a deleted file is listed as gone", any("lib/gone.py" in x and x.endswith("gone") for x in text), text[-1])
    check("a module used for the first time is listed as new", two.get("lib/more.py") == "new here" and "lib/same.py" not in two, str(two))
    check("a long list says how many lines are missing", len(cut) == 3 and "4 more" in cut[-1], cut[-1])
    check("the last assemblies are remembered, not all of them", len(rows) == R.KEEP and rows[-1]["time"] == R.KEEP + 4, f"{len(rows)}")
    check("a picture knows what it was made from, or says that it does not", nothing is None and unknown[2] is False and known[1:] == (old, True) and other[2] is False)


def holes():
    """22 Dec 20:40: fx.py of SH100 had a typo. The shot was assembled without lamps, comet and aurora for ten minutes, looked like a success, and 50 of 61 sound cues were overwritten."""
    from pathlib import Path
    import _film as F
    import _rides as R
    keep, R.LOG = R.LOG, Path(DIR) / "holes"
    try:
        whole, gap = dict(objects=1000, lamps=200, cues=61, moving=300), dict(objects=950, lamps=20, cues=11, moving=290)
        never = R.fewer("SH100", gap)
        for t, c, x in ((1, whole, ""), (2, gap, "fx")):
            R.remember("SH100", t, [], {})
            R.note_counts("SH100", c, x)
        again = R.fewer("SH100", gap)                                          # the incomplete one before it is no measure
        fine = R.fewer("SH100", whole | dict(objects=820))
    finally:
        R.LOG = keep
    check("far fewer lamps and cues than in the last complete assembly are said", len(again) == 2 and "20 lamps" in again[0] and "had 200" in again[0] and "11 cues" in again[1], "; ".join(again))
    check("  a little less is not, nor a first assembly", fine == [] and never == [], str(fine + never))
    got = [F.mark(x) for x in ({"incomplete": []}, {"incomplete": ["fx"]}, {"incomplete": ["hero", "fx"]}, {"broken": {"fx": "line 25"}, "grade": "ok"}, {"broken": {}, "grade": "BROKEN x"}, {}, None)]
    check("a shot without a working module or grade is marked, also one from before the mark", got == ["", "_INCOMPLETE-fx", "_INCOMPLETE-hero-fx", "_INCOMPLETE-fx", "_INCOMPLETE-grade", "", ""], str(got))
    check("the mark in a label does not hide what the job took last time", q._same("still-SH100-07b_INCOMPLETE-fx") == q._same("still-SH100"), q._same("still-SH100-07b_INCOMPLETE-fx"))


def second_half():
    """The two processes of the final render work side by side, or it takes half as long again (22 Dec 20:09: the second one waited two minutes for memory that builds had taken)."""
    two = [ticket("gpu", "final-SH010", 76), ticket("gpu", "final-SH010", 76)]
    b = ticket("build", "build-CHR_x-mid", 75)
    b.update(expect_commit_mb=1500)
    for x in two:
        x.update(alone="film", expect_commit_mb=20000)
    with pc(ram_gb=60, promise_gb=q.COMMIT_KEEP_MB / 1024 + 15):
        two[0].update(state="running", t_start=q.time.time(), commit_mb=20000, commit_peak_mb=20000)
        ok, why = b.try_start()
        check("while the second process of the final render waits for memory, no build above 1 GB starts, from the first second", not ok and "second half of the final render" in why, why)
        two[1].update(state="running", t_start=q.time.time(), commit_mb=20000, commit_peak_mb=20000)
        ok, why = b.try_start()
        check("  with both running they start again", ok, why)
    for t in (*two, b):
        t.close()


def reserve():
    """What must stay unpromised: 6 GB only with more than 100 GB free on the drive and a page file at its starting size, else 12 (manager, 22 Dec, 23:01)."""
    def boom():
        raise OSError("not readable")
    a, b = ticket("build", "a", 70), ticket("build", "b", 71)
    a.update(state="running", t_start=q.time.time())
    b.update(expect_commit_mb=5 * 1024)
    said = []
    for what, want, kw in (("drive with room, page file as at the start", 6, dict(disk_gb=101)), ("drive at 100 GB", 12, dict(disk_gb=100)), ("page file at 97 GB in all", 6, dict(disk_gb=200, limit_gb=97)),
                           ("page file grown", 12, dict(disk_gb=200, limit_gb=97.1)), ("size not readable", 12, dict(disk_gb=200, limit_gb=None)), ("size 0", 12, dict(disk_gb=200, limit_gb=0))):
        with pc(ram_gb=60, promise_gb=5 + 6.1, **kw):
            got, (ok, why) = q.keep_mb() / 1024, b.try_start()
            b.update(state="waiting")
        said.append((got == want and ok == (want == 6), f"{what}: {got:.0f}"))
    with pc(disk_gb=200):
        q.free_disk_gb = boom
        said.append((q.keep_mb() == 12 * 1024, "free space not readable: 12"))
    with pc(disk_gb=200):
        q._win.commit_limit_mb = boom
        said.append((q.keep_mb() == 12 * 1024, "an error while reading: 12"))
    check("6 GB must stay unpromised only while the drive has more than 100 GB and the page file has not grown, 12 otherwise, and a job starts by it", all(x for x, _ in said), "; ".join(y for _, y in said))
    real = q._win.commit_limit_mb()
    check("  the size is really read from Windows", real and 60 * 1024 < real < 200 * 1024, f"{(real or 0) / 1024:.1f} GB")
    with pc(ram_gb=60, promise_gb=5 + 5.9, disk_gb=200):
        ok, why = b.try_start()
        check("  below 6 GB nothing starts", not ok and "6 GB must stay" in why, why)
    for t in (a, b):
        t.close()


def turns():
    """22 Dec 22:53: 0 renders ran, 17 waited, and every one of 40 waiting builds had waited its 8 minutes and took the memory."""
    mb, G = q.COMMIT_KEEP_MB / 1024, 1024
    r, r2 = ticket("gpu", "still-SH050", 60), ticket("gpu", "still-SH040", 61)
    b = [ticket("build", f"b{i}", 62 + i, age=600) for i in range(3)]
    busy = ticket("build", "busy", 66)
    busy.update(state="running", t_start=q.time.time(), commit_mb=4 * G, commit_peak_mb=4 * G, expect_commit_mb=4 * G)
    for x in (r, r2):
        x.update(expect_commit_mb=12 * G)
    for x in b:
        x.update(expect_commit_mb=4 * G)
    again = lambda x: x.update(state="waiting")                                                                                                       # noqa: E731
    with pc(ram_gb=60, promise_gb=mb + 13):
        q.TURN.write_text("build")
        ok, why = b[0].try_start()
        check("no render runs and one has memory: no build takes it, however long it has waited", not ok and "card comes first" in why, why)
        for x in (r, r2):
            x.update(rule=6)
        one = ticket("gpu", "runs", 68)
        one.update(state="running", t_start=q.time.time())
        ok, why = b[0].try_start()
        one.close()
        check("  but it does not give way to a job that runs the old rules and will not start", ok, why)
        again(b[0])
        for x in (r, r2):
            x.update(rule=8)
        ok, why = r.try_start()
        check("  and the render starts, although builds wait before it", ok and q.TURN.read_text() == "gpu", why)
        again(r)
        q.TURN.write_text("gpu")
        ok, why = b[0].try_start()
        check("  nor when the last one to start was a render, while another build runs", not ok, why)
        busy.close()
        ok, why = r.try_start()
        check("  no build runs and the last one to start was a render: the build that has waited 8 minutes goes in between", not ok and "goes in between" in why, why)
        ok, why = b[1].try_start()
        check("  only the first of them", not ok, why)
        ok, why = b[0].try_start()
        check("  and it does start", ok and q.TURN.read_text() == "build", why)
        again(b[0])
        ok, why = b[0].try_start()
        check("  not two in a row", not ok, why)
        for x in b:
            x.update(t_enq=q.time.time())
        q.TURN.write_text("gpu")
        ok, why = b[0].try_start()
        check("  nor one that has waited a short time", not ok, why)
        q.FIRST.write_text("b1", "utf-8")
        ok, why = b[1].try_start()
        check("  but one that was put first by its own name, at once", ok, why)
        again(b[1])
        q.FIRST.unlink()
    r2.close()
    with pc(ram_gb=60, promise_gb=mb + 17):
        q.TURN.write_text("build")
        ok, why = b[0].try_start()
        check("  memory for both: both start", ok, why)
        again(b[0])
    with pc(ram_gb=60, promise_gb=mb + 9):
        x = ticket("gpu", "runs", 69)
        x.update(state="running", t_start=q.time.time(), commit_mb=9 * G, commit_peak_mb=9 * G, expect_commit_mb=9 * G)
        ok, why = b[0].try_start()
        check("  a render that would not fit in any case holds up no build", ok, why)
        again(b[0])
    with pc(ram_gb=60, promise_gb=mb + 13, vram_gb=8):
        ok, why = b[0].try_start()
        check("  nor one that finds no room on the card", ok, why)
        x.close()
    for t in (r, *b):
        t.close()
    big, late, twin, light = ticket("gpu", "b3-SH010", 60), ticket("gpu", "faces-SH120", 61), ticket("gpu", "b3-SH010", 60), ticket("gpu", "still-SH040", 62)
    for t in (big, late, twin):
        t.update(expect_commit_mb=17 * G)
    big.update(state="running", t_start=q.time.time() - 2000, commit_mb=16 * G, commit_peak_mb=16 * G)
    with pc(ram_gb=60, promise_gb=mb + 40):
        one = late.try_start()
        late.update(t_enq=q.time.time() - q.HEAVY_WAIT_S - 5)
        twin.update(t_enq=q.time.time() - q.HEAVY_WAIT_S - 5)
        no, two = twin.try_start(), late.try_start()
    check("a heavy render waits for another heavy one 15 minutes at most; the second half of the same work waits on", not one[0] and two[0] and not no[0], f"{one[1]} / {no[1]}")
    for t in (big, late, twin, light):
        t.close()
    old = q.time.time() - 700
    os.environ["FILM_AGENT"] = "60"
    t = q.Ticket("gpu", "part 2", 1, since=old)
    check("the next part of a long render keeps the time of the first one", abs(t.d["t_enq"] - old) < 1)
    t.close()


def breaks():
    """The final of the opening shares the card for hours: after a portion the others get five minutes, unless they found room beside it (orchestrator, 22 Dec, 23:04)."""
    import threading
    from pathlib import Path
    import render_film as R
    os.environ["FILM_AGENT"] = "50"
    stop, now = Path(DIR) / "STOP", q.time.time()
    q.FIRST.write_text("still-SH010", "utf-8")
    top, old, slow = ticket("gpu", "still-SH010", 61), ticket("gpu", "faces-SH100", 62, age=1500), ticket("gpu", "very long", 63, age=3000)
    slow.update(expect_s=250)                                        # above 5 minutes it does not start in a break at all, see below
    names = lambda: [t["label"] for t in q._next(q._live_tickets(), q.time.time()) if t["pool"] == "gpu"]                                               # noqa: E731
    seen, said = [], []

    def look():
        q.time.sleep(0.4)
        with q._mutex():
            seen.append((names(), q._json(q.BREAK, {}).get("until", 0) > q.time.time()))
    with q._mutex():
        before = names()
    os.environ["FILM_AGENT"] = "50"
    q.HISTORY.write_text("", "utf-8")
    w = threading.Thread(target=look)
    w.start()
    t1 = R.others_turn(now - 100, stop, said.append, 0.1, 1.5)
    w.join()
    check("in a break whoever has waited longer goes first among equals, whatever was put first; one that needs more than 3 minutes last", before[0] == "still-SH010" and seen == [(["faces-SH100", "still-SH010", "very long"], True)], str(seen))
    check("  it lasts as long as it should and leaves nothing behind", 1.4 < t1 < 2.5 and not q.BREAK.exists(), f"{t1:.1f} s, {said}")
    q.HISTORY.write_text(json.dumps(dict(pool="gpu", agent="agent-61", end=now, ran=200)) + "\n" + json.dumps(dict(pool="gpu", agent="agent-50", end=now, ran=900)) + "\n", "utf-8")
    had, waiting = q.card_time(now - 100)
    check("  what the others have had beside the long render counts, only since the portion began, and not its own", 99 < had < 102 and waiting == 3, f"{had:.0f} s, {waiting}")
    check("  had they enough, there is no break", R.others_turn(now - 100, stop, said.append, 0.1, 90) == 0)
    q.HISTORY.write_text("", "utf-8")
    stop.write_text("stop")
    t1 = R.others_turn(now - 100, stop, said.append, 0.1, 30)
    stop.unlink()
    check("  --stop ends it", t1 < 1, f"{t1:.1f} s")
    for t in (top, old, slow):
        t.close()
    check("  nobody waits: no break", R.others_turn(now - 100, stop, said.append, 0.1, 30) == 0)
    more = [ticket("gpu", "two minutes", 64, age=900), ticket("gpu", "short", 65), ticket("gpu", "short again", 65), ticket("gpu", "an hour", 66, age=3700)]
    for t, s in zip(more, (120, 20, 20, 170)):
        t.update(expect_s=s)
    q.BREAK.write_text(json.dumps({"until": q.time.time() + 60}), "utf-8")
    with q._mutex():
        got = names()
    q.BREAK.unlink()
    check("  short ones first, one of each agent before the second of anybody, but whoever has waited an hour before all", got == ["an hour", "short", "two minutes", "short again"], got)
    for t in more:
        t.close()
    line = lambda f, s: {f: {"f": f, "seconds": s}}                                                                                                                    # noqa: E731
    got = (R.portion([88, 89], 48, line(86, 104) | line(87, 118)), R.portion([200], 48, line(199, 24)), R.portion([90], 48, line(89, 500)), R.portion([481], 48, {}), R.portion([200], 48, line(120, 118)))
    check("  a portion lasts about 20 minutes: few frames when they are slow, never more than asked for, at least 8", got == (10, 48, 8, 48, 48), got)
    own = ticket("gpu", "b3-SH010", 50)
    check("  nor for the other half of its own work", R.others_turn(now - 100, stop, said.append, 0.1, 30) == 0)
    own.close()
    with pc(ram_gb=60, promise_gb=q.COMMIT_KEEP_LOW_MB / 1024 + 25, disk_gb=200):
        os.environ["FILM_AGENT"] = "50"
        film = q.Ticket("gpu", "b3-SH010", 1, alone=True)
        film.update(expect_commit_mb=20 * 1024)
        still, large, light = ticket("gpu", "still", 61), ticket("build", "large", 62), ticket("build", "light", 63)
        still.update(state="running", t_start=q.time.time(), expect_commit_mb=100, commit_mb=100)
        large.update(expect_commit_mb=9 * 1024), light.update(expect_commit_mb=4 * 1024)
        got = large.try_start(), light.try_start()
        check("while one that gets the card alone waits, no build takes the memory it needs; one that fits beside it starts", not got[0][0] and "for itself next" in got[0][1] and got[1][0], got)
        still.close(), light.close()
        q.TURN.write_text("gpu")
        os.utime(q.TURN)
        large.update(t_enq=q.time.time() - 5000)
        got = large.try_start(), q.TURN.read_text(), film.try_start()
        check("  and neither waits for the other: it starts, the build that has waited longest after it", not got[0][0] and got[1] == "build" and got[2][0], got)
        film.close(), large.close()
    with pc(ram_gb=60, promise_gb=q.COMMIT_KEEP_LOW_MB / 1024 + 11, disk_gb=200):
        still, large, light = ticket("gpu", "still", 61), ticket("build", "large", 62), ticket("build", "light", 63)
        still.update(state="running", t_start=q.time.time() - 900, expect_commit_mb=14 * 1024, commit_mb=13 * 1024, commit_peak_mb=13 * 1024)
        large.update(expect_commit_mb=9 * 1024, expect_s=40), light.update(expect_commit_mb=3 * 1024, expect_s=40)
        q.BREAK.write_text(json.dumps({"until": q.time.time() + 20}), "utf-8")
        end = large.try_start(), light.try_start()
        light.close()
        q.BREAK.write_text(json.dumps({"until": q.time.time() + 200}), "utf-8")
        early = large.try_start()
        q.BREAK.unlink()
        check("in a break a large build starts at the beginning, not when it would last beyond the end; a light one does", not end[0][0] and "for itself next" in end[0][1] and end[1][0] and early[0], (end, early))
        still.close(), large.close()
    # a portion with the card for itself, then a break for the others (orchestrator, 23:52)
    with pc(ram_gb=60, promise_gb=80):
        os.environ["FILM_AGENT"] = "50"
        film = q.Ticket("gpu", "b3-SH010", 1, alone=True)
        a = [ticket("gpu", f"still-{i}", 61 + i) for i in range(5)]
        long = ticket("gpu", "movie", 70, age=5000)
        long.update(expect_s=457)
        builds = [ticket("build", f"b{i}", 80 + i) for i in range(4)]
        for b in builds:
            b.update(expect_commit_mb=3000)
        ok = film.try_start()[0], [x.try_start()[0] for x in a], [b.try_start()[0] for b in builds]
        check("alone with breaks: during a portion no other render starts, three builds do", ok == (True, [False] * 5, [True, True, True, False]), ok)
        film.close()
        q.HISTORY.write_text(json.dumps(dict(pool="gpu", agent="agent-61", end=now, ran=2000)) + "\n", "utf-8")
        got = {}

        def others():
            q.time.sleep(0.3)
            got["break"] = [x.try_start()[0] for x in a], long.try_start()
        w = threading.Thread(target=others)
        w.start()
        t1 = R.others_turn(now - 100, stop, said.append, 0.1, 1.5, alone=True)
        w.join()
        check("  the break comes even if they had had time before, and four start in it at once", 1.4 < t1 < 2.5 and got["break"][0] == [True] * 4 + [False], (round(t1, 1), got["break"][0]))
        check("  one that is known to take more than 5 minutes does not start in it, and says why", not got["break"][1][0] and "break of a long render" in got["break"][1][1], got["break"][1])
        os.environ["FILM_AGENT"] = "50"
        film = q.Ticket("gpu", "b3-SH010", 1, alone=True)
        r1 = film.try_start()[0]
        late = a[4].try_start()[0]
        for x in a[:3]:
            x.close()
        r2 = film.try_start()[0]
        a[3].close()
        check("  then the next portion waits until they have ended, and none starts any more", (r1, late, r2, film.try_start()[0]) == (False, False, False, True), (r1, late, r2))
        for x in [film, a[4], long, *builds]:
            x.close()
    q.HISTORY.unlink(missing_ok=True)
    q.FIRST.unlink()


def nobody_starves():
    """22 Dec 20:36: two stills of SH010 had all the memory, 34 builds and 53 renders waited, 0 of 6 builds ran."""
    mb, G = q.COMMIT_KEEP_MB / 1024, 1024
    t = [ticket("gpu", "still-SH010", 60), ticket("gpu", "still-SH120", 61), ticket("gpu", "still-SH050", 62), ticket("gpu", "still-SH040", 63), ticket("build", "assemble-SH050", 64), ticket("build", "fire", 65), ticket("build", "assemble-SH040", 66)]
    heavy, heavy2, light, light2, asm, large, asm2 = t
    for x, n in zip(t, (17.5, 17.5, 11, 11, 5, 9, 4)):
        x.update(expect_commit_mb=round(n * G))
    now = q.time.time
    run = lambda x, n: x.update(state="running", t_start=now(), commit_mb=round(n * G), commit_peak_mb=round(n * G))      # noqa: E731
    with pc(ram_gb=60, promise_gb=mb + 45):
        run(heavy, 17.5)
        ok, why = heavy2.try_start()
        check("one heavy render at a time while lighter ones wait", not ok and "at a time while lighter" in why, why)
        ok, why = light.try_start()
        check("  a lighter one passes it", ok, why)
        for x in (light, light2):
            x.update(state="running", t_start=now(), commit_mb=11 * G, commit_peak_mb=11 * G)
        ok, why = heavy2.try_start()
        check("  with no lighter one waiting two may run", ok, why)
        heavy2.update(state="waiting")
        for x in (light, light2):
            x.update(state="waiting")
        heavy.update(alone="film")
        heavy2.update(alone="film", agent=heavy.d["agent"])
        ok, why = heavy2.try_start()
        check("  the two processes of the final render are not meant by it", ok, why)
        for x in (heavy, heavy2):
            x.update(alone=False)
        heavy2.update(state="waiting", agent="agent-61")
    with pc(ram_gb=60, promise_gb=mb + 14):
        ok, why = light.try_start()
        check("the second render leaves room for one small build", not ok and ("for small builds" in why or "goes in between" in why), why)
        third = ticket("gpu", "runs", 67)
        third.update(state="running", t_start=now(), commit_mb=G, commit_peak_mb=G)
        ok, why = light.try_start()
        check("  the third one 6 GB", not ok and "6.0 GB for small builds" in why, why)
        third.close()
        ok, why = large.try_start()
        check("  so does a large build", not ok, why)
        ok, why = asm.try_start()
        check("  an assembly gets it, also behind renders that wait for memory", ok, why)
        run(asm, 5)
        ok, why = light.try_start()
        check("  as long as it runs, what it takes counts for this room", ok, why)
        light.update(state="waiting")
    large.close()
    with pc(ram_gb=60, promise_gb=mb + 3.5):
        ok, why = asm2.try_start()
        check("  two assemblies above 6 GB together: the second waits for memory like everybody", not ok and "promise" in why, why)
    with pc(ram_gb=60, promise_gb=mb + 4.5):
        ok, why = asm2.try_start()
        check("  and starts when there is some", ok, why)
        asm.update(state="waiting")
    with pc(ram_gb=60, promise_gb=mb + 4.5):
        ok, why = asm.try_start()
        check("  and the 12 GB for Windows stay whatever happens", not ok, why)
    for x in (asm, asm2):
        x.close()
    with pc(ram_gb=60, promise_gb=mb + 11.5):
        ok, why = light.try_start()
        check("  without small builds nothing is kept", ok, why)
    for x in t:
        x.close()


def light_versions():
    """`light` (04's villagers for the distance) goes only to those who ask for it, is no error where it does not exist, and only to a villager of whom no copy comes near."""
    import json
    from pathlib import Path
    import _deps
    import _film as F
    base = Path(DIR) / "light"
    keep = _deps.ASSETS, F.shots.ROOT
    before = [_deps.stamp(f"core/shots.py#{i}") for i in F.shots.IDS]
    _deps.ASSETS, F.shots.ROOT = base / "build" / "assets", base
    try:
        _deps.ASSETS.mkdir(parents=True, exist_ok=True)
        (base / "assets" / "10").mkdir(parents=True, exist_ok=True)
        near = base / "assets" / "10" / "near.json"
        near.write_text(json.dumps({"SH080": {"CRD_05": 14.0, "CRD_05s1": 22.0, "CRD_06": 12.0, "CRD_06s1": 4.0}}), "utf-8")
        for name in ("CRD_05__mid", "CRD_06__mid", "CRD_06__light"):
            (_deps.ASSETS / f"{name}.blend").write_bytes(b"x")
        S = F.shots.shot("SH080")
        none = [_deps.best_built("CRD_05", "light"), S.quality_of("CRD_05"), _deps.qualities_of("CRD_05")]
        (_deps.ASSETS / "CRD_05__light.blend").write_bytes(b"x")
        have = [_deps.best_built("CRD_05", "light"), S.quality_of("CRD_05"), _deps.best_built("CRD_05", "mid"), _deps.best_built("CRD_05", "hero"), S.quality_of("CRD_06"), F.shots.shot("SH100").quality_of("CRD_05")]
        (_deps.ASSETS / "CRD_05__mid.blend").unlink()
        alone = _deps.best_built("CRD_05", "mid")
    finally:
        _deps.ASSETS, F.shots.ROOT = keep
    check("no light version: the usual one is used and nothing is missing", none == ["mid", "mid", ["proxy", "mid", "hero"]], str(none))
    check("light only for a villager whose copies are all far away", have == ["light", "light", "mid", "mid", "mid", "mid"], str(have))
    check("a light version is never used for somebody who asked for the real one", alone is None, str(alone))
    check("the light rule changes no line of the shot table by itself", before == [_deps.stamp(f"core/shots.py#{i}") for i in F.shots.IDS])


def freeze():
    """The freeze before the film (00, 23 Dec): no build, no new SH010 or SH020 without the word of 00; a changed lib file is seen. Blender is made up, the folder is one of its own."""
    import subprocess
    import _film as F
    import render_film as R
    Z, D, top = F._freeze, F._deps, F.Path(DIR) / "frozen"
    old = Z.ROOT, D.ROOT, D.ASSETS, D.SHOTS, F.ROOT, F.LOCKS, q.run_blender, F.registry.get, F.stale_assets, F.say, q._tidy_shots, F._clean.room, F.rides_before, F.rides_after, F.fewer, F.rel
    said, ran, src = [], [], top / "assets" / "07" / "PRP_x.py"

    def fake(script, a=(), **k):
        ran.append(k["label"])
        out = F.Path(a[1] if "assemble" in script else a[2])
        out.write_bytes(b"new")
        D.write(f"{out}.json", dict(deps=D.stamps(["lib/a.py", "assets/07/PRP_x.py", "build/assets/PRP_x__mid.blend", "shots/SH030/hero.py"] if "assemble" in script else ["assets/07/PRP_x.py", "lib/a.py"]), quality=None, only_modules=None, recorded="table", incomplete=[]))
        return type("R", (), dict(ok=True, rc=0, reason=""))()
    try:
        Z.ROOT = D.ROOT = F.ROOT = top
        D.ASSETS, D.SHOTS, F.LOCKS = top / "build" / "assets", top / "build" / "shots", top / "build" / "locks"
        for p, text in {"lib/a.py": "1", "core/b.py": "1", "assets/07/PRP_x.py": "1", "shots/SH030/hero.py": "1", "build/assets/PRP_x__mid.blend": "old", "build/shots/SH010.blend": "without the repairs", "held/SH010.blend": "with the repairs", "held/SH010.blend.json": '{"deps": {"lib/a.py": "older"}}'}.items():
            (top / p).parent.mkdir(parents=True, exist_ok=True)
            (top / p).write_text(text)
        D.write(top / "build/assets/PRP_x__mid.blend.json", dict(deps=D.stamps(["assets/07/PRP_x.py", "lib/a.py"])))
        q.run_blender, F.registry.get, F.stale_assets = fake, (lambda aid: type("A", (), dict(id=aid, owner=7, source=lambda self: src))()), lambda *a: []
        F.say, q._tidy_shots, F._clean.room = (lambda *a: said.append(" ".join(map(str, a)))), (lambda *a: None), lambda *a: None
        F.rides_before, F.rides_after, F.fewer, F.rel = (lambda *a: (None, None, [])), (lambda *a: None), (lambda *a: None), lambda p: F.Path(p).relative_to(top).as_posix()
        F.assemble("SH030")
        check("without a freeze a shot is assembled as always", ran == ["assemble-SH030"], ran)
        Z.FILE.parent.mkdir(parents=True, exist_ok=True)
        D.write(Z.FILE, dict(since="now", held={"SH010": "held/SH010.blend"}, files=Z.baseline(), allowed=[]))
        ran.clear(), said.clear()
        ok, blend, rep = F.assemble("SH010")
        check("frozen: SH010 is its held file, not the old one, and nothing is assembled", ok and blend.read_text() == "with the repairs" and not ran and F.shot_blend("SH010") == blend and F.shot_state("SH010")[0] == "ok", said)
        got = [F.assemble("SH010", **k) for k in (dict(force=True), dict(modules=["hero"]), dict(quality="proxy"))]
        check("  neither --force nor --modules nor --quality makes a new one, and the reason is said", not ran and all(not o and "word of 00" in r["reason"] for o, _, r in got), got[0][2])
        src.write_text("2")
        ok, why = F.build_asset("PRP_x", "mid")
        check("  an asset is not built, the sentence says why", not ok and not ran and Z.SENTENCE in why, why[:80])
        ok, blend, rep = F.assemble("SH030")
        check("  a shot made from a changed asset file says so, and the film refuses it", ok and "assets/07/PRP_x.py" in str(R.refused(ok, rep)) and any("not as frozen" in x for x in said), R.refused(ok, rep))
        (top / "shots/SH030/hero.py").write_text("2"), src.write_text("1"), said.clear()
        ok, blend, rep = F.assemble("SH030")
        check("  a change in the files of one shot is free", ok and R.refused(ok, rep) is None and not any("not as frozen" in x for x in said), R.refused(ok, rep))
        src.write_text("3"), (top / "lib/a.py").write_text("3")
        argv = ["build.py", "PRP_x", "--word-of-00", "lantern, 00 at 08:42", "--force"]
        Z.take_word(argv)
        ok, why = F.build_asset("PRP_x", "mid")
        check("with the word of 00 it is built, the switch is out of the way of the tool, and the word is written down", ok and ran[-1] == "build-PRP_x-mid" and argv == ["build.py", "PRP_x", "--force"] and "lantern, 00 at 08:42" in Z.LOG.read_text("utf-8"), argv)
        os.environ.pop(Z.ENV)
        ok, blend, rep = F.assemble("SH030")
        check("  what was built with it counts as frozen from then on, for everybody", R.refused(ok, rep) is None and not Z.strangers(rep) and F.build_asset("PRP_x", "mid")[0], Z.strangers(rep))
        (top / "lib/a.py").write_text("4")
        ok, blend, rep = F.assemble("SH030")
        before = R.refused(ok, rep)
        os.environ[Z.ENV] = "lib/a.py, 00"
        Z.accept(["lib/a.py"])
        os.environ.pop(Z.ENV)
        check("  a changed lib file is refused until it is accepted", "lib/a.py" in str(before) and R.refused(ok, rep) is None, before)
        Z.FILE.write_text("{ broken")
        check("  a freeze that cannot be read is still a freeze", F.build_asset("PRP_y", "mid")[0] is False)
        try:
            Z.take_word(["still.py", "SH010", "--word-of-00"])
            check("  the switch without a reason is refused", False)
        except SystemExit as e:
            check("  the switch without a reason is refused", "needs what 00 allowed" in str(e))
    finally:
        Z.FILE.unlink(missing_ok=True)
        os.environ.pop(Z.ENV, None)
        Z.ROOT, D.ROOT, D.ASSETS, D.SHOTS, F.ROOT, F.LOCKS, q.run_blender, F.registry.get, F.stale_assets, F.say, q._tidy_shots, F._clean.room, F.rides_before, F.rides_after, F.fewer, F.rel = old
    env = dict(os.environ)
    r = subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "film_lock.py"), "--check"], capture_output=True, text=True, env=env)
    check("a landing script that asks first may go on when nothing is frozen", r.returncode == 0, r.stdout + r.stderr[-200:])


def main():
    argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter).parse_args()
    if os.path.abspath(DIR).lower() not in str(q.QDIR.resolve()).lower():      # somebody loaded _blq before this file had set the folder: made-up jobs in the real queue (22 Dec, 18:20 and 20:20)
        sys.exit(f"refused: this test would run in the real queue {q.QDIR}")
    shutil.rmtree(DIR, ignore_errors=True)
    q.QDIR.mkdir(parents=True, exist_ok=True)
    holes()
    second_half()
    reserve()
    turns()
    breaks()
    nobody_starves()

    a = ticket("build", "a", 91)
    with pc(ram_gb=7.9):
        ok, why = a.try_start()
    check("no job under 8 GB of free RAM", not ok, why)
    with pc(ram_gb=8.1):
        check("a job above 8 GB", a.try_start()[0])
    a.close()

    g = [ticket("gpu", f"g{i}", 91 + i) for i in range(4)]
    with pc(vram_gb=8):
        check("the first render does not ask for graphics memory", g[0].try_start()[0])
        ok, why = g[1].try_start()
        check("no second render under 9 GB on the card", not ok, why)
    with pc(ram_gb=11.9):
        check("two GPU jobs at 11.9 GB of free RAM", g[1].try_start()[0])
        ok, why = g[2].try_start()
        check("but not three", not ok, why)
    g[2].update(expect_commit_mb=9000)
    with pc(promise_gb=12.5 + q.COMMIT_KEEP_MB / 1024 - 4):
        ok, why = g[2].try_start()
        check("no job that Windows could only serve by growing the page file (its share and the reserve are more than there is)", not ok, why)
    g[1].update(expect_commit_mb=11000, commit_mb=1000)
    with pc(promise_gb=19 + q.COMMIT_KEEP_MB / 1024 - 4):
        ok, why = g[2].try_start()
        check("what the job before it has not reserved yet counts too", not ok and "kept for running jobs" in why, why)
    g[1].update(t_start=g[1].d["t_start"] - 1200, commit_peak_mb=8000)
    with pc(promise_gb=15 + q.COMMIT_KEEP_MB / 1024):
        check("  after 150 s its highest real value and 1 GB count: 8 GB once taken, 1 now, 7.8 may come back", not g[2].try_start()[0])
    g[1].update(commit_mb=8000)
    with pc(promise_gb=10 + q.COMMIT_KEEP_MB / 1024):
        check("  and no longer what was expected of it", g[2].try_start()[0])
    g[2].update(state="waiting")
    first = ticket("build", "first of its pool", 96)
    first.update(expect_commit_mb=9000, for_render=True)
    with pc(promise_gb=q.COMMIT_KEEP_MB / 1024 + 1):
        ok, why = first.try_start()
        check("the first of a pool waits for memory too while others run", not ok and "promise" in why, why)
        for t in g[:2]:
            t.update(state="waiting", t_enq=t.d["t_enq"] + 5000)
        g[2].update(t_enq=g[2].d["t_enq"] + 5000)
        ok, why = first.try_start()
        check("when nothing runs at all, a render that has the memory goes before a build", not ok and "card comes first" in why, why)
        for x in (g[0], g[3]):
            x.update(expect_commit_mb=30000)
        ok, why = first.try_start()
        check("but when none of them has it, the next job starts whatever it takes", ok, why)
        for x in (g[0], g[3]):
            x.update(expect_commit_mb=1)
        for t in g[:2]:
            t.update(state="running", t_enq=t.d["t_enq"] - 5000)
        g[2].update(t_enq=g[2].d["t_enq"] - 5000)
    first.close()
    small = ticket("gpu", "small", 97)
    with pc(promise_gb=12.5 + q.COMMIT_KEEP_MB / 1024 - 4):
        q.HEADS.unlink(missing_ok=True)
        ok, why = small.try_start()
        check("a job behind a large one that waits for memory does not pass while nobody knows how long it takes", not ok and "head of the line" in why, why)
        small.update(expect_s=200)
        check("  nor one that takes 200 s", not small.try_start()[0])
        small.update(expect_s=40)
        ok, why = small.try_start()
        check("  a short one that has run before passes", ok, why)
        small.update(state="waiting")
        g[2].update(t_enq=g[2].d["t_enq"] - 5000)
        check("  also when the large one has been in the queue for an hour, but only now came to the head", small.try_start()[0])
        small.update(state="waiting")
        g[2].update(t_enq=g[2].d["t_enq"] + 5000)
        h = json.loads(q.HEADS.read_text())
        q.HEADS.write_text(json.dumps({k: v - q.HEAD_S - 1 for k, v in h.items()}))
        check("  after 3 minutes at the head its place is kept free", not small.try_start()[0], str(h))
        q.HEADS.unlink()
        big = ticket("gpu", "a second large one", 96)
        big.update(expect_commit_mb=15000, t_enq=big.d["t_enq"] - 100)
        small.update(t_enq=q.time.time())
        ok, why = small.try_start()
        check("  two large ones in front: a short one still passes", ok, why)
        big.close()
        q.HEADS.unlink(missing_ok=True)
    small.close()
    small = ticket("build", "a build", 97)
    small.update(expect_commit_mb=7000)
    with pc():
        g[1].update(state="waiting")
        ok, why = small.try_start()
        check("one render runs, another waits and there is memory for all: a large build starts", ok, why)
        small.update(state="waiting", expect_commit_mb=7000)
        g[1].update(state="running")
        check("  and any when two renders run", small.try_start()[0])
        small.close()
    g[1].update(expect_commit_mb=1)
    with pc(disk_gb=11.9):
        ok, why = g[2].try_start()
        check("no job at all with under 12 GB on the drive", not ok and "on the drive" in why, why)
    keep, q.os.environ["FILM_QUEUE_DIR"] = q.os.environ.pop("FILM_QUEUE_DIR"), ""
    try:
        with open(q.HISTORY, "w", encoding="utf-8") as f:
            for label, blend, kind, n in (("still-SH010", "SH010", None, 14000), ("still-SH010", "SH010", None, 9000), ("fur", "SH010", None, 16000), ("playblast-SH010", "SH010", "solid", 5000), ("tiny", None, None, 400)):
                f.write(json.dumps(dict(pool="gpu", label=label, blend=blend, kind=kind, commit_mb=n, rc=0)) + "\n")
        got = [q.expect_commit("gpu", *x) for x in (("still-SH010", "x/SH010.hold12.blend"), ("tiny",), ("new",), ("new", "x/SH050.blend"), ("playblast-SH010-part2", "x/SH010.blend", "solid"))]
    finally:
        q.os.environ["FILM_QUEUE_DIR"] = keep
        q.HISTORY.unlink()
    check("a job is expected to take the highest of its last runs or a tenth above the middle one, a quarter more when only one is known, an unknown one what its sort takes at most", got == [15400, 500, 17000, 17000, 6250], str(got))
    with pc(ram_gb=12.1):
        check("three above 12 GB", g[2].try_start()[0])
    with pc(ram_gb=11.9):
        ok, why = g[3].try_start()
        check("no fourth under 12 GB", not ok, why)
    with pc(vram_gb=8.9):
        ok, why = g[3].try_start()
        check("no fourth under 9 GB on the card", not ok, why)
    with pc(ram_gb=12.1):
        check("four above both", g[3].try_start()[0])
        x = ticket("gpu", "fifth", 95)
        ok, why = x.try_start()
        check("never a fifth", not ok, why)
        x.close()
    for t in g[1:]:
        t.close()

    b = [ticket("build", x, 80 + i) for i, x in enumerate(("anim-SH010", "assemble-SH050", "build-PRP_test-mid", "assemble-SH030", "assemble-SH010"))]
    r = ticket("gpu", "still-SH030", 79)
    q.FIRST.write_text("SH010,playblast-SH050", "utf-8")
    q._ASSETS.update({"SH010": {"CHR_x"}, "SH030": {"CHR_y"}, "SH050": set()})
    now = q.time.time()
    line = lambda: " / ".join(t["label"] for t in q._next(q._live_tickets(), now) if t["pool"] == "build")                                                  # noqa: E731
    with q._mutex():
        got = line()
    check("builds: the shot put first, what a waiting render needs, asset builds, the rest", got == "assemble-SH010 / assemble-SH030 / build-PRP_test-mid / anim-SH010 / assemble-SH050", got)
    b.append(ticket("build", "build-CHR_x-hero", 90))
    with q._mutex():
        got = line()
    check("  an asset of the first shot goes before its assembly", got.startswith("build-CHR_x-hero / assemble-SH010"), got)
    b[1].update(t_enq=b[1].d["t_enq"] - 500)
    with q._mutex():
        got = line()
    check("  what has waited 8 minutes moves up", got.startswith("build-CHR_x-hero / assemble-SH010 / assemble-SH050"), got)
    b[1].update(expect_commit_mb=20000)
    b[2].update(expect_commit_mb=300)
    with pc(ram_gb=14, promise_gb=q.COMMIT_KEEP_MB / 1024 + 4):
        r.update(expect_commit_mb=20000)
        busy = ticket("gpu", "a render", 78)
        busy.update(state="running", t_start=q.time.time() - 300, commit_mb=9000, commit_peak_mb=9000)
        b.append(busy)
        check("  an assembly that does not fit waits", not b[1].try_start()[0])
        check("  a tiny build uses a free place while others wait for memory", b[2].try_start()[0])
    first = ticket("gpu", "still-SH010", 77)
    first.update(expect_commit_mb=20000)
    b.append(first)
    b[1].update(expect_commit_mb=1500)
    with pc(ram_gb=60, promise_gb=q.COMMIT_KEEP_MB / 1024 + 15):
        ok, why = b[1].try_start()
        check("  beside a first render that waits a short time a build may start", ok, why)
        b[1].update(state="waiting")
        first.update(state="running", t_start=q.time.time(), expect_commit_mb=9000)
        b[1].update(expect_commit_mb=1500)
        ok, why = b[1].try_start()
        check("  once it runs, builds start again", ok, why)
    for t in (*b, r):
        t.close()
    q.FIRST.unlink()

    q.FIRST.write_text("after,SH010", "utf-8")
    b = [ticket("gpu", x, 60 + i) for i, x in enumerate(("still-SH010", "still-SH020", "still-SH010-after"))]
    with q._mutex():
        order = [t["label"] for t in q._next(q._live_tickets(), q.time.time()) if t["agent"] in (x.d["agent"] for x in b)]
    check("bl.py --first after,SH010 works in this order", order[:3] == ["still-SH010-after", "still-SH010", "still-SH020"], " / ".join(order))
    for t in b:
        t.close()
    q.FIRST.unlink()

    b = [ticket("gpu", "own bg", 91, bg=True), ticket("gpu", "own", 91), ticket("gpu", "another agent", 92)]      # 91 still has g0 running
    with q._mutex():
        order = [t["label"] for t in q._next(q._live_tickets(), q.time.time())]
    check("turns: the agent with nothing running, then own waiting jobs, then own --bg jobs", order == ["another agent", "own", "own bg"], " / ".join(order))
    b[0].update(t_enq=b[0].d["t_enq"] - 9 * 60)
    with q._mutex():
        live = q._live_tickets()
        order = [t["label"] for t in q._next(live, q.time.time())]
        idle = [t["label"] for t in q._next([t for t in live if t["state"] != "running"], q.time.time())]
    check("a job that has waited 8 minutes goes before the others of its agent, not before an agent with nothing running", order == ["another agent", "own bg", "own"], " / ".join(order))
    check("  and before everybody when its agent has nothing running", idle[0] == "own bg", " / ".join(idle))
    os.environ["FILM_AGENT"] = "91"
    yes = q.others_waiting("gpu")
    b[2].close()
    check("a long render is asked to stop for others, not for its own jobs", yes and not q.others_waiting("gpu"))
    for t in (g[0], b[0], b[1]):
        t.close()

    g = [ticket("gpu", "somebody", 91), *(ticket("gpu", f"film {i}", 92) for i in range(3)), ticket("gpu", "another", 93)]
    with pc():
        before = [g[0].try_start()[0]]
        for t in g[1:4]:
            t.update(alone="film")
        before.append(g[1].try_start()[0])                               # the one that runs finishes first
        g[0].close()
        said = [t.try_start() for t in g[1:]]
        got = [x[0] for x in said]
    check("two processes of the final render share the card, with nobody else", before == [True, False] and got == [True, True, False, False], "; ".join(x[1] or "runs" for x in said))
    for t in g[1:]:
        t.close()

    job = os.path.join(DIR, "job.py")
    with open(job, "w") as f:
        f.write("import time\nx = bytearray(500 << 20)\nx[::4096] = b'1' * len(x[::4096])\ntime.sleep(3)\nprint('[film] done')\n")

    def run(**k):
        out = io.StringIO()
        with pc(**k), contextlib.redirect_stdout(out):
            r = q.run_blender(job, label="guard-test")
        return r, out.getvalue()
    q.DISK_FAIL_S = 2
    r, text = run(disk_gb=4.9)
    check("a drive that stays under 5 GB (3 minutes, here 2 s): the job gives up and says why", r.rc != 0 and "GB free on this PC" in text, r.reason)
    q.JOB_WARN_MB = 300
    r, text = run(disk_gb=12.1)
    check("above 12 GB the job runs", r.rc == 0)
    check("too much memory is said while it runs and again at the end", "has just passed" in text and "used up to" in text, f"peak {r.peak_mb:.0f} MB, limit set to 300 MB")
    frames()
    keeps_its_file()
    frame_log()
    wishes()
    sound()
    timing()
    edits()
    shot_files()
    verdict()
    freeze()
    shutil.rmtree(DIR, ignore_errors=True)
    print(f"GUARD TEST {'FAILED: ' + '; '.join(bad) if bad else 'PASSED'}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
