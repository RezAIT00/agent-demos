"""Every frame of a stretch as one sheet, with its true number, out of the frames a playblast leaves behind. No Blender.
  python assets/09/tools/strip.py SH020_solid_09f 549-600 --cols 7 --w 270 --out review/09/x.jpg [--crop 0.1,0,0.9,1]"""
import argparse
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
ap = argparse.ArgumentParser()
ap.add_argument("name"); ap.add_argument("frames"); ap.add_argument("--cols", type=int, default=7); ap.add_argument("--w", type=int, default=270); ap.add_argument("--out", required=True); ap.add_argument("--crop", default="0,0,1,1")
a = ap.parse_args()
r, _, st = a.frames.partition(":")
f0, f1 = map(int, r.split("-"))
T, box = [], [float(x) for x in a.crop.split(",")]
for f in range(f0, f1 + 1, int(st or 1)):
    p = next(iter((ROOT / "renders/playblast/frames" / a.name).glob(f"f_{f:04d}.*")), None)
    if p is None:
        print("missing", f)
        continue
    im = Image.open(p).convert("RGB")
    im = im.crop((int(box[0] * im.width), int(box[1] * im.height), int(box[2] * im.width), int(box[3] * im.height)))
    im = im.resize((a.w, round(im.height * a.w / im.width)), Image.LANCZOS)
    d, t, font = ImageDraw.Draw(im), str(f), ImageFont.load_default(max(12, a.w // 18))
    d.rectangle((0, 0, font.getlength(t) + 8, a.w // 14 + 2), fill=(0, 0, 0)); d.text((4, 1), t, fill=(255, 255, 255), font=font)
    T.append(im)
h = T[0].height
s = Image.new("RGB", (a.cols * a.w, math.ceil(len(T) / a.cols) * h))
for i, t in enumerate(T):
    s.paste(t, ((i % a.cols) * a.w, (i // a.cols) * h))
o = ROOT / a.out; o.parent.mkdir(parents=True, exist_ok=True); s.save(o, quality=88); print("->", o, s.size)
