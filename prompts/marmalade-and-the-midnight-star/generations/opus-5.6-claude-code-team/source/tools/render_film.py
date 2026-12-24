"""The final render (phase E, run by 01-PIPELINE): 16-bit PNG frames renders/final/f_####.png, resumable at any point.

  python tools/render_film.py --bg                              the whole film, detached; then: python tools/wait_render.py
  python tools/render_film.py --shots SH010,SH020 --bg          some shots
  python tools/render_film.py --every 24 --out test_pass --bg   test pass: every 24th frame at final settings, into renders/test_pass/
  python tools/render_film.py --status                          progress and time left
  python tools/render_film.py --stop                            stop after the frame in work; start it again later and it goes on

  python tools/render_film.py --refresh SH090 --bg              SH090 has changed: take the new version and render all its frames again
  python tools/render_film.py --adopt b3 --bg                   take over what renders/b3/ has of a shot, if nothing it was made from has changed since then; otherwise say what has changed

Finished frames are skipped. To render something again, delete its frames (or use --redo 481-624). Each frame is written under a temporary name and
renamed when complete; then every byte of it is checked (length, checksums, not all black), and a broken one is rendered again. Blender is restarted every
--chunk frames and after a crash; a frame that fails three times is left out and reported.
One version of a shot: the shot files are kept in renders/<out>/shots/ when their first frame is rendered, and a later start uses the same ones, so nobody's
change can end up in the middle of a shot. --refresh takes the new version. --adopt b3 --held SH010,SH020 takes a held version into the film although its sources have changed since. renders/<out>/frames.jsonl has one line per rendered frame: exposure time, samples, seconds, when. A frame
that is rendered again from the same shot file gets the exposure time of its line, whatever the code says by then.
Disk: the film starts only with 40 GB free (contract; frames that are already there count), anything smaller with 10 GB more than it needs, and it stops by itself when less than 8 GB stay free for a minute.
When another program takes the memory in the middle: the second process ends within a second, waits and goes on by itself; its finished frames stay, the one in work is rendered again (class Memory;
proof: tools/pair_test.py).
--out final has the graphics card for itself (--share to let others in between). Two Blender processes render the two halves of a shot at the same time
(--lanes 1 for one): while one loads its next frame, the other one uses the card; the pictures are the same. The PC is kept awake while this runs (it only asks Windows, and only as long as
this process lives; it changes no setting). Progress: renders/<out>/progress.json. Time per shot: profile.json.
"""
import argparse
import json
import shutil
import struct
import sys
import threading
import time
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import _jobs
import _film as F
import _turns as T


LOW_S = 60              # the drive must stay under STOP_GB for so long: Windows may take 16 GB for its page file and give them back after two seconds (22 Dec, 16:59)
FILM_GB, SPARE_GB, STOP_GB, FRAME_MB = 40, 10, 8, 7.5              # contract section 11; a frame is 6.4 to 7.2 MB
PORTION_S = 20 * 60     # --breaks: a portion is as many frames as fit in here by the time of the last ones, at most --chunk. 22 Dec: the cloud of SH010 took 100 s a frame, 48 of them would have kept 24 renders waiting for an hour
GUESS_S = 60            # seconds a picture is taken to need before the first one of a shot is there
BREAK_S = 300           # --breaks: so much of the card the others get for every portion
_seen = {}


def fault(p):
    """What is wrong with a frame file, or None. Reads all of it once: every checksum, the full length of the picture, and whether it is all black. 0.05 s."""
    try:
        st = p.stat()
        key = (st.st_mtime_ns, st.st_size)
        if _seen.get(p.name, (None,))[0] == key:
            return _seen[p.name][1]
        why = _look(p.read_bytes())
        _seen[p.name] = (key, why)
        return why
    except OSError:
        return "missing"


def _look(b):
    if b[:8] != b"\x89PNG\r\n\x1a\n":
        return "not a PNG file"
    i, data, w, h, bits = 8, [], 0, 0, 0
    while True:
        if i + 12 > len(b):
            return "cut off"
        n, kind = struct.unpack(">I4s", b[i:i + 8])
        body = b[i + 8:i + 8 + n]
        if len(body) < n or i + 12 + n > len(b):
            return "cut off"
        if zlib.crc32(kind + body) != struct.unpack(">I", b[i + 8 + n:i + 12 + n])[0]:
            return "damaged (checksum)"
        if kind == b"IHDR":
            w, h, bits, colour = struct.unpack(">IIBB", body[:10])
            if bits != 16 or colour != 2:
                return f"{bits} bits, colour type {colour}, not 16-bit RGB"
        elif kind == b"IDAT":
            data.append(body)
        elif kind == b"IEND":
            break
        i += 12 + n
    try:
        raw = zlib.decompress(b"".join(data))
    except zlib.error as e:
        return f"damaged ({e})"
    if len(raw) != h * (1 + w * 6):
        return "not all lines are there"
    return "all black" if len(raw.translate(None, b"\0")) < h * 2 else None      # what is left are the filter marks of the lines


def needed_gb(out, frames, left):
    """Free space without which a render does not start."""
    if out == "final":                                                  # the rule: 40 GB before the final render, whatever the format. Frames that are there have already taken their part
        return FILM_GB - (frames - left) * FRAME_MB / 1024
    return left * FRAME_MB / 1024 + SPARE_GB


