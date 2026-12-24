"""The render queue. Every Blender process of the film is started by run_blender() in this file.

How it works
  * A job is a ticket file in build/queue/. Its owner holds an OS lock on it for as long as it lives, so a crashed or
    killed job disappears from the queue by itself: Windows frees the lock, the next poll deletes the ticket.
  * Turns are shared between AGENTS, not between jobs (_next below): the agent with the fewest running jobs in the pool goes first, then the one who
    used that pool least in the last 15 minutes. Among the jobs of one agent, those somebody sits and waits for go before --bg jobs, then first come first served. Ten queued jobs of one agent cannot block the job of another.
    An agent that has nothing running and has waited longer than STARVED_S goes before everybody else: one slot, not all of them. An agent is recognised by its Claude session (or FILM_AGENT=07).
  * A job starts only while free RAM is above FLOOR_MB. A job held back by RAM also holds back every later job,
    otherwise small build jobs would starve a waiting render for ever.
  * A ticket marked `alone` reserves the graphics card (measurements and the final render): no new GPU job starts, the running ones finish, then it runs with
    nobody else on the card and half of the build slots. Two tickets with the same text in `alone` share the card (the two processes of the final render: while
    one loads the next frame, the other one samples). It is a ticket like any other, so the reservation ends by itself with the job, also after a crash.
  * This process puts itself in a kill-on-close job object before it starts Blender. When it dies, for whatever
    reason, Windows kills its Blender too. It also watches the shell that called it, and stops when that shell is gone.
"""
import contextlib
import json
import os

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")      # see _film.py
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

try:
    from . import _turns, _win
except ImportError:
    import _turns
    import _win

ROOT = Path(__file__).resolve().parent.parent
BLENDER = r"{{BLENDER}}"
QDIR = Path(os.environ.get("FILM_QUEUE_DIR") or ROOT / "build" / "queue")     # queue_test.py uses a private one
LOGS = ROOT / "build" / "logs"
BOOT = ROOT / "tools" / "_bl_boot.py"

POOLS = {"build": 6, "gpu": 4}     # contract section 12. Four until the final render (trial of 22 Dec, board/requests/00-from-01-fourth-gpu-slot.md); the final render runs alone
THIRD_FLOOR_MB = 12 * 1024     # the third and fourth GPU job start only above this much free RAM; below it the queue goes back to two by itself
COMMIT_KEEP_MB = 12 * 1024     # what Windows must still be able to promise after a job has taken its share. At about 3 GB it makes the page file larger, by up to 16 GB at once: 22 Dec 16:59, the drive fell from 19.4 to 3.4 GB for two seconds
COMMIT_KEEP_LOW_MB = 6 * 1024  # enough instead, says the manager (22 Dec, 23:01), as long as a page file that grows by 16 GB would do no harm: more than KEEP_LOW_DISK_GB free on the drive AND the page
KEEP_LOW_DISK_GB, COMMIT_START_GB = 100, 97      # file still at its starting size (RAM and page file together 95.6 GB; above 97 it has grown). keep_mb() reads both at every decision; nobody switches this by hand
COMMIT_EXPECT_MB = {"build": 3000, "gpu": 17000}   # that share for a label never seen before; else the highest of its last runs
COMMIT_SHOT_MB = {"build": 11000, "gpu": 17000}    # the same for a job that opens a whole shot (highest seen on 22 Dec: 11.1 and 17.0 GB)
COMMIT_MORE = 1.10             # the shots still grow: the highest known value and a tenth
LIGHTER = (1797987720, 1700)     # renders that ended before 22 Dec 19:02 still made the viewport copies (render.no_viewport_copies): what they took is too high by this many MB
COMMIT_SETTLE_S = 150          # so long a running job counts with what is expected of it, afterwards with its highest real value so far and COMMIT_ROOM_MB
COMMIT_ROOM_MB = 1024
HEAVY_MB = 15500               # a render that is expected to take more (SH010 and SH120, 22 Dec): one at a time while lighter ones wait, or two of them take all there is (orchestrator, 20:49)
GIVE_WAY_MB = 3 * 1024         # a long render with two processes: when another program takes so much that Windows could promise less than this, the second one ends and gives its memory back (at about 3 GB the page file grows)
LAST_MB = 2 * 1024             # the last one holds on down to here
SHARED_RULE = 9                # tickets of this version know the shared queue of this PC (_turns.py); older ones that wait for the card are not counted while it is on
SHARED_BUILDS, SHARED_THREADS = 4, 2     # all builds together at most 8 threads (rule of that queue)
WIDE_THREADS, WIDE_S = 8, 10 * 60       # a picture rendered on the processor (bl.py --threads 8; orchestrator, 23 Dec 00:33): alone among the builds; so long those that came later wait for it
SHARED_WAIT_MIN = 14 * 60      # so long a render waits for its turn before it gives up: a night
GIVES_WAY = "gives its memory back"
HEAVY_WAIT_S = 15 * 60         # but nobody longer than this: the final of SH010 is one of them and runs for hours. Its own second half waits on
ROOM_MB, ROOM_JOB_MB = 6 * 1024, 6000      # this much stays free for builds of up to this size, whatever renders and larger builds want: assemblies take 3 to 5.7 GB
ROOM_SLOTS = 2                 # and so many of the build places
CARD_FIRST = 2                 # while fewer renders than this run, no build above TINY_MB takes the memory with which the next render could start; now and then one goes in between: _between()
RENDERERS = ("still", "playblast", "animatic", "render_film")      # tools whose assemblies a render waits for
JOB_LIMIT_MB = 12 * 1024       # contract section 11: RAM of one Blender process
JOB_WARN_MB = 11.5 * 1024      # said from here on: motion blur at full size takes the last half
RESERVE_LIMIT_MB = 17 * 1024   # the same: what Windows has to promise to it
CARD_PATHS = "0.5"             # so many paths at once on the card, as a part of what Cycles would take: 0.9 GB less, same picture, same time (review/bench/memory_fixed.txt)
DISKLOG = ROOT / "build" / "disk_log.csv"    # time, free GB on the drive, size of ROOT in GB (only every 15 minutes)
FLOOR_MB = 8 * 1024            # contract section 12: hold jobs back while free RAM is under 8 GB
EXPECT_MB = {"build": 1500, "gpu": 4000}   # reserved for a job that has just started and not filled up yet
SETTLE_S = 25
STALE_BEAT_S = 90              # a waiting ticket whose owner has not polled for this long loses its place
DEFAULT_TIMEOUT_MIN = {"build": 20, "gpu": 10}
GPU_ADVICE_S = 180

ASSETS_FIRST_S = 4 * 60        # so long an assembly lets the waiting builds of its assets go first
TINY_MB = 1000                 # a build that takes less may use any free place, whatever waits before it for memory
HEAD_S = 3 * 60                # so long short jobs may pass a job at the head of the line that does not fit; then its place is kept free (orchestrator, 22 Dec 19:27)
MUTEX_S = float(os.environ.get("FILM_MUTEX_S", 60))      # how long one request for the lock of the queue lasts
SHORT_S = 90                   # short: its last runs took no longer
HEADS = QDIR / "heads.json"    # {seq: since when it stands at the head of its line and does not fit}
STARVED_S = 8 * 60             # nobody waits longer than this because others were lighter users
USAGE_S = 15 * 60              # how far back the use of a pool counts
DISK_STOP_GB, DISK_WARN_GB = 5, 10   # contract section 11: C: is the only drive of this PC
DISK_START_GB = 12             # no job starts below this; it waits. 22 Dec 17:39 and 17:40: 1.7 and 1.8 GB for some seconds, the page file had grown by 16
DISK_FAIL_S = 180              # under DISK_STOP_GB for so long is not the page file: the job gives up and says so
VRAM_SECOND_MB = 9 * 1024          # a second render starts only with this much free memory on the card
USAGE = QDIR / "usage.json"    # [[end, pool, agent, seconds], ...] of the last 15 minutes
AGENTS = QDIR / "agents.json"  # {session id: agent number}, learned from build.py and validate.py --mine, or told with bl.py --iam 07
FIRST = QDIR / "first.txt"     # labels that go before all others while the orchestrator wants it (bl.py --first SH010)

TURN = QDIR / "turn"           # what started last, "gpu" or "build" (above TINY_MB): when there is not enough memory for both they take turns
BREAK = QDIR / "break.json"    # {"until": time}: a long render that shares the card has stopped for a moment; those who have waited longest go first (render_film.py)
NEXT_MB = 20 * 1024            # what the next portion of such a render is taken to need while it is not in the queue itself (SH010: 19.8 GB)
BREAK_LONG_S = 5 * 60          # a render of which it is known that it takes longer does not start in such a break: the long one would wait for its end (orchestrator, 22 Dec, 23:52)
LOW = QDIR / "low.json"        # the lowest free space since the last line of the disk log
HISTORY = QDIR / "history.jsonl"   # one line per finished job, for bl.py --history

