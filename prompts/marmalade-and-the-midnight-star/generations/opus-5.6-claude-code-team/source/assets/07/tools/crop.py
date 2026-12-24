"""python assets/07/tools/crop.py out.jpg SH020 578,580,585 [x0,y0,x1,y1 as shares of the picture] [cols] [width] [tag]   my stills of one shot side by side."""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

out, shot, fr = sys.argv[1:4]
box = [float(v) for v in (sys.argv[4] if len(sys.argv) > 4 else "0,0,1,1").split(",")]
cols, width, tag = int(sys.argv[5]) if len(sys.argv) > 5 else 2, int(sys.argv[6]) if len(sys.argv) > 6 else 1600, sys.argv[7] if len(sys.argv) > 7 else "07"
R = Path(__file__).resolve().parents[3]
ims = []
for f in fr.split(","):
    p = R / "renders" / "stills" / f"{shot}_f{int(f):04d}_{tag}.png"
    if p.exists():
        m = Image.open(p).convert("RGB")
        W, H = m.size
        m = m.crop((int(box[0] * W), int(box[1] * H), int(box[2] * W), int(box[3] * H)))
        w = width // cols
        m = m.resize((w, m.height * w // m.width), Image.LANCZOS)
        ImageDraw.Draw(m).text((6, 4), f, fill="white")
        ims.append(m)
h = ims[0].height
s = Image.new("RGB", (cols * ims[0].width, -(-len(ims) // cols) * h))
for i, m in enumerate(ims):
    s.paste(m, (i % cols * m.width, i // cols * h))
s.save(R / out, quality=88)
