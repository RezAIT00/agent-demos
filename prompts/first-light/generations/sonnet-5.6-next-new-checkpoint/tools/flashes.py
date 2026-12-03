"""Flash measurement on the encoded file (WCAG-style general flash).
python tools/flashes.py out/first_light.mp4 [--json out/flashes.json]

A transition = relative luminance moving >= 0.10 away from the last extreme, opposite
to the previous transition, with the darker side < 0.80. A flash = a pair of opposing
transitions. Reported:
  * area: highest flashes/s reached by at least 25% of the pixels (per-pixel tracking)
  * frame: highest flashes/s of the whole-frame mean luminance
"""
import argparse, json, subprocess
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('video')
ap.add_argument('--json')
args = ap.parse_args()

W, H, FPS, WIN = 108, 135, 60, 60
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', args.video, '-vf', f'scale={W}:{H}:flags=area',
                      '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
lut = np.arange(256) / 255.0
lut = np.where(lut <= 0.04045, lut / 12.92, ((lut + 0.055) / 1.055) ** 2.4).astype(np.float32)
lum = []
size = W * H * 3
while True:
    buf = p.stdout.read(size)
    if len(buf) < size:
        break
    rgb = lut[np.frombuffer(buf, np.uint8)].reshape(-1, 3)
    lum.append(rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32))
p.wait()
L = np.stack(lum)            # frames x pixels
n = len(L)

def transitions(series):
    """series: frames x k. Returns bool frames x k marking completed transitions."""
    k = series.shape[1]
    lo = series[0].copy()
    hi = series[0].copy()
    direction = np.zeros(k, np.int8)  # +1 last transition was up, -1 down, 0 none
    out = np.zeros(series.shape, bool)
    for f in range(1, len(series)):
        v = series[f]
        lo = np.minimum(lo, v)
        hi = np.maximum(hi, v)
        up = (direction != 1) & (v - lo >= 0.1) & (lo < 0.8)
        dn = (direction != -1) & (hi - v >= 0.1) & (v < 0.8)
        dn &= ~up
        out[f] = up | dn
        direction[up] = 1
        direction[dn] = -1
        # restart the extreme tracking after a transition; keep following the same direction
        lo = np.where(up | dn, v, lo)
        hi = np.where(up | dn, v, hi)
    return out

def window_counts(tr):
    c = np.cumsum(np.vstack([np.zeros((1, tr.shape[1]), np.int32), tr.astype(np.int32)]), axis=0)
    ends = np.arange(1, len(tr) + 1)
    starts = np.maximum(0, ends - WIN)
    return (c[ends] - c[starts]) // 2   # flashes within the trailing 1 s window

pix = window_counts(transitions(L))
need = int(np.ceil(L.shape[1] * 0.25))
# k-th largest per frame = flash rate reached by >= 25% of the area
area_rate = -np.sort(-pix, axis=1)[:, need - 1]
frame_mean = L.mean(axis=1, keepdims=True)
frame_rate = window_counts(transitions(frame_mean))[:, 0]
step = np.abs(np.diff(frame_mean[:, 0]))
res = {
    'frames': n,
    'peak_flashes_per_second_area25': int(area_rate.max()),
    'peak_area_time_s': round(float(np.argmax(area_rate)) / FPS, 2),
    'peak_flashes_per_second_full_frame': int(frame_rate.max()),
    'peak_full_time_s': round(float(np.argmax(frame_rate)) / FPS, 2),
    'largest_frame_to_frame_mean_luminance_step': round(float(step.max()), 3),
    'largest_step_time_s': round(float(np.argmax(step) + 1) / FPS, 2),
    'mean_luminance_by_second': [round(float(frame_mean[i * FPS:(i + 1) * FPS].mean()), 3) for i in range(n // FPS)],
}
print(json.dumps(res, indent=1))
if args.json:
    open(args.json, 'w').write(json.dumps(res, indent=1))
