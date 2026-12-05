"""Build the film.

    python src/render.py plates              paint every background plate
    python src/render.py frames              render all frames (4 workers)
    python src/render.py still 12.5 [...]    single finished frames into work/test
    python src/render.py audio               synthesise score and sound effects
    python src/render.py encode              mux film.mp4 and write film.html
    python src/render.py all                 everything above, in order
"""
import argparse
import os
import sys
import time

os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "2")
os.environ.setdefault("NUMBA_NUM_THREADS", "2")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import cv2  # noqa: E402

cv2.setNumThreads(2)  # shared machine: keep each worker small

from mw import shots  # noqa: E402
from mw.config import DURATION, FPS, FRAMES, NFRAMES, SHOTS, WORK, shot_at  # noqa: E402
from mw.core import save_png, to8  # noqa: E402
from mw.finish import finish  # noqa: E402

MAX_WORKERS = 4  # the machine is shared


def render_frame(i):
    t = i / FPS
    name, a, b = shot_at(i)
    sh = shots.load(name)
    rgb = sh.frame(t - a)
    look = sh.finish_args(t - a) if hasattr(sh, "finish_args") else {}
    return to8(finish(rgb, i, **look))


def _frame_job(job):
    i, force = job
    path = os.path.join(FRAMES, "f%05d.png" % i)
    if not force and os.path.exists(path):
        return i
    img = render_frame(i)
    tmp = path + ".tmp.png"
    cv2.imwrite(tmp, cv2.cvtColor(img, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_PNG_COMPRESSION, 1])
    os.replace(tmp, path)
    return i


def _plate_job(name):
    t = time.time()
    shots.paint_plates(name)
    return name, time.time() - t


def cmd_plates(names, workers):
    from multiprocessing import Pool
    names = names or [n for n, _, _ in SHOTS]
    t = time.time()
    with Pool(min(workers, len(names), MAX_WORKERS)) as pool:
        for name, dt in pool.imap_unordered(_plate_job, names):
            print("plates %-18s %.1fs" % (name, dt), flush=True)
    print("all plates %.1fs" % (time.time() - t))


def cmd_frames(names, workers, force, rng=None):
    from multiprocessing import Pool
    os.makedirs(FRAMES, exist_ok=True)
    missing = [n for n, _, _ in SHOTS if (not names or n in names) and not os.path.exists(shots.plate_path(n))]
    if missing:
        cmd_plates(missing, workers)
    if rng:
        idx = list(range(rng[0], min(rng[1], NFRAMES)))
    else:
        idx = [i for i in range(NFRAMES) if not names or shot_at(i)[0] in names]
    t = time.time()
    jobs = [(i, force) for i in idx]
    done = 0
    with Pool(min(workers, MAX_WORKERS)) as pool:
        # chunks of consecutive frames keep one shot's plates in each worker
        for _ in pool.imap_unordered(_frame_job, jobs, chunksize=12):
            done += 1
            if done % 120 == 0:
                print("  %d/%d frames, %.0fs" % (done, len(jobs), time.time() - t), flush=True)
    print("frames done: %d in %.1fs" % (len(jobs), time.time() - t))


def cmd_stills(times, outdir):
    for ts in times:
        i = min(NFRAMES - 1, int(round(float(ts) * FPS)))
        t = time.time()
        img = render_frame(i)
        path = os.path.join(outdir, "t%06.2f.png" % (i / FPS))
        save_png(path, img)
        print(path, "%.2fs" % (time.time() - t))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["plates", "frames", "still", "audio", "encode", "sheet", "all"])
    ap.add_argument("args", nargs="*")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--range", nargs=2, type=int)
    ap.add_argument("--out", default=os.path.join(WORK, "test"))
    a = ap.parse_args()
    if a.cmd == "plates":
        cmd_plates(a.args, a.workers)
    elif a.cmd == "frames":
        cmd_frames(a.args, a.workers, a.force, a.range)
    elif a.cmd == "still":
        cmd_stills(a.args, a.out)
    elif a.cmd == "audio":
        from mw.audio import mix
        mix.build()
    elif a.cmd == "encode":
        from mw import deliver
        deliver.encode()
    elif a.cmd == "sheet":
        from mw import deliver
        deliver.contact_sheet()
    elif a.cmd == "all":
        from mw.audio import mix
        from mw import deliver
        cmd_plates([], a.workers)
        cmd_frames([], a.workers, True)
        mix.build()
        deliver.encode()
        deliver.contact_sheet()


if __name__ == "__main__":
    main()
