# post-capture measurements on the finished MP4 (decode-only, so it runs outside the GPU queue)
#   python tools/post.py hook      -> hook/colour.json, colour.png, phone_0s.png, phone_2s.png, luma.png
#   python tools/post.py motion    -> hook/motion.json, hook/motion.png (pops, flashes, loop join)
#   python tools/post.py still <seconds-or-frame:Nxx> <name>   -> stills/<name>.png
import json, os, subprocess, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from colour import metrics

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MP4 = os.path.join(ROOT, 'the-pilot.mp4')
HOOK = os.path.join(ROOT, 'hook')
W, H, FPS, N = 1080, 1350, 60, 2400
os.makedirs(HOOK, exist_ok=True)


def decode(vf, w, h, extra=()):
    cmd = ['ffmpeg', '-v', 'error', '-threads', '2', '-i', MP4, *extra, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    n = w * h * 3
    while True:
        b = p.stdout.read(n)
        if len(b) < n:
            break
        yield np.frombuffer(b, np.uint8).reshape(h, w, 3)
    p.wait()


def frame_at(i):
    for f in decode(f'select=eq(n\\,{i})', W, H, ('-vsync', '0', '-frames:v', '1')):
        return f.copy()


def hook():
    rows = []
    for k, f in enumerate(decode('select=not(mod(n\\,6))', W, H, ('-vsync', '0'))):
        n = k * 6
        bins, mv, hist = metrics(f)
        rows.append({'frame': n, 't': n / FPS, 'bins': bins, 'meanV': round(mv, 4), 'hist': [round(float(x), 4) for x in hist]})
        if n == 0:
            Image.fromarray(f).resize((432, 540), Image.LANCZOS).save(os.path.join(HOOK, 'phone_0s.png'))
        if n == 120:
            Image.fromarray(f).resize((432, 540), Image.LANCZOS).save(os.path.join(HOOK, 'phone_2s.png'))
    first = [r for r in rows if r['t'] < 5.0]
    rest = [r for r in rows if r['t'] >= 5.0]
    def agg(rs, minbins, minv):
        return {'frames': len(rs), 'min_bins': min(r['bins'] for r in rs), 'max_bins': max(r['bins'] for r in rs),
                'min_meanV': min(r['meanV'] for r in rs), 'mean_meanV': round(float(np.mean([r['meanV'] for r in rs])), 4),
                'frames_failing': [r['frame'] for r in rs if r['bins'] < minbins or r['meanV'] < minv],
                'mean_of_means_V': round(float(np.mean([r['meanV'] for r in rs])), 4)}
    out = {'rule': '30-degree hue bins with >=3% of pixels (S>=0.35, V>=0.25); every 6th frame of the-pilot.mp4',
           'first_5s': agg(first, 4, 0.28), 'after_5s': agg(rest, 3, 0.12), 'overall': {
               'min_bins': min(r['bins'] for r in rows), 'min_meanV': min(r['meanV'] for r in rows)}, 'frames': rows}
    json.dump(out, open(os.path.join(HOOK, 'colour.json'), 'w'), indent=1)
    t = [r['t'] for r in rows]
    fig, ax = plt.subplots(2, 1, figsize=(14, 6.5), dpi=110, sharex=True)
    ax[0].step(t, [r['bins'] for r in rows], where='mid', color='#13408f')
    ax[0].plot([0, 5], [4, 4], color='#d9480f', ls='--'); ax[0].plot([5, 40], [3, 3], color='#d9480f', ls='--')
    ax[0].set_ylabel('hue bins >= 3 %'); ax[0].set_ylim(0, 9); ax[0].grid(alpha=0.3)
    ax[1].plot(t, [r['meanV'] for r in rows], color='#0c7a56')
    ax[1].plot([0, 5], [0.28, 0.28], color='#d9480f', ls='--'); ax[1].plot([5, 40], [0.12, 0.12], color='#d9480f', ls='--')
    ax[1].set_ylabel('mean V'); ax[1].set_xlabel('seconds'); ax[1].set_ylim(0, 0.7); ax[1].grid(alpha=0.3)
    ax[0].set_title(f"colour proof: first 5 s min bins {out['first_5s']['min_bins']}, min V {out['first_5s']['min_meanV']}; after: min bins {out['after_5s']['min_bins']}, min V {out['after_5s']['min_meanV']}")
    plt.tight_layout(); plt.savefig(os.path.join(HOOK, 'colour.png')); plt.close()
    print(json.dumps({k: v for k, v in out.items() if k != 'frames'}, indent=1))


def motion():
    sw, sh = 270, 338
    luma = []; prev = None; diffs = []
    first = last = None
    for i, f in enumerate(decode(f'scale={sw}:{sh}:flags=area', sw, sh)):
        a = f.astype(np.float32)
        y = (0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]) / 255.0
        luma.append(float(y.mean()))
        if prev is not None:
            diffs.append(float(np.abs(a - prev).mean()))
        prev = a
        if i == 0:
            first = a.copy()
    last = prev
    luma = np.array(luma); diffs = np.array(diffs)
    # pops: consecutive-frame difference far above the local median of its neighbours
    med = np.array([np.median(diffs[max(0, i - 6):i + 7]) for i in range(len(diffs))])
    ratio = diffs / np.maximum(med, 0.05)
    pops = [{'frame': int(i + 1), 't': round((i + 1) / FPS, 3), 'diff': round(float(diffs[i]), 3), 'local_median': round(float(med[i]), 3), 'ratio': round(float(ratio[i]), 2)}
            for i in np.argsort(-ratio)[:12]]
    # photosensitivity: relative-luminance swings >= 10 % of full scale (opposing changes) within any 1 s window
    dl = np.diff(luma)
    flashes = []
    for i in range(0, len(luma) - FPS):
        w = luma[i:i + FPS + 1]
        d = np.diff(w); d = d[np.abs(d) > 0.0015]
        sgn = np.sign(d)
        swings = 0; run = 0.0
        for v in d:
            if run == 0 or np.sign(v) == np.sign(run):
                run += v
            else:
                if abs(run) >= 0.10: swings += 1
                run = v
        if abs(run) >= 0.10: swings += 1
        flashes.append(swings)
    out = {'frames_decoded': int(len(luma)),
           'loop_last_vs_first_mean_abs_diff_0_255_at_270x338': round(float(np.abs(last - first).mean()), 4),
           'typical_consecutive_diff_median': round(float(np.median(diffs)), 4),
           'consecutive_diff_p99': round(float(np.percentile(diffs, 99)), 4),
           'consecutive_diff_max': round(float(diffs.max()), 4),
           'max_luma_step_between_frames': round(float(np.abs(dl).max()), 4),
           'luma_min': round(float(luma.min()), 4), 'luma_max': round(float(luma.max()), 4),
           'max_swings_ge_10pct_in_any_1s_window': int(max(flashes) if flashes else 0),
           'top_pop_candidates': pops}
    json.dump(out, open(os.path.join(HOOK, 'motion.json'), 'w'), indent=1)
    fig, ax = plt.subplots(2, 1, figsize=(14, 6.5), dpi=110, sharex=True)
    t = np.arange(len(luma)) / FPS
    ax[0].plot(t, luma, color='#13408f', lw=0.9); ax[0].set_ylabel('mean relative luminance'); ax[0].grid(alpha=0.3)
    ax[0].set_title('luma.png: mean luminance of every frame (photosensitivity) and frame-to-frame change (pops)')
    ax[1].plot(t[1:], diffs, color='#a61e4d', lw=0.8); ax[1].set_ylabel('mean |frame - previous| (0-255)'); ax[1].set_xlabel('seconds'); ax[1].grid(alpha=0.3)
    plt.tight_layout(); plt.savefig(os.path.join(HOOK, 'luma.png')); plt.close()
    print(json.dumps(out, indent=1))
    # full-resolution loop join
    a = frame_at(0).astype(np.float32); b = frame_at(N - 1).astype(np.float32); c = frame_at(N - 2).astype(np.float32)
    full = {'last_vs_first_mean_abs_diff_0_255_full_res': round(float(np.abs(a - b).mean()), 4),
            'last_vs_first_percent': round(float(np.abs(a - b).mean() / 255 * 100), 4),
            'frame_N-2_vs_N-1_for_comparison': round(float(np.abs(c - b).mean()), 4)}
    json.dump(full, open(os.path.join(HOOK, 'loop.json'), 'w'), indent=1)
    print(json.dumps(full, indent=1))


def still(spec, name):
    i = int(round(float(spec) * FPS)) if not spec.startswith('f') else int(spec[1:])
    f = frame_at(i)
    os.makedirs(os.path.join(ROOT, 'stills'), exist_ok=True)
    Image.fromarray(f).save(os.path.join(ROOT, 'stills', name + '.png'))
    print('stills/%s.png from frame %d (t=%.3f)' % (name, i, i / FPS))


if __name__ == '__main__':
    c = sys.argv[1]
    if c == 'hook': hook()
    elif c == 'motion': motion()
    elif c == 'still': still(sys.argv[2], sys.argv[3])
