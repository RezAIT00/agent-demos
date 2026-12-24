"""Prove that the queue holds: more jobs at once than there are slots, then one killed job.

  python tools/queue_test.py            about 30 s, in a queue of its own

Checks: never more build and GPU jobs at a time than _blq.POOLS allows, first come first served, below-normal priority, a job whose
caller is killed takes its Blender with it and frees its slot, one agent with many queued jobs does not block another agent, and a job
that asked for the card alone gets it: running jobs finish, nothing else starts, afterwards everybody goes on, also when it was killed.
"""
import argparse
import ctypes
import json
import os
import subprocess
import sys
import time

DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "build", "queue_test")
os.environ["FILM_QUEUE_DIR"] = os.path.join(DIR, "queue")            # its own queue: nobody waits for this test, and it waits for nobody (the jobs only sleep)

import _blq as q                                                     # noqa: E402
import _win                                                          # noqa: E402

DIR = q.ROOT / "build" / "queue_test"

JOB = r'''
import ctypes, json, os, sys, time
name, secs, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
k = ctypes.WinDLL("kernel32"); k.GetCurrentProcess.restype = ctypes.c_void_p; k.GetPriorityClass.argtypes = [ctypes.c_void_p]
d = dict(name=name, pid=os.getpid(), start=time.time(), priority=k.GetPriorityClass(k.GetCurrentProcess()))
json.dump(d, open(os.path.join(out, name + ".start.json"), "w"))
t = time.time()
while time.time() - t < secs and not os.path.exists(os.path.join(out, name + ".go")):      # ends after its time, or when it is told to
    time.sleep(0.05)
d["end"] = time.time()
json.dump(d, open(os.path.join(out, name + ".json"), "w"))
print("[film] job", name, "done")
'''


def spawn(name, pool, secs, agent=None, alone=False):
    args = [sys.executable, str(q.ROOT / "tools" / "bl.py"), "--label", f"queue-test-{name}"]
    if pool == "gpu":
        args += ["--gpu"] + (["--alone"] if alone else [])
    args += [str(DIR / "job.py"), "--", name, str(secs), str(DIR)]
    return subprocess.Popen(args, stdout=open(DIR / f"{name}.out", "w"), stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=_win.NO_WINDOW,
                            env=dict(os.environ, **({"FILM_AGENT": str(agent)} if agent else {})))


def alive(pid):
    h = _win.k32.OpenProcess(_win.SYNCHRONIZE, False, pid)
    if not h:
        return False
    r = _win.k32.WaitForSingleObject(h, 0) != 0
    _win.k32.CloseHandle(h)
    return r


