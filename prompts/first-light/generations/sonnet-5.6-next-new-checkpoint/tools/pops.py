"""Finds sudden jumps (pops, black frames, stutters) in the encoded video.
python tools/pops.py out/first_light.mp4 [--cuts 9.6,13,...]
A pop = a frame-to-frame difference far above its neighbourhood. Differences at the
film's cut times are expected and skipped."""
import argparse, json, pathlib, subprocess
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('video')
ap.add_argument('--cuts', help='comma list; default: "cut" cues from out/cues.json')
ap.add_argument('--factor', type=float, default=2.6)
a = ap.parse_args()
root = pathlib.Path(__file__).resolve().parent.parent
if a.cuts:
    cuts = [float(x) for x in a.cuts.split(',')]
else:
    cuts = [c['t'] for c in json.loads((root / 'out/cues.json').read_text()) if c['type'] == 'cut']
W, H = 270, 338
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', a.video, '-vf', f'scale={W}:{H}:flags=area,format=gray',
                      '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
frames = []
while True:
    b = p.stdout.read(W * H)
    if len(b) < W * H:
        break
    frames.append(np.frombuffer(b, np.uint8).astype(np.int16))
d = np.array([0.0] + [float(np.abs(frames[i] - frames[i - 1]).mean()) for i in range(1, len(frames))])
mean = np.array([f.mean() for f in frames])
print(f'{len(frames)} frames; mean abs diff: median {np.median(d):.2f}, max {d.max():.2f}')
cutf = {int(round(c * 60)) for c in cuts}
found = []
for i in range(2, len(d) - 2):
    if any(abs(i - c) <= 1 for c in cutf):
        continue
    near = np.r_[d[max(1, i - 6):i - 1], d[i + 2:i + 7]]
    base = np.median(near)
    if d[i] > a.factor * base + 1.5:
        found.append((d[i] - base, i, d[i], base))
for _, i, v, base in sorted(found, reverse=True)[:25]:
    print(f'  jump at frame {i} ({i / 60:.3f}s): diff {v:.1f} vs neighbours {base:.1f}')
print(f'{len(found)} jumps away from cuts')
print('near-black frames (mean < 4):', [round(i / 60, 2) for i in np.where(mean < 4)[0][::10]][:30])
dup = [i for i in range(1, len(d)) if d[i] == 0]
print(f'identical consecutive frames: {len(dup)}', [round(i / 60, 2) for i in dup[:10]])