RC_FAIL, RC_STILL_RUNNING, RC_TIMEOUT, RC_QUEUE, RC_CANCEL, RC_CALLER, RC_TURN = 1, 75, 124, 125, 130, 131, 132     # RC_TURN: our turn on the shared card ended while it ran


def say(*a):
    """print that survives a closed console (the caller's shell may be gone)."""
    try:
        print(*a, flush=True)
    except (OSError, ValueError):
        pass
    except UnicodeEncodeError:
        try:
            print(*[str(x).encode("ascii", "replace").decode() for x in a], flush=True)
        except OSError:
            pass


def rel(p):
    try:
        return str(Path(p).resolve().relative_to(ROOT)).replace("\\", "/")
    except ValueError:
        return str(p)


def hms(s):
    s = int(s)
    return f"{s}s" if s < 100 else f"{s // 60}m{s % 60:02d}s"


# ------------------------------------------------------------------------------------------------ tickets
def _mutex(timeout=None):
    """The lock of the queue. TimeoutError when it stays busy: 22 Dec 20:22, 92 waiting jobs asked for it every second and kept it busy all the time; one that got nothing for 60 s died with 30 minutes
    of waiting behind it. So no job may end because of this lock: whoever waits asks again, whoever renders goes on, and those far back in the line ask less often."""
    QDIR.mkdir(parents=True, exist_ok=True)
    return _win.FileLock(QDIR / "mutex.lock").acquire(MUTEX_S if timeout is None else timeout, "the queue mutex build/queue/mutex.lock", fair=True)


def _mutex_or_wait(what):
    """The same for something that must happen: asks until it gets it, and says so every time it did not."""
    for i in range(20):
        try:
            return _mutex()
        except TimeoutError:
            say(f"[bl] {what}: the queue is busy, asking again")
    return _mutex()


def _json(path, empty):
    try:
        return json.loads(path.read_text("utf-8"))
    except (OSError, ValueError):
        return empty


def session():
    """Who is asking: one id for each agent, whatever shell or background worker it comes from."""
    e = os.environ
    if e.get("FILM_AGENT"):
        return f"agent-{int(e['FILM_AGENT']):02d}"
    return (e.get("CLAUDE_CODE_SESSION_ID") or e.get("T3CODE_THREAD_ID") or "unknown")[-36:]


def i_am(nn, sure=True):
    """Remember the number of this agent, for bl.py --status and disk.py. Sharing works without it."""
    s = session()
    if s.startswith("agent-"):
        return
    with _mutex():
        d = _json(AGENTS, {})
        if d.get(s) != int(nn) and (sure or s not in d):
            d[s] = int(nn)
            AGENTS.write_text(json.dumps(d), "utf-8")


def who(agent, names=None):
    """'07', or the start of the session id while the number is not known."""
    if not agent:
        return "?"
    if agent.startswith("agent-"):
        return agent[6:]
    n = (names if names is not None else _json(AGENTS, {})).get(agent)
    return f"{n:02d}" if n else agent[:4]


def _shot_in(text):
    m = re.search(r"SH\d{3}[A-Z]?(?![0-9])", text or "", re.I)
    return m and m[0].upper()


_ASSETS = {}


def _assets_of(sid):
    """Asset ids of a shot, from core/shots.py; read once per process."""
    if sid not in _ASSETS:
        try:
            if str(ROOT) not in sys.path:
                sys.path.append(str(ROOT))
            from core import shots
            _ASSETS[sid] = set(shots.shot(sid).asset_ids)
        except Exception:                                          # half-written table, unknown shot: no priority, and never a reason to fail
            return set()
    return _ASSETS[sid]


def _top_shots(first):
    """The shots put first with bl.py --first; an entry like playblast-SH110 is about one job, not about its shot."""
    return {s for s in (_shot_in(x) for x in first if not x.startswith(("playblast", "before"))) if s}


def _ranks(left, live, first, now):
    """Order of the build jobs (orchestrator, 22 Dec 18:45): the shots of bl.py --first, before their assembly the asset builds that already wait for them; assemblies a waiting render needs; asset
    builds; the rest. Whatever has waited 8 minutes moves up to the second group. {seq: rank}"""
    top = _top_shots(first)
    wanted = {_shot_in(t["label"]) for t in left if t["pool"] == "gpu"} - {None}
    out = {}
    for t in left:
        if t["pool"] != "build":
            continue
        name = t["label"]
        if name.startswith("build-"):
            a = name[6:].rsplit("-", 1)[0]
            r = 0 if any(a in _assets_of(s) for s in top) else 3
        elif name.startswith("assemble-"):
            s = _shot_in(name)
            if name.endswith("-part"):                              # a version with only some of the modules, for whoever tries something: after the shot itself, and no render waits for it
                r = 2 if s in top else 4
            else:
                r = 1 if s in top else 2 if t.get("for_render") or s in wanted else 4
            if r <= 2 and now - t["t_enq"] < ASSETS_FIRST_S and any(x["pool"] == "build" and x["label"].startswith("build-") and x["label"][6:].rsplit("-", 1)[0] in _assets_of(s) for x in live):
                r += 0.5                                            # its assets are being built: assembled now, it would be out of date in a minute
        else:
            r = 0 if any(x in name.lower() and not re.fullmatch(r"sh\d{3}[a-z]?", x) for x in first) else 4      # a script that was put first by its own name, not by its shot
        out[t["seq"]] = min(r, 2) if now - t["t_enq"] >= STARVED_S else r
    return out


def _place(label, first):
    """Which entry of bl.py --first a job belongs to: 0 for the first one. Behind the last one: not put first at all."""
    return next((i for i, x in enumerate(first) if x in label.lower()), len(first))


def _next(live, now):
    """The waiting tickets in the order in which they get their turn. Call with the mutex held."""
    left = [t for t in live if t["state"] == "waiting" and now - t["beat"] <= STALE_BEAT_S]
    if any("agent" not in t for t in left):                          # a job started by the version before this one: plain first come first served
        return sorted(left, key=lambda t: t["seq"])
    count, use = {}, {}
    for t in live:
        if t["state"] == "running":
            k = (t["pool"], t.get("agent"))
            count[k] = count.get(k, 0) + 1
            use[k] = use.get(k, 0) + now - t["t_start"]
    for end, pool, agent, secs in _json(USAGE, []):
        if now - end < USAGE_S:
            use[(pool, agent)] = use.get((pool, agent), 0) + secs
    first = _first()
    rest = _json(BREAK, {}).get("until", 0) > now
    fair = all(t.get("rule", 1) >= 2 for t in left)                  # every waiting process works this out for itself, so all must use the same rule
    ranks = _ranks(left, live, first, now) if all(t.get("rule", 1) >= 5 for t in left if t["pool"] == "build") else {}

    def key(t):
        k = (t["pool"], t["agent"])
        if rest and t["pool"] == "gpu":                              # the short ones first and one of every agent before the second of anybody, so that as many as possible get their pictures (orchestrator, 23:55)
            s = t.get("expect_s") or 60                              # never seen: like a still. Whoever has waited an hour goes before them, known to need more than 3 minutes: last
            return (s > GPU_ADVICE_S, now - t["t_enq"] < 3600, count.get(k, 0), int(s / 30), t["t_enq"], t["seq"])
        if fair:                                                     # long waiting counts only for an agent without a running job: 20 old jobs of one agent took all slots
            late, mine = now - t["t_enq"] >= STARVED_S, count.get(k, 0)
            if t["seq"] in ranks:
                return (ranks[t["seq"]] + _place(t["label"], first) / 1000, not (late and mine == 0), mine, int(use.get(k, 0) / 5), not late, bool(t.get("job")), t["seq"])
            return (_place(t["label"], first), not (late and mine == 0), mine, int(use.get(k, 0) / 5), not late, bool(t.get("job")), t["seq"])
        return (_place(t["label"], first), now - t["t_enq"] < STARVED_S, count.get(k, 0), int(use.get(k, 0) / 5), bool(t.get("job")), t["seq"])
    out = []
    while left:                                                      # one at a time, because every turn given changes the count
        t = min(left, key=key)
        left.remove(t)
        out.append(t)
        k = (t["pool"], t["agent"])
        count[k] = count.get(k, 0) + 1
    return out


def _first():
    try:
        return [x.strip().lower() for x in FIRST.read_text("utf-8").split(",") if x.strip()]
    except OSError:
        return []


def files_in_use():
    """Shot files that running and waiting jobs need, and the shots that are being assembled. For _clean.room()."""
    with _mutex():
        live = _live_tickets()
    return {os.path.normcase(t["blend"]) for t in live if t.get("blend")}, {t["label"][9:] for t in live if t["label"].startswith("assemble-")}


def others_waiting(pool="gpu"):
    """Is somebody else waiting for this pool? Long renders ask this and let others in between."""
    me = session()
    try:
        held = _mutex()
    except TimeoutError:                                             # a render asks this between two frames: then it goes on and asks again after the next one
        return False
    with held:
        return any(t["pool"] == pool and t["state"] == "waiting" and t.get("agent") != me for t in _live_tickets())


