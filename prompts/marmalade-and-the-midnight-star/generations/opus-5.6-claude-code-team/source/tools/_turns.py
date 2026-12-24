"""Our turns on the graphics card. Several projects share this PC; they take turns through {{GPU_QUEUE}}/turn.mjs (README.md there; manager, 23 Dec 00:08). Nothing in that folder is changed by us.

  turn_keeper.py   runs in the background of one thread and asks for a turn whenever a render of ours waits: never more than one ticket of ours, waiting or running
  _turn_run.py     is the command of that turn. It starts our Blenders itself, so they belong to the turn: when the shared queue ends it, they end too
  _blq.py          our own queue, decides as before who goes next; a render starts only inside a turn

A turn ends after 9 minutes (nothing new starts then), at 14 whatever still runs is stopped by us, at 15 the shared queue would do it. A job stopped that way waits and starts again by itself; the film goes on at
the first picture that is missing. Until the morning (file `on`: {"from": time}, or the file `go`) only the opening gets the card, and only while nobody else runs or waits, at most 4 minutes at a time."""
import ctypes
import json
import os
import subprocess
import time
from ctypes import wintypes
from pathlib import Path

try:
    from . import _win
except ImportError:
    import _win

ROOT = Path(__file__).resolve().parent.parent
DIR = Path(os.environ.get("FILM_QUEUE_DIR") or ROOT / "build" / "queue") / "shared"
TURN = Path(os.environ.get("FILM_TURN") or "{{GPU_QUEUE}}/turn.mjs")
NAME = "marmalade"
SOFT_S, HARD_S, GAP_S, LOAD_S = (float(x) for x in (os.environ.get("FILM_TURN_TIMES") or "540,840,240,45").split(","))     # nothing new after; stopped after; the same for a gap in the night; what loading a shot takes
BEAT_S = 6
OVER = "our turn on the shared graphics card is over"
NIGHT = "b3-"                                    # whose renders may use a gap before the morning
k32 = _win.k32


class Over(Exception):
    pass


def read(p):
    try:
        return json.loads(Path(p).read_text("utf-8"))
    except (OSError, ValueError):
        return None


def write(p, d):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_name(f"{p.name}.{os.getpid()}.tmp")
    tmp.write_text(json.dumps(d), "utf-8")
    _win.replace_retry(tmp, p, 5)


def on():
    """Do our renders go through the shared queue? Tests with a queue folder of their own do not, unless they say so."""
    return (DIR / "on").exists()


def day():
    """Normal turns: from the time in the file `on`, or on the word of the orchestrator (turn_keeper.py --go)."""
    return (DIR / "go").exists() or time.time() >= (read(DIR / "on") or {}).get("from", 0)


def current():
    """The turn we have right now, or None."""
    d = read(DIR / "state.json")
    if not d or d.get("over") or not -5 < time.time() - d["beat"] < BEAT_S:
        return None
    h = _open(d["pid"], 0x100000)                                    # killed from outside it could not say so
    alive = h and not ended(h)
    if h:
        k32.CloseHandle(h)
    return d if alive else None


def may(turn, label):
    return bool(turn) and (turn["kind"] == "day" or label.startswith(NIGHT))


def closed(turn, t, now):
    """Why this render cannot start now, or None. t: its ticket."""
    if not turn:
        return ("the graphics card is shared with other projects on this PC and our next turn has not come yet (python tools/turn_keeper.py --status)" if day() or t["label"].startswith(NIGHT) else
                "the graphics card belongs to another project until the morning; this job keeps its place")
    if not may(turn, t["label"]):
        return "this turn is a gap in the night, only for the opening"
    if now > turn["soft"]:
        return "our turn on the shared graphics card ends; this job is in the next one"
    long = turn["hard"] - turn["t0"]
    need = min(t.get("expect_s") or 120, 0.92 * long)                # one that takes longer than a turn starts at the beginning of one
    if now + need > turn["hard"] - 0.02 * long:
        return f"this job takes about {need:.0f} s, more than is left of our turn; it is in the next one"
    if need <= 0.36 * long and now > turn["t0"] + 0.1 * long and now + need > turn["soft"] + 0.04 * long:              # the turn is to last 9 minutes, not 9 and whatever began at the end (a long film portion looks at the clock itself)
        return f"this job takes about {need:.0f} s and would go beyond our 9 minutes; it is in the next turn"
    return None