class FrameLog:
    """renders/<out>/frames.jsonl: what every frame was really rendered with, the last line of a frame counts. Blender writes one small file per process beside it (two of them work at the
    same time, and one can be killed); gather() moves their lines in here."""

    def __init__(self, folder):
        self.path, self.parts, self.last = folder / "frames.jsonl", folder / "frames_parts", {}
        self.parts.mkdir(exist_ok=True)
        self.busy = threading.RLock()                                    # two shots side by side
        for x in self._lines(self.path):
            self.last[x["f"]] = x
        self.gather()

    @staticmethod
    def _lines(p):
        out = []
        for s in p.read_text("utf-8").splitlines() if p.exists() else []:
            try:
                x = json.loads(s)
                out.append(x | {"f": int(x["f"])})
            except (ValueError, KeyError, TypeError):                    # half a line: the PC went off while it was written
                pass
        return out

    def _add(self, rows):
        with self.busy:
            whole = not self.path.exists() or self.path.read_bytes()[-1:] in (b"\n", b"")
            with open(self.path, "a", encoding="utf-8") as o:
                o.write(("" if whole else "\n") + "".join(json.dumps(x) + "\n" for x in rows))
        for x in rows:
            self.last[x["f"]] = x

    def gather(self, folder=None):
        """folder: only what lies there, its writers have ended. Without it everything, at the start of a render."""
        parts = sorted(folder.glob("*.part") if folder else self.parts.rglob("*.part"), key=lambda p: p.stat().st_mtime)
        rows = sorted((x for p in parts for x in self._lines(p)), key=lambda x: x.get("at", ""))
        if rows:
            self._add(rows)
        for p in parts:
            p.unlink(missing_ok=True)

    def forget(self, frames):
        """A new version of the shot was taken: its own values count again."""
        rows = [dict(f=f, shutter=None, note="new version of the shot", at=time.strftime("%Y-%m-%d %H:%M:%S")) for f in frames if (self.last.get(f) or {}).get("shutter") is not None]
        if rows:
            self._add(rows)

    def shutter(self, frames):
        return {f: self.last[f]["shutter"] for f in frames if (self.last.get(f) or {}).get("shutter")}


def adopt(src, folder, shots, log, samples=None, held=False):
    """Take whole shots over from another render: the shot file, the good frames and their lines. Only if the shot would come out the same today: nothing it was made from has changed, the render settings
    are the same, and every frame was rendered with the samples and the exposure time that count now. A shot that has something here already stays as it is.
    held: the version that is kept there is wanted, whatever has been changed in its sources since (00 decides that, per shot); the settings must be the same all the same."""
    kept = folder / "shots"
    lines = {}
    p = src / "frames.jsonl"
    for x in FrameLog._lines(p) if p.exists() else []:
        lines[x["f"]] = x
    note = F._deps.read(src / "settings.json") or {}
    for sid in shots:
        blend = src / "shots" / f"{sid}.blend"
        fs = [f for f in F.shots.shot(sid).frames if (src / f"f_{f:04d}.png").exists()]
        if not blend.exists() or not fs:
            F.say(f"[film] {sid}: nothing to take over from {src.name}")
            continue
        if (kept / f"{sid}.blend").exists() or any((folder / f"f_{f:04d}.png").exists() for f in F.shots.shot(sid).frames):
            F.say(f"[film] {sid}: {folder.name} has this shot already, nothing taken over")
            continue
        ch = F._deps.changed(F._deps.read(f"{blend}.json") or {"deps": {"?": "?"}})
        if held and ch:
            F.say(f"[film] {sid}: the held version of {time.strftime('%d %b %H:%M', time.localtime(blend.stat().st_mtime))} is taken as asked, {len(ch)} of its sources have changed since")
            ch = []
        if note.get(sid) != settings(samples):
            ch.append("core/render.py or the samples")
        if ch:
            F.say(f"[film] {sid}: NOT taken over, {len(fs)} frames are rendered again. Changed since: {', '.join(ch[:8])}{' ...' if len(ch) > 8 else ''}")
            continue
        good = [f for f in fs if png_ok(src / f"f_{f:04d}.png") and f in lines]
        for x, y in [(blend, kept / blend.name), (Path(f"{blend}.json"), kept / f"{blend.name}.json"), *((src / f"f_{f:04d}.png", folder / f"f_{f:04d}.png") for f in good)]:
            F.os.link(x, y)
        log._add([lines[f] | {"note": f"from {src.name}"} for f in good])
        remember_settings(folder, sid, samples)
        F.say(f"[film] {sid}: {len(good)} finished frames taken over from {src.name}")


def refused(ok, rep):
    """Why this freshly assembled shot must not be rendered, or None."""
    low = [f"{k} ({v['source']})" for k, v in (rep.get("assets") or {}).items() if v["source"] != f"built:{v['wanted']}"]
    if not ok or F.incomplete(rep):
        return rep.get("reason") or f"INCOMPLETE: {F.incomplete(rep)}. {rep.get('broken') or rep.get('grade')}"
    if F._freeze.not_as_frozen(rep):
        return F._freeze.not_as_frozen(rep)
    return f"assets that are missing or not in the quality the shot asks for: {', '.join(low[:6])}" if low else None


