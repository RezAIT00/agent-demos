"""Takes our turns on the graphics card in the shared queue of this PC (tools/_turns.py). One of these runs in the background of a thread that keeps a wait open; a second one stands by and takes over when it ends.

  python tools/turn_keeper.py                 run (ends by itself after --hours, default 1.6: background commands of a thread last 2 hours at most, and the last turn may still take 25 minutes)
  python tools/turn_keeper.py --status        what the shared queue and we are doing
  python tools/turn_keeper.py --on 08:15      from now on our renders go through the shared queue; before 08:15 only the opening, in gaps
  python tools/turn_keeper.py --go            normal turns from now on (only on the word of 00)
  python tools/turn_keeper.py --off           as before 23 Dec (only on the word of 00)"""
import argparse
import os
import subprocess
import sys
import time
from datetime import datetime, timedelta

import _blq as q
import _turns as T
import _win

QUIET_S = float(os.environ.get("FILM_TURN_QUIET") or 20)                                     # a gap in the night: nobody has run or waited for so long. Between two turns of the same project there are 2 s
NODE = "node"


def wanted(day):
    """Our waiting renders that a turn would be for."""
    try:
        with q._mutex():
            live = q._live_tickets()
    except TimeoutError:
        return None
    return [t for t in live if t["pool"] == "gpu" and t["state"] == "waiting" and t.get("rule", 0) >= q.SHARED_RULE and not t.get("old_only") and time.time() - t["beat"] <= q.STALE_BEAT_S and (day or t["label"].startswith(T.NIGHT))]


def others():
    return [pid for pid, ours in T.tickets().items() if not ours]


def say(s):
    print(f"[turn] {time.strftime('%H:%M:%S')} {s}", flush=True)


def one_turn(kind):
    """Queue one ticket and stay until its turn is over. Returns (exit code or None when it was taken back, how many jobs ran)."""
    before = (T.read(T.DIR / "state.json") or {}).get("id")
    cap = (T.HARD_S if kind == "day" else T.GAP_S) / 60 + 0.5
    p = subprocess.Popen([NODE, str(T.TURN), "--name", T.NAME, "--max-minutes", f"{cap:.2f}", "--", sys.executable, str(T.ROOT / "tools" / "_turn_run.py"), kind], cwd=str(T.ROOT), creationflags=_win.NO_WINDOW | _win.BELOW_NORMAL)
    T.write(T.DIR / "ticket.json", {"pid": p.pid})
    t0, none = time.time(), None
    while p.poll() is None:
        time.sleep(0.5)
        st = T.read(T.DIR / "state.json") or {}
        if st.get("id") != before:                                   # it has begun
            continue
        w = wanted(kind == "day")
        none = None if w or w is None else none or time.time()
        if kind != "day" and (others() or time.time() - t0 > 8) or none and time.time() - none > 30:       # in the night no ticket of ours waits; nor one that nobody needs any more
            p.kill()                                                 # should it begin this very moment: its command sees that turn.mjs is gone and ends; the others remove the dead ticket by themselves
            p.wait()
            say("ticket taken back: " + ("somebody else was quicker" if not none else "nobody waits any more"))
            return None, 0
    st = T.read(T.DIR / "state.json") or {}
    return p.returncode, st.get("ran", 0) if st.get("id") != before else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--hours", type=float, default=1.6)
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--on", metavar="HH:MM")
    ap.add_argument("--go", action="store_true")
    ap.add_argument("--off", action="store_true")
    a = ap.parse_args()
    if a.on:
        t = datetime.combine(datetime.now().date(), datetime.strptime(a.on, "%H:%M").time())
        if t < datetime.now() - timedelta(hours=12):
            t += timedelta(days=1)
        T.write(T.DIR / "on", {"from": t.timestamp(), "said": f"{datetime.now():%d %b %H:%M}"})
        say(f"our renders go through the shared queue; normal turns from {t:%d %b %H:%M}")
        return 0
    if a.go:
        T.write(T.DIR / "go", {"said": f"{datetime.now():%d %b %H:%M}"})
        say("normal turns from now on")
        return 0
    if a.off:
        for x in ("on", "go"):
            (T.DIR / x).unlink(missing_ok=True)
        say("our renders do not go through the shared queue any more")
        return 0
    if a.status:
        print(status())
        return 0
    T.DIR.mkdir(parents=True, exist_ok=True)
    end, lock, told = time.time() + a.hours * 3600, _win.FileLock(T.DIR / "keeper.lock"), False
    while not lock.try_acquire():
        if not told:
            say("another keeper is at work; this one stands by")
            told = True
        if time.time() > end:
            return 0
        time.sleep(3)
    _win.die_together()
    say("keeper at work")
    quiet = None
    while time.time() < end:
        time.sleep(1)
        T.write(T.DIR / "keeper.json", {"beat": time.time(), "end": end})
        day = T.day()
        if not T.on() or not wanted(day):
            quiet = None
            continue
        if not day:
            if others():
                quiet = None
                continue
            quiet = quiet or time.time()
            w = max(t.get("expect_commit_mb", 0) for t in wanted(day) or [{}])
            if time.time() - quiet < QUIET_S or _win.free_commit_mb() - w < q.keep_mb() or _win.free_ram_mb() < q.FLOOR_MB:
                continue
        elif time.time() + 120 > end:                                # the next keeper takes it: this one would end in the middle
            break
        rc, ran = one_turn("day" if day else "gap")
        quiet = None
        if rc is not None:
            say(f"turn over, code {rc}, {ran} jobs")
        pause = {None: 20, 125: 60, 124: 5}.get(rc, 0 if ran else 20)
        time.sleep(pause)
    lock.release()
    say("keeper ends; start the next one")
    return 0


def status():
    out = [f"shared queue: {'on' if T.on() else 'OFF, our renders do not use it'}" + ("" if not T.on() else ", normal turns" if T.day() else f", until {time.strftime('%H:%M', time.localtime((T.read(T.DIR / 'on') or {}).get('from', 0)))} only the opening, in gaps")]
    k = T.read(T.DIR / "keeper.json")
    lock = _win.FileLock(T.DIR / "keeper.lock")                      # it holds this as long as it lives, also while its ticket waits in the shared queue (23 Dec, 04:17: the beat alone said NOT RUNNING then)
    live = not lock.try_acquire()
    if not live:
        lock.release()
    out.append("keeper: at work" if live else "keeper: NOT RUNNING, no render of ours can start: python tools/turn_keeper.py as a background command")
    c = T.current()
    if c:
        out.append(f"our turn: {time.time() - c['t0']:.0f} s so far, {c.get('jobs', 0)} jobs run in it")
    s = subprocess.run([NODE, str(T.TURN), "--status"], capture_output=True, text=True, encoding="utf-8", errors="replace").stdout      # its own program reads its files
    return "\n".join(out + ["  " + x[:150] for x in s.splitlines()])


if __name__ == "__main__":
    sys.exit(main())
