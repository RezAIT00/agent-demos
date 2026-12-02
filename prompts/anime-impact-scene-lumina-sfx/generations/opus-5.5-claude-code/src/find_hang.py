"""render frames each with a timeout; report slow/hung ones.  python find_hang.py a b [timeout]"""
import sys
import time
import multiprocessing as mp


def work(f, q):
    import render
    t0 = time.time()
    render.render_frame(f)
    q.put((f, time.time() - t0))


if __name__ == '__main__':
    a, b = int(sys.argv[1]), int(sys.argv[2])
    to = float(sys.argv[3]) if len(sys.argv) > 3 else 60
    frames = list(range(a, b))
    q = mp.Queue()
    running = {}
    done = {}
    par = 20
    while frames or running:
        while frames and len(running) < par:
            f = frames.pop(0)
            p = mp.Process(target=work, args=(f, q))
            p.start()
            running[f] = (p, time.time())
        while not q.empty():
            f, dt = q.get()
            done[f] = dt
        for f, (p, t0) in list(running.items()):
            if f in done:
                p.join()
                del running[f]
            elif time.time() - t0 > to:
                print('HUNG', f, flush=True)
                p.kill()
                del running[f]
        time.sleep(0.2)
    slow = sorted(done.items(), key=lambda x: -x[1])[:5]
    print('slowest', slow)
