"""python assets/07/tools/strip.py out.jpg SH020_lit_quarter_07 560-600[:2] [cols] [width]   frames of a playblast in sequence on one page, with their numbers."""
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw

R = Path(__file__).resolve().parents[3]
out, name, span = sys.argv[1:4]
cols, width = int(sys.argv[4]) if len(sys.argv) > 4 else 6, int(sys.argv[5]) if len(sys.argv) > 5 else 1920
a, b, st = (int(q) for q in re.match(r"(\d+)-(\d+):?(\d*)", span + ":1" if ":" not in span else span).groups())
have = {int(re.findall(r"\d+", p.stem)[-1]): p for p in (R / "renders" / "playblast" / "frames" / name).glob("f_*.*")}
ims = []
for f in range(a, b + 1, st):
    if f in have:
        m = Image.open(have[f]).convert("RGB")
        m = m.resize((width // cols, m.height * (width // cols) // m.width), Image.LANCZOS)
        ImageDraw.Draw(m).text((5, 3), str(f), fill="white")
        ims.append(m)
w, h = ims[0].size
s = Image.new("RGB", (cols * w, -(-len(ims) // cols) * h))
for i, m in enumerate(ims):
    s.paste(m, (i % cols * w, i // cols * h))
s.save(R / out, quality=85)
print(len(ims), "frames", s.size)
