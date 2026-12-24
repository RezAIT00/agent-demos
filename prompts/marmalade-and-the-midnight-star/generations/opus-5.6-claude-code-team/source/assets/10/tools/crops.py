"""10. Faces cut out of lit pictures, side by side with their frame numbers: crops.py OUT.jpg COLS "file.png x y half LABEL" ...   (x, y, half in parts of the picture's width)"""
import sys
from PIL import Image, ImageDraw, ImageFont
out, cols, items = sys.argv[1], int(sys.argv[2]), [a.split(None, 4) for a in sys.argv[3:]]
N, F = 560, ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 24)
T = Image.new("RGB", (cols * N, -(-len(items) // cols) * N))
for i, (p, x, y, h, t) in enumerate(items):
    S = Image.open(p).convert("RGB")
    x, y, h = (float(v) * S.size[0] for v in (x, y, h))
    c = S.crop((int(x - h), int(y - h), int(x + h), int(y + h))).resize((N, N), Image.LANCZOS)
    D = ImageDraw.Draw(c)
    D.rectangle((0, 0, 12 + D.textlength(t, font=F), 32), fill="black")
    D.text((6, 2), t, font=F, fill=(255, 220, 0))
    T.paste(c, (i % cols * N, i // cols * N))
T.save(out, quality=90)
