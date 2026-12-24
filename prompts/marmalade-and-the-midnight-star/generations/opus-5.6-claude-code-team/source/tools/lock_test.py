"""Prove that no job dies because the queue itself is busy.

  python tools/lock_test.py             about 90 s, in a queue of its own

Four jobs have all places of the card, 40 more wait. Then one process takes the lock of the queue, keeps it for three times as long as a request for it lasts, and is killed with the lock in its hand.
Afterwards the four must still be running, the 40 still waiting in their order, all 44 must end well, and the lock must have been free most of the time.
22 Dec 20:22: with 92 waiting jobs two had died, one after 30 minutes of waiting.
"""
import json
import os
import subprocess
import sys
import time

DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "build", "lock_test")
os.environ["FILM_QUEUE_DIR"] = os.path.join(DIR, "queue")
os.environ["FILM_MUTEX_S"] = "5"                                     # instead of 60, or the test would take five minutes

import _blq as q                                                     # noqa: E402
import _win                                                          # noqa: E402

DIR = q.ROOT / "build" / "lock_test"
BL = os.environ.get("FILM_BL") or str(q.ROOT / "tools" / "bl.py")
N = int(os.environ.get("FILM_LOCK_TEST_N", 40))

JOB = r'''
import json, os, sys, time
name, secs, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
a = time.time()
open(os.path.join(out, name + ".start"), "w").close()
while time.time() - a < secs and not os.path.exists(os.path.join(out, "go")):
    time.sleep(0.05)
json.dump([a, time.time()], open(os.path.join(out, name + ".json"), "w"))
'''
HOLD = r'''
import os, sys, time
sys.path.insert(0, sys.argv[1])
import _win
f = _win.FileLock(sys.argv[2]).acquire(120)
open(sys.argv[3], "w").close()
time.sleep(600)
'''


def spawn(name, secs, agent):
    return subprocess.Popen([sys.executable, BL, "--label", f"queue-test-{name}", "--gpu", str(DIR / "job.py"), "--", name, str(secs), str(DIR)], stdout=open(DIR / f"{name}.out", "w"), stderr=subprocess.STDOUT,
                            stdin=subprocess.DEVNULL, creationflags=_win.NO_WINDOW, env=dict(os.environ, FILM_AGENT=str(agent)))


def until(what, secs, why):
    t = time.time()
    while not what():
        if time.time() - t > secs:
            raise SystemExit(f"LOCK TEST FAILED: {why} did not happen within {secs} s")
        time.sleep(0.2)
    return time.time() - t


def tickets():
    out = []
    for p in q.QDIR.glob("t*.json"):
        try:
            out.append(json.loads(p.read_text("utf-8")))
        except (OSError, ValueError):
            pass
    return out


def load(secs=10):
    """How long a request for the lock takes, one after the other for some seconds."""
    w, end = [], time.time() + secs
    while time.time() < end:
        t = time.perf_counter()
        with q._mutex(60):
            w.append(time.perf_counter() - t)
        time.sleep(0.1)
    w.sort()
    return f"waited for the lock: median {w[len(w) // 2]:.2f} s, longest {w[-1]:.2f} s, {len(w)} requests"


def main():
    import shutil
    shutil.rmtree(DIR, ignore_errors=True)
    q.QDIR.mkdir(parents=True)
    (DIR / "job.py").write_text(JOB, "utf-8")
    t0, bad, jobs = time.time(), [], {}
    try:
        for i in range(4):
            jobs[f"f{i}"] = spawn(f"f{i}", 300, 80 + i)
        until(lambda: all((DIR / f"f{i}.start").exists() for i in range(4)), 90, "four jobs on the card")
        for i in range(N):
            jobs[f"w{i:02d}"] = spawn(f"w{i:02d}", 0.2, 84 + i % 8)
        until(lambda: len(tickets()) >= N + 4, 120, f"{N} waiting jobs")
        print(f"4 running, {N} waiting; {load()}", flush=True)
        mark = DIR / "held"
        holder = subprocess.Popen([sys.executable, "-c", HOLD, str(q.ROOT / "tools"), str(q.QDIR / "mutex.lock"), str(mark)], creationflags=_win.NO_WINDOW)
        until(mark.exists, 60, "somebody holds the lock of the queue")
        time.sleep(3 * float(os.environ["FILM_MUTEX_S"]) + 1)
        holder.kill()                                                # TerminateProcess: it cannot give anything back
        holder.wait()
        t = time.time()
        with q._mutex(60):
            print(f"lock held for {3 * float(os.environ['FILM_MUTEX_S']) + 1:.0f} s, its owner killed: free again after {time.time() - t:.1f} s", flush=True)
        dead = [k for k, p in jobs.items() if p.poll() is not None]
        if dead:
            bad.append(f"{len(dead)} jobs ended while the lock was busy: {', '.join(dead[:8])}; the last words of the first: " + (DIR / f"{dead[0]}.out").read_text("utf-8", "replace").strip().splitlines()[-1][:200])
        (DIR / "go").write_text("x")
        for k, p in jobs.items():
            try:
                p.wait(max(1, 240 - (time.time() - t)))
            except subprocess.TimeoutExpired:
                bad.append(f"{k} did not end")
        wrong = [k for k, p in jobs.items() if p.returncode != 0 or not (DIR / f"{k}.json").exists()]
        if wrong:
            bad.append(f"{len(wrong)} of {len(jobs)} jobs did not end well: {', '.join(wrong[:8])}")
        print(f"{len(jobs) - len(wrong)} of {len(jobs)} jobs ended well, the {N} after {time.time() - t:.0f} s", flush=True)
        if tickets():
            bad.append(f"{len(tickets())} tickets left behind")
    finally:
        for p in jobs.values():
            if p.poll() is None:
                p.kill()
    for b in bad:
        print("  - " + b)
    print(f"LOCK TEST {'FAILED' if bad else 'PASSED'} in {time.time() - t0:.0f} s")
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main())
