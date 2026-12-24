"""Prove that our renders take turns in the shared queue of this PC as they should (tools/_turns.py). With a copy of {{GPU_QUEUE}}/turn.mjs in a folder of its own, a queue of our own beside the real one, made-up
renders and short turns; no card, no Blender, nothing of the real queues is touched. Six parts that share nothing run side by side, each with its own folder, queue and copy: about a minute.

  python tools/turn_test.py            all of them
  python tools/turn_test.py night      one: basic, stopped, late, night, builds, film, side, limit, again, run, join, side_again or beside"""
import json
import os
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

os.environ["FILM_FREEZE"] = os.devnull + ".none"                      # the freeze before the film is for the film, not for tests
ROOT = Path(__file__).resolve().parent.parent
PARTS = {"basic": 7, "stopped": 3, "late": 1, "night": 4, "builds": 2, "film": 4, "side": 8, "limit": 3, "again": 6, "run": 5, "join": 6, "side_again": 5, "beside": 3}       # how many checks each must report: a part that breaks off early is no success
PART = next((a for a in sys.argv[1:] if a in PARTS), None)
if not PART:                                                         # start them all, show what they say
    import _win
    _win.die_together()
    t0 = time.time()
    ps = {n: subprocess.Popen([sys.executable, __file__, n], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace") for n in PARTS}
    outs, wrong = {}, []
    ts = [threading.Thread(target=lambda n=n, p=p: outs.__setitem__(n, p.communicate()[0])) for n, p in ps.items()]      # all are read at once, or a full pipe would stop one
    [t.start() for t in ts], [t.join() for t in ts]
    for n, p in ps.items():
        lines = [x for x in outs[n].splitlines() if x.startswith(("PASS", "FAIL"))]
        good = p.returncode == 0 and len(lines) == PARTS[n] and all(x.startswith("PASS") for x in lines)
        print(f"--- {n}: {len(lines)} of {PARTS[n]} checks" + ("" if good else f", exit code {p.returncode}\n{outs[n][-1500:]}"))
        print("\n".join(lines))
        wrong += [] if good else [n]
    print(f"\n{'TURN TEST PASSED' if not wrong else 'TURN TEST FAILED: ' + ', '.join(wrong)}, {sum(PARTS.values())} checks in {time.time() - t0:.0f} s", flush=True)
    sys.exit(bool(wrong))
WORK = ROOT / "build" / "turn_test" / PART
shutil.rmtree(WORK, ignore_errors=True)
(WORK / "gpu").mkdir(parents=True)
shutil.copy2("{{GPU_QUEUE}}/turn.mjs", WORK / "gpu" / "turn.mjs")
os.environ.update(FILM_QUEUE_DIR=str(WORK / "queue"), FILM_TURN=str(WORK / "gpu" / "turn.mjs"), FILM_TURN_TIMES="14,22,9,1", FILM_TURN_IDLE="8,2", FILM_TURN_QUIET="3")
os.environ.pop("FILM_JOB_ID", None)

import _turns as T                                                   # noqa: E402
import render_film as R                                              # noqa: E402
import _win                                                          # noqa: E402
F, q = R.F, R.F.q
LOG = WORK / "journal"                                               # a file per job: two that write to one at the same moment lose a line
LOG.mkdir()
JOB = WORK / "job.py"
JOB.write_text('''
import os, sys, time
sys.path.insert(0, r"%s")
import _win
t, p, chain = _win.process_table(), os.getpid(), []
while p in t and len(chain) < 12:
    chain.append(t[p][1]); p = t[p][0]
def note(s):
    with open(rf"%s/{os.getpid()}.txt", "a") as f: f.write(f"{time.time():.2f} {sys.argv[1]} {s} {'node.exe' in chain} {os.environ.get('SECRET_OF_AN_AGENT', '-')}\\n")
note("begin"); print("hello from", sys.argv[1], flush=True)
time.sleep(float(sys.argv[2])); note("end"); sys.exit(int(sys.argv[3]) if len(sys.argv) > 3 else 0)
''' % (ROOT / "tools", LOG), "utf-8")
CLIENT = WORK / "client.py"
CLIENT.write_text('''
import sys
sys.path.insert(0, r"%s")
import _blq as q
name, secs, rc = sys.argv[1], sys.argv[2], sys.argv[3]
r = q.run_blender("x", raw=[sys.executable, r"%s", name, secs, rc], pool="gpu" if sys.argv[5] == "gpu" else "build", threads=8 if sys.argv[5] == "wide" else None, label=name, expect_mb=100, show="all", expect_s=float(sys.argv[4]))
print("RESULT", r.rc)
''' % (ROOT / "tools", JOB), "utf-8")
bad, seen = [], dict(most=0, both=0, stop=False, waited=0)


def check(name, ok, got=""):
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f": {got}" if got != "" else ""), flush=True)
    if not ok:
        bad.append(name)


