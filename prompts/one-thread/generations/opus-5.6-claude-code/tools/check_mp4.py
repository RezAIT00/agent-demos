# python tools/check_mp4.py : reads every frame of the finished MP4 back and measures colour, pops and the loop seam
import subprocess, numpy as np, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W, H = 216, 270
p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-i', os.path.join(root, 'one-thread.mp4'), '-vf', f'scale={W}:{H}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
F = []
while True:
    b = p.stdout.read(W * H * 3)
    if len(b) < W * H * 3: break
    F.append(np.frombuffer(b, np.uint8).reshape(H, W, 3))
F = np.stack(F); n = len(F); hues = []; sat = []; grey = []; border = []
for f in F:
    a = f.reshape(-1, 3) / 255.; M = a.max(1); m = a.min(1); D = M - m; S = np.where(M > 0, D / np.maximum(M, 1e-6), 0); d = np.maximum(D, 1e-6)
    h = np.where(M == a[:, 0], ((a[:, 1] - a[:, 2]) / d) % 6, np.where(M == a[:, 1], (a[:, 2] - a[:, 0]) / d + 2, (a[:, 0] - a[:, 1]) / d + 4)) * 2
    k = (S > .55) & (M > .35); c = np.bincount((np.floor(h[k] + .5) % 12).astype(int), minlength=12) / len(a); hues.append((c > .01).sum()); sat.append(S.mean()); grey.append((S < .2).mean())
hues = np.array(hues); print(f'{n} frames: {(hues >= 5).sum()} show 5+ of 12 hue families strongly saturated ({(hues >= 5).mean() * 100:.1f} %), mean {hues.mean():.1f}, lowest {hues.min()}, mean saturation {np.mean(sat):.2f}, mean share of greyish pixels {np.mean(grey) * 100:.1f} %')
low = np.where(hues < 5)[0]; runs = np.split(low, np.where(np.diff(low) > 1)[0] + 1) if len(low) else []; print('below five:', [f'{r[0] / 60:.2f}-{r[-1] / 60:.2f}s ({hues[r].min()})' for r in runs])
G = F.astype(np.int16); d = np.array([np.abs(G[(i + 1) % n] - G[i]).mean() for i in range(n)]); med = np.array([np.median(d[[(i + k) % n for k in range(-4, 5) if k]]) for i in range(n)]); r = d / np.maximum(med, .5); o = np.argsort(-r)[:8]
print('biggest frame-to-frame jumps against their neighbours:', [f'{i / 60:.2f}s x{r[i]:.2f}' for i in o]); print(f'loop seam 1799->0: x{r[n - 1]:.2f} of its neighbours')
L = G.mean((1, 2, 3)); s = np.array([abs(L[(i + 1) % n] - L[i]) for i in range(n)]); print('biggest brightness steps (of 255):', [f'{i / 60:.2f}s {s[i]:.1f}' for i in np.argsort(-s)[:6]])