def main():
    argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter).parse_args()
    DIR.mkdir(parents=True, exist_ok=True)
    for f in [*DIR.glob("*"), *DIR.glob("queue/*")]:
        try:
            f.unlink()
        except OSError:
            pass
    (DIR / "job.py").write_text(JOB)
    bad = []
    t0 = time.time()
    nb, ng = q.POOLS["build"] + 1, q.POOLS["gpu"] + 1                 # one more than fits in each pool
    plan = [("g1", "gpu")] + [(f"b{i}", "build") for i in range(1, nb)] + [(f"g{i}", "gpu") for i in range(2, ng + 1)] + [(f"b{nb}", "build")]
    procs = {}
    for name, pool in plan:
        procs[name] = (spawn(name, pool, 5), pool)
        time.sleep(0.25)
    time.sleep(3)
    print(q.status())
    for name, (p, _) in procs.items():
        if p.wait() != 0:
            bad.append(f"job {name} ended with {p.returncode}: {(DIR / (name + '.out')).read_text()[-300:]}")
    runs = {n: json.loads((DIR / f"{n}.json").read_text()) for n, _ in plan if (DIR / f"{n}.json").exists()}
    for pool, cap in q.POOLS.items():
        mine = [runs[n] for n, p in plan if p == pool and n in runs]
        peak = max(sum(r["start"] <= x["start"] < r["end"] for r in mine) for x in mine)
        starts = [r["start"] for r in mine]
        print(f"{pool}: {len(mine)} jobs, at most {peak} at once (limit {cap})")
        if peak > cap:
            bad.append(f"{peak} {pool} jobs ran at once")
        if pool == "gpu" and starts != sorted(starts):
            bad.append("gpu jobs did not start in arrival order")
    last = f"b{nb}"
    if last in runs and runs[last]["start"] < max(r["start"] for n, r in runs.items() if n[0] == "b" and n != last):
        bad.append("the last build job started before an earlier one")
    if any(r["priority"] != _win.BELOW_NORMAL for r in runs.values()):
        bad.append("a Blender did not run at below-normal priority")
    for n, _ in plan:
        if n in runs:
            print(f"  {n}: {runs[n]['start'] - t0:5.1f} s to {runs[n]['end'] - t0:5.1f} s")

    # ---- who comes next, worked out on made-up tickets: long waiting gives an agent one slot, not all of them
    now = time.time()
    tick = lambda seq, agent, waited, state="waiting": dict(rule=2, pool="gpu", label="x", seq=seq, agent=agent, t_enq=now - waited, beat=now, state=state, t_start=now - 60)      # noqa: E731
    live = [tick(1, "A", 900, "running")] + [tick(i, "A", 900) for i in range(2, 7)] + [tick(10, "B", 900), tick(11, "B", 900), tick(20, "C", 5)]
    got = "".join(t["agent"] for t in q._next(live, now))
    print(f"order: A has 1 job running and 5 waiting for 15 minutes, B 2 waiting as long, C one for 5 seconds: {got}")
    if got != "BCBAAAAA":                                                # B before A at one job each, because B has used less; the rule before gave BBAAAAAC
        bad.append(f"order of turns is {got}, should be BCBAAAAA")

    # ---- agent 91 has all slots and more jobs waiting; agent 92 comes last with one job: it must get the first slot that becomes free
    n = q.POOLS["gpu"]
    many = {f"m{i}": spawn(f"m{i}", "gpu", 90, 91) for i in range(1, n + 3)}
    began = lambda: [k for k in [*many, "late"] if (DIR / f"{k}.start.json").exists()]                # noqa: E731
    until = lambda ok: any(ok() or time.sleep(0.1) for _ in range(600))                               # noqa: E731
    until(lambda: len(began()) == n)
    first = began()
    late = spawn("late", "gpu", 90, 92)
    until(lambda: q.status().count(" wait ") == 3)                       # two of 91 and the one of 92
    (DIR / f"{first[0]}.go").touch()                                     # exactly one slot becomes free
    until(lambda: len(began()) > n)
    nxt = [k for k in began() if k not in first]
    print(f"fair turns: agent 91 had {n} jobs running and 2 waiting, agent 92 came last; the next slot went to {', '.join(nxt) or 'nobody'}")
    if nxt != ["late"]:
        bad.append(f"the slot went to {nxt or 'nobody'}, not to the agent that had nothing running")
    for k in [*many, "late"]:
        (DIR / f"{k}.go").touch()
    for p in [late, *many.values()]:
        p.wait(120)

    # ---- kill the caller of a running GPU job; the next one must get the slot and no Blender may be left
    fill = [spawn(f"f{i}", "gpu", 60) for i in range(q.POOLS["gpu"] - 1)]     # keep the other GPU slots busy, so that only the kill frees one
    victim = spawn("k1", "gpu", 120)
    while not (DIR / "k1.start.json").exists() and victim.poll() is None and time.time() - t0 < 600:
        time.sleep(0.2)
    time.sleep(0.3)
    nxt = spawn("k2", "gpu", 1)
    time.sleep(1.5)
    pid = json.loads((DIR / "k1.start.json").read_text())["pid"]
    victim.kill()                       # hard kill: no Python clean-up code gets to run
    tk = time.time()
    while alive(pid) and time.time() - tk < 10:
        time.sleep(0.05)
    if alive(pid):
        bad.append(f"Blender {pid} survived the death of its caller")
    else:
        print(f"killed a caller: its Blender was gone after {time.time() - tk:.1f} s")
    if nxt.wait(120) != 0:
        bad.append("the job queued behind the killed one failed")
    else:
        s = json.loads((DIR / "k2.json").read_text())["start"]
        print(f"the next GPU job was running {s - tk:.1f} s after the kill")
    for p in fill:
        p.kill()

    # ---- the card for one job alone
    t2 = time.time()
    two = [spawn("x1", "gpu", 3), spawn("x2", "gpu", 3)]
    until(lambda: all((DIR / f"{k}.start.json").exists() for k in ("x1", "x2")))
    solo = [spawn("solo", "gpu", 2, 94, alone=True)]
    until(lambda: "queue-test-solo" in q.status())
    solo.append(spawn("dies", "gpu", 90, 94, alone=True))                   # the second reservation is killed, and must not keep the card
    until(lambda: "queue-test-dies" in q.status())
    after = [spawn("y1", "gpu", 1, 95), spawn("y2", "gpu", 1, 96)]
    until(lambda: (DIR / "dies.start.json").exists())
    early = [k for k in ("y1", "y2") if (DIR / f"{k}.start.json").exists()]
    solo[1].kill()
    for p in (*two, solo[0], *after):
        p.wait(60)
    R = {k: json.loads((DIR / f"{k}.json").read_text()) for k in ("x1", "x2", "solo", "y1", "y2") if (DIR / f"{k}.json").exists()}
    cross = [k for k in R if k != "solo" and "solo" in R and R[k]["start"] < R["solo"]["end"] and R[k]["end"] > R["solo"]["start"]]
    print(f"alone: {len(R)} of 5 jobs finished; beside the one that asked for the card ran: {', '.join(cross) or 'nobody'}; {time.time() - t2:.0f} s")
    if len(R) < 5 or cross or early:
        bad.append(f"the card was not kept for one job: finished {sorted(R)}, beside it {cross}, started too early {early}")
    if bad:
        print("QUEUE TEST FAILED")
        for b in bad:
            print("  - " + b)
        return 1
    print(f"QUEUE TEST PASSED in {time.time() - t0:.0f} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