def drop(folder, log, sid):
    """Forget a shot: its pictures, its file and its lines. All its pictures, or its look would change in the middle."""
    for f in F.shots.shot(sid).frames:
        (folder / f"f_{f:04d}.png").unlink(missing_ok=True)
    for x in (folder / "shots" / f"{sid}.blend", folder / "shots" / f"{sid}.blend.json"):
        x.unlink(missing_ok=True)
    log.forget(F.shots.shot(sid).frames)


def asked_again(folder, log, plan, say=F.say, busy=()):
    """Shots somebody wants once more (--again). The new version is assembled first; only if it is whole the old pictures go. Returns the shots that are to be done now.
    busy: shots in work at this moment; one of them is made again after its last picture."""
    out = []
    for p in sorted((folder / "again").glob("SH*")) if (folder / "again").exists() else []:
        sid = p.name
        if sid not in {x for x, _ in plan} or sid in busy:
            continue                                                 # not in this order, or not yet; it stays asked for
        ok, _, rep = (False, None, {"reason": F._freeze.held_sentence(sid)}) if F._freeze.held(sid) else F.assemble(sid)
        why = refused(ok, rep)
        if why:
            say(f"[film] {'!' * 60}\n[film] {sid} was asked for again, but its new version cannot be rendered, the old pictures stay: {why}")
        else:
            drop(folder, log, sid)
            say(f"[film] {sid} again in its new version, as asked; all its pictures are made again")
            out.append(sid)
        p.unlink(missing_ok=True)                                    # last: if this ends in the middle, it is asked for still
    return out