def watch():
    while not seen["stop"]:
        ours = [p for p in T.tickets() if p not in foreign]
        seen["most"] = max(seen["most"], len(ours))
        seen["waited"] += bool(ours) * 0.1
        time.sleep(0.1)


def client(name, secs, rc=0, expect=None, agent="1", pool="gpu"):
    return subprocess.Popen([sys.executable, str(CLIENT), name, str(secs), str(rc), str(expect or secs + 1), pool], stdout=open(WORK / f"{name}.txt", "w"), stderr=subprocess.STDOUT, env=dict(os.environ, FILM_AGENT=agent, SECRET_OF_AN_AGENT="secret"))


foreign = set()


def kill_turn():
    """What the shared queue does at 15 minutes: the command below turn.mjs with everything in it."""
    table, ours = _win.process_table(), [p for p in T.tickets() if p not in foreign]
    for pid, (parent, _) in table.items():
        if parent in ours:
            subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], capture_output=True)


def other(name, secs):
    p = _other(name, secs)
    foreign.add(p.pid)
    return p


def _other(name, secs):
    return subprocess.Popen(["node", str(T.TURN), "--name", name, "--", sys.executable, str(JOB), name, str(secs)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def keeper():
    return subprocess.Popen([sys.executable, str(ROOT / "tools" / "turn_keeper.py"), "--hours", "0.5"], stdout=open(WORK / "keeper.txt", "a"), stderr=subprocess.STDOUT)


def journal(name=None):
    rows = sorted((x.split() for p in LOG.glob("*.txt") for x in p.read_text().splitlines()), key=lambda r: float(r[0]))
    return [r for r in rows if name is None or r[1] == name]


def said(name):
    return (WORK / f"{name}.txt").read_text(errors="replace")


def spans():
    out, open_ = [], {}
    for t, n, what, *_ in journal():
        if what == "begin":
            open_[n] = float(t)
        else:
            out.append((n, open_.pop(n), float(t)))
    return out


def fresh():
    for p in LOG.glob("*.txt"):
        p.unlink(missing_ok=True)
    seen.update(most=0, waited=0)


def turns():
    """(length, jobs stopped by us at the hard end) of every turn that ended by itself."""
    out = []
    for x in (T.DIR / "turns.txt").read_text().splitlines():
        out.append((float(x.split(", ")[1][:-2]), "stopped" in x))
    return out


def side():
    film(two=True)


def limit():
    """--turns 1: one turn, then it ends and says that it is not finished."""
    film(turns_=1)


def again():
    film(repeat=True)


def side_again():
    film(repeat="side")


def beside():
    """While the film has the card for itself, the movie of a finished shot is made beside it, and nothing else."""
    keeper()
    code = "import sys; sys.path.insert(0, r'%s'); import _blq as q; r = q.run_blender('x', raw=[sys.executable, r'%s', 'shot', '9', '0'], pool='gpu', label='shot', expect_mb=100, show='all', expect_s=10, alone='film', threads=4)" % (ROOT / "tools", JOB)
    env = dict(os.environ, FILM_AGENT="1")
    p = subprocess.Popen([sys.executable, "-c", code], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
    while not journal("shot"):
        time.sleep(0.1)
    run_ = lambda name, *words, agent="1": subprocess.Popen([sys.executable, str(ROOT / "tools" / "turn.py"), "--seconds", "3", *words, "--", "python", str(JOB), name, "2"], env=dict(env, FILM_AGENT=agent), stdout=open(WORK / f"{name}.txt", "w"), stderr=subprocess.STDOUT)          # noqa: E731
    a, b = run_("movie", "--beside", "film"), run_("other", agent="2")
    [x.wait(60) for x in (p, a, b)]
    t = {n: (x, y) for n, x, y in spans()}
    check("the movie of a finished shot is made while the other shot is rendered", t["shot"][0] < t["movie"][0] and t["movie"][1] < t["shot"][1], {k: [round(x - t["shot"][0], 1) for x in v] for k, v in t.items()})
    check("  a job of somebody else waits until the card is free", t["other"][0] >= t["shot"][1])
    check("  both end well", a.returncode == 0 and b.returncode == 0, (a.returncode, b.returncode))


def join():
    """deliver/FILM_SO_FAR.mp4 from small pictures: each has a grey of its own, the sound has a click at every cut."""
    import wave
    import encode as E
    import numpy as np
    from PIL import Image
    folder, home = ROOT / "renders" / "turn_test_join", ROOT / "deliver" / "shots_turn_test_join"
    [shutil.rmtree(x, ignore_errors=True) for x in (folder, home)]
    folder.mkdir(parents=True)
    ids = {"SH010": (1, 25), "SH020": (26, 49), "SH030": (50, 80), "SH040": (81, 92)}
    F.shots.IDS = list(ids)
    F.shots.shot = lambda sid: type("S", (), dict(id=sid, first=ids[sid][0], last=ids[sid][1], frames=range(ids[sid][0], ids[sid][1] + 1)))()
    grey = lambda f: 30 + (f * 37) % 190                            # noqa: E731
    for f in range(1, 93):
        Image.new("RGB", (320, 134), (grey(f),) * 3).save(folder / f"f_{f:04d}.png")
    snd = np.zeros((48000 * 5, 2), "<i2")
    for t in (25, 49, 80):
        snd[t * 2000:t * 2000 + 480] = (12000 * np.sin(np.arange(480) * 2 * np.pi / 48))[:, None]
    with wave.open(str(WORK / "mix.wav"), "wb") as w:
        w.setnchannels(2), w.setsampwidth(2), w.setframerate(48000), w.writeframes(snd.tobytes())
    make = lambda sid: E.encode(folder, *ids[sid], home / f"{sid}.mp4", 14, 0, WORK / "mix.wav", "veryfast")          # noqa: E731
    ts = [threading.Thread(target=make, args=(x,)) for x in ("SH010", "SH020", "SH040")]
    [t.start() for t in ts], [t.join() for t in ts]
    out = WORK / "so_far.mp4"
    film, text = E.so_far(folder, WORK / "mix.wav", out)
    check("the film so far: the first two shots, not the one behind the gap", film == out and "SH010 to SH020, 49 pictures" in text, text)
    make("SH030")
    film, text = E.so_far(folder, WORK / "mix.wav", out)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(out), "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
    got = np.frombuffer(raw, "u1").reshape(-1, 134, 320).mean((1, 2))
    lum = [16 + grey(f) * 219 / 255 for f in range(1, 93)]
    off = min(max(abs(got[k] - x[k]) for k in range(len(got))) for x in (lum, [grey(f) for f in range(1, 93)])) if len(got) == 92 else 99
    check("  with the gap filled all four, every picture in its place", film == out and len(got) == 92 and off < 3, (text, len(got), round(float(off), 1)))
    pcm = np.abs(np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(out), "-map", "0:a", "-ac", "1", "-f", "s16le", "-"], capture_output=True).stdout, "<i2").astype("f"))
    loud = np.flatnonzero(pcm > 5000)
    first = [int(x) for i, x in enumerate(loud) if i == 0 or x - loud[i - 1] > 4000]
    check("  the sound is in time at every cut, without a seam", len(first) == 3 and all(abs(a - t * 2000) < 240 for a, t in zip(first, (25, 49, 80))), [round(a / 48 - t * 2000 / 48, 1) for a, t in zip(first, (25, 49, 80))])
    time.sleep(0.05)
    os.utime(folder / "f_0060.png")
    film, text = E.so_far(folder, WORK / "mix.wav", out)
    check("  a shot that is made again is not shown in its old version", film == out and "SH010 to SH020" in text, text)
    with open(out, "rb"):
        held, F._win.replace_retry = F._win.replace_retry, lambda a, b, s=60, real=F._win.replace_retry: real(a, b, 0.5)
        film, text = E.so_far(folder, WORK / "mix.wav", out)
        F._win.replace_retry = held
    check("  open in a player: the older one stays, and it is said", film is None and "open in a player" in text and out.exists() and not list(WORK.glob("tmp*so_far*")), text)
    (home / "SH010.mp4").unlink()
    film, text = E.so_far(folder, WORK / "mix.wav", out)
    check("  nothing yet: it says so", film is None and "no movie yet" in text, text)
    [shutil.rmtree(x, ignore_errors=True) for x in (folder, home)]


