"""Colour rule on stills (PNG) or on a video:  python tools/hue.py a.png b.png ...   |   python tools/hue.py film.mp4 --from 6 --to 12
Prints the share (%) of every 30 degree hue bin among pixels with S >= .35 and V >= .25. Wanted: 4 bins of 3 % before t = 5 s, 3 after it."""
import sys, numpy as np, subprocess, json; from PIL import Image
N = ['red', 'org', 'yel', 'ygr', 'grn', 'spr', 'cyn', 'azu', 'blu', 'vio', 'mag', 'ros']
def row(x):
    x = x.astype(np.float32) / 255; mx = x.max(2); c = mx - x.min(2); s = np.where(mx > 0, c / np.maximum(mx, 1e-6), 0); cc = np.maximum(c, 1e-6); r, g, b = x[..., 0], x[..., 1], x[..., 2]
    h = np.where(mx == r, ((g - b) / cc) % 6, np.where(mx == g, (b - r) / cc + 2, (r - g) / cc + 4)) * 60; m = (s >= .35) & (mx >= .25); k = np.bincount((h[m] // 30).astype(int) % 12, minlength=12) / mx.size * 100
    near = (s >= .25) & (s < .35) & (mx >= .25); return k, mx.mean(), near.mean() * 100
print(f"{'':>26} bins    V  " + ' '.join(f'{n:>5}' for n in N) + '   almost (S .25-.35)')
def show(n, f): k, v, q = row(f); print(f'{n[-26:]:>26} {int((k >= 3).sum()):4d} {v:.2f}  ' + ' '.join(f'{a:5.1f}' for a in k) + f'   {q:5.1f}')
A = sys.argv[1:]
if A[0].endswith('.mp4'):
    a = float(A[A.index('--from') + 1]) if '--from' in A else 0; b = float(A[A.index('--to') + 1]) if '--to' in A else 40; st = float(A[A.index('--step') + 1]) if '--step' in A else .5
    W, H = map(int, subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', A[0]], capture_output=True, text=True).stdout.strip().split(',')[:2]); t = a
    while t < b: d = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', A[0], '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout; show(f'{t:.2f}s', np.frombuffer(d, np.uint8).reshape(H, W, 3)); t += st
else:
    for f in A: show(f.split('/')[-1], np.array(Image.open(f).convert('RGB')))
