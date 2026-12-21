"""Hook measurements from the finished MP4:  python tools/hook.py the-zipper.mp4 [outdir]
Every 6th frame: HSV, 30 degree hue bins holding at least 3 % of the pixels with S >= .35 and V >= .25. Every frame: mean luminance."""
import sys, json, subprocess, os, numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from PIL import Image
src = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else 'hook'; os.makedirs(out, exist_ok=True)
pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'json', src], capture_output=True, text=True).stdout)['streams'][0]
W, H = pr['width'], pr['height']; a, b = map(int, pr['r_frame_rate'].split('/')); fps = a / b; step = max(1, round(fps / 10)); n = W * H * 3
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '8', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, bufsize=n)
rows, luma, small, i = [], [], [], 0
while True:
    d = p.stdout.read(n)
    if len(d) < n: break
    f = np.frombuffer(d, np.uint8).reshape(H, W, 3); s4 = f[::4, ::4].astype(np.float32) / 255
    luma.append(float((s4 @ np.array([.2126, .7152, .0722], np.float32)).mean())); small.append(s4[::4, ::4])
    if i % step == 0:
        x = f.astype(np.float32) / 255; mx = x.max(2); mn = x.min(2); c = mx - mn; s = np.where(mx > 0, c / np.maximum(mx, 1e-6), 0); r, g, b_ = x[..., 0], x[..., 1], x[..., 2]; cc = np.maximum(c, 1e-6)
        h = np.where(mx == r, ((g - b_) / cc) % 6, np.where(mx == g, (b_ - r) / cc + 2, (r - g) / cc + 4)) * 60; m = (s >= .35) & (mx >= .25); k = np.bincount((h[m] // 30).astype(int) % 12, minlength=12) / (W * H)
        rows.append({'frame': i, 't': round(i / fps, 4), 'bins': int((k >= .03).sum()), 'value': round(float(mx.mean()), 4), 'share': [round(float(v), 4) for v in k]})
    if i == 0: Image.fromarray(f).resize((432, 540), Image.LANCZOS).save(f'{out}/phone_0s.png')
    if i == round(2 * fps): Image.fromarray(f).resize((432, 540), Image.LANCZOS).save(f'{out}/phone_2s.png')
    i += 1
t = np.array([r['t'] for r in rows]); B = np.array([r['bins'] for r in rows]); V = np.array([r['value'] for r in rows]); e = t < 5.0001; need = np.where(e, 4, 3); nv = np.where(e, .30, .25); bad = [r['t'] for r, q, w in zip(rows, need, nv) if r['bins'] < q or r['value'] < w]
L = np.array(luma); dl = np.abs(np.diff(L)); jump = [(round(float(k / fps), 3), round(float(dl[k]), 4)) for k in np.argsort(-dl)[:8]]; D = np.array([np.abs(small[k + 1] - small[k]).mean() for k in range(len(small) - 1)]); med = np.array([np.median(D[max(0, k - 6):k + 7]) for k in range(len(D))]); spikes = [(round(float((k + 1) / fps), 3), round(float(D[k] / max(med[k], 1e-4)), 2)) for k in np.argsort(-(D / np.maximum(med, 1e-3)))[:10]]
res = {'source': os.path.basename(src), 'frames': i, 'rule': 'S>=.35, V>=.25, bin counts if >=3% of pixels; first 5 s: >=4 bins and mean V>=.30; later: >=3 bins and mean V>=.25', 'passed': not bad, 'first5s': {'fewestBins': int(B[e].min()), 'lowestValue': float(V[e].min())}, 'overall': {'fewestBins': int(B.min()), 'lowestValue': float(V.min())}, 'later': {'fewestBins': int(B[~e].min()), 'lowestValue': float(V[~e].min())}, 'failingTimes': bad, 'largestLumaSteps': jump, 'largestFrameChangeRatios': spikes, 'samples': rows}
json.dump(res, open(f'{out}/colour.json', 'w'), indent=1)
fig, ax = plt.subplots(3, 1, figsize=(13, 9), sharex=True, gridspec_kw={'height_ratios': [2.2, 1, 1]}); S = np.array([r['share'] for r in rows]).T; import colorsys
ax[0].stackplot(t, S, colors=[colorsys.hsv_to_rgb((k * 30 + 15) / 360, .8, .9) for k in range(12)], linewidth=0); ax[0].set_ylabel('share of the picture per 30° hue bin'); ax[0].set_xlim(0, 40)
ax[1].step(t, B, where='mid', color='#222'); ax[1].plot(t, need, color='#c33', lw=1, label='needed'); ax[1].set_ylabel('hue bins ≥ 3 %'); ax[1].set_ylim(0, 12); ax[1].legend(loc='upper right')
ax[2].plot(t, V, color='#222'); ax[2].plot(t, nv, color='#c33', lw=1, label='needed'); ax[2].set_ylabel('mean value'); ax[2].set_ylim(0, 1); ax[2].set_xlabel('seconds'); ax[2].legend(loc='upper right'); plt.tight_layout(); plt.savefig(f'{out}/colour.png', dpi=110); plt.close()
fig, ax = plt.subplots(2, 1, figsize=(13, 6), sharex=True); tt = np.arange(len(L)) / fps; ax[0].plot(tt, L, color='#222'); ax[0].set_ylabel('mean luma'); ax[0].set_ylim(0, 1); ax[0].set_xlim(0, 40); ax[1].plot(tt[1:], dl, color='#c33'); ax[1].set_ylabel('step from frame to frame'); ax[1].set_xlabel('seconds'); plt.tight_layout(); plt.savefig(f'{out}/luma.png', dpi=110)
print(json.dumps({k: res[k] for k in res if k != 'samples'}, indent=1))