def run():
    """film_run.py: a render that crashes, one that brings nothing, one that is stopped; and a keeper that dies. The render itself is made up."""
    folder, fake = ROOT / "renders" / "turn_test_run", WORK / "render.py"
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    fake.write_text('''
import json, os, sys, time
from pathlib import Path
d = Path(r"%s"); n = len(list(d.glob("start_*"))) + 1
(d / f"start_{n}").write_text(" ".join(sys.argv[1:])); (d / "STOP").unlink(missing_ok=True)
what = (d / "story").read_text().split()[n - 1]
if what in ("crash", "done"): (d / f"f_{n:04d}.png").write_bytes(b"x")
(d / "progress.json").write_text(json.dumps(dict(state="done" if what == "done" else "running")))
if what == "long":
    while not (d / "STOP").exists(): time.sleep(0.1)
    sys.exit(0)
time.sleep(0.5); sys.exit(0 if what == "done" else 1)
''' % folder, "utf-8")
    os.environ.update(FILM_RUN_RENDER=str(fake), FILM_RUN_PAUSE="0.5")
    out = WORK / "run.txt"

    def go(story, *words):
        for x in folder.glob("*"):
            x.unlink() if x.name != "run.lock" else None
        (folder / "story").write_text(story)
        return subprocess.Popen([sys.executable, str(ROOT / "tools" / "film_run.py"), "--", "--out", folder.name, *words], stdout=open(out, "w"), stderr=subprocess.STDOUT)
    starts = lambda: len(list(folder.glob("start_*")))              # noqa: E731
    p = go("crash crash vain crash done")
    check("the render crashes four times, once without a new picture: it goes on by itself until the film is complete", p.wait(60) == 0 and starts() == 5, (p.returncode, starts()))
    p = go("vain " * 9)
    check("  nothing new in five starts: it gives up and says so", p.wait(60) == 1 and starts() == 5 and "FAILED: 5 starts" in out.read_text("utf-8", errors="replace"), (p.returncode, starts()))
    p = go("long done")
    while not starts():
        time.sleep(0.05)
    second = subprocess.run([sys.executable, str(ROOT / "tools" / "film_run.py"), "--", "--out", folder.name], capture_output=True, text=True)
    check("  a second one is sent away", second.returncode == 1 and "runs already" in second.stdout and starts() == 1, second.stdout[-100:])
    lock = T.DIR / "keeper.lock"
    t0 = time.time()
    while not _win.is_locked(lock) and time.time() - t0 < 20:
        time.sleep(0.1)
    table = _win.process_table()
    kids = [pid for pid, (parent, _) in table.items() if parent == p.pid]
    held = _win.is_locked(lock)
    ks = [k for k in kids if "turn_keeper" in subprocess.run(["powershell", "-NoProfile", "-Command", f"(Get-CimInstance Win32_Process -Filter 'ProcessId={k}').CommandLine"], capture_output=True, text=True).stdout]
    for k in ks:
        subprocess.run(["taskkill", "/PID", str(k), "/T", "/F"], capture_output=True)
    time.sleep(0.2)
    t0 = time.time()
    while not _win.is_locked(lock) and time.time() - t0 < 20:
        time.sleep(0.1)
    check("  it keeps a keeper alive: one that is killed is replaced", held and len(ks) == 1 and _win.is_locked(lock) and time.time() - t0 < 10, (held, len(ks), round(time.time() - t0, 1)))
    (folder / "STOP").write_text("stop")
    check("  --stop is a stop: it does not start again", p.wait(30) == 0 and starts() == 1 and not _win.is_locked(folder / "run.lock"), (p.returncode, starts()))
    shutil.rmtree(folder, ignore_errors=True)


