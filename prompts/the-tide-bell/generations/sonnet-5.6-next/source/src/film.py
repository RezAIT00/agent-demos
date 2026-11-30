"""film.py - assemble "The Tide Bell": frame -> shot mapping, 35mm finish, parallel render (<=4 workers), encode.

    python film.py render [--workers 4] [--frames a:b] [--resume]
    python film.py encode
"""
import sys, os, time, math, argparse
import numpy as np
import cv2
from core import *

TOTAL = 1440
SHOTS = [(0, 168, 's1'), (168, 336, 's2'), (336, 432, 's3'), (432, 600, 's4'), (600, 768, 's5'),
         (768, 936, 's6'), (936, 1056, 's7'), (1056, 1248, 's8'), (1248, 1440, 's9')]
FRAMES = os.path.join(WORK, 'frames')
os.makedirs(FRAMES, exist_ok=True)

_M = {}


def mod(name):
    if name not in _M:
        _M[name] = __import__(name)
    return _M[name]


def shot_of(F):
    for (a, b, n) in SHOTS:
        if a <= F < b:
            return n, F - a
    return 's9', F - 1248


def render_float(F):
    name, f = shot_of(F)
    t = f / FPS
    halation = 0.5
    if name == 's1':
        E = mod('extframe')
        img = E.render_ext(F, t, rings=[], buoy=True)
        # a barely-there push toward the belfry, and the fade up out of black
        zoom = 1.0 + 0.03 * (t / 7.0)
        M = np.array([[zoom, 0, (1 - zoom) * 1350], [0, zoom, (1 - zoom) * 700]], np.float32)
        img = cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        fade = float(smoothstep(0.55, 2.7, t))
        img = img * fade
    elif name == 's2':
        img = mod('s2').render(f)[0]
    elif name == 's3':
        img = mod('s3').render(f)[0]
    elif name == 's4':
        s4 = mod('s4')
        if t < s4.T_CUT:
            img = s4.render_inside(f)
        else:
            E = mod('extframe')
            dt = t - s4.T_CUT
            r = 3.0 + 27.0 * dt ** 0.9
            rings = [(r, 1.0 * (1 - 0.5 * dt / 1.2), 0.27), (max(2.0, r - 5.0), 0.7 * (1 - 0.5 * dt / 1.2), 0.18), (max(2.0, r - 10.0), 0.45 * (1 - 0.5 * dt / 1.2), 0.13)]
            img = E.render_ext(f, 18.0 + t, rings=rings, buoy=True, crest_amt=1.0)
    elif name == 's5':
        img = mod('s5').render(f)
    elif name == 's6':
        img = mod('s6').render(f)
    elif name == 's7':
        img = mod('s7').render(f)
    elif name == 's8':
        img = mod('s8').render(f)
        halation = 0.38
    else:
        img = mod('s9').render(f)
        halation = 0.35
    return img, halation


def render_frame(F):
    img, hal = render_float(F)
    out = finish(np.clip(img, 0, 1.6), F, halation=hal)
    return u8(out)


def work(F):
    path = os.path.join(FRAMES, '%05d.png' % F)
    t0 = time.time()
    rgb = render_frame(F)
    cv2.imwrite(path, cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_PNG_COMPRESSION, 1])
    return F, time.time() - t0


def cmd_render(args):
    import multiprocessing as mp
    a, b = 0, TOTAL
    if args.frames:
        a, b = [int(x) for x in args.frames.split(':')]
    todo = [F for F in range(a, b) if not (args.resume and os.path.exists(os.path.join(FRAMES, '%05d.png' % F)))]
    workers = min(4, args.workers)
    t0 = time.time()
    done = 0
    with mp.get_context('spawn').Pool(workers) as pool:
        for (F, dt) in pool.imap_unordered(work, todo, chunksize=2):
            done += 1
            if done % 20 == 0 or done == len(todo):
                el = time.time() - t0
                print(f'{done}/{len(todo)} frames  elapsed {el/60:.1f} min  eta {(len(todo)-done)*el/done/60:.1f} min', flush=True)
    print('render done', time.time() - t0)


def cmd_encode(args):
    import subprocess
    root = os.path.dirname(WORK)
    wav = os.path.join(WORK, 'score.wav')
    out = os.path.join(root, 'film.mp4')
    cmd = ['ffmpeg', '-y', '-hide_banner', '-framerate', '24', '-i', os.path.join(FRAMES, '%05d.png'), '-i', wav,
           '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'slow',
           '-g', '48', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', '-t', '60.0', out]
    print(' '.join(cmd))
    subprocess.check_call(cmd)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd', choices=['render', 'encode', 'frame'])
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--frames', default=None)
    ap.add_argument('--resume', action='store_true')
    ap.add_argument('--n', type=int, default=0)
    args = ap.parse_args()
    if args.cmd == 'render':
        cmd_render(args)
    elif args.cmd == 'encode':
        cmd_encode(args)
    else:
        t0 = time.time()
        rgb = render_frame(args.n)
        cv2.imwrite(os.path.join(WORK, 'frame_%05d.png' % args.n), cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))
        print('frame', args.n, time.time() - t0)