def card_time(since):
    """For a long render that shares the card: (seconds the renders of other agents have run since then, how many of them wait now). One that waits for the other half of its own work is not counted."""
    me, now = session(), time.time()
    with _mutex_or_wait("counting the time of the others"):
        live = [t for t in _live_tickets() if t["pool"] == "gpu" and t.get("agent") != me]
    had = sum(now - max(since, t["t_start"]) for t in live if t["state"] == "running")
    try:
        for x in HISTORY.read_text("utf-8").splitlines()[-400:]:
            try:
                d = json.loads(x)
                if d["pool"] == "gpu" and d["agent"] != me and d["end"] > since:
                    had += d["end"] - max(since, d["end"] - d["ran"])
            except (ValueError, KeyError):
                continue
    except OSError:
        pass
    return had, sum(t["state"] == "waiting" and now - t["beat"] <= STALE_BEAT_S and (t.get("expect_s") or 0) <= BREAK_LONG_S for t in live)


def running_others():
    me = session()
    with _mutex_or_wait("looking who runs"):
        return sum(t["pool"] == "gpu" and t["state"] == "running" and t.get("agent") != me for t in _live_tickets())


def _live_tickets():
    """All live tickets in arrival order. Call with the mutex held. Removes tickets whose owner has died."""
    out = []
    for p in sorted(QDIR.glob("t*.json")):
        if not _win.is_locked(p):
            for q in (p, p.with_suffix(".cancel")):
                try:
                    q.unlink()
                except OSError:
                    pass
            continue
        try:
            d = json.loads(p.read_text("utf-8"))
        except (OSError, ValueError):
            continue
        d["_path"] = p
        out.append(d)
    return out


def _stem(blend):
    """SH010 for build/shots/SH010.hold123.blend; None for no file."""
    return re.sub(r"\.(hold|final)\d+$", "", Path(blend).stem) if blend else None


def _same(label):
    """What a job is called in the history, without the number of the part and without the tag of a picture: still-SH010-after and still-SH010 take the same.
    Rehearsals, measurements and test movies made by render_film.py are the final render under another name."""
    label = re.sub(r"^(rehearsal|cost|shimmer|b3)\w*-(SH\d{3}[A-Z]?)", r"final-\2", label.split("_INCOMPLETE")[0])
    return re.sub(r"^(still|playblast)-(SH\d{3}[A-Z]?)-.*", r"\1-\2", re.sub(r"-part\d*$", "", label))


def expect_run(pool, label):
    """Seconds the last runs of this job took at most, None when it never ran."""
    got = []
    try:
        with open(HISTORY, "rb") as f:
            f.seek(max(0, os.path.getsize(HISTORY) - 600_000))
            for line in reversed(f.read().splitlines()):
                try:
                    d = json.loads(line)
                    if d["pool"] == pool and d.get("rc") == 0 and d.get("commit_mb") and _same(d["label"]) == _same(label):
                        got.append(d["ran"])
                except (ValueError, KeyError):
                    continue
                if len(got) == 5:
                    break
    except OSError:
        pass
    return max(got, default=None)