def film(two=False, turns_=0, repeat=False):
    """The film with a made-up Blender: 48 pictures over several turns, one of them killed from outside in the middle. two: SH010 and SH020 side by side, and for a while the memory is gone."""
    env = dict(os.environ)
    import pair_test as P
    os.environ.clear()
    os.environ.update(env, PAIR_DIE=str(WORK / "never"), FILM_AGENT="7")
    fake, folder = WORK / "fake.py", ROOT / "renders" / f"turn_test{'_side' if two else '_limit' if turns_ else f'_again_{repeat}' if repeat else ''}"
    want = [*range(1, 47), *range(481, 527)] if two else [*range(1, 61 if turns_ else 49)] if not repeat else [*range(1, 13), *range(481, 493), *range(625, 637)]
    fake.write_text(P.FAKE.replace('p = png(f), tmp', 'p = png(f), tmp').replace("stats[f] = 0.3", "stats[f] = 0.3; open(rf'%s/{os.getpid()}.txt', 'a').write(f'{f} {time.time():.2f} {sys.argv[2]}\\n')" % (WORK / "made")), "utf-8")
    (WORK / "made").mkdir()
    shutil.rmtree(folder, ignore_errors=True)
    began = T.Remote.__init__
    T.Remote.__init__ = lambda self, cmd, env, log, cwd: began(self, [sys.executable, str(fake), cmd[-1], cmd[cmd.index("-t") + 1]], dict(env, FILM_PAIR=os.environ["PAIR_DIE"]), log, cwd)
    fake.write_text(fake.read_text("utf-8").replace('os.environ["PAIR_DIE"]', 'os.environ["FILM_PAIR"]'), "utf-8")
    blend = WORK / "TST001.blend"
    blend.write_bytes(b"x")
    Path(f"{blend}.json").write_text(json.dumps(dict(deps={}, assets={})), "utf-8")
    F.assemble, F.incomplete, q.holes = (lambda sid, *a, **k: (True, blend, dict(deps={}, assets={}))), (lambda rep: ""), (lambda b: "")
    q.expect_commit = lambda *a, **k: 1000
    import encode
    encode.check = lambda *a: []
    killed, short = [], []
    free = q._win.free_commit_mb

    def killer():
        while len(list(folder.glob("f_*.png"))) < 20:
            time.sleep(0.05)
        killed.append(time.time())
        kill_turn()
        if two:                                                      # on paper another program takes nearly everything while both run; there is enough for one
            t0 = len(list(folder.glob("f_*.png")))
            while len(list(folder.glob("f_*.png"))) < t0 + 12:
                time.sleep(0.05)
            short.append(time.time())
            q._win.free_commit_mb = lambda: (q.GIVE_WAY_MB + q.LAST_MB) / 2
            time.sleep(4)
            q._win.free_commit_mb = free
            short.append(time.time())
    if repeat:
        return (again_side if repeat == "side" else again_story)(folder, want)
    if not turns_:
        threading.Thread(target=killer, daemon=True).start()
    argv, sys.argv = sys.argv, ["render_film.py", "--shots", "SH010,SH020" if two else "TST001", "--frames", "1-46,481-526" if two else f"1-{want[-1]}", "--out", folder.name, "--samples", "8", "--breaks", "--chunk", "48", "--alone"] + ["--side"] * two + (["--turns", str(turns_)] if turns_ else [])
    pause, R.Memory.PAUSE_S = R.Memory.PAUSE_S, 1
    try:
        code = R.main()
    finally:
        sys.argv, T.Remote.__init__, R.Memory.PAUSE_S = argv, began, pause
    prog = json.loads((folder / "progress.json").read_text("utf-8"))
    rows = sorted((float(t), int(f), int(n)) for p in (WORK / "made").glob("*.txt") for f, t, n in (x.split() for x in p.read_text().splitlines()))
    made = [f for _, f, _ in rows]
    if turns_:
        there = [int(p.stem[2:]) for p in folder.glob("f_*.png")]
        check("--turns 1: it ends by itself after one turn and says that pictures are missing", code == 3 and prog["state"] == "stopped" and not prog["failed_frames"], (code, prog["state"], prog["failed_frames"]))
        check("  the pictures of that turn are there and whole, none was made twice", 10 < len(there) < len(want) and all(R.fault(folder / f"f_{f:04d}.png") is None for f in there) and sorted(made) == sorted(there), (len(there), len(made)))
        time.sleep(3)
        check("  every one has its line, and no ticket of ours is left", {x["f"] for x in R.FrameLog._lines(folder / "frames.jsonl")} == set(there) and not T.tickets(), T.tickets())
        shutil.rmtree(folder, ignore_errors=True)
        return
    lines = [x["f"] for x in R.FrameLog._lines(folder / "frames.jsonl")]
    check("the film over several turns, one killed: it ends well, all pictures whole, none failed", code == 0 and prog["state"] == "done" and not prog["failed_frames"] and all(R.fault(folder / f"f_{f:04d}.png") is None for f in want) and killed, (code, prog["state"], prog["failed_frames"], bool(killed)))
    check("  no picture is finished twice", len(made) == len(set(made)) == len(want), f"{len(made)} made, {len(set(made))} different")
    check("  every picture has its line", sorted(set(lines)) == want and len(lines) <= len(want) + 2, len(lines))          # the kill from outside may hit between line and picture
    while T.current():
        time.sleep(0.1)
    t = turns()
    check("  a turn ends soon after its time, right after a picture, and nothing has to be stopped", t and all(s <= T.SOFT_S + 2 and not cut for s, cut in t), t)
    if two:
        a, b = [t for t, f, _ in rows if f < 481], [t for t, f, _ in rows if f > 480]
        free_time = [x for x in a if max(a[0], b[0]) <= x < short[0]]          # before the memory goes
        near = sum(any(abs(x - y) < 0.5 for y in b) for x in free_time)
        check("  both shots are made at the same time, with 4 threads each", len(free_time) > 8 and near >= 0.8 * len(free_time) and {n for *_, n in rows} == {4}, (near, len(free_time)))
        inside = lambda ts: sum(short[0] + 0.6 < x < short[1] for x in ts)      # noqa: E731
        check("  while the memory is gone SH020 waits and SH010 goes on", len(short) == 2 and inside(b) == 0 and inside(a) >= 3, (inside(a), inside(b)) if len(short) == 2 else short)
        check("  then SH020 comes back", any(x > short[1] for x in b), sum(x > short[1] for x in b))
        check("  no line is left in the folders of the two", not list(folder.rglob("*.part")))
    shutil.rmtree(folder, ignore_errors=True)


