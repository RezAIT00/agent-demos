"""The command of one turn of ours in the shared queue (tools/_turns.py). Started by turn_keeper.py through {{GPU_QUEUE}}/turn.mjs, never by hand.   _turn_run.py day|gap"""
import os
import subprocess
import sys
import time

import _turns as T
import _win

EMPTY_S, IDLE_S = (float(x) for x in (os.environ.get("FILM_TURN_IDLE") or "60,10").split(","))           # give the turn back when nothing has started after so long (no memory); when nothing more comes after the last job


def main():
    kind = sys.argv[1]
    _win.die_together()
    table, pid, node = _win.process_table(), os.getpid(), None
    for _ in range(6):                                               # the turn.mjs above us: without it this is no turn
        pid = table.get(pid, (0, ""))[0]
        if table.get(pid, (0, ""))[1] == "node.exe":
            node = T._open(pid, 0x100000)
            break
    if not node:
        print("[turn] not inside turn.mjs, nothing starts")
        return 2
    t0 = time.time()
    st = dict(id=f"{int(t0)}-{os.getpid()}", pid=os.getpid(), kind=kind, t0=t0, soft=t0 + (T.SOFT_S if kind == "day" else 0.93 * T.GAP_S), hard=t0 + (T.HARD_S if kind == "day" else T.GAP_S), beat=t0)
    ask = T.DIR / "ask"
    ask.mkdir(parents=True, exist_ok=True)
    for p in ask.iterdir():                                          # of an earlier turn
        if time.time() - p.stat().st_mtime > 60 or not p.name.startswith(st["id"]):
            p.unlink(missing_ok=True)
    T.write(T.DIR / "state.json", st)
    jobs, ran, idle, why, last = [], 0, time.time(), "", 0.0
    while True:
        now = time.time()
        if now - last > 1:
            last = now
            st["beat"], st["jobs"], st["ran"] = now, len(jobs), ran
            T.write(T.DIR / "state.json", st)
        for p in sorted(ask.glob(f"{st['id']}_*.json")):
            d = T.read(p)
            if not d:
                continue
            p.unlink(missing_ok=True)
            client = T._open(d["client"], 0x100000)
            try:
                if not client:
                    continue
                with open(d["log"], "ab") as lf:
                    j = subprocess.Popen(d["cmd"], stdout=lf, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, env=dict(os.environ, **d["env"]), cwd=d["cwd"], creationflags=_win.BELOW_NORMAL | _win.NO_WINDOW)
                jobs.append((j, client))
                ran += 1
                T.write(p.with_suffix(".pid"), dict(pid=j.pid))
            except OSError as e:
                T.write(p.with_suffix(".pid"), dict(error=str(e)))
        for j, client in list(jobs):
            if j.poll() is None and T.ended(client):                 # whoever wanted it is gone
                j.kill()
                j.wait()
            if j.poll() is not None:
                jobs.remove((j, client))
                idle = time.time()
        if T.ended(node):
            why = "turn.mjs has ended"
        elif now > st["hard"]:
            why = "time is up"
        elif not jobs and now > st["soft"]:
            why = "9 minutes" if kind == "day" else "the gap is used"
        elif not jobs and now - idle > (IDLE_S if ran else EMPTY_S):
            why = "nothing more to do" if ran else "nothing could start"
        if why:
            break
        time.sleep(0.1)
    st.update(over=True, why=why, ran=ran, stopped=[j.pid for j, _ in jobs])
    T.write(T.DIR / "state.json", st)                                # first said, then done: a job that is stopped now knows why
    for j, _ in jobs:
        j.kill()
        j.wait()
    with open(T.DIR / "turns.txt", "a", encoding="utf-8") as f:
        f.write(f"{time.strftime('%d %b %H:%M:%S')} {kind}, {time.time() - t0:.0f} s, {ran} jobs, {why}" + (f", {len(jobs)} stopped" if jobs else "") + "\n")
    print(f"[turn] {time.strftime('%H:%M:%S')} our turn ends after {time.time() - t0:.0f} s, {ran} jobs, {why}" + (f", {len(jobs)} stopped" if jobs else ""), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