def frames_that_fit(seconds, lanes=1):
    """How many pictures of so many seconds a portion of the film gets: what is left of this turn, or a whole turn if that is too little to be worth the loading."""
    now, turn = time.time(), current()
    whole = SOFT_S if day() else 0.93 * GAP_S
    left = turn["soft"] - now if turn else whole
    if left - LOAD_S < 2 * seconds:
        left = whole
    return max(1, int((left - LOAD_S) / seconds)) * lanes


# ---------------------------------------------------------------- a process that runs inside the turn, seen from the job it belongs to
def _open(pid, access=0x1000 | 0x100000 | 1):
    return k32.OpenProcess(access, False, pid)


def ended(handle):
    return not handle or k32.WaitForSingleObject(wintypes.HANDLE(handle), 0) == 0


KEEP_ENV = ("FILM_", "OPENBLAS", "PYTHON", "CYCLES", "OMP_")


class Remote:
    """Asks the runner of the turn to start cmd and then behaves like the Popen of it. The environment goes over without anything private: only what the film's tools set."""

    def __init__(self, cmd, env, log, cwd):
        turn = current()
        if not turn:
            raise Over(OVER)
        self.id, self.returncode = turn["id"], None
        self.runner = _open(turn["pid"], 0x100000)
        ask = DIR / "ask" / f"{turn['id']}_{os.getpid()}_{time.time_ns()}.json"
        write(ask, dict(cmd=[str(c) for c in cmd], env={k: v for k, v in env.items() if k.upper().startswith(KEEP_ENV)}, log=str(log), cwd=str(cwd), client=os.getpid()))
        t0, got = time.time(), None
        while not got:
            got = read(ask.with_suffix(".pid"))
            if not got and (time.time() - t0 > 20 or self.over()):
                ask.unlink(missing_ok=True)
                raise Over(OVER)
            time.sleep(0.05)
        ask.with_suffix(".pid").unlink(missing_ok=True)
        if got.get("error"):
            raise OSError(got["error"])
        self.pid = got["pid"]
        self._handle = _open(self.pid)
        if not self._handle:
            raise Over(OVER)

    def over(self):
        if ended(self.runner):
            return True
        d = read(DIR / "state.json")
        return bool(d and (d["id"] != self.id or d.get("over")))

    def ended_with_the_turn(self, seconds=1.5):
        """After it ended with an error: was it stopped because the turn ended? A runner that ends by itself says before whom it stops; one that dies without a word was killed by the shared queue, with everything
        in it. A turn that is over anyway is no excuse for a render that failed."""
        t0 = time.time()
        while True:
            dead = ended(self.runner)                                # asked first: what it said is then complete
            d = read(DIR / "state.json") or {}
            if d.get("id") == self.id and d.get("over"):
                return self.pid in d.get("stopped", [])
            if dead:
                return d.get("id") == self.id
            if time.time() - t0 > seconds:
                return False
            time.sleep(0.1)

    def poll(self):
        if self.returncode is None and ended(self._handle):
            c = wintypes.DWORD()
            k32.GetExitCodeProcess(wintypes.HANDLE(self._handle), ctypes.byref(c))
            self.returncode = c.value
        return self.returncode

    def wait(self, timeout=None):
        t0 = time.time()
        while self.poll() is None:
            if timeout is not None and time.time() - t0 > timeout:
                raise subprocess.TimeoutExpired("Blender", timeout)
            time.sleep(0.05)
        return self.returncode

    def kill(self):
        if self.poll() is None:
            k32.TerminateProcess(wintypes.HANDLE(self._handle), 1)


# ---------------------------------------------------------------- the shared queue
def tickets():
    """{number of the turn.mjs process: is it ours} of the living tickets. ONLY THE NAMES of the files are read (time-process.json), never open one: turn.mjs renames a new version over its ticket, Windows refuses that
    while somebody has the file open, and the turn of another project crashes (turn_test.py, 23 Dec 00:15, in the copy)."""
    table, mine, out = _win.process_table(), (read(DIR / "ticket.json") or {}).get("pid"), {}
    try:
        names = os.listdir(TURN.parent / "queue")
    except OSError:
        return out
    for n in names:
        if n.endswith(".json") and n.count("-") == 1:
            pid = int(n[:-5].split("-")[1])
            if table.get(pid, (0, ""))[1] == "node.exe":
                out[pid] = pid == mine
    return out