def again_side(folder, want):
    """The same with two shots side by side. SH010 is asked for again while it is being made: it is finished first, then made again."""
    shots, movies = {"SH010": range(1, 13), "SH020": range(481, 493), "SH030": range(625, 637)}, []
    F.shots.shot = lambda sid, real=F.shots.shot: type("S", (), dict(id=sid, frames=shots[sid]))() if sid in shots else real(sid)

    def movie(folder, sid, stop, say=None, beside=False):
        movies.append((sid, time.time(), beside, all((folder / f"f_{f:04d}.png").exists() for f in shots[sid])))
    R.movie, argv, took = movie, sys.argv, []

    def ask():
        while not (folder / "f_0003.png").exists():
            time.sleep(0.02)
        subprocess.run([sys.executable, str(ROOT / "tools" / "render_film.py"), "--again", "SH010", "--out", folder.name], capture_output=True)
        took.append(len(list(folder.glob("f_000?.png"))) + len(list(folder.glob("f_001?.png"))))
    threading.Thread(target=ask, daemon=True).start()
    sys.argv = ["render_film.py", "--shots", "SH010,SH020,SH030", "--out", folder.name, "--samples", "8", "--movies", "--alone", "--side"]
    try:
        code = R.main()
    finally:
        sys.argv = argv
    prog = json.loads((folder / "progress.json").read_text("utf-8"))
    rows = sorted((float(t), int(f)) for p in (WORK / "made").glob("*.txt") for f, t, n in (x.split() for x in p.read_text().splitlines()))
    ten = [f for t, f in rows if f < 13]
    check("two shots side by side, one asked for again in the middle of it: it ends well, all pictures whole", code == 0 and prog["state"] == "done" and all(R.fault(folder / f"f_{f:04d}.png") is None for f in want), (code, prog["state"], prog["failed_frames"]))
    check("  it was asked for while it was in work", took and took[0] < 12, took)
    check("  it is finished first, then all of it is made again", ten == [*shots["SH010"]] * 2, ten)
    check("  the others are made once", sorted(f for t, f in rows if f > 12) == [*shots["SH020"], *shots["SH030"]], len(rows))
    check("  every movie is made from whole pictures, beside the other shot, right after its shot", sorted(x[0] for x in movies) == ["SH010", "SH010", "SH020", "SH030"] and all(x[2] and x[3] for x in movies), [(x[0], round(x[1] - rows[0][0], 1)) for x in movies])
    shutil.rmtree(folder, ignore_errors=True)