def expect_commit(pool, label, blend=None, kind=None):
    """MB Windows will have to promise to a job. From its own last five runs, else from the last jobs with the same shot, or of the same agent when it opens none: the highest one, or a tenth more than
    the middle one if that is more; of one or two it knows, the highest and a quarter. Nothing known: what a job of this sort takes at most.
    Tried on the 271 renders since 18:52: 2.9 GB too much on average (before: 3.8), 6 of them more than 1 GB too little, at worst 2.4 (before: 4.9)."""
    if os.environ.get("FILM_QUEUE_DIR"):
        return 100                                   # queue_test.py: jobs that only sleep

    base = _same

    def shot(x):
        m = re.search(r"SH\d{3}[A-Z]?", x)
        return m and m[0]
    same, near, own, me, mine = [], [], [], session(), _stem(blend) or pool == "gpu" and shot(label)      # a script of its own names the shot in its label only
    try:
        with open(HISTORY, "rb") as f:
            f.seek(max(0, os.path.getsize(HISTORY) - 600_000))
            for line in reversed(f.read().splitlines()):
                if b'"commit_mb"' not in line:
                    continue
                try:
                    d = json.loads(line)
                except ValueError:
                    continue
                if d.get("commit_mb") and d["pool"] == pool and (d.get("kind") or ("solid" if "animatic" in d["label"] else None)) == kind:      # the solid look takes a third
                    if pool == "gpu" and kind is None and d.get("end", 1e12) < LIGHTER[0] and label.startswith(("still", "playblast", "final")) and d["commit_mb"] > 6000:
                        d["commit_mb"] -= LIGHTER[1]
                    if base(d["label"]) == base(label):
                        same.append(d["commit_mb"])
                    elif mine and (d.get("blend") == mine or shot(d["label"]) == shot(mine) and shot(mine)):
                        near.append(d["commit_mb"])
                    elif not mine and d.get("agent") == me and not d.get("blend") and not shot(d["label"]):
                        own.append(d["commit_mb"])
    except OSError:
        pass
    known = sorted(same[:5] if len(same) >= 2 else (same + near)[:10] if mine else same or own[:10] * (len(own) >= 3))      # a job seen once or never can take as much as any other that opened this shot
    if not known:
        return (COMMIT_SHOT_MB if mine else COMMIT_EXPECT_MB)[pool]
    if len(same) < 2 and len(known) < 3:
        return round(known[-1] * 1.25)
    return round(max(known[len(known) // 2] * COMMIT_MORE, known[-1]))


def counts(t, now):
    """MB a running job still has a claim on, beyond what it has taken."""
    has = t.get("commit_mb", t.get("mem_mb", 0))
    want = t.get("expect_commit_mb", COMMIT_EXPECT_MB[t["pool"]]) if now - t["t_start"] < COMMIT_SETTLE_S else max(has, t.get("commit_peak_mb", 0)) + COMMIT_ROOM_MB
    return max(0, want - has)


def keep_mb():
    """What must stay unpromised right now: COMMIT_KEEP_LOW_MB only while the drive has room and the page file has not grown, COMMIT_KEEP_MB otherwise and whenever one of the two cannot be read."""
    try:
        total = _win.commit_limit_mb()
        if free_disk_gb() > KEEP_LOW_DISK_GB and total and 0 < total <= COMMIT_START_GB * 1024:
            return COMMIT_KEEP_LOW_MB
    except Exception:
        pass
    return COMMIT_KEEP_MB


def left_to_promise():
    """MB Windows could still promise if every running job took again what it had at its highest; for a job that has just started, what is expected of it."""
    now = time.time()
    try:
        with _mutex(3):
            run = [t for t in _live_tickets() if t["state"] == "running"]
    except TimeoutError:
        return _win.free_commit_mb()
    owed = 0
    for t in run:                                                    # read afresh: the figures in the ticket are up to two seconds old, and a render that loads takes 1 GB in a second
        has, top = t.get("child") and _win.commit_of(t["child"]) or (t.get("commit_mb", 0), t.get("commit_peak_mb", 0))
        if t.get("child") and not has:                               # it has ended, only its ticket is still there
            continue
        owed += max(0, (t.get("expect_commit_mb", 0) if now - t["t_start"] < COMMIT_SETTLE_S else top) - has)
    return _win.free_commit_mb() - owed


def _between(live, order, running, first, now, n, c, owed, barred, floor):
    """While fewer than CARD_FIRST renders run: (the first waiting render that would have memory if no build ran, or None; the build that may start before it, or None).
    22 Dec 22:53: 0 renders ran and 17 waited, because every one of 40 waiting builds had waited its 8 minutes, passed the rule "the card comes first" and took the memory. So memory a render can use
    now is the render's; if both do not fit, a build that is due (a waiting render or a shot put first needs it, or somebody in its line has waited 8 minutes) goes in between, one at a time and in turn."""
    if n >= CARD_FIRST or n and (_win.free_vram_mb() or 1e9) < VRAM_SECOND_MB:            # a render that finds no room on the card needs no memory either
        return None, None
    # rule below 7: a job that was already waiting when this came; it wants 12 GB to stay and does not start in memory that others leave for it (22 Dec, 23:14: 29 builds gave way to such a one)
    big = lambda t: t["pool"] == "build" and t.get("expect_commit_mb", 1e9) > TINY_MB                                                          # noqa: E731
    builds = [t for t in running if big(t)]
    back = sum(t.get("commit_mb", 0) + counts(t, now) for t in builds)
    r = next((t for t in order if t["pool"] == "gpu" and t.get("rule", 0) >= 7 and not barred(t) and c - owed + back - t.get("expect_commit_mb", 1e9) >= floor), None)
    if not r:
        return None, None
    b = next((t for t in order if big(t) and t.get("rule", 0) >= 7 and c - owed - t["expect_commit_mb"] >= floor), None)      # a job of the version before does not know that it may
    if not b or builds:
        return r, None
    shot = b["label"].startswith("assemble-") and not b["label"].endswith("-part") and _shot_in(b["label"])
    due = _place(b["label"], first) < len(first) or shot and any(t["pool"] == "gpu" and _shot_in(t["label"]) == shot for t in order) or any(now - t["t_enq"] >= STARVED_S for t in order if big(t))
    try:
        turn = TURN.read_text()
    except OSError:
        turn = ""
    return r, b if due and turn != "build" else None


def note_low():
    """Remember the lowest free space of the drive and of what Windows can still promise since the last line of the disk log: they fall for seconds only. With the mutex held."""
    d, now, new = _json(LOW, {}), f"{datetime.now():%H:%M:%S}", {}
    for k, v in (("disk", free_disk_gb()), ("promise", _win.free_commit_mb() / 1024)):
        if v < d.get(k, [1e9])[0]:
            new[k] = [round(v, 2), now]
    if new:
        try:
            LOW.write_text(json.dumps(d | new), "utf-8")
        except OSError:
            pass


class Ticket:
    def __init__(self, pool, label, expect_mb=None, blend=None, alone=False, kind=None, since=None, careful=False):
        self.pool, self.label = pool, label
        self.d = dict(rule=SHARED_RULE, kind=kind, for_render=Path(sys.argv[0]).stem in RENDERERS, pool=pool, label=label, pid=os.getpid(), state="waiting", t_enq=since or time.time(), beat=time.time(),
                      expect_mb=expect_mb or EXPECT_MB[pool], job=os.environ.get("FILM_JOB_ID"), breaks=bool(os.environ.get("FILM_BREAKS")), agent=session(), blend=str(Path(blend).resolve()) if blend else None, alone=alone or False, careful=careful,
                      expect_commit_mb=expect_mb or expect_commit(pool, label, blend, kind), expect_s=expect_run(pool, label))
        self.behind = 0                                              # how many of its own line stood before it when it last asked
        with _mutex_or_wait(label):
            c = QDIR / "sequence"
            try:
                n = int(c.read_text()) + 1
            except (OSError, ValueError):
                n = int(time.time())
            c.write_text(str(n))
            self.seq = self.d["seq"] = n
            self.path = QDIR / f"t{n:012d}.json"
            self.lock = _win.FileLock(self.path)
            if not self.lock.try_acquire():
                raise RuntimeError(f"ticket {self.path} is already locked")
            self._write()

    def _write(self):
        data = json.dumps(self.d).encode()
        os.lseek(self.lock.fd, 0, os.SEEK_SET)
        os.ftruncate(self.lock.fd, 0)
        os.write(self.lock.fd, data)

    def update(self, **kw):
        """New figures for the others. When the queue is busy they wait for the next time: a render must not end over them."""
        self.d.update(kw)
        try:
            with _mutex(min(5, MUTEX_S)):
                self._write()
                if "FILM_QUEUE_DIR" not in os.environ:
                    note_low()
        except TimeoutError:
            pass

    @property
    def cancelled(self):
        return self.path.with_suffix(".cancel").exists()

    def close(self):
        if self.lock.fd is None:
            return
        try:
            held = _mutex()
        except TimeoutError:                                         # then without the lock: the worst that happens is that these seconds are missing in the statistics
            held = contextlib.nullcontext()
        with held:
            now = time.time()
            if "t_start" in self.d:                                  # in the same breath as giving the slot back, or the next choice would not know
                u = [x for x in _json(USAGE, []) if now - x[0] < USAGE_S] + [[round(now, 1), self.pool, self.d["agent"], round(now - self.d["t_start"], 1)]]
                try:
                    USAGE.write_text(json.dumps(u), "utf-8")
                except OSError:
                    pass
            self.lock.release()
            for q in (self.path, self.path.with_suffix(".cancel")):
                try:
                    q.unlink()
                except OSError:
                    pass

    def _head_since(self, seq, live, now):
        """Since when a job stands at the head of its line without fitting; whoever sees it first writes it down. Call with the mutex held."""
        h = _json(HEADS, {})
        if str(seq) not in h:
            here = {str(t["seq"]) for t in live}
            h = {k: v for k, v in h.items() if k in here} | {str(seq): round(now, 1)}
            try:
                HEADS.write_text(json.dumps(h), "utf-8")
            except OSError:
                pass
        return h[str(seq)]

    def try_start(self):
        """Start if it is our turn. Returns (started, reason for waiting)."""
        try:
            held = _mutex()
        except TimeoutError:
            return False, "the queue itself is busy; this job keeps its place and asks again"
        with held:
            now = time.time()
            self.d["beat"] = now
            self._write()
            live = [t for t in _live_tickets() if not t.get("reserve")]      # tools/_reserve.py speaks to jobs with the old rules only
            shared = _turns.on()
            turn = _turns.current() if shared else None
            later = None
            if shared:
                if self.pool == "gpu":
                    why = _turns.closed(turn, self.d, now)
                    if why:
                        return False, why
                elif not turn and _turns.day() and (self.d.get("expect_s") or 60) > 90:                 # our turn may come while this build runs: it leaves room for the render that is waiting for it
                    later = max((t.get("expect_commit_mb", 0) for t in live if t["pool"] == "gpu" and t["state"] == "waiting" and t.get("rule", 0) >= SHARED_RULE), default=None)
                live = [t for t in live if not t.get("old_only") and (t["pool"] == "build" or t["state"] == "running" or t.get("rule", 0) >= SHARED_RULE and _turns.may(turn, t["label"]))]      # who has no turn takes nothing from the builds
            running = [t for t in live if t["state"] == "running"]
            if shared and self.pool == "build":                      # all builds together 8 threads, small ones included
                has = lambda t: t.get("threads") or SHARED_THREADS   # noqa: E731
                busy = [t for t in running if t["pool"] == "build"]
                if sum(map(has, busy)) + has(self.d) > SHARED_BUILDS * SHARED_THREADS:
                    return False, f"all builds together may use {SHARED_BUILDS * SHARED_THREADS} threads, the card's other projects need the rest; running: " + ", ".join(f"{t['label']} of {who(t.get('agent'))} ({has(t)})" for t in busy)
                wide = next((t for t in live if t["pool"] == "build" and t["state"] == "waiting" and has(t) > SHARED_THREADS and now - t["beat"] <= STALE_BEAT_S and t["seq"] != self.seq
                             and t["t_enq"] < self.d["t_enq"] and now - t["t_enq"] < WIDE_S), None)
                if wide and has(self.d) <= SHARED_THREADS:           # or it would never find the others all gone
                    return False, f"{wide['label']} of {who(wide.get('agent'))} came first and needs all threads for a short time"
            free = _win.free_ram_mb()
            if not os.environ.get("FILM_QUEUE_DIR"):
                note_low()
            # jobs that started a moment ago have not used their memory yet
            pending = sum(max(0, t["expect_mb"] - t.get("mem_mb", 0)) for t in running if now - t["t_start"] < SETTLE_S)
            owed = sum(counts(t, now) for t in running)
            used = {p: sum(t["pool"] == p for t in running) for p in POOLS}
            ahead_total, ahead_commit, ahead, heads = 0, 0, 0, {}
            quick = (self.d.get("expect_s") or 1e9) <= SHORT_S
            boss = min((t for t in live if t.get("alone") and now - t["beat"] <= STALE_BEAT_S), key=lambda t: (t["state"] != "running", t["seq"]), default=None)       # it has the card, or gets it next
            slots = dict(POOLS)
            if shared:
                slots["build"] = SHARED_BUILDS
            pair = {t["seq"] for t in live if boss and (t is boss or isinstance(boss["alone"], str) and t.get("alone") == boss["alone"] and t.get("agent") == boss.get("agent"))}
            if boss:
                slots["gpu"] = 0 if any(t["pool"] == "gpu" and t["seq"] not in pair for t in running) else min(2, len(pair))
                if boss["state"] == "running":
                    slots["build"] //= 2
            small = lambda t: t["pool"] == "build" and TINY_MB < t.get("expect_commit_mb", 1e9) <= ROOM_JOB_MB        # noqa: E731   (tiny ones pass anyway and count nowhere)
            heavy = lambda t: t["pool"] == "gpu" and t["seq"] not in pair and t.get("expect_commit_mb", 0) > HEAVY_MB  # noqa: E731
            waits = [t for t in live if t["state"] == "waiting" and now - t["beat"] <= STALE_BEAT_S]
            big = next((t for t in running if heavy(t)), None) if any(t["pool"] == "gpu" and not heavy(t) for t in waits) else None
            taken = sum(max(t["expect_commit_mb"], t.get("commit_peak_mb", 0)) for t in running if small(t))              # of the room kept for small builds
            n = used["gpu"]
            room = 0 if boss or not any(t["pool"] == "build" and t.get("expect_commit_mb", 1e9) <= ROOM_JOB_MB for t in waits + running) else max(0, ROOM_MB - taken)
            large = sum(t["pool"] == "build" and t.get("expect_commit_mb", 1e9) > ROOM_JOB_MB for t in running)
            order = _next(live, now)
            first, floor = _first(), keep_mb()
            if shared and not turn:                                  # 6 GB only inside our own turn (manager, 23 Dec 00:08)
                floor = max(COMMIT_KEEP_MB, COMMIT_KEEP_LOW_MB + (later or 0))
            lone = lambda t: big and heavy(t) and (now - t["t_enq"] < HEAVY_WAIT_S or t.get("agent") == big.get("agent") and _same(t["label"]) == _same(big["label"]))      # noqa: E731
            rest = _json(BREAK, {}).get("until", 0) > now
            late = lambda t: rest and t["pool"] == "gpu" and (t.get("expect_s") or 0) > BREAK_LONG_S                # noqa: E731
            barred = lambda t: bool(lone(t) or late(t) or boss and t["seq"] not in pair)                                    # noqa: E731   (a render that must not start now, whatever memory there is)
            lone_next = boss and boss["state"] == "waiting"                                                                # one that gets the card alone: no build goes in between, they go in beside it once it runs
            render, between = _between(live, order, running, first, now, n, _win.free_commit_mb(), owed, barred, floor) if slots["gpu"] and not lone_next else (None, None)
            if turn:                                                 # the time of the shared card is short: no build goes in between
                between = None
            if n < CARD_FIRST and room:                              # the first two renders do not wait for the whole room: nothing is kept from the first one, one build's worth from the second
                room = 0 if n == 0 else max(0, min(ROOM_MB, next((t["expect_commit_mb"] for t in order if small(t)), 0)) - taken)

            back = sum(t.get("commit_mb", 0) + counts(t, now) for t in running if t["pool"] == "build")
            hours = any(t.get("breaks") or t["label"].startswith("b3-") for t in running)            # a render that shares the card for hours and makes breaks

            def hopeless(t):
                """It would not even fit if no build ran, so it holds up nobody: 22 Dec 23:15, a build of 11 GB stood at the head beside the final of SH010, and 27 others behind it for ten minutes.
                Builds of that size go in when a render ends, in turn (_between). Renders hold their place, or small ones would pass a large one for ever, except beside a render that makes breaks: there
                whoever has waited longest gets the break."""
                return running and (t["pool"] == "build" or hours) and _win.free_commit_mb() - owed + back - t.get("expect_commit_mb", 1e9) < floor

            def go():
                self.d.update(state="running", t_start=now)
                self._write()
                if self.pool == "gpu" or self.d["expect_commit_mb"] > TINY_MB:
                    try:
                        TURN.write_text(self.pool)
                    except OSError:
                        pass
                return True, ""
            self.behind = next((i for i, t in enumerate(x for x in order if x["pool"] == self.pool) if t["seq"] == self.seq), 0)
            for t in order:
                if boss and t["pool"] == "gpu" and t["seq"] not in pair:
                    if t["seq"] == self.seq:
                        return False, f"the graphics card is reserved for {boss['label']} of {who(boss.get('agent'))} for some minutes; this job keeps its place"
                    continue
                if late(t):
                    if t["seq"] == self.seq:
                        return False, f"this is the break of a long render, {BREAK_LONG_S // 60} minutes for the others; this job takes about {hms(self.d['expect_s'])} and would keep it waiting. Split it, or wait until the long render has ended"
                    continue
                if lone(t):                                          # it keeps its place in the line, but no memory and no slot
                    if t["seq"] == self.seq:
                        return False, f"one render above {HEAVY_MB / 1000:.0f} GB at a time while lighter ones wait: {big['label']} of {who(big.get('agent'))} runs"
                    continue
                has_slot = used[t["pool"]] < slots[t["pool"]]
                if t["pool"] == "build" and not boss and t.get("expect_commit_mb", 1e9) > ROOM_JOB_MB and large >= slots["build"] - ROOM_SLOTS:
                    has_slot = False
                fits = room and has_slot and small(t) and (taken + t["expect_commit_mb"] <= ROOM_MB or not taken)         # it uses the room kept for builds of its size
                keep = floor + (0 if t["pool"] == "build" and t.get("expect_commit_mb", 1e9) <= ROOM_JOB_MB else room)
                if t["seq"] == self.seq:
                    if not has_slot:
                        names = _json(AGENTS, {})
                        busy = ", ".join(f"{r['label']} of {who(r.get('agent'), names)} ({hms(now - r['t_start'])})" for r in running if r["pool"] == self.pool)
                        if boss and self.seq in pair:
                            return False, f"this job gets the graphics card alone as soon as these have finished: {busy}"
                        return False, f"{slots[self.pool]} {self.pool} slot(s) busy: {busy or 'next in line'}; {ahead} ahead of this job"
                    if free - pending - ahead_total < FLOOR_MB:
                        return False, (f"free RAM {free / 1024:.1f} GB, needs {FLOOR_MB / 1024:.0f} GB"
                                       + (f" plus {(pending + ahead_total) / 1024:.1f} GB for jobs just starting" if pending + ahead_total else ""))
                    if self.pool == "gpu" and used["gpu"] >= 2 and free - pending - ahead_total < THIRD_FLOOR_MB:
                        return False, f"free RAM {free / 1024:.1f} GB: more than two GPU jobs need {THIRD_FLOOR_MB / 1024:.0f} GB"
                    gb = free_disk_gb()
                    if gb < DISK_START_GB:
                        return False, f"only {gb:.1f} GB free on the drive, nothing starts below {DISK_START_GB} GB. If it stays so: python tools/disk.py --clean, and delete your own old files"
                    mine, c = self.d["expect_commit_mb"], _win.free_commit_mb()
                    ends = _json(BREAK, {}).get("until", 0) if rest else 0
                    if self.pool == "build" and mine > TINY_MB and (lone_next or ends and now + (self.d.get("expect_s") or 60) > ends):
                        # 22 Dec, 23:49 and 23:59: the card stood still for minutes, because builds had started while the next portion waited for the last render. The memory of the renders that end before it comes back
                        need = boss["expect_commit_mb"] if lone_next else NEXT_MB
                        renders = sum(t.get("commit_mb", 0) + counts(t, now) for t in running if t["pool"] == "gpu")
                        if c - owed + renders - mine - need < floor:
                            if lone_next:
                                with contextlib.suppress(OSError):   # a long render started before 23 Dec, 00:05 still asks whether a build is to go in between, and would wait for this one
                                    TURN.write_text("build")
                            return False, (f"{boss['label']} of {who(boss.get('agent'))} has" if lone_next else "a long render has") + f" the card for itself next and would find no memory beside this one ({mine / 1024:.1f} GB): the card would stand still. It starts beside that one"
                    if render and self.pool == "build" and mine > TINY_MB and not (between and between["seq"] == self.seq) and c - owed - mine - render["expect_commit_mb"] < floor:
                        k = sum(x["pool"] == "gpu" for x in waits)
                        return False, (f"the card comes first: {n} render(s) running, {k} waiting, and {render['label']} of {who(render.get('agent'))} would find no memory beside this one "
                                       f"({mine / 1024:.1f} GB); builds above {TINY_MB / 1000:.0f} GB go in between one at a time")
                    if between and self.pool == "gpu" and c - owed - mine - between["expect_commit_mb"] < floor:
                        return False, f"{between['label']} of {who(between.get('agent'))} goes in between: renders and builds take turns while there is no memory for both"
                    if fits and c - owed - mine >= floor:              # nobody has to wait longer for it: this memory is kept from the others anyway
                        return go()
                    if running and self.pool == "build" and mine > TINY_MB and boss and len(pair) > 1 and n < slots["gpu"]:
                        r = next((x for x in waits if x["pool"] == "gpu" and x["seq"] in pair), None)                     # the second process of the final render: at once
                        if r:                                        # orchestrator, 22 Dec 18:50: better fewer builds than an idle card
                            return False, f"{r['label']} is the second half of the final render and has waited {hms(now - r['t_enq'])} for memory; no new build above {TINY_MB / 1000:.0f} GB until it runs"
                    if not running and self.d.get("careful") and c - mine < GIVE_WAY_MB:
                        return False, f"another program has taken the memory: Windows has only {c / 1024:.1f} GB left to promise, this job takes about {mine / 1024:.1f} GB and {GIVE_WAY_MB / 1024:.0f} GB must stay. It goes on by itself"
                    if running:                                      # when nothing runs the first one gets through whatever it takes, or the queue could stand still
                        if c - owed - ahead_commit - mine < keep:
                            return False, (f"Windows has only {c / 1024:.1f} GB of memory left to promise" + (f", {(owed + ahead_commit) / 1024:.1f} GB of it kept for running jobs and those before this one" if owed + ahead_commit else "")
                                           + f"; this job takes about {mine / 1024:.1f} GB and {floor / 1024:.0f} GB must stay, or the page file would fill the drive"
                                           + (f", and {room / 1024:.1f} GB for small builds" if keep > floor else ""))
                    if self.pool == "gpu" and any(r["pool"] == "gpu" for r in running):
                        v = _win.free_vram_mb()
                        if v is not None and v < VRAM_SECOND_MB:
                            return False, f"only {v / 1024:.1f} GB free on the graphics card, a second render needs {VRAM_SECOND_MB / 1024:.0f} GB"
                    return go()
                ahead += t["pool"] == self.pool
                if t.get("rule", 0) < 7 or hopeless(t):              # rule below 7: it waits by the old rules, for 12 GB, and starts when those allow it; nothing is kept for it (orchestrator, 22 Dec, 23:22)
                    continue
                if fits:                                             # it starts any moment, in the room kept for it
                    used["build"] += 1
                    taken += t["expect_commit_mb"]
                    ahead_total += t["expect_mb"]
                    if self.pool == "build":
                        ahead_commit += t["expect_commit_mb"]
                    continue
                stuck = running and _win.free_commit_mb() - owed - ahead_commit - t.get("expect_commit_mb", COMMIT_EXPECT_MB[t["pool"]]) < keep      # it cannot start now: there is not enough to promise
                if stuck and has_slot and (used[t["pool"]] or t["pool"] == self.pool):       # a line with nothing running keeps its first place from the other line at once: no build takes the memory from an idle card
                    if self.pool == "build" and self.d["expect_commit_mb"] <= TINY_MB:
                        continue
                    head = t["pool"] not in heads
                    since = heads.setdefault(t["pool"], self._head_since(t["seq"], live, now) if head else 0)
                    if not head:                  # only the first of a line that does not fit has a claim; those behind it wait without holding anything
                        continue
                    if now - since < HEAD_S:      # short jobs may use the time until its place is free, long ones would hold it up
                        if t["pool"] == self.pool and not quick:
                            return False, f"{t['label']} is at the head of the line and waits for memory; until it runs only jobs pass whose last runs took under {SHORT_S} s" + (
                                "" if self.d.get("expect_s") else " (this one never ran under this name)")
                        continue                  # after that the lines below keep its slot and its memory: whoever fits beside it may still start
                elif stuck and self.pool == "build" and self.d["expect_commit_mb"] <= TINY_MB:
                    continue
                if has_slot:                      # this one can start any moment: leave it its slot and its RAM
                    used[t["pool"]] += 1
                    ahead_total += t["expect_mb"]
                    if n < CARD_FIRST and t["pool"] == "build" and self.pool == "gpu":        # which of the two goes first is settled by _between()
                        continue
                    if t["pool"] == self.pool or used[t["pool"]] == 1 or t["pool"] == "gpu" and stuck:       # nobody takes the memory from the first of the other pool, or from a render that has stood at the head for 3 minutes
                        ahead_commit += t.get("expect_commit_mb", COMMIT_EXPECT_MB[self.pool])
            return False, "waiting for a turn"


def status():
    with _mutex():
        live = _live_tickets()
        now = time.time()
        order = _next(live, now)
    names = _json(AGENTS, {})
    v = _win.free_vram_mb()
    lines = [f"free: RAM {_win.free_ram_mb() / 1024:.1f} GB (jobs start above {FLOOR_MB / 1024:.0f} GB), {_win.free_commit_mb() / 1024:.0f} GB left to promise ({(COMMIT_KEEP_MB if _turns.on() and not _turns.current() else keep_mb()) / 1024:.0f} must stay)" + (f", graphics memory {v / 1024:.1f} GB" if v else "") + f", disk {free_disk_gb():.1f} GB"]
    for pool, cap in (POOLS | ({"build": SHARED_BUILDS} if _turns.on() else {})).items():
        run = [t for t in live if t["pool"] == pool and t["state"] == "running"]
        wait = [t for t in order if t["pool"] == pool]
        lines.append(f"{pool}: {len(run)}/{cap} running, {len(wait)} waiting" + (" (in this order)" if len(wait) > 1 else ""))
        for t in run:
            lines.append(f"  #{t['seq']} RUN  {who(t.get('agent'), names)}  {t['label']}  {hms(now - t['t_start'])}  {t.get('mem_mb', 0):.0f} MB"
                         + (f"  job {t['job']}" if t.get("job") else ""))
        for t in wait:
            lines.append(f"  #{t['seq']} wait {who(t.get('agent'), names)}  {t['label']}  {hms(now - t['t_enq'])}"
                         + (f"  job {t['job']}" if t.get("job") else ""))
    if FIRST.exists():
        lines.append(f"going first: {FIRST.read_text('utf-8')}")
    return "\n".join(lines)


def free_disk_gb():
    return shutil.disk_usage(ROOT).free / 2 ** 30


def cancel(seq):
    p = QDIR / f"t{int(seq):012d}.json"
    if not p.exists():
        return False
    p.with_suffix(".cancel").write_text("cancel")
    return True


# ------------------------------------------------------------------------------------------------ running Blender
_NOISE = re.compile(r"^(Blender \d|Blender quit|Read prefs|Read blend|\s*$|Fra:|Saved: |Time: |Info: Saved|Info: Total files|"
                    r"\d\d:\d\d\.\d+\s+(render|blend|gpu)|Color management|Not freed memory|.*TBBmalloc)")


class Result:
    def __init__(self, rc, log=None, seconds=0.0, peak_mb=0.0, waited=0.0, reason="", lines=None):
        self.rc, self.log, self.seconds, self.peak_mb = rc, log, seconds, peak_mb
        self.waited, self.reason, self.lines = waited, reason, lines or []

    @property
    def ok(self):
        return self.rc == 0


def _explain(rc, log, seconds, limit):
    """One plain sentence about why the job failed, plus the lines that matter."""
    try:
        text = Path(log).read_text("utf-8", "replace")
    except OSError:
        text = ""
    m = re.findall(r"^FILM_ERROR\|(.*)$", text, re.M)
    if rc == RC_TIMEOUT:
        why = f"stopped after its time limit of {hms(limit)}. Split the work, or pass a longer --timeout (minutes)."
    elif m:
        f, line, func, msg = (m[-1].split("|", 3) + ["", "", ""])[:4]
        why = f"Python error at {rel(f)}:{line} in {func}: {msg}"
    elif rc < 0 or rc > 0x7FFFFFFF or rc in (11, 3221225477):
        why = f"Blender itself crashed (code 0x{rc & 0xFFFFFFFF:08X}), usually out of memory or a bad mesh"
    else:
        why = f"Blender ended with code {rc}"
    tail = [x for x in text.splitlines() if not _NOISE.match(x) and not x.startswith(("FILM_ERROR", "#", "[film]"))][-14:]
    return why, tail


def _remember(t, res, ram_wait, free_min):
    """One line for the statistics. Losing one is no reason to fail a job."""
    try:
        d = dict(end=round(time.time(), 1), agent=t.d["agent"], seq=t.seq, pool=t.pool, label=t.label, job=t.d.get("job"), waited=round(res.waited, 1), ram_wait=round(ram_wait, 1),
                 ran=round(res.seconds, 1), rc=res.rc, blend=_stem(t.d.get("blend")), kind=t.d.get("kind"), peak_mb=round(res.peak_mb), commit_mb=t.d.get("peak_commit_mb"), settled_s=t.d.get("settled_s"), free_min_mb=round(free_min))
        with _mutex():
            with open(HISTORY, "a", encoding="utf-8") as f:
                f.write(json.dumps(d) + "\n")
    except Exception:
        pass


def history(minutes=60):
    """What the queue did lately, in numbers: load, waiting, and how much of the waiting was for RAM."""
    now, rows = time.time(), []
    try:
        for x in HISTORY.read_text("utf-8").splitlines():
            try:
                rows.append(json.loads(x))
            except ValueError:
                pass
    except OSError:
        pass
    rows = [r for r in rows if r["end"] > now - 60 * minutes]
    if not rows:
        return f"no finished job in the last {minutes:.0f} minutes"
    span = min(60 * minutes, now - min(r["end"] - r["ran"] - r["waited"] for r in rows))
    lines = [f"last {hms(span)}: {len(rows)} jobs, {sum(r['rc'] != 0 for r in rows)} failed or stopped"]
    for p, cap in POOLS.items():
        rs = [r for r in rows if r["pool"] == p]
        if not rs:
            continue
        w = sorted(r["waited"] for r in rs)
        ram = [r["ram_wait"] for r in rs]
        lines.append(f"  {p:<6}{len(rs):>4} jobs, busy {100 * sum(r['ran'] for r in rs) / span / cap:.0f} %, run on average {hms(sum(r['ran'] for r in rs) / len(rs))}, waited: median {hms(w[len(w) // 2])}, "
                     f"nine in ten under {hms(w[min(len(w) - 1, int(0.9 * len(w)))])}, longest {hms(w[-1])}; held back by RAM: {sum(x > 1 for x in ram)} jobs, {hms(sum(ram))} in all, longest {hms(max(ram))}")
    lines.append(f"  lowest free RAM seen while jobs waited or ran: {min(r['free_min_mb'] for r in rows) / 1024:.1f} GB; largest job {max(r['peak_mb'] for r in rows) / 1024:.1f} GB ({max(rows, key=lambda r: r['peak_mb'])['label']})")
    names, per = _json(AGENTS, {}), {}
    for r in rows:
        d = per.setdefault(who(r.get("agent"), names), dict(n=0, gpu=0.0, wait=0.0))
        d["n"] += 1
        d["gpu"] += r["ran"] * (r["pool"] == "gpu")
        d["wait"] = max(d["wait"], r["waited"])
    lines.append("  by agent: " + "; ".join(f"{k}: {d['n']} jobs, {hms(d['gpu'])} GPU, longest wait {hms(d['wait'])}" for k, d in sorted(per.items())))
    slow = sorted((r for r in rows if r["pool"] == "gpu"), key=lambda r: -r["ran"])[:3]
    if slow:
        lines.append("  longest on the GPU: " + ", ".join(f"{r['label']} {hms(r['ran'])}" for r in slow))
    return "\n".join(lines)


def log_disk(root_gb=None):
    """One line of free disk space, at most every two minutes: time, free, size of ROOT, then the lowest free space since the last line and when, the lowest promise of Windows and when."""
    try:
        if root_gb is None and DISKLOG.exists() and time.time() - DISKLOG.stat().st_mtime < 120:
            return
        with _mutex():
            if root_gb is None and DISKLOG.exists() and time.time() - DISKLOG.stat().st_mtime < 120:      # another job was quicker
                return
            note_low()
            d = _json(LOW, {})
            LOW.unlink(missing_ok=True)
            f = open(DISKLOG, "a", encoding="utf-8")
        with f:
            f.write(f"{datetime.now():%Y-%m-%d %H:%M:%S},{free_disk_gb():.2f},{'' if root_gb is None else round(root_gb, 2)},{','.join(str(x) for k in ('disk', 'promise') for x in d.get(k, ['', '']))}\n")
    except OSError:
        pass


def tidy():
    """Every quarter of an hour one job sweeps up behind everybody (tools/_clean.py). Never a reason to fail."""
    if os.environ.get("FILM_QUEUE_DIR"):             # a test with a queue of its own cannot see what the real jobs need (22 Dec 17:12: it removed a file that a waiting job wanted)
        return
    try:
        mark = QDIR / "tidied"
        if mark.exists() and time.time() - mark.stat().st_mtime < 900:
            return
        mark.write_text("x")
        try:
            from . import _clean
        except ImportError:
            import _clean
        _clean.sweep()
        log_disk(_clean.size(ROOT) / 2 ** 30)
    except Exception as e:
        say(f"[bl] note: tidying up failed ({type(e).__name__}: {e}); tell 01")


def _tidy_shots():
    """The ceiling of build/shots and build/sets, after a job that used one of them: what it needed may go now."""
    if os.environ.get("FILM_QUEUE_DIR"):
        return
    try:
        import _clean
        _clean.room(0)
    except Exception as e:                                          # never a reason to fail
        say(f"[bl] note: the ceiling of build/shots was not checked ({type(e).__name__}: {e}); tell 01")


def holes(blend):
    """The modules that could not be used when this shot file was assembled: ["fx"], or []."""
    return (_json(Path(f"{blend}.json"), {}) or {}).get("incomplete") or [] if blend else []


def _closed(pool, label, gone):
    """No picture of an incomplete shot unless whoever wants it says so (orchestrator, 22 Dec 21:05: a full-size final of SH120 without its people stood at the front of the line)."""
    if pool != "gpu" or not gone or os.environ.get("FILM_ALLOW_INCOMPLETE"):
        return None
    why = f"INCOMPLETE: {', '.join(gone)} could not be used when the shot was assembled; no picture of it is made. Repair the module and assemble again, or say --allow-incomplete"
    say(f"[bl] FAILED: {label}: {why}")
    return why


def run_blender(*a, **k):
    """_run_blender(), and once more when our turn on the shared graphics card ended in the middle. The film goes on by itself with the pictures that are missing."""
    n = 0
    while True:
        r = _run_blender(*a, **k)
        if r.rc != RC_TURN or os.environ.get("FILM_FINAL"):
            return r
        n += r.seconds > 0                                           # it had not even begun: that does not count
        if r.seconds > 0.85 * _turns.HARD_S or n >= 6:
            say(f"[bl] FAILED: it was stopped {n} times, the last time after {hms(r.seconds)}; a turn on the shared card lasts {hms(_turns.HARD_S)} at most. Split it")
            return r
        time.sleep(1)


def _run_blender(script, args=(), pool="build", blend=None, timeout_min=None, label=None, show="film", max_wait_min=120,
                 expect_mb=None, quiet=False, extra_env=None, watch=None, alone=False, flags=(), kind=None, light=False, since=None, hurry=None, careful=False, expect_s=None, raw=None, cwd=None, threads=None):
    """Queue, run and watch one Blender job. show: 'film' prints only lines the scripts mark with [film];
    'all' prints everything except Blender's own chatter; 'none' prints nothing but failures.
    watch: called every two seconds while it runs, and as watch(True) while it waits; when it returns a text, Blender is stopped for that reason, or the job leaves the queue.
    alone: have the graphics card for itself (see above); a text: together with one other job that says the same text. flags: more switches for Blender, like --log. kind: "solid" for the plain look, which takes a third of the memory.
    since: when the work this job is a part of came into the queue, so that a long playblast does not stand at the end of the line again with every part.
    hurry: like watch, but asked several times a second, for a job that must give its memory back at once. careful: it does not start in too little memory even when nothing else runs.
    light: for a job that only renders: no viewport copies of the objects from the start (_bl_light.py).
    expect_s: how long it takes, when the caller knows better than the last runs do. raw: a command that is not Blender but loads the PC (turn.py)."""
    script = Path(script)
    if not raw and not script.is_absolute():
        script = (ROOT / script) if (ROOT / script).exists() else Path.cwd() / script
    if not raw and not script.exists():
        say(f"[bl] FAILED: no such script: {script}")
        return Result(2, reason="script not found")
    if blend and not Path(blend).exists():
        say(f"[bl] FAILED: no such .blend: {blend}")
        return Result(2, reason="blend not found")
    label = label or script.stem
    if blend and script.name not in ("_bl_validate.py",) and "INCOMPLETE" not in label:       # whoever opens a shot file with a script of his own; still.py and playblast.py say it themselves
        gone = holes(blend)
        if gone:
            why = _closed(pool, label, gone)
            if why:
                return Result(2, reason=why)
            label += f"_INCOMPLETE-{'-'.join(gone)}"
            say(f"[bl] {'!' * 90}\n[bl] {Path(blend).name} IS INCOMPLETE: {', '.join(gone)} could not be used when it was assembled. Pictures of it are not to be judged\n[bl] {'!' * 90}")
    limit = 60 * (timeout_min or DEFAULT_TIMEOUT_MIN[pool])
    LOGS.mkdir(parents=True, exist_ok=True)
    tidy()
    log_disk()
    caller = _win.CallerWatch()
    t = Ticket(pool, label, expect_mb, blend, alone, kind, since, careful)
    if expect_s:
        t.d["expect_s"] = expect_s
    if threads and pool == "build":
        t.d["threads"] = threads = max(1, min(int(threads), WIDE_THREADS))
    if pool == "gpu" and _turns.on():
        max_wait_min = max(max_wait_min, SHARED_WAIT_MIN)
    proc = None
    t_enq = time.time()
    ram_wait, free_min, res = 0.0, _win.free_ram_mb(), None

    def done(r):
        nonlocal res
        res = r
        return r
    try:
        # ---- wait for a turn
        last, last_say, low_since = "", 0.0, None
        while True:
            started, why = t.try_start()
            if started:
                break
            waited = time.time() - t_enq
            gone = caller.gone()
            if gone:
                return done(Result(RC_CALLER, waited=waited, reason=f"calling shell {gone} ended while the job was queued"))
            if t.cancelled:
                say(f"[bl] CANCELLED while queued: {label}")
                return done(Result(RC_CANCEL, waited=waited, reason="cancelled"))
            stop = watch(True) if watch else None
            if stop:
                say(f"[bl] {label} left the queue: {stop}")
                return done(Result(RC_CANCEL, waited=waited, reason=stop))
            gb = free_disk_gb()
            low_since = (low_since or time.time()) if gb < DISK_STOP_GB else None
            if low_since and time.time() - low_since > DISK_FAIL_S:
                say(f"[bl] FAILED: {label} not started: only {gb:.1f} GB free on this PC's only drive, for {hms(DISK_FAIL_S)} now. Make room: python tools/disk.py --clean, and delete your own old files")
                return done(Result(1, waited=waited, reason=f"disk almost full, {gb:.1f} GB free"))
            if waited > max_wait_min * 60:
                say(f"[bl] FAILED: {label} waited {hms(waited)} without getting a turn ({why})")
                return done(Result(RC_QUEUE, waited=waited, reason=why))
            key = re.sub(r"[\d.]+", "", why)
            if not quiet and waited > 2 and time.time() - last_say > (15 if key != last else 45):      # few lines: they fill the memory of whoever reads them
                say(f"[bl] #{t.seq} {label} queued {hms(waited)}: {why}")
                last, last_say = key, time.time()
            nap = 0.4 if waited < 20 else 1.0 if t.behind < 8 else min(6.0, t.behind / 8)      # the first eight of a line ask every second, number 40 every five
            if why.startswith("free RAM"):
                ram_wait += nap
                free_min = min(free_min, _win.free_ram_mb())
            time.sleep(nap)
        waited = time.time() - t_enq
        if "INCOMPLETE" not in label:                                # the file may have been assembled again while this job waited
            why = _closed(pool, label, holes(blend))
            if why:
                return done(Result(2, waited=waited, reason=why))

        # ---- run
        log = LOGS / f"{datetime.now():%m%d-%H%M%S}_{re.sub(r'[^A-Za-z0-9_.-]+', '-', label)}_{t.seq}.log"
        cmd = [BLENDER, "-b"]
        if light and blend:                                          # Blender works through these from left to right: first the script, then the file
            cmd += ["--factory-startup", "--python", str(BOOT.with_name("_bl_light.py"))]
        if blend:
            cmd += [str(Path(blend).resolve())]
        cmd += ["--factory-startup", "--python-exit-code", "1", *flags]
        shared = _turns.on()
        if pool == "build":
            cmd += ["-t", str(threads or (SHARED_THREADS if shared else 6))]
        elif shared:
            cmd += ["-t", str(threads or 8)]                         # the rule of the shared card: 8 threads for everything in a turn, so 4 for each of two
        cmd += ["--python", str(BOOT), "--", str(script)] + [str(a) for a in args]
        if raw:
            cmd = [str(c) for c in raw]
        env = dict(os.environ, FILM_BORN=str(time.time()), OPENBLAS_NUM_THREADS="4", FILM_ROOT=str(ROOT), FILM_POOL=pool, PYTHONIOENCODING="utf-8", PYTHONDONTWRITEBYTECODE="1")
        if pool == "gpu":
            env.setdefault("CYCLES_CONCURRENT_STATES_FACTOR", CARD_PATHS)
        if shared:
            env["OPENBLAS_NUM_THREADS"] = str(threads or SHARED_THREADS)
        env.update(extra_env or {})
        _win.die_together()
        t0 = time.time()
        with open(log, "wb") as lf:
            lf.write((f"# {label}  pool={pool}  seq={t.seq}  queued {hms(waited)}  free RAM {_win.free_ram_mb():.0f} MB\n"
                      f"# {subprocess.list2cmdline(cmd)}\n").encode("utf-8", "replace"))
            lf.flush()
            if pool == "gpu" and shared:                             # inside our turn: its runner starts it
                try:
                    proc = _turns.Remote(cmd, env, log, cwd or ROOT)
                except _turns.Over as e:
                    say(f"[bl] {label}: {e}; it waits for the next one")
                    return done(Result(RC_TURN, log, 0.0, 0.0, waited, str(e)))
            else:
                proc = subprocess.Popen(cmd, stdout=lf, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, env=env, cwd=str(cwd or ROOT),
                                        creationflags=(_win.NORMAL if alone and not os.environ.get("FILM_FINAL") else _win.BELOW_NORMAL) | _win.NO_WINDOW)      # alone: the builds beside a measurement give way
        t.update(child=proc.pid, log=rel(log))
        lines, peak, reason, rc, climb = [], 0.0, "", None, [(0, 1.0)]

        def heavy(when):
            say(f"[bl] {'!' * 90}\n[bl] TOO MUCH MEMORY: {label} {when} {peak / 1024:.1f} GB of RAM. One Blender process may use {JOB_LIMIT_MB / 1024:.0f} GB (contract section 11; said from {JOB_WARN_MB / 1024:.1f} on), and ten others\n"
                f"[bl] share this PC with you. Instance what repeats, lower subdivision, or split the job. This counts as a problem to fix, not as a success.\n[bl] {'!' * 90}")
        shown = 0
        with open(log, "r", encoding="utf-8", errors="replace") as tail:
            tail.readline(), tail.readline()
            last_mem = 0.0
            buf = ""

            def pump():
                nonlocal buf, shown
                buf += tail.read()
                *full, buf = buf.split("\n")
                for ln in full:
                    ln = ln.rstrip("\r")
                    if ln.startswith("[film]"):
                        lines.append(ln[6:].strip())
                        if show != "none":
                            say("  " + ln[6:].strip())
                    elif show == "all" and not _NOISE.match(ln) and not ln.startswith("FILM_ERROR"):
                        shown += 1
                        if shown <= 300:
                            say(ln)
                        elif shown == 301:
                            say(f"... more output in {rel(log)}")

            while True:
                rc = proc.poll()
                pump()
                if rc is not None:
                    break
                now = time.time()
                gone = caller.gone()
                if gone:
                    reason = f"calling shell {gone} ended (time limit?); Blender stopped, slot freed"
                    rc = RC_CALLER
                elif t.cancelled:
                    reason, rc = "cancelled", RC_CANCEL
                elif now - t0 > limit:
                    reason, rc = "timeout", RC_TIMEOUT
                elif hurry and (quick := hurry()):
                    reason, rc = quick, RC_CANCEL
                if reason:
                    proc.kill()
                    proc.wait(20)
                    pump()
                    break
                if now - last_mem > 2:
                    last_mem = now
                    ws, pk, _ = _win.process_memory_mb(proc._handle)
                    if pk > JOB_WARN_MB >= peak:
                        peak = pk
                        heavy("has just passed")
                    peak = max(peak, pk)
                    free_min = min(free_min, _win.free_ram_mb())
                    has, top = _win.process_commit_mb(proc._handle)
                    if top > 1.02 * climb[-1][1]:
                        climb.append((round(now - t0), top))
                    t.update(mem_mb=round(ws), commit_mb=round(has), commit_peak_mb=round(top), beat=now)
                    why = watch() if watch else None
                    if why:
                        reason, rc = why, RC_CANCEL
                        proc.kill()
                        proc.wait(20)
                        pump()
                        break
                time.sleep(0.15 if now - t0 < 10 else 0.25 if hurry else 0.4)
        _, pk, _ = _win.process_memory_mb(proc._handle)
        peak = max(peak, pk)
        t.d["peak_commit_mb"] = round(_win.process_commit_mb(proc._handle)[1])
        t.d["settled_s"] = next((s for s, m in climb if m > 0.93 * climb[-1][1]), None)      # after this many seconds it had nearly all it ever took
        secs = time.time() - t0
        with open(log, "ab") as lf:
            lf.write(f"\n# ended rc={rc} after {secs:.1f} s, peak memory {peak:.0f} MB {reason}\n".encode())
        if peak > JOB_WARN_MB:
            heavy("used up to")
        if t.d["peak_commit_mb"] > RESERVE_LIMIT_MB:
            say(f"[bl] TOO MUCH MEMORY RESERVED: {label} had Windows promise it {t.d['peak_commit_mb'] / 1024:.1f} GB, the limit is {RESERVE_LIMIT_MB / 1024:.0f} GB (contract section 11). Beside a second one the page file grows and C: runs full. "
                "Fewer unique triangles and strands, instances instead of copies; tell 01 and the owners of what you added last")
        if rc != 0 and not reason and isinstance(proc, _turns.Remote) and proc.ended_with_the_turn():
            say(f"[bl] {label}: {_turns.OVER} after {hms(secs)} of this job; it waits for the next one and goes on by itself")
            return done(Result(RC_TURN, log, secs, peak, waited, _turns.OVER, lines))
        if rc != 0:
            why, tl = _explain(rc, log, secs, limit)
            if reason and rc != RC_TIMEOUT:
                why = reason
            if reason.startswith((GIVES_WAY, _turns.OVER)):          # nothing has failed: it waits and goes on
                say(f"[bl] {label} {reason}")
                return done(Result(rc, log, secs, peak, waited, reason, lines))
            say(f"[bl] FAILED: {label}: {why}")
            if show != "all":
                for ln in tl:
                    say("    | " + ln[:220])
            say(f"[bl] log: {rel(log)}")
            return done(Result(rc, log, secs, peak, waited, why, lines))
        if not quiet:
            say(f"[bl] ok: {label} in {hms(secs)}" + (f" after {hms(waited)} in the queue" if waited > 2 else "") + f", peak {peak / 1024:.1f} GB")
        if pool == "gpu" and secs > GPU_ADVICE_S and not raw and not os.environ.get("FILM_FINAL"):
            say(f"[bl] NOTE: that held a GPU slot for {hms(secs)}; the limit before the final render is 3 minutes")
        return done(Result(0, log, secs, peak, waited, "", lines))
    except KeyboardInterrupt:
        say(f"[bl] interrupted: {label}")
        return Result(RC_CANCEL, reason="interrupted")
    finally:
        if proc is not None and proc.poll() is None:
            proc.kill()
            try:
                proc.wait(20)
            except subprocess.TimeoutExpired:
                pass
        t.close()
        if res is not None and not label.startswith("queue-test"):
            _remember(t, res, ram_wait, free_min)
        if blend and "FILM_QUEUE_DIR" not in os.environ:
            _tidy_shots()
