"""06: puts pictures of renders/stills/06 on one page.  python assets/06/sheet06.py out.jpg cols name name ..."""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")        # numpy would reserve 800 MB per process that it never uses
import sys
from pathlib import Path

from PIL import Image, ImageDraw

D = Path(__file__).resolve().parents[2] / "renders" / "stills" / "06"
out, cols, names = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
im = [Image.open(D / f"{n}.jpg").convert("RGB") for n in names]
w = min(i.width for i in im)
w = min(w, 1920 // cols)
im = [i.resize((w, round(i.height * w / i.width)), Image.LANCZOS) for i in im]
h = max(i.height for i in im)
S = Image.new("RGB", (w * cols, h * ((len(im) + cols - 1) // cols)))
for k, i in enumerate(im):
    S.paste(i, (w * (k % cols), h * (k // cols)))
    ImageDraw.Draw(S).text((w * (k % cols) + 8, h * (k // cols) + 6), names[k], fill=(255, 255, 0))
S.save(D / out, quality=90)
print(D / out)