def movie(folder, sid, stop, say=F.say, beside=False):
    """A finished shot as a movie with its piece of the sound, for looking at it while the rest is rendered: deliver/shots/SH030.mp4. After it the film as far as it is finished, deliver/FILM_SO_FAR.mp4
    (encode.py so_far). Made in our turn, some 20 s; nothing if it is newer than its pictures.
    beside: another shot is being rendered in the same turn. Returns what is wrong with it, or None. Never a reason to stop the film."""
    import subprocess
    fs = list(F.shots.shot(sid).frames)
    out = F.ROOT / "deliver" / ("shots" if folder.name == "final" else f"shots_{folder.name}") / f"{sid}.mp4"
    there = [x for x in (out, out.with_name(f"NOT_OK_{out.name}")) if x.exists()]
    newest = max((folder / f"f_{f:04d}.png").stat().st_mtime for f in fs)
    if there and max(x.stat().st_mtime for x in there) > newest:
        return None
    for x in there:
        x.unlink()
    cmd = [sys.executable, "tools/turn.py", "--seconds", str(20 + len(fs) // (6 if beside else 12)), *(["--beside", "film"] if beside else []), "--", "python", "tools/encode.py", "--in", folder.name, "--first", str(fs[0]), "--last", str(fs[-1]), "--force", "--so-far", "--out", f"{out.parent.name}/{out.name}"]
    note = F.ROOT / "build" / "logs" / f"movie_{folder.name}_{sid}.txt"
    note.parent.mkdir(parents=True, exist_ok=True)
    with open(note, "w", encoding="utf-8") as fh:
        p = subprocess.Popen(cmd, cwd=F.ROOT, stdout=fh, stderr=subprocess.STDOUT, creationflags=F._win.NO_WINDOW, env=dict(F.os.environ, FILM_ENCODE_THREADS="4" if beside else "8"))
        while p.poll() is None:
            if stop.exists():
                p.kill()                                             # its job in our turn ends with it
                return None
            time.sleep(0.3)
    text = note.read_text("utf-8", errors="replace")
    if p.returncode == 0 and out.exists():
        say(f"[film] {sid} as a movie with sound: deliver/{out.parent.name}/{out.name}")
        film = next((x for x in text.splitlines() if x.startswith("SO FAR")), "SO FAR NOT  nothing was said about it")
        say(f"[film] {film}")
        return film if film.startswith("SO FAR NOT") and "has no movie yet" not in film else None
    why = [x for x in text.splitlines() if x.startswith(("FRAME ", "SOUND ", "FILE ", "FAILED"))][:4] or text.splitlines()[-2:]
    say(f"[film] {sid}: its movie is not right, the film goes on: {'; '.join(why)}")
    return f"movie: {'; '.join(why)}"


def settings(samples=None):
    """Everything about a frame that is not in the shot file: render.py makes the final settings when the file is opened. Only what is carried out counts: a new comment, or a change in the
    look for judging motion, must not make 600 finished frames worthless."""
    import ast
    import hashlib
    out = []
    for name in ("core/render.py", "tools/_bl_render.py"):
        tree = ast.parse((F.ROOT / name).read_text("utf-8"))
        tree.body = [x for x in tree.body if getattr(x, "name", "") not in ("solid", "see_through", "painted_eyes", "key_shutter")]        # key_shutter works at the assembly
        for x in ast.walk(tree):
            if isinstance(x, (ast.Module, ast.FunctionDef)) and ast.get_docstring(x, False) is not None:
                x.body = x.body[1:]
        out.append(ast.dump(tree))
    return hashlib.sha1(("".join(out) + str(samples)).encode()).hexdigest()[:16]


def remember_settings(folder, sid, samples):
    p = folder / "settings.json"
    F._deps.write(p, (F._deps.read(p) or {}) | {sid: settings(samples)})


def black_wanted(f):
    return f >= 3337                                                    # the fade at the end


def png_ok(p):
    why = fault(p)
    return why is None or why == "all black" and black_wanted(int(p.stem[2:]))


class Progress(threading.Thread):
    """Writes progress.json every 15 seconds from the files on disk, so it is right whatever happens to the renderer."""

    def __init__(self, folder, want):
        super().__init__(daemon=True)
        self.folder, self.want, self.state, self.note, self.failed = folder, want, "running", "", []
        self.t0, self.start_done, self.end, self.look, self.times = time.time(), None, threading.Event(), {}, {}

    def snapshot(self):
        times = {}
        for f in self.want:
            p = self.folder / f"f_{f:04d}.png"
            try:
                times[f] = p.stat().st_mtime
            except OSError:
                pass
        done, self.times = len(times), times
        self.last_new = max(times.values(), default=0)
        fresh = sorted(t for t in times.values() if t > self.t0)
        rate = (fresh[-1] - fresh[-40:][0]) / (len(fresh[-40:]) - 1) if len(fresh) > 4 else None
        left = len(self.want) - done
        return dict(state=self.state, done=done, total=len(self.want), left=left, percent=round(100 * done / max(1, len(self.want)), 1), seconds_per_frame=round(rate, 2) if rate else None,
                    eta_minutes=round(left * rate / 60, 1) if rate else None, finishes=time.strftime("%Y-%m-%d %H:%M", time.localtime(time.time() + left * rate)) if rate else None,
                    note=self.note, failed_frames=self.failed, look_at={k: v for k, v in self.look.items() if v}, job=F.os.environ.get("FILM_JOB_ID"), updated=time.strftime("%Y-%m-%d %H:%M:%S"))

    def write(self):
        F._deps.write(self.folder / "progress.json", self.snapshot())

    def run(self):
        while not self.end.wait(15):
            try:
                self.write()
            except OSError:
                pass


def portion(todo, most, last):
    """How many of the next frames make a portion of PORTION_S. last: {frame: line of frames.jsonl}; the four frames before count, the slowest of them, because the time can climb."""
    got = [last[f]["seconds"] for f in range(todo[0] - 4, todo[0]) if f in last and last[f].get("seconds")]
    if T.on():                                                           # the shared queue: a portion is what fits in our turn
        return T.frames_that_fit(max(got) if got else GUESS_S)
    return min(most, max(8, int(PORTION_S / max(got)))) if got else most


def recent(last, f):
    got = [last[x]["seconds"] for x in range(f - 4, f) if x in last and last[x].get("seconds")]
    return max(got) if got else GUESS_S


def others_turn(since, stop, say=F.say, step=2.0, most=None, alone=False):
    """After a portion of a render that shares the card (orchestrator, 22 Dec 23:04): the others are owed BREAK_S of the card for every portion. What they have had beside it counts; if renders of others
    wait and that was less, this one stays out of the queue for the rest, and whoever has waited longest goes first. Returns the seconds of the break."""
    most = BREAK_S if most is None else most
    had, waiting = F.q.card_time(since)
    if alone:                                                            # it had the card for itself: what ran to its end before the portion began does not count
        had = 0
    owed = most - had
    if not waiting or owed < most / 5:
        return 0
    t0 = time.time()
    say(f"[film] {time.strftime('%H:%M')} break of {F.q.hms(owed)}: {waiting} renders of others wait" + ("" if alone else f", they had {F.q.hms(had)} beside this portion"))
    try:
        F._deps.write(F.q.BREAK, {"until": t0 + owed, "by": F.q.session()})
        while time.time() - t0 < owed and not stop.exists():
            time.sleep(step)
            if time.time() - t0 > 5 * step and not F.q.card_time(time.time())[1] and not F.q.running_others():
                break                                                    # nobody wants it any more
    finally:
        F.q.BREAK.unlink(missing_ok=True)
    return time.time() - t0


class Memory:
    """What the processes of a long render do when another program on this PC takes memory (manager, 22 Dec 23:24). Nothing outside is touched. Of two processes the second one ends as soon as Windows could
    promise less than _blq.GIVE_WAY_MB, and its memory is free within a second; the only one holds on down to _blq.LAST_MB. The picture in work is thrown away, it never had its name in the folder, and is
    rendered again; the finished ones stay. Whoever gave way waits in the queue until there is room for him again. This is not a failure and is not counted as one."""
    PAUSE_S, HOLD_S = 30, 3                                              # at least so long before the next start; so long must it be short for the only one, the memory of the second needs a moment to come back

    def __init__(self):
        self.seen, self.since, self.asked, self.log, self.short, self.turns = {}, {}, {}, [], 0, {}      # turns: how many turns of the shared card each process has worked to their end
        threading.Thread(target=self.sample, daemon=True).start()

    def sample(self):
        while True:                                                      # reading it takes no time; a crash can be over between two questions of tight()
            if F.q._win.free_commit_mb() < F.q.GIVE_WAY_MB:
                self.short = time.time()
            time.sleep(0.1)

    def begin(self, k):
        self.since[k] = None

    def tight(self, k):
        """Asked by the running process k several times a second: None, or why it ends now."""
        now, c, ram = time.time(), F.q._win.free_commit_mb(), F.q._win.free_ram_mb()
        self.seen[k] = now
        if any(j < k and now - t < 3 for j, t in self.seen.items()):     # the first one runs: this is the second
            if c >= F.q.GIVE_WAY_MB and now - self.asked.get(k, 0) > 2:
                self.asked[k] = now
                c = min(c, F.q.left_to_promise())                        # what the two need at their highest counts, not what they happen to have at this moment
            self.since[k] = None
            if c >= F.q.GIVE_WAY_MB and ram >= F.q.GIVE_WAY_MB:
                return None
        else:
            if c >= F.q.LAST_MB and ram >= F.q.LAST_MB:
                self.since[k] = None
                return None
            self.since[k] = self.since.get(k) or now
            if now - self.since[k] < self.HOLD_S:
                return None
        return f"{F.q.GIVES_WAY}: another program has taken so much that Windows could promise only {c / 1024:.1f} GB more, {ram / 1024:.1f} GB of RAM are free"

    def crashed(self):
        """Did Blender end while memory was short, or up to 10 s after it? Then it is not the fault of the frame."""
        return time.time() - self.short < 10


class Clock:
    """Ends a process at the end of our turn right after a picture: the next one starts only if it will be ready in time. Asked several times a second while Blender runs. paths: its pictures; guess: seconds
    for one, until two of this turn are there (beside a second process they take longer than the lines of yesterday say)."""

    def __init__(self, paths, guess):
        self.paths, self.guess, self.turn, self.had, self.t0 = paths, guess, None, None, time.time()

    def __call__(self):
        if not T.on():
            return None
        self.turn = self.turn or T.current()
        if not self.turn:
            return None
        end = self.turn["soft"] + 0.012 * (self.turn["hard"] - self.turn["t0"])          # 10 s of grace
        if time.time() < end - 240 and end - self.turn["t0"] > 240:
            return None
        made = []
        for p in self.paths:
            try:
                t = p.stat().st_mtime
            except OSError:
                continue
            if t > self.t0:
                made.append(t)
        made.sort()
        steps = [y - x for x, y in zip(made[-4:], made[-3:])]
        if time.time() + max(steps, default=self.guess) < end:
            self.had = len(made)                                         # there is time for one more after the one in work
            return None
        if self.had is None:                                             # the picture in work is finished in any case
            self.had = len(made)
        return T.OVER + " (after a finished picture)" if len(made) > self.had else None


def one_process(k, frames, render, whole, mem, stop, note=lambda s: None):
    """One of the processes of a portion. render(frames, careful) as F.render_frames; gives back the same. When memory ran out it waits and goes on with what is missing."""
    stats, left, again = {}, list(frames), False
    while True:
        mem.begin(k)
        got, err = render(left, again)
        stats.update(got)
        turned = bool(err) and err.startswith(T.OVER)                    # nothing is wrong: the rest comes in our next turn
        if not err or stop.exists() or not (turned or err.startswith(F.q.GIVES_WAY) or mem.crashed()):
            return stats, err
        if turned:                                                       # nothing is missing for good: the next portion is as long as a whole turn and begins with the first picture that is not there
            now = T.current()
            mem.turns[k] = mem.turns.get(k, 0) + 1
            while now and not stop.exists() and (T.current() or {}).get("id") == now["id"]:
                time.sleep(0.3)                                          # the other process finishes its picture; loading once more for the last seconds would be worth nothing
            return stats, None
        left, again = [f for f in left if not whole(f)], True
        mem.log.append((time.time(), k, len(left)))
        F.say(f"[film] {time.strftime('%H:%M:%S')} process {k + 1} {err if err.startswith(F.q.GIVES_WAY) else 'ended while the memory was used up (' + err + ')'}. It goes on by itself; {len(left)} frames of its part are still to do")
        if not left:
            return stats, None
        note(f"process {k + 1} waits for memory since {time.strftime('%H:%M')}")
        t0 = time.time()
        while time.time() - t0 < mem.PAUSE_S and not stop.exists():
            time.sleep(0.5)


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--shots", default="all")
    ap.add_argument("--every", type=int, default=1)
    ap.add_argument("--frames", help="481-624 or 481,500 (global numbers)")
    ap.add_argument("--redo", help="delete and render these frames again")
    ap.add_argument("--out", default="final", help="folder under renders/")
    ap.add_argument("--samples", type=int, help="default: core/render.py, preset final")
    ap.add_argument("--chunk", type=int, default=200, help="frames per Blender process")
    ap.add_argument("--lanes", type=int, default=2, choices=(1, 2), help="Blender processes at the same time")
    ap.add_argument("--breaks", action="store_true", help="for a long render beside the others: one process, and after every --chunk frames the others get the card for 5 minutes if they wait and found no room beside it. With --alone: the card for itself during a portion, 5 minutes for the others after each")
    ap.add_argument("--side", action="store_true", help="in our turns on the shared card: two shots at the same time, a Blender for each. The one that comes first in --shots has the right of way; the other one waits when memory or the card gets tight")
    ap.add_argument("--turns", type=int, default=0, help="end after so many of our turns on the shared card (exit code 3 when pictures are still missing)")
    ap.add_argument("--refresh", metavar="SHOTS", help="take the new version of these shots and render all their frames again")
    ap.add_argument("--again", metavar="SHOTS", help="also while the film is rendered: these shots once more in their new version, right after the shot in work. The old pictures go only if the new version is whole. Nothing else is touched")
    ap.add_argument("--movies", action="store_true", help="every finished shot becomes a movie with sound by itself, deliver/shots/ (always with --out final)")
    ap.add_argument("--adopt", metavar="OUT", help="take shots and their finished frames from this folder under renders/, if they would come out the same today")
    ap.add_argument("--held", metavar="SHOTS", help="with --adopt: take these shots in the version that is kept there, even if their sources have changed since. 00 decides which")
    ap.add_argument("--share", action="store_true", help="let other GPU jobs run beside it; without this, --out final has the card for itself")
    ap.add_argument("--alone", action="store_true", help="have the card for itself with any --out, as the final render has (rehearsal, measuring)")
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--stop", action="store_true")
    ap.add_argument("--bg", action="store_true")
    a = ap.parse_args()
    folder = F.ROOT / "renders" / a.out
    pj = folder / "progress.json"
    if a.status:
        F.say(pj.read_text("utf-8") if pj.exists() else "nothing rendered yet")
        return 0
    folder.mkdir(parents=True, exist_ok=True)
    stop = folder / "STOP"
    if a.stop:
        stop.write_text("stop")
        F.say("the renderer stops within some seconds; the frame in work is lost, all finished ones stay")
        return 0
    if a.again:
        (folder / "again").mkdir(exist_ok=True)
        for sid in F.parse_shots(a.again):
            (folder / "again" / sid).write_text(time.strftime("%d %b %H:%M"))
        F.say(f"{a.again} is made again " + ("after the shot in work" if F._win.is_locked(folder / "render.lock") else "as soon as the film is started"))
        return 0
    finished = [sid for sid in (F.parse_shots(a.refresh) if a.refresh else []) if F._freeze.held(sid)]
    if finished:
        F.say(f"FAILED, nothing was touched: {F._freeze.held_sentence(finished[0])}")
        return 2
    if a.side and not T.on():
        F.say("--side is only for our turns on the shared card")
        return 2
    stop.unlink(missing_ok=True)
    lock = F._win.FileLock(folder / "render.lock")
    if not lock.try_acquire():
        F.say(f"another render_film.py is already writing to renders/{a.out}")
        return 1
    F.os.environ["FILM_FINAL"] = "1"
    F._win.keep_awake(True)
    if a.breaks:
        F.os.environ["FILM_BREAKS"] = "1"
        a.lanes = 1                                                      # the second process would take the card in the break
    alone = (a.out == "final" and not a.share or a.alone) and ("film" if a.lanes == 2 or a.side else True)
    name = a.out.replace("\\", "/").split("/")[0]                           # "final"; a rehearsal goes by its own name in the queue, so that --first can tell them apart
    only = set(F.parse_frames(a.frames) or [])
    redo = set(F.parse_frames(a.redo) or [])
    for f in redo:
        (folder / f"f_{f:04d}.png").unlink(missing_ok=True)
    plan = []
    for sid in F.parse_shots(a.shots):
        s = F.shots.shot(sid)
        fs = [f for f in s.frames if (f - 1) % a.every == 0 and (not only or f in only) and (not redo or f in redo)]
        if fs:
            plan.append((sid, fs))
    kept = folder / "shots"
    kept.mkdir(exist_ok=True)
    log = FrameLog(folder)
    for sid in F.parse_shots(a.refresh) if a.refresh else []:            # the new version of a shot
        drop(folder, log, sid)
    if a.adopt:
        held = F.parse_shots(a.held) if a.held else []
        for sid, _ in plan:
            adopt(F.ROOT / "renders" / a.adopt, folder, [sid], log, a.samples, sid in held)
    path = lambda f: folder / f"f_{f:04d}.png"                         # noqa: E731
    want = [f for _, fs in plan for f in fs]
    with ThreadPoolExecutor(6) as pool:                                  # frames of an earlier start: read every byte once
        wrong = {f: why for f, why in zip(want, pool.map(lambda f: fault(path(f)), want)) if why and not png_ok(path(f)) and why != "missing"}
    for f, why in wrong.items():
        F.say(f"[film] f{f} is {why}: it is rendered again")
        path(f).unlink(missing_ok=True)
    left = sum(not path(f).exists() for f in want)
    need = needed_gb(a.out, len(want), left)
    free = F.q.free_disk_gb()
    if left and free < need:
        F.say(f"FAILED: {free:.1f} GB free, {need:.0f} GB are needed to start ({left} frames to do" + (f"; the final render starts only with {FILM_GB} GB free, frames that are there count" if a.out == "final" else "")
              + "). Nothing was rendered. Make room: python tools/disk.py")
        lock.release()
        return 1
    holes = {sid: F.incomplete(F._deps.read(f"{b}.json")) for sid, _ in plan for b in [kept / f"{sid}.blend" if (kept / f"{sid}.blend").exists() else F.shot_blend(sid)]}
    if any(holes.values()):                                                  # said now and not at three in the morning; a shot that is repaired until its turn comes is rendered
        F.say(f"[film] {'!' * 100}\n[film] INCOMPLETE, and not rendered unless they are repaired in time: " + "; ".join(f"{k} without a working {v}" for k, v in holes.items() if v) + f"\n[film] {'!' * 100}")
    prog = Progress(folder, want)
    prog.start()
    pf = folder / "profile.json"
    profile = F._deps.read(pf) or {}
    code, began, mem = 0, None, Memory()
    making, side = threading.RLock(), a.side and len(plan) > 1

    enough = lambda k: bool(a.turns) and mem.turns.get(k, 0) >= a.turns             # noqa: E731

    def shoot(first, sid, fs):
        """One shot from its first missing picture to its last. first: the number of its process; the higher one gives way when memory gets short."""
        nonlocal code, began
        lanes_n = 1 if side else a.lanes
        parts = log.parts / sid if side else log.parts                   # two shots at the same time: each collects only its own lines, the other Blender still writes
        parts.mkdir(exist_ok=True)
        todo = [f for f in fs if not png_ok(folder / f"f_{f:04d}.png")]
        if not todo:
            return
        blend = kept / f"{sid}.blend"
        if blend.exists():
            ch = F._deps.changed(F._deps.read(f"{blend}.json") or {})
            F.say(f"[film] {sid}: the version that was taken at the first start" + (f"; it has changed since then ({', '.join(ch[:3])}{' ...' if len(ch) > 3 else ''}), --refresh {sid} would take the new one" if ch else ""))
            known = (F._deps.read(folder / "settings.json") or {}).get(sid)
            if not any(path(f).exists() for f in F.shots.shot(sid).frames):                # the file is kept, no picture yet: all of them come with the settings of now
                with making:
                    remember_settings(folder, sid, a.samples)
            elif known != settings(a.samples):
                F.say(f"[film] {'!' * 60}\n[film] {sid}: core/render.py or the samples are not what its finished frames were made with. Two looks in one shot: --refresh {sid}, or put render.py back")
        else:
            with making:
                ok, now, rep = (False, None, {"reason": f"{F._freeze.held_sentence(sid)}. Its pictures are taken over with --adopt b3 --held SH010,SH020"}) if F._freeze.held(sid) else F.assemble(sid)
            why = refused(ok, rep)
            if not why and any(path(f).exists() for f in F.shots.shot(sid).frames):
                why = f"it has frames, but the shot file they were made from is gone; --refresh {sid} renders all of it again"
            if why:
                prog.failed.append(f"{sid}: {why}")
                F.say(f"FAILED: {sid}: {why}; going on with the next shot")
                code = 1
                return
            log.forget(F.shots.shot(sid).frames)
            with making:
                remember_settings(folder, sid, a.samples)
            for x, y in ((now, blend), (F.Path(f"{now}.json"), F.Path(f"{blend}.json"))):
                try:
                    F.os.link(x, y)                                  # a second name for the same file: it stays when the shot is assembled again
                except OSError:
                    shutil.copy2(x, y)
        hold = F._deps.SHOTS / f"{sid}.final{F.os.getpid()}.blend"
        F.os.link(blend, hold)
        tries, sec = {}, {}
        try:
            while todo and not stop.exists() and not enough(first):
                fit = portion(todo, a.chunk, log.last)
                part = todo[:(max(60, 2 * fit) if lanes_n == 1 else 2 * int(1.5 * fit + 1)) if T.on() else fit if a.breaks else a.chunk * lanes_n]          # in our turns more than should fit: the clock ends it (Clock), not the count
                half = (len(part) + 1) // 2 if lanes_n == 2 and len(part) >= 8 else len(part)
                lanes = [x for x in (part[:half], part[half:]) if x]
                if a.breaks and began and not T.on():
                    prog.note = f"break before {sid} f{part[0]}"
                    others_turn(began, stop, alone=bool(alone))
                    if stop.exists():
                        break
                began = time.time()
                prog.note = f"{sid} f{part[0]}"
                F.say(f"[film] {time.strftime('%H:%M')} {sid}: f{part[0]}-{part[-1]} ({len(part)} frames)")
                alive, low = [time.time()], [None]

                def stalled(waiting=False):
                    if stop.exists():
                        return "stopped by --stop"
                    if F.q.free_disk_gb() >= STOP_GB:
                        low[0] = None
                    elif low[0] is None and LOW_S:
                        low[0] = time.time()
                    elif time.time() - (low[0] or 0) >= LOW_S:
                        stop.write_text("disk")
                        return f"less than {STOP_GB} GB free on the drive"
                    if waiting:                                      # time in the queue is not a standstill
                        alive[0] = time.time()
                        return None
                    quiet = time.time() - max([alive[0], *(prog.times.get(f, 0) for f in part)])                       # its own pictures: another shot may go on while this one stands still
                    return f"no new frame for {quiet / 60:.0f} minutes" if quiet > 900 else None

                def work(k):
                    def render(x, careful):
                        clock = Clock([path(f) for f in x], recent(log.last, x[0]))
                        return F.render_frames(hold, x, folder / "f_{f:04d}.png", "final", samples=a.samples, group=12, label=f"{name}-{sid}", timeout=600, tries=1, watch=stalled,
                                                                               quality="table", whole=True, alone=alone, shutter=log.shutter(x), log=parts, hurry=lambda: mem.tight(first + k) or clock(), careful=careful,
                                               max_wait_min=100000, expect_s=T.on() and T.LOAD_S + min(len(x), fit) * recent(log.last, x[0]), threads=4 if side or lanes_n == 2 else None)
                    return one_process(first + k, lanes[k], render, lambda f: png_ok(path(f)), mem, stop, lambda s: setattr(prog, "note", f"{sid} f{part[0]}, {s}"))
                with ThreadPoolExecutor(2) as pool:
                    res = list(pool.map(work, range(len(lanes))))
                log.gather(parts)
                stats = {k: v for x, _ in res for k, v in x.items()}
                stats = {f: log.last[f]["seconds"] for f in part if f not in stats and log.last.get(f, {}).get("seconds") and path(f).exists()} | stats          # the last ones before the end of a turn
                sec.update({k: v / len(lanes) for k, v in stats.items()})
                for lane, (_, err) in zip(lanes, res):
                    if not err or stop.exists():
                        continue
                    bad = next((f for f in lane if not png_ok(path(f))), None)
                    if bad is not None:
                        tries[bad] = tries.get(bad, 0) + 1
                        F.say(f"[film] {sid}: {err}; Blender is started again at f{bad} (try {tries[bad]})")
                        if tries[bad] >= 3:
                            prog.failed.append(bad)
                            fs = [f for f in fs if f != bad]
                            code = 1
                    time.sleep(5)
                for f in stats:                                      # rendered without an error, and still not whole on the disk?
                    if not png_ok(path(f)):
                        F.say(f"[film] {sid}: f{f} is {fault(path(f))}: it is rendered again")
                        tries[f] = tries.get(f, 0) + 1
                        path(f).unlink(missing_ok=True)
                        if tries[f] >= 3:
                            prog.failed.append(f)
                            fs = [x for x in fs if x != f]
                            code = 1
                todo = [f for f in fs if not png_ok(folder / f"f_{f:04d}.png")]
        finally:
            hold.unlink(missing_ok=True)
        if sec:
            v = sorted(sec.values())
            with making:
                profile[sid] = dict(seconds=round(sum(v) / len(v), 2), slowest=v[-1], frames=len(v), samples=a.samples)
                F._deps.write(pf, profile)
            F.say(f"[film] {sid}: {sum(v) / len(v):.1f} s per frame, slowest {v[-1]:.1f} s")
        if stop.exists():
            return
        if sec and a.every == 1 and not todo:                        # what a good file can still get wrong: a flash, the same picture twice, an empty one. Said now and not after 11 hours
            import encode
            look = encode.check(folder, fs[0], fs[-1])
            prog.look[sid] = look
            F.say(f"[film] {sid}: all {len(fs)} frames are there" + (f". LOOK AT THEM: {'; '.join(look[:6])}" if look else ", none blank, no flash, no frame twice"))

    def as_movie(sid):
        if (a.movies or a.out == "final") and a.every == 1 and not stop.exists() and all(png_ok(path(f)) for f in F.shots.shot(sid).frames):
            prog.note = f"{sid} as a movie"
            why = movie(folder, sid, stop, beside=side)
            if why:
                prog.look[sid] = (prog.look.get(sid) or []) + [why]

    try:
        over, busy = set(), set()

        def next_shot():
            """The first one of the order that this run has not had yet. One that is asked for again is had again: it comes right after a shot in work."""
            nonlocal code
            with making:
                for sid in asked_again(folder, log, plan, busy=busy):
                    over.discard(sid)
                    prog.look.pop(sid, None)
                    prog.failed[:] = [x for x in prog.failed if not (str(x).startswith(f"{sid}:") or x in F.shots.shot(sid).frames)]
                    code = 1 if prog.failed else 0
                got = next((x for x in plan if x[0] not in over), None)
                if got:
                    over.add(got[0])
                    busy.add(got[0])
                return got

        def hand(k):
            """Takes one shot after the other. Two of them side by side: the first one keeps going whatever happens to the second."""
            while not stop.exists() and not enough(k):
                got = next_shot()
                if not got:
                    return
                try:
                    shoot(k, *got)
                    as_movie(got[0])
                finally:
                    busy.discard(got[0])
        if side:
            with ThreadPoolExecutor(2) as pool:
                list(pool.map(hand, range(2)))
        else:
            hand(0)
        prog.state = "stopped" if stop.exists() else "failed" if code else "done"
        if prog.state == "done" and a.turns and not all(path(f).exists() for f in want):
            prog.state, code = "stopped", 3
            F.say(f"[film] {a.turns} turn(s) done as asked; the same command without --turns goes on")
        if stop.exists() and stop.read_text() == "disk":
            prog.note, code = f"stopped: less than {STOP_GB} GB free on the drive. Make room, then start the same command again", 1
            F.say(f"FAILED: {prog.note}")
        if a.every > 1 and not stop.exists():
            import subprocess
            subprocess.run([sys.executable, str(F.ROOT / "tools" / "sheet.py"), str(folder), "--every", "1", "--out", a.out])
    except BaseException as e:
        prog.state, prog.note = "failed", f"{type(e).__name__}: {e}"
        raise
    finally:
        prog.end.set()
        prog.write()
        F._win.keep_awake(False)
        lock.release()
    F.say(json.dumps(prog.snapshot()))
    return code


if __name__ == "__main__":
    sys.exit(main())
