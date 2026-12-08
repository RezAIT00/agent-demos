"""Hook measurements on frames sampled every 6th frame (10 per second).

python -I tools/hook.py <video.mp4 | folder of tNN.NN.png> <outdir>
Writes colour.json, colour.png, luma.png (and phone_0s.png / phone_2s.png from a video).
"""
import sys, os, json, subprocess, glob
import numpy as np
from PIL import Image
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
W, H = 270, 338


def frames():
    if os.path.isdir(src):
        for f in sorted(glob.glob(os.path.join(src, 't*.png')), key=lambda p: float(os.path.basename(p)[1:-4])):
            yield float(os.path.basename(f)[1:-4]), np.asarray(Image.open(f).convert('RGB').resize((W, H), Image.BILINEAR))
        return
    # every 6th frame of the finished video, converted from BT.709 to RGB by ffmpeg
    cmd = ['ffmpeg', '-v', 'error', '-i', src, '-vf',
           f"select=not(mod(n\\,6)),scale={W}:{H}:flags=area:in_color_matrix=bt709:in_range=tv,format=rgb24",
           '-fps_mode', 'passthrough', '-threads', '8', '-f', 'rawvideo', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    i = 0
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3:
            break
        yield i / 10.0, np.frombuffer(b, np.uint8).reshape(H, W, 3)
        i += 1
    p.wait()


rows = []
lum_prev = None
for t, a in frames():
    rgb = a.astype(np.float32) / 255.0
    mx, mn = rgb.max(-1), rgb.min(-1)
    v = mx
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    d = np.maximum(mx - mn, 1e-6)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60.0
    ok = (s >= 0.35) & (v >= 0.25)
    hist = np.bincount((h[ok] // 30).astype(int) % 12, minlength=12) / float(h.size)
    lum = float((0.2126 * r + 0.7152 * g + 0.0722 * b).mean())
    change = 0.0
    lin = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if lum_prev is not None:
        change = float((np.abs(lin - lum_prev) > 0.25).mean())
    lum_prev = lin
    rows.append(dict(t=round(t, 2), bins=int((hist >= 0.03).sum()), mean_v=float(v.mean()), luma=lum,
                     hist=[round(float(x), 4) for x in hist], big_change=round(change, 4),
                     white=float(((rgb.min(-1)) > 0.97).mean())))

first = [r for r in rows if r['t'] < 5.0] or rows
rest = [r for r in rows if r['t'] >= 5.0]
summary = dict(
    samples=len(rows),
    first5_min_bins=min(r['bins'] for r in first), first5_min_mean_v=round(min(r['mean_v'] for r in first), 3),
    rest_min_bins=min(r['bins'] for r in rest) if rest else None,
    rest_min_mean_v=round(min(r['mean_v'] for r in rest), 3) if rest else None,
    overall_min_bins=min(r['bins'] for r in rows), overall_min_mean_v=round(min(r['mean_v'] for r in rows), 3),
    luma_min=round(min(r['luma'] for r in rows), 3), luma_max=round(max(r['luma'] for r in rows), 3),
    max_luma_step=round(max(abs(rows[i]['luma'] - rows[i - 1]['luma']) for i in range(1, len(rows))), 3),
    max_white_fraction=round(max(r['white'] for r in rows), 4),
)
summary['pass'] = bool(summary['first5_min_bins'] >= 4 and summary['first5_min_mean_v'] >= 0.35 and
                       (not rest or (summary['rest_min_bins'] >= 3 and summary['rest_min_mean_v'] >= 0.30)))
json.dump(dict(rule='every 6th frame; HSV; 30-degree hue bins holding >= 3% of pixels with S>=0.35 and V>=0.25',
               thresholds=dict(first5=dict(bins=4, mean_v=0.35), after=dict(bins=3, mean_v=0.30)),
               summary=summary, frames=rows), open(os.path.join(out, 'colour.json'), 'w'), indent=1)
print(json.dumps(summary))
bad = [r for r in rows if r['bins'] < (4 if r['t'] < 5 else 3) or r['mean_v'] < (0.35 if r['t'] < 5 else 0.30)]
if bad:
    print('failing samples:', ' '.join(f"{r['t']}:{r['bins']}/{r['mean_v']:.2f}" for r in bad[:60]))
tight = [r for r in rows if r['bins'] == (4 if r['t'] < 5 else 3)]
print('samples exactly at the minimum:', len(tight))

t = np.array([r['t'] for r in rows])
cols = [matplotlib.colors.hsv_to_rgb(((i * 30 + 15) / 360, 0.85, 0.9)) for i in range(12)]
fig, ax = plt.subplots(3, 1, figsize=(14, 9), sharex=True, gridspec_kw=dict(height_ratios=[2.2, 1, 1]))
ax[0].stackplot(t, np.array([r['hist'] for r in rows]).T * 100, colors=cols)
ax[0].set_ylabel('% of pixels, saturated, by hue')
ax[0].set_title('Colour through the film (stacked 30-degree hue bins)')
ax[1].step(t, [r['bins'] for r in rows], where='post', color='#333')
ax[1].plot([0, 5, 5, t.max()], [4, 4, 3, 3], '--', color='#c33', label='minimum')
ax[1].set_ylabel('hue bins >= 3%')
ax[1].set_ylim(0, 12)
ax[1].legend(loc='upper right')
ax[2].plot(t, [r['mean_v'] for r in rows], color='#c80')
ax[2].plot([0, 5, 5, t.max()], [.35, .35, .30, .30], '--', color='#c33')
ax[2].set_ylabel('mean V')
ax[2].set_ylim(0, 1)
ax[2].set_xlabel('film time, s')
plt.tight_layout()
plt.savefig(os.path.join(out, 'colour.png'), dpi=110)
plt.close()
fig, ax = plt.subplots(figsize=(14, 4))
ax.plot(t, [r['luma'] for r in rows], color='#222', label='mean luminance')
ax.plot(t, [r['big_change'] for r in rows], color='#c33', lw=0.9, label='share of pixels changing > 0.25 since last sample')
ax.plot(t, [r['white'] for r in rows], color='#38c', lw=0.9, label='share of near-white pixels')
ax.set_ylim(0, 1)
ax.set_xlabel('film time, s')
ax.legend(loc='upper right')
ax.set_title('Luminance through the film: no full-frame white flash, no repeated flashing')
plt.tight_layout()
plt.savefig(os.path.join(out, 'luma.png'), dpi=110)
plt.close()

if not os.path.isdir(src):
    for sec in (0, 2):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(sec), '-i', src, '-frames:v', '1', '-vf',
                        'scale=432:540:flags=lanczos:in_color_matrix=bt709:in_range=tv,format=rgb24',
                        os.path.join(out, f'phone_{sec}s.png')], check=True)
