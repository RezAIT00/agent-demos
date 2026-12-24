"""Several of my stills on one sheet: python assets/05/tools/grid05.py <tag> view,view,view [columns] -> renders/stills/05/_s.jpg"""
import math
import sys
from pathlib import Path
from PIL import Image
d = Path(__file__).resolve().parents[3] / "renders" / "stills" / "05"
ims = [Image.open(d / f"{n}{sys.argv[1]}.jpg") for n in sys.argv[2].split(",")]
c = int(sys.argv[3]) if len(sys.argv) > 3 else 2
w, h = max(i.width for i in ims), max(i.height for i in ims)
s = Image.new("RGB", (w * c, h * math.ceil(len(ims) / c)))
for i, m in enumerate(ims):
    s.paste(m, ((i % c) * w, (i // c) * h))
s.save(d / "_s.jpg", quality=88)