def again_story(folder, want):
    """While SH020 is rendered SH010 is asked for again: it is made again right after SH020, then SH030. SH020 is asked for too, but its new version is broken: its pictures stay. Every shot becomes a movie."""
    shots, made_movies, asked = {"SH010": range(1, 13), "SH020": range(481, 493), "SH030": range(625, 637)}, [], []
    F.shots.shot = lambda sid, real=F.shots.shot: type("S", (), dict(id=sid, frames=shots[sid]))() if sid in shots else real(sid)
    whole = F.assemble
    F.assemble = lambda sid, *a, **k: (False, None, dict(reason="made up: broken")) if asked and sid == "SH020" else whole(sid)
    movie = lambda folder, sid, stop, say=None, beside=False: made_movies.append((sid, time.time())) or ("made up: no good" if sid == "SH030" else None)          # noqa: E731
    R.movie, argv = movie, sys.argv

    def ask():
        while not (folder / "f_0483.png").exists():
            time.sleep(0.02)
        subprocess.run([sys.executable, str(ROOT / "tools" / "render_film.py"), "--again", "SH010,SH020", "--out", folder.name], capture_output=True)
        asked.append(time.time())
    threading.Thread(target=ask, daemon=True).start()
    sys.argv = ["render_film.py", "--shots", "SH010,SH020,SH030", "--out", folder.name, "--samples", "8", "--movies", "--alone"]
    try:
        code = R.main()
    finally:
        sys.argv = argv
    prog = json.loads((folder / "progress.json").read_text("utf-8"))
    rows = sorted((float(t), int(f)) for p in (WORK / "made").glob("*.txt") for f, t, n in (x.split() for x in p.read_text().splitlines()))
    first = [min(t for t, f in rows if f in r) for r in shots.values()]
    second = [t for t, f in rows if f in shots["SH010"] and t > first[1]]
    check("a shot asked for again while the next one is rendered: it ends well, all pictures whole", code == 0 and prog["state"] == "done" and all(R.fault(folder / f"f_{f:04d}.png") is None for f in want), (code, prog["state"], prog["failed_frames"]))
    check("  that shot is made again completely, the others once", sorted(f for _, f in rows) == sorted([*want, *shots["SH010"]]), len(rows))
    check("  right after the shot in work and before the next one", len(second) == 12 and max(t for t, f in rows if f in shots["SH020"]) < min(second) and max(second) < first[2])
    check("  a new version that is broken is refused, the old pictures stay", len(asked) == 1 and not list((folder / "again").glob("*")))
    check("  every finished shot becomes a movie, the repeated one a second time", [x for x, _ in made_movies] == ["SH010", "SH020", "SH010", "SH030"], [x for x, _ in made_movies])
    check("  a movie that is not right stops nothing and is named", "made up: no good" in str(prog["look_at"].get("SH030")), prog["look_at"])
    shutil.rmtree(folder, ignore_errors=True)


