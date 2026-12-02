"""Hang-proof frame renderer: persistent workers, per-frame timeout, kill+respawn on stall.

python render_frames.py outdir [workers] [timeout_s] [a] [b]
Writes outdir/f0000.png ... and outdir/_status.txt; skips frames already on disk.
"""
import os
import sys
import time
import multiprocessing as mp


def worker(inq, outq, outdir):
    import cv2
    import render
    while True:
        f = inq.get()
        if f is None:
            return
        outq.put(('start', f, os.getpid()))
        a = render.render_frame(f)
        cv2.imwrite(os.path.join(outdir, f'f{f:04d}.png'), cv2.cvtColor(a, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_PNG_COMPRESSION, 1])
        outq.put(('done', f, os.getpid()))


def main():
    outdir = sys.argv[1]
    nw = int(sys.argv[2]) if len(sys.argv) > 2 else 16
    timeout = float(sys.argv[3]) if len(sys.argv) > 3 else 120
    import scene
    a = int(sys.argv[4]) if len(sys.argv) > 4 else 0
    b = int(sys.argv[5]) if len(sys.argv) > 5 else scene.TOTAL
    os.makedirs(outdir, exist_ok=True)
    todo = [f for f in range(a, b) if not os.path.exists(os.path.join(outdir, f'f{f:04d}.png'))]
    outq = mp.Queue()
    workers = {}

    def spawn():
        q = mp.Queue()
        p = mp.Process(target=worker, args=(q, outq, outdir), daemon=True)
        p.start()
        workers[p.pid] = dict(p=p, q=q, frame=None, t0=None)
        return p.pid

    for _ in range(min(nw, len(todo))):
        spawn()
    pending = list(todo)
    hung, done = [], 0
    t_start = time.time()
    # hand one frame to each idle worker
    def feed():
        for pid, w in workers.items():
            if w['frame'] is None and pending:
                f = pending.pop(0)
                w['frame'], w['t0'] = f, time.time()
                w['q'].put(f)
    feed()
    last_report = 0
    while any(w['frame'] is not None for w in workers.values()) or pending:
        try:
            kind, f, pid = outq.get(timeout=1.0)
            if kind == 'start' and pid in workers:
                workers[pid]['t0'] = time.time()
            elif kind == 'done':
                done += 1
                if pid in workers:
                    workers[pid]['frame'] = None
        except Exception:
            pass
        now = time.time()
        for pid, w in list(workers.items()):
            if w['frame'] is not None and now - w['t0'] > timeout:
                print(f'HUNG frame {w["frame"]} on pid {pid}; killing and respawning', flush=True)
                hung.append(w['frame'])
                w['p'].kill()
                del workers[pid]
                spawn()
            elif not w['p'].is_alive() and w['frame'] is not None:
                print(f'worker {pid} died on frame {w["frame"]}', flush=True)
                hung.append(w['frame'])
                del workers[pid]
                spawn()
        feed()
        if now - last_report > 10:
            last_report = now
            msg = f'{done}/{len(todo)} frames  {now - t_start:.0f}s  hung={hung}'
            print(msg, flush=True)
            with open(os.path.join(outdir, '_status.txt'), 'w') as fh:
                fh.write(msg + '\n')
    for w in workers.values():
        w['q'].put(None)
    msg = f'FINISHED {done}/{len(todo)} in {time.time() - t_start:.0f}s  hung={hung}'
    print(msg, flush=True)
    with open(os.path.join(outdir, '_status.txt'), 'w') as fh:
        fh.write(msg + '\n')


if __name__ == '__main__':
    main()
