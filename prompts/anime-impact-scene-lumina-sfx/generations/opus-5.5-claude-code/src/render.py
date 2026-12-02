"""Frame dispatcher + review/video output.

python render.py frames 10,100,200 [outdir]
python render.py shot s05_power [step] [outdir]
python render.py video out.mp4 [procs]
"""
import os
import sys
import time
import subprocess
import numpy as np
import cv2
from core import *
import scene

_FNS = None


def fns():
    global _FNS
    if _FNS is None:
        _FNS = {}
        for mod in ('shots_a', 'shots_b', 'shots_c', 'shots_d'):
            try:
                m = __import__(mod)
                _FNS.update(m.SHOT_FN)
            except ModuleNotFoundError as e:
                if e.name != mod:
                    raise
    return _FNS


IMPACT_F = scene.STARTS['s10_frames'][0]
END_F = scene.TOTAL


def letterbox_amount(f):
    """2.39 bars until the impact, blasted open on impact, closing at the very end."""
    if f < IMPACT_F:
        return 1.0
    k = f - IMPACT_F
    if k < 4:
        return [0.55, 0.0, 0.0, 0.0][k]
    close0 = scene.STARTS['s20_crane'][0] + scene.STARTS['s20_crane'][1] - 14
    if f >= close0:
        return 1.0 + 6.0 * ease_in((f - close0) / 14, 2.2)
    return 0.0


def render_frame(f):
    name, i, n = scene.shot_at(f)
    fn = fns().get(name)
    if fn is None:
        img = scene.placeholder(name, i / max(1, n - 1))
    else:
        img = fn(i, n)
    img = np.clip(img, 0, 1).astype(np.float32)
    lb = letterbox_amount(f)
    if lb > 0:
        h, w = img.shape[:2]
        bar = int(round((h - w / 2.39) / 2 * lb))
        bar = min(bar, h // 2)
        if bar > 0:
            img[:bar] = 0
            img[h - bar:] = 0
    return to_u8(img)


def save(f, out):
    t0 = time.time()
    a = render_frame(f)
    cv2.imwrite(os.path.join(out, f'f{f:04d}.png'), cv2.cvtColor(a, cv2.COLOR_RGB2BGR))
    return f, time.time() - t0


def main():
    mode = sys.argv[1]
    if mode in ('frames', 'shot'):
        if mode == 'frames':
            frames = []
            for part in sys.argv[2].split(','):
                if '-' in part:
                    a, b = part.split('-')
                    frames += list(range(int(a), int(b) + 1))
                else:
                    frames.append(int(part))
            out = sys.argv[3] if len(sys.argv) > 3 else '../tmp/review'
        else:
            f0, d = scene.STARTS[sys.argv[2]]
            step = int(sys.argv[3]) if len(sys.argv) > 3 else 6
            frames = list(range(f0, f0 + d, step)) + [f0 + d - 1]
            out = sys.argv[4] if len(sys.argv) > 4 else '../tmp/review'
        os.makedirs(out, exist_ok=True)
        if len(frames) > 2:
            from multiprocessing import Pool
            with Pool(min(22, len(frames))) as pool:
                for f, dt in pool.imap_unordered(_save_star, [(f, out) for f in frames]):
                    print(f, f'{dt:.2f}s', flush=True)
        else:
            for f in frames:
                print(save(f, out))
    elif mode == 'video':
        out = sys.argv[2]
        procs = int(sys.argv[3]) if len(sys.argv) > 3 else 22
        a = int(sys.argv[4]) if len(sys.argv) > 4 else 0
        b = int(sys.argv[5]) if len(sys.argv) > 5 else END_F
        cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
               '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-tune', 'animation', out]
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        from multiprocessing import Pool
        t0 = time.time()
        with Pool(procs) as pool:
            for k, a_ in enumerate(pool.imap(render_frame, range(a, b), chunksize=1)):
                p.stdin.write(a_.tobytes())
                if k % 24 == 0:
                    print(f'frame {a + k}/{b}  {time.time() - t0:.0f}s', flush=True)
        p.stdin.close()
        p.wait()
        print('done', time.time() - t0)


def _save_star(args):
    return save(*args)


if __name__ == '__main__':
    main()