def basic():
    c = client("alone", 1)
    time.sleep(3)
    check("without a keeper nothing starts, and the job says why", not journal() and "our next turn has not come yet" in said("alone"), said("alone")[-160:])
    k = keeper()
    c.wait(40)
    j = journal("alone")
    check("with a keeper it runs inside turn.mjs and its result comes back", "RESULT 0" in said("alone") and "hello from alone" in said("alone") and [x[3] for x in j] == ["True", "True"], j)
    check("  nothing private goes over with it", [x[4] for x in j] == ["-", "-"])
    time.sleep(4)
    check("  afterwards no ticket of ours is left", not T.tickets(), T.tickets())
    fresh()
    first = other("other", 5)
    time.sleep(1)
    cs = [client(f"job{i}", 3, agent=str(i)) for i in range(4)]
    time.sleep(1)
    second = other("later", 2)
    [x.wait(90) for x in cs + [first, second]]
    s = spans()
    theirs = [x for x in s if not x[0].startswith("job")]
    check("four renders of ours and two of others: all done, never two projects at once", len(s) == 6 and not any(a[1] < b[2] and b[1] < a[2] for a in theirs for b in s if a != b), [(n, round(a - s[0][1], 1), round(b - s[0][1], 1)) for n, a, b in s])
    check("  never more than one ticket of ours", seen["most"] == 1, seen["most"])
    fresh()
    c = client("wrong", 1, rc=3)
    c.wait(40)
    check("a render that fails is a failure, it does not start again", "RESULT 3" in said("wrong") and len(journal("wrong")) == 2)


