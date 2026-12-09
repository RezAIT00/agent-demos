"""Extract exact frames (by index) as PNG.  python tools/grab.py OUTDIR prefix frame [frame ...]
Reads work/capture/seg_XX.mp4 (160 frames each) unless the environment variable VIDEO points at a single file."""
import os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out, prefix, frames = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3:]]
os.makedirs(out, exist_ok=True)
VIDEO = os.environ.get("VIDEO")
CHUNK = 160
groups = {}
for n in frames:
    if VIDEO:
        groups.setdefault(VIDEO, []).append((n, n))
    else:
        groups.setdefault(os.path.join(ROOT, "work", "capture", "seg_%02d.mp4" % (n // CHUNK)), []).append((n, n % CHUNK))
for path, items in groups.items():
    expr = "+".join("eq(n\\,%d)" % local for _, local in items)
    tmp = os.path.join(out, "_tmp_%03d.png")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-threads", "2", "-i", path, "-vf",
                    "select='%s',scale=in_range=tv:in_color_matrix=bt709:out_range=pc" % expr, "-vsync", "0", tmp], check=True)
    order = sorted(items, key=lambda x: x[1])
    for i, (n, _) in enumerate(order):
        os.replace(os.path.join(out, "_tmp_%03d.png" % (i + 1)), os.path.join(out, "%s%04d.png" % (prefix, n)))
print("ok", len(frames))
