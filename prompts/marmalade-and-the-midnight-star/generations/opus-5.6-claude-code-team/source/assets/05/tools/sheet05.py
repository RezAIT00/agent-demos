"""python assets/05/tools/sheet05.py out.jpg a,b,c [columns]   puts pictures of renders/stills/05 on one sheet with their names."""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

D = Path(__file__).resolve().parents[3] / "renders" / "stills" / "05"
names, n = sys.argv[2].split(","), int(sys.argv[3]) if len(sys.argv) > 3 else 2
ims = [Image.open(D / f"{x}.jpg") for x in names]
w, h = ims[0].size
S = Image.new("RGB", (w * n, h * ((len(ims) + n - 1) // n)))
for i, im in enumerate(ims):
    S.paste(im, (i % n * w, i // n * h))
    ImageDraw.Draw(S).text((i % n * w + 8, i // n * h + 6), names[i], fill="white")
S.save(D / sys.argv[1], quality=88)