def stopped():
    k = keeper()
    c = client("killed", 5)
    while not journal("killed"):
        time.sleep(0.1)
    kill_turn()
    c.wait(60)
    j = [x[2] for x in journal("killed")]
    check("our turn is killed by the shared queue: the render ends with it, waits and starts again", "RESULT 0" in said("killed") and j == ["begin", "begin", "end"], (j, said("killed")[-120:]))
    fresh()
    c = client("gone", 30, expect=10)
    while not journal("gone"):
        time.sleep(0.1)
    c.kill()
    time.sleep(5)
    check("whoever wanted a render is gone: it ends and the turn is given back", [x[2] for x in journal("gone")] == ["begin"] and not T.tickets())
    fresh()
    k.kill()                                                         # the thread of the keeper has ended
    k.wait()
    c = client("handover", 2)
    time.sleep(2)
    k, k2 = keeper(), keeper()
    while not journal("handover"):
        time.sleep(0.1)
    c.wait(40)
    check("a new keeper takes over", "RESULT 0" in said("handover"))


def late():
    keeper()
    a, b = client("early", 9), None
    while not journal("early"):
        time.sleep(0.1)
    time.sleep(4)
    b = client("late", 2, expect=18)
    a.wait(40), b.wait(90)
    t = {n: (x, y) for n, x, y in spans()}
    check("what does not fit into the rest of a turn waits for the next", t["late"][0] > t["early"][1] and "RESULT 0" in said("late"), {k: [round(x - t["early"][0], 1) for x in v] for k, v in t.items()})


def night():
    keeper()
    T.write(T.DIR / "on", {"from": time.time() + 1000})              # night
    o = other("other", 6)
    c, b3 = client("still", 1), client("b3-SH010", 2)
    time.sleep(5)
    check("at night: while another project runs we do not even wait in its queue", seen["waited"] == 0 and not journal("b3-SH010"))
    o.wait(30)
    b3.wait(60)
    check("  in a gap the opening gets a short turn, a still does not", "RESULT 0" in said("b3-SH010") and not journal("still") and "until the morning" in said("still"), said("still")[-120:])
    fresh()
    b3 = client("b3-long", 30, expect=8)
    while not journal("b3-long"):
        time.sleep(0.1)
    t0 = time.time()
    while T.current():
        time.sleep(0.1)
    check("  at the end of the gap we are gone, whatever still ran", time.time() - t0 < 10.5, f"{time.time() - t0:.1f} s of 9")
    b3.kill()
    T.write(T.DIR / "on", {"from": time.time() + 2})                 # it gets morning by itself
    c.wait(60)
    check("  in the morning normal turns begin by themselves", "RESULT 0" in said("still"))


def builds():
    c = client("build", 1, pool="build")
    c.wait(30)
    b = [client(f"small{i}", 4, agent=str(i), pool="build") for i in range(3)]
    time.sleep(2)
    w = client("wide", 2, agent="8", pool="wide")
    time.sleep(1)
    b.append(client("after", 1, agent="9", pool="build"))
    [x.wait(60) for x in b + [w]]
    t = {n: (x, y) for n, x, y in spans()}
    check("a picture on the processor gets 8 threads: it runs alone, those that came later wait for it", t["wide"][0] >= max(t[f"small{i}"][1] for i in range(3)) and t["after"][0] >= t["wide"][1], {k: [round(x - t["small0"][0], 1) for x in v] for k, v in t.items()})
    check("builds do not need a turn", "RESULT 0" in said("build") and journal("build")[0][3] == "False", journal("build"))


def main():
    _win.die_together()                                              # nothing of this test outlives it
    threading.Thread(target=watch, daemon=True).start()
    q.QDIR.mkdir(parents=True, exist_ok=True)
    T.write(T.DIR / "on", {"from": 0})
    if PART in ("film", "side", "limit", "again", "side_again"):
        keeper()
    {"basic": basic, "stopped": stopped, "late": late, "night": night, "builds": builds, "film": film, "side": side, "limit": limit, "again": again, "run": run, "join": join, "side_again": side_again, "beside": beside}[PART]()
    seen["stop"] = True
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main())
