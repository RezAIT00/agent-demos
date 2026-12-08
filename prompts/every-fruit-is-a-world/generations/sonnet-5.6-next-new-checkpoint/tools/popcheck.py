# Frame-to-frame change over the whole video: spikes would mean popping or a jump at a segment join.
#   python -I tools/popcheck.py every-fruit-is-a-world.mp4
import subprocess, sys, numpy as np
W, H = 270, 338
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '4', '-i', sys.argv[1], '-vf', f'scale={W}:{H}:flags=area,format=gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
prev, d = None, []
while True:
    b = p.stdout.read(W * H)
    if len(b) < W * H:
        break
    a = np.frombuffer(b, np.uint8).astype(np.float32)
    if prev is not None:
        d.append(float(np.abs(a - prev).mean()))
    prev = a
d = np.array(d)           # d[i] = change from frame i to i+1
print('frames', len(d) + 1, 'mean step', round(float(d.mean()), 2), 'max step', round(float(d.max()), 2), 'at frame', int(d.argmax()) + 1)
med = np.array([np.median(d[max(0, i - 6):i + 7]) for i in range(len(d))])
ratio = d / (med + 0.35)
bad = sorted([(float(ratio[i]), i + 1, float(d[i]), float(med[i])) for i in range(len(d)) if ratio[i] > 1.5 and d[i] > 1.2], reverse=True)
print('spikes (ratio, frame, step, local median):', [(round(r, 2), f, round(s, 1), round(m, 1)) for r, f, s, m in bad[:20]])
print('segment boundaries (frame: step / neighbours):')
for k in range(1, 16):
    n = 150 * k
    print(f'  {n}: {d[n-1]:.2f} / {d[n-2]:.2f} {d[n]:.2f}')
