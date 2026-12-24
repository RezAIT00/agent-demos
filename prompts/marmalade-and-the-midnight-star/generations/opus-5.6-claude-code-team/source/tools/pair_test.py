"""Prove what the two processes of the film render do when another program takes the memory in the middle of a shot. Memory is taken away on paper, inside this test only; nothing on the PC is touched.

  python tools/pair_test.py             the made-up Blender: no card, no Blender, eight stories side by side, each in a folder and a queue of its own. render_film.py, the queue and the disk are the real ones
  python tools/pair_test.py --real      the same with Blender on the test shot TST001, 24 frames; it waits until there is memory for both, through the queue like every other render

Checked in every case: all frames are there and whole, none is reported as failed, every frame has its line, no half file is left, the first process is not disturbed by the second.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

os.environ["FILM_FREEZE"] = os.devnull + ".none"                      # the freeze before the film is for the film, not for tests
REAL = "--real" in sys.argv
ROOT = Path(__file__).resolve().parent.parent
CASES = [6, 7, 6, 6, 6, 6, 6, 6]                                     # how many checks each story must report
CASE = next((int(a[7:]) for a in sys.argv[1:] if a.startswith("--case=")), None)
WORK = ROOT / "build" / "pair_test" / ("real" if REAL else f"{CASE or 0}")
FAKE = '''
import json, os, random, struct, sys, time, zlib
from pathlib import Path
J = json.loads(Path(sys.argv[1]).read_text("utf-8"))
tmp = Path(J["tmp"]); tmp.mkdir(parents=True, exist_ok=True)
def chunk(k, b): return struct.pack(">I", len(b)) + k + b + struct.pack(">I", zlib.crc32(k + b))
def png(f):
    r = random.Random(f); w, h = 64, 28
    raw = b"".join(b"\\0" + r.randbytes(w * 6) for _ in range(h))
    return b"\\x89PNG\\r\\n\\x1a\\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 16, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")
stats, die = {}, Path(os.environ["PAIR_DIE"])
time.sleep(0.6)
for i, f in enumerate(J["frames"]):
    b, p = png(f), tmp / f"{f:04d}.png"
    with open(p, "wb") as o:
        o.write(b[:len(b) // 2]); o.flush(); time.sleep(0.4)
        if die.exists(): sys.exit(11)
        o.write(b[len(b) // 2:])
    with open(J["log"], "a") as o: o.write(json.dumps(dict(f=f, shot="TST001", shutter=0.5, samples=8, seconds=0.3, at=time.strftime("%Y-%m-%d %H:%M:%S"))) + "\\n")
    os.replace(p, J["out"].format(f=f)); stats[f] = 0.3
    if i % 12 == 11 or i == len(J["frames"]) - 1:
        t = Path(J["stats"] + ".tmp"); t.write_text(json.dumps(dict(stats=stats, done=False))); os.replace(t, J["stats"])
'''
if not REAL:
    os.environ["FILM_QUEUE_DIR"] = str(WORK / "queue")
os.environ.pop("FILM_JOB_ID", None)

import encode                                                        # noqa: E402
import render_film as R                                              # noqa: E402
F, q = R.F, R.F.q
bad = []


def check(name, ok, seen=""):
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f": {seen}" if seen != "" else ""), flush=True)
    if not ok:
        bad.append(name)


class Paper:
    """The memory of the PC on paper: `total` GB can be promised while nothing of ours runs, every Blender of the pair holds `each`, another program holds what other(seconds since both ran) says."""

    def __init__(self, total, each, other):
        self.total, self.each, self.other, self.t_both, self.low, self.under, self.procs = total, each, other, None, 1e9, 0.0, []
        self.last, self.most, self.dies, self.again = time.time(), 0, None, False

    def ours(self):
        n = sum(p.poll() is None and time.time() - p.born > 0.3 for p in self.procs)
        self.most = max(self.most, n)
        if n >= 2 and self.t_both is None:
            self.t_both = time.time()
        self.again |= n >= 2 and len(self.procs) > 2
        return n

    def free(self):
        n = self.ours()
        c = self.total - n * self.each - (self.other(time.time() - self.t_both) if self.t_both else 0)
        now = time.time()
        if c < 0:
            self.under += min(1, now - self.last)
        self.last, self.low = now, min(self.low, c)
        if self.dies:
            (self.dies.touch if c < 0 and n else lambda: self.dies.unlink(missing_ok=True))()
        return c * 1024


def play(name, total, other, each=18.6, frames=48, crash=False, pause=1.0):
    """One film render of TST001 with this story. Returns (exit code, progress, paper, memory object, seconds)."""
    out = f"pair_test_{'real' if REAL else f'paper{CASE or 0}'}"
    folder = ROOT / "renders" / out
    shutil.rmtree(folder, ignore_errors=True)
    WORK.mkdir(parents=True, exist_ok=True)
    fake = WORK / "fake.py"
    fake.write_text(FAKE, "utf-8")
    P = Paper(total, each, other)
    die = WORK / "die"
    die.unlink(missing_ok=True)
    os.environ["PAIR_DIE"] = str(die)
    P.dies = die if crash else None
    kept = {k: getattr(q._win, k) for k in ("free_commit_mb", "free_ram_mb", "commit_limit_mb", "process_commit_mb", "commit_of", "free_vram_mb")}
    popen, mems = subprocess.Popen, []

    class Shim:                                                      # the subprocess module as _blq.py sees it
        def __getattr__(self, k):
            return getattr(subprocess, k)

        @staticmethod
        def Popen(cmd, **kw):
            if not REAL:
                cmd = [sys.executable, str(fake), cmd[-1]]
            p = popen(cmd, **kw)
            p.born = time.time()
            P.procs.append(p)
            return p
    old = q.subprocess, q.expect_commit, F.assemble, F.incomplete, R.Memory.PAUSE_S, R.Memory.__init__, q.holes
    began = R.Memory.__init__

    def init(self):
        began(self)
        mems.append(self)
    q.subprocess, R.Memory.PAUSE_S, R.Memory.__init__ = Shim(), pause, init
    remote = R.T.Remote

    class Seen(remote):                                              # in our turns on the shared card the runner starts Blender, not this process
        def __init__(self, *a, **k):
            super().__init__(*a, **k)
            self.born = time.time()
            P.procs.append(self)
    R.T.Remote = Seen
    if REAL:                                                         # what is really there, minus what the story takes; the queue of the others sees nothing of it
        q._win.free_commit_mb = lambda: kept["free_commit_mb"]() - (P.ours(), P.other(time.time() - P.t_both) * 1024 if P.t_both else 0)[1]
    else:
        q._win.free_commit_mb, q._win.free_ram_mb, q._win.commit_limit_mb = P.free, (lambda: 40 * 1024), (lambda: 95.6 * 1024)
        q._win.commit_of = lambda pid: (each * 1024,) * 2 if any(p.pid == pid and p.poll() is None and time.time() - p.born > 0.3 for p in P.procs) else (0, 0)
        q._win.process_commit_mb, q._win.free_vram_mb = (lambda h: (each * 1024, each * 1024)), (lambda: 24 * 1024)
        q.expect_commit, q.RESERVE_LIMIT_MB, encode.check = (lambda *a, **k: each * 1024), 1e9, (lambda *a: [])
        blend = WORK / "TST001.blend"
        blend.write_bytes(b"x")
        Path(f"{blend}.json").write_text(json.dumps(dict(deps={}, assets={})), "utf-8")
        F.assemble, F.incomplete, q.holes = (lambda sid, *a, **k: (True, blend, dict(deps={}, assets={}))), (lambda rep: ""), (lambda b: "")
    argv, sys.argv = sys.argv, ["render_film.py", "--shots", "TST001", "--frames", f"1-{frames}", "--out", out, "--samples", "8", "--chunk", "200", "--share"] + ([] if REAL and "--alone" not in sys.argv else ["--alone"])
    t0 = time.time()
    print(f"\n=== {name}", flush=True)
    try:
        code = R.main()
    finally:
        sys.argv = argv
        R.T.Remote = remote
        q.subprocess, q.expect_commit, F.assemble, F.incomplete, R.Memory.PAUSE_S, R.Memory.__init__, q.holes = old
        for k, v in kept.items():
            setattr(q._win, k, v)
    prog = json.loads((folder / "progress.json").read_text("utf-8"))
    lines = R.FrameLog._lines(folder / "frames.jsonl")
    want = range(1, frames + 1)
    check("  the render ends well", code == 0 and prog["state"] == "done", (code, prog["state"]))
    check("  every frame is there and whole", all(R.fault(folder / f"f_{f:04d}.png") is None for f in want), f"{sum((folder / f'f_{f:04d}.png').exists() for f in want)} of {frames}")
    check("  no frame counts as failed", prog["failed_frames"] == [], prog["failed_frames"])
    check("  every frame has its line", {x["f"] for x in lines} == set(want), len(lines))
    check("  no half file is left", not list((ROOT / "build/jobs/render").glob(f"{os.getpid()}_*")) and not list(folder.glob("*.tmp")))
    m = mems[0]
    gave = [(k + 1, left) for _, k, left in m.log]
    print(f"      highest number at a time {P.most}, starts {len(P.procs)}, gave way: {gave or 'nobody'}; lowest on paper {P.low if P.low < 1e8 else 0:.1f} GB, {P.under:.1f} s below zero; {time.time() - t0:.0f} s", flush=True)
    shutil.rmtree(folder, ignore_errors=True)
    return code, prog, P, m, time.time() - t0


def grow(gb, a, b, rise=1.0):
    """This many GB from second a to b, taken within `rise` seconds."""
    return lambda t: 0 if t < a or t > b else gb * min(1, (t - a) / rise)


def story0():
    *_, P, m, _ = play("nothing happens, 44 GB free", 44.3, lambda t: 0)
    check("  both run, nobody gives way", P.most == 2 and not m.log, (P.most, m.log))


def story1():
    *_, P, m, _ = play("another program takes 11 GB for 4 seconds, 44 GB free", 44.3, grow(11, 1, 5))
    check("  only the second gives way, once, and comes back", [k for _, k, _ in m.log] == [1] and P.most == 2, m.log)
    check("  it stays away while the 11 GB are gone", len(P.procs) == 3 and P.again, f"{len(P.procs)} starts, both together again: {P.again}")


def story2():
    *_, P, m, _ = play("the same slowly, over 5 seconds", 44.3, grow(11, 1, 9, 5.0))
    check("  only the second gives way, and on paper there is always something left", [k for _, k, _ in m.log] == [1] and P.low > 0, f"{P.low:.1f} GB")


def story3():
    *_, P, m, _ = play("another program takes 11 GB and keeps them", 44.3, grow(11, 1, 1e9))
    check("  the second waits until the first has done its part, then it does its own", [k for _, k, _ in m.log] == [1] and len(P.procs) == 3)


def story4():
    *_, P, m, _ = play("another program takes 35 GB for 8 seconds: not enough for one", 44.3, grow(35, 1, 9, 2.0))
    check("  both give way and both come back", {k for _, k, _ in m.log} == {0, 1}, [k for _, k, _ in m.log])


def story5():
    *_, P, m, _ = play("the same at once, and Blender crashes over it", 44.3, grow(35, 1, 8, 0.01), crash=True)
    check("  a crash without memory is not the fault of the frame", {k for _, k, _ in m.log} == {0, 1}, [k for _, k, _ in m.log])


def story6():
    *_, P, m, _ = play("a program that takes and returns 11 GB every 4 seconds", 44.3, lambda t: 11 if 1 < t % 4 < 3 else 0, pause=6.0)
    check("  the second does not come and go with it", len(m.log) <= 4, f"gave way {len(m.log)} times")


def story7():
    *_, P, m, _ = play("60 GB free, 11 GB are taken", 60, grow(11, 1, 1e9, 0.5))
    check("  there is room for that, nobody gives way", not m.log, m.log)


def paper():
    q.QDIR.mkdir(parents=True, exist_ok=True)
    [story0, story1, story2, story3, story4, story5, story6, story7][CASE]()


def all_stories():
    """Each in a process of its own. A story that breaks off early is no success, whatever it said before."""
    q._win.die_together()
    t0, outs = time.time(), {}
    ps = [subprocess.Popen([sys.executable, __file__, f"--case={k}"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace") for k in range(len(CASES))]
    ts = [threading.Thread(target=lambda k=k, p=p: outs.__setitem__(k, p.communicate()[0])) for k, p in enumerate(ps)]
    [t.start() for t in ts], [t.join() for t in ts]
    for k, p in enumerate(ps):
        lines = [x for x in outs[k].splitlines() if x.startswith(("PASS", "FAIL"))]
        good = p.returncode == 0 and len(lines) == CASES[k] and all(x.startswith("PASS") for x in lines)
        print("\n".join(x for x in outs[k].splitlines() if x.startswith(("===", "PASS", "FAIL", "      highest"))))
        if not good:
            bad.append(f"story {k}")
            print(f"--- story {k}: {len(lines)} of {CASES[k]} checks, exit code {p.returncode}\n{outs[k][-1500:]}")
    print(f"{sum(CASES)} checks in {time.time() - t0:.0f} s")

def real():
    need = 2 * q.expect_commit("gpu", "pair_test_real-TST001", F.shot_blend("TST001")) + q.keep_mb() + 1024      # both must run at the same time, or there is nothing to see
    t0 = time.time()
    while q.left_to_promise() < need:
        if time.time() - t0 > 3 * 3600:
            print(f"NOT DONE: never {need / 1024:.0f} GB left to promise in three hours")
            sys.exit(3)
        time.sleep(2)
    print(f"{time.strftime('%H:%M:%S')} {q.left_to_promise() / 1024:.0f} GB can be promised, {need / 1024:.0f} are needed for both", flush=True)
    *_, P, m, _ = play("TST001 with Blender; when both have run for 25 seconds, all but 1 GB is gone for 40 seconds (on paper)", 0, lambda t: max(0, KEPT() / 1024 - 1) if 25 < t < 65 else 0, frames=48, pause=5)
    check("  the second gave way and came back", 1 in [k for _, k, _ in m.log], m.log)


KEPT = q._win.free_commit_mb

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--real", action="store_true")
    ap.add_argument("--alone", action="store_true", help="with --real: have the card for itself, only when 00 has given it")
    ap.add_argument("--case", type=int, help="one of the eight stories, 0 to 7")
    ap.parse_args()
    threading.excepthook = lambda a: (bad.append("thread"), sys.__excepthook__(a.exc_type, a.exc_value, a.exc_traceback))
    try:
        real() if REAL else all_stories() if CASE is None else paper()
    finally:
        shutil.rmtree(WORK, ignore_errors=True)
    print(f"\nPAIR TEST {'FAILED: ' + '; '.join(bad) if bad else 'PASSED'}")
    sys.exit(1 if bad else 0)
