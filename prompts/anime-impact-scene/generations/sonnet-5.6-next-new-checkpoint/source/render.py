"""Timeline and renderer.

  python render.py --stills 0,40,300          preview frames -> frames_test/
  python render.py --video out/silent.mp4     full picture render
"""
import argparse
import subprocess
import sys
import time

from engine.core import FPS, W, H
from shots.common import Ctx
from shots import act1, act2, act3, act4

# (function, frames, name)
TIMELINE = [
    (act1.s_colossus, 78, 'colossus'),
    (act1.s_above, 36, 'above'),
    (act1.s_eye, 36, 'eye'),
    (act1.s_gauntlet, 36, 'gauntlet'),
    (act2.s_dive, 30, 'dive'),
    (act2.s_comet, 18, 'comet'),
    (act2.s_braces, 26, 'braces'),
    (act2.s_gap, 30, 'gap'),
    (act3.s_impact, 22, 'impact'),
    (act3.s_instant, 60, 'instant'),
    (act3.s_through, 48, 'through'),
    (act4.s_dome, 60, 'dome'),
    (act4.s_front, 36, 'front'),
    (act4.s_dawn, 144, 'dawn'),
]
TOTAL = sum(n for _, n, _ in TIMELINE)


def shot_start(name):
    f = 0
    for _, n, nm in TIMELINE:
        if nm == name:
            return f
        f += n
    raise KeyError(name)


def render_frame(ctx, f):
    start = 0
    for fn, n, name in TIMELINE:
        if f < start + n:
            post = fn(ctx, (f - start) / FPS, f)
            ctx.comp.finish(f, **post)
            return ctx.comp.read()
        start += n
    raise IndexError(f)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--stills', default='')
    ap.add_argument('--video', default='')
    ap.add_argument('--range', default='')
    ap.add_argument('--out', default='frames_test')
    args = ap.parse_args()
    ctx = Ctx()
    if args.stills:
        from PIL import Image
        for tok in args.stills.split(','):
            if ':' in tok:
                nm, off = tok.split(':')
                f = shot_start(nm) + int(off)
            else:
                f = int(tok)
            t0 = time.time()
            Image.fromarray(render_frame(ctx, f)).save('%s/f%04d.png' % (args.out, f))
            print('frame', f, '%.2fs' % (time.time() - t0), flush=True)
        return
    a, b = (0, TOTAL) if not args.range else tuple(int(x) for x in args.range.split('-'))
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS),
           '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow',
           '-crf', '17', '-profile:v', 'high', '-level', '4.2', '-g', '48', '-bf', '2', '-color_primaries', 'bt709',
           '-color_trc', 'bt709', '-colorspace', 'bt709', '-maxrate', '24M', '-bufsize', '48M', '-movflags', '+faststart', args.video]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    t0 = time.time()
    try:
        for f in range(a, b):
            proc.stdin.write(render_frame(ctx, f).tobytes())
            if f % 24 == 0:
                el = time.time() - t0
                print('frame %d/%d  %.0fs elapsed' % (f, b, el), flush=True)
    finally:
        proc.stdin.close()
        rc = proc.wait()
    print('done', b - a, 'frames in %.0fs, ffmpeg rc=%d' % (time.time() - t0, rc))
    sys.exit(rc)


if __name__ == '__main__':
    main()
