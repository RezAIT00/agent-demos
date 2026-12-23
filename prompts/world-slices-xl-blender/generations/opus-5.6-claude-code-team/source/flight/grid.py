"""python flight/grid.py out.jpg cols width dir f1,f2,... (or dir with all) - labelled frame grid"""
import sys, os, glob
from PIL import Image, ImageDraw, ImageFont
out, cols, w, d = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
fs = [os.path.join(d, f"{int(f):04d}.jpg") for f in sys.argv[5].split(",")] if len(sys.argv) > 5 else sorted(glob.glob(os.path.join(d, "*.jpg")))
h = round(w * 9 / 16); S = Image.new("RGB", (cols * w, -(-len(fs) // cols) * h)); D = ImageDraw.Draw(S); F = ImageFont.truetype("arial.ttf", max(12, w // 22))
for i, f in enumerate(fs): S.paste(Image.open(f).convert("RGB").resize((w, h), Image.LANCZOS), (i % cols * w, i // cols * h)); D.text((i % cols * w + 5, i // cols * h + 3), os.path.basename(f)[:-4].lstrip("0"), fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0), font=F)
S.save(out, quality=88)
