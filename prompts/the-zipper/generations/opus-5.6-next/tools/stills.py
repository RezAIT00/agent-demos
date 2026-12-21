"""Stills, contact sheet, loop check and full verification from the finished MP4:  python tools/stills.py the-zipper.mp4"""
import sys, os, json, subprocess, numpy as np; from PIL import Image
src = sys.argv[1]; W, H = 1080, 1350; os.makedirs('stills', exist_ok=True)
NAMED = json.load(open('tools/stills.json')) if os.path.exists('tools/stills.json') else {}
want = {int(round(float(t) * 60)): n for n, t in NAMED.items()}; n = W * H * 3
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '8', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, bufsize=n); i = 0; keep = {}; sec = []
while True:
    d = p.stdout.read(n)
    if len(d) < n: break
    if i in want or i in (0, 1, 2398, 2399) or i % 60 == 0:
        f = np.frombuffer(d, np.uint8).reshape(H, W, 3).copy(); keep[i] = f if i in want or i in (0, 1, 2398, 2399) else None
        if i % 60 == 0: sec.append(Image.fromarray(f).resize((324, 405), Image.LANCZOS))
    i += 1
assert i == 2400, i
for k, name in sorted(want.items()): Image.fromarray(keep[k]).save(f'stills/{name}.png')
a, b, c = (keep[q].astype(np.float32) for q in (2399, 0, 1)); pair = Image.new('RGB', (W * 2, H)); pair.paste(Image.fromarray(keep[2399]), (0, 0)); pair.paste(Image.fromarray(keep[0]), (W, 0)); pair.save('stills/16_last_frame_beside_frame0.png')
sh = Image.new('RGB', (10 * 324, 4 * 405)); [sh.paste(s, ((k % 10) * 324, (k // 10) * 405)) for k, s in enumerate(sec[:40])]; sh.save('contact_sheet.jpg', quality=93)
z = keep[2398].astype(np.float32); r = {'frames': i, 'mean_abs_diff_last_vs_first_of_255': round(float(np.abs(a - b).mean()), 3), 'the_frame_before_it': round(float(np.abs(z - a).mean()), 3), 'the_frame_after_it': round(float(np.abs(b - c).mean()), 3)}; json.dump(r, open('stills/loop.json', 'w'), indent=1); print(json.dumps(r))
