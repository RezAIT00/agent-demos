"""python lead/contact.py renders/<folder> out.jpg --n 24 --cols 6 --w 330 : evenly spaced frames (PNG folder) or an MP4 as one sheet, frame times in a thin gap are not drawn (no text in pictures)"""
import sys, glob, argparse, subprocess, os, json
from PIL import Image
a = argparse.ArgumentParser(); a.add_argument("src"); a.add_argument("out"); a.add_argument("--n", type=int, default=24); a.add_argument("--cols", type=int, default=6); a.add_argument("--w", type=int, default=330)
a.add_argument("--from_", type=float, default=0.0); a.add_argument("--step", type=float, default=0); o = a.parse_args()
ims = []
if o.src.endswith(".mp4"):
    d = float(json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", o.src], capture_output=True, text=True).stdout)["format"]["duration"])
    h = o.w * 5 // 4; st = o.step or d / o.n
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(o.from_), "-i", o.src, "-vf", f"fps=1/{st}:round=up,scale={o.w}:{h}", "-frames:v", str(o.n), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    k = o.w * h * 3; ims = [Image.frombytes("RGB", (o.w, h), r[i:i + k]) for i in range(0, len(r) - k + 1, k)]
else:
    f = sorted(glob.glob(os.path.join(o.src, "t_*.png"))); f = [f[round(i * (len(f) - 1) / max(1, min(o.n, len(f)) - 1))] for i in range(min(o.n, len(f)))]
    for p in f: i = Image.open(p).convert("RGB"); ims.append(i.resize((o.w, o.w * i.height // i.width), Image.LANCZOS))
g = 4; w, h = ims[0].size; R = -(-len(ims) // o.cols); S = Image.new("RGB", (o.cols * (w + g) - g, R * (h + g) - g), (18, 18, 18))
for i, m in enumerate(ims): S.paste(m, ((i % o.cols) * (w + g), (i // o.cols) * (h + g)))
S.save(o.out, quality=93); print(o.out, S.size, len(ims))
