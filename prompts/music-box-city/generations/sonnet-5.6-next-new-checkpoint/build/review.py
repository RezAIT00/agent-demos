"""Everything that is checked on or cut from the finished MP4.

  python review.py stills   -> ../stills/*.png taken from the video
  python review.py sheet    -> shots/video_sheet_*.jpg, one frame per second
  python review.py motion   -> frame-to-frame differences, to catch pops and cuts
"""
import os
import subprocess
import sys
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
MP4 = os.path.join(ROOT, 'music-box-city.mp4')
FF = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-threads', '8']

STILLS = [
    (0, 'frame0_hook'), (27, 'the_first_note'), (282, 'comb_reveal'), (564, 'comb_over_the_city'),
    (888, 'ring_street_by_day'), (1095, 'market_and_tower_arch'), (1146, 'canal_at_evening'),
    (1308, 'night_quarter_and_great_gear'), (1539, 'lead_weights'), (1860, 'crescendo_along_the_comb'),
    (2430, 'out_through_the_glass'), (2670, 'windowsill'),
]


def stills():
    out = os.path.join(ROOT, 'stills')
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if f.endswith('.png'):
            os.remove(os.path.join(out, f))
    expr = '+'.join('eq(n\\,%d)' % n for n, _ in STILLS)
    subprocess.run(FF + ['-i', MP4, '-vf', "select='%s',scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24" % expr,
                         '-fps_mode', 'passthrough', os.path.join(out, 'tmp_%02d.png')], check=True)
    for i, (n, name) in enumerate(STILLS):
        os.replace(os.path.join(out, 'tmp_%02d.png' % (i + 1)), os.path.join(out, '%02d_%s_t%05.2fs.png' % (i + 1, name, n / 60)))
    print(len(os.listdir(out)), 'stills')


def sheet():
    shots = os.path.join(ROOT, 'build', 'shots')
    for k, (a, b) in enumerate([(0, 14), (15, 29), (30, 44)]):
        expr = 'between(n\\,%d\\,%d)*not(mod(n\\,60))' % (a * 60, b * 60)
        subprocess.run(FF + ['-i', MP4, '-vf', "select='%s',scale=640:360:flags=lanczos,tile=3x5" % expr,
                             '-frames:v', '1', '-q:v', '2', os.path.join(shots, 'video_sheet_%d.jpg' % k)], check=True)
    print('wrote video_sheet_0..2.jpg')


def motion():
    w, h = 192, 108
    p = subprocess.run(FF + ['-i', MP4, '-vf', 'scale=%d:%d' % (w, h), '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], capture_output=True, check=True)
    v = np.frombuffer(p.stdout, dtype=np.uint8).reshape(-1, h, w).astype(np.float32)
    d = np.abs(np.diff(v, axis=0)).mean(axis=(1, 2))
    print('frames', len(v), 'mean difference %.2f, max %.2f' % (d.mean(), d.max()))
    # a pop is a step that stands far above its neighbourhood
    spikes = []
    for i in range(len(d)):
        near = np.r_[d[max(0, i - 6):i], d[i + 1:i + 7]]
        base = np.median(near)
        if d[i] > base * 1.9 + 2.0:
            spikes.append((i + 1, round((i + 1) / 60, 3), round(float(d[i]), 2), round(float(base), 2)))
    print('isolated jumps (frame, t, diff, neighbourhood):', spikes[:30] or 'none')
    # large-area brightness pulses (photosensitivity)
    luma = v.mean(axis=(1, 2))
    dl = np.diff(luma)
    print('largest frame-to-frame change of mean luma: %.2f / 255 at t=%.3f' % (np.abs(dl).max(), (np.abs(dl).argmax() + 1) / 60))
    print('brightest mean luma %.1f at t=%.2f' % (luma.max(), luma.argmax() / 60))
    last = np.abs(np.diff(v[-60:], axis=0)).mean(axis=(1, 2))
    print('final second: mean difference %.3f (still camera, only grain and snow)' % last.mean())


{'stills': stills, 'sheet': sheet, 'motion': motion}[sys.argv[1]]()
