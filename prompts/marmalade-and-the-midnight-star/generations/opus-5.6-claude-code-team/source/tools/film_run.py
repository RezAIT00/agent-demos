"""The film from the first picture to the last without anybody having to look after it (order of 00, 23 Dec, 08:36).

  python tools/film_run.py --bg                    start, or go on after anything that stopped it. Then keep a wait open: python tools/wait_render.py as a background command
  python tools/film_run.py --bg -- --shots all     more words for render_film.py after the two dashes. A shot that is not named is not rendered
  python tools/film_run.py --bg --one              one process instead of two shots side by side
  python tools/render_film.py --status             how far it is
  python tools/render_film.py --again SH090        this shot once more in its new version, right after the shot in work; the film goes on by itself
  python tools/render_film.py --stop               stop within seconds, all finished pictures stay

It starts render_film.py and starts it again whenever that ends before the film is complete: a crash, an error, a full drive (then it waits until there is room). It gives up after five starts without a new
picture. It also keeps a turn keeper alive, so every picture is made in our turns of the shared queue of this PC, also when nobody else is there."""
import os
import subprocess
import sys
import time

import _jobs
import _film as F
import _turns as T

ORDER = "all"                                                        # the order of the story (00, 23 Dec, 12:28; SH110 is cured and back in its place)
WORDS = ["--adopt", "b3", "--held", "SH010,SH020", "--shots", ORDER, "--side"]
RENDER = os.environ.get("FILM_RUN_RENDER") or str(F.ROOT / "tools" / "render_film.py")               # another one only in turn_test.py
PAUSE_S, TRIES = float(os.environ.get("FILM_RUN_PAUSE") or 60), 5


def say(s):
    F.say(f"[run] {time.strftime('%d %b %H:%M:%S')} {s}")


def pictures(folder):
    """Newest picture and how many: any change is progress."""
    return max(((p.stat().st_mtime, p.name) for p in folder.glob("f_*.png")), default=None)


def main():
    argv = sys.argv[1:]
    if "-h" in argv or "--help" in argv:
        print(__doc__)
        return 0
    _jobs.handle_bg(__file__, argv)
    words = argv[argv.index("--") + 1:] if "--" in argv else []
    if {"--refresh", "--redo"} & set(words):
        say("--refresh and --redo would throw the pictures away again at every new start: use render_film.py --again")
        return 2
    words = ([x for x in WORDS if x != "--side"] + ["--lanes", "1"] if "--one" in argv else WORDS) + words
    folder = F.ROOT / "renders" / (words[len(words) - 1 - words[::-1].index("--out") + 1] if "--out" in words else "final")
    folder.mkdir(parents=True, exist_ok=True)
    lock = F._win.FileLock(folder / "run.lock")
    if not lock.try_acquire():
        say(f"it runs already for renders/{folder.name}")
        return 1
    F._win.die_together()                                            # the render and the keeper end with it
    stop, keeper, render, vain, code = folder / "STOP", None, None, 0, 1
    stop.unlink(missing_ok=True)
    before, again_at, told = pictures(folder), 0, None

    def stopped():
        return stop.exists() and stop.read_text() != "disk"
    while True:
        if T.on() and (keeper is None or keeper.poll() is not None) and not F._win.is_locked(T.DIR / "keeper.lock"):
            keeper = subprocess.Popen([sys.executable, str(F.ROOT / "tools" / "turn_keeper.py")], cwd=F.ROOT, creationflags=F._win.NO_WINDOW)
        if render is None:
            if stopped():
                say("stopped as asked; the same command goes on")
                code = 0
                break
            if time.time() >= again_at:
                say("render_film.py " + " ".join(words))
                render = subprocess.Popen([sys.executable, RENDER, *words], cwd=F.ROOT, creationflags=F._win.NO_WINDOW)
        elif render.poll() is not None:
            code, render = render.returncode, None
            state = (F._deps.read(folder / "progress.json") or {}).get("state")
            if code == 0 and state == "done" and not list((folder / "again").glob("SH*")):
                say("all pictures are there")
                break
            if stopped():
                continue
            now = pictures(folder)
            full = stop.exists() or F.q.free_disk_gb() < 10
            vain = 0 if now != before or full else vain + 1
            before = now
            if vain >= TRIES:
                say(f"FAILED: {TRIES} starts without a new picture (code {code}, state {state}). Somebody has to look: render_film.py --status")
                code = code or 1
                break
            wait = 5 * PAUSE_S if full else PAUSE_S
            again_at = time.time() + wait
            why = "the drive is full" if full else f"it ended with code {code}, state {state}"
            if not (full and told == why):
                say(f"{why}; again in {wait:.0f} s" + (f" ({vain} of {TRIES} starts without a new picture)" if vain else ""))
            told = why
        time.sleep(0.5)
    if keeper and keeper.poll() is None:
        keeper.terminate()
    lock.release()
    return code


if __name__ == "__main__":
    sys.exit(main())
