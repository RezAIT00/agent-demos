"""python assets/07/tools/sheet.py out.jpg columns width a.png b.png ...   pictures side by side."""
import sys

from PIL import Image

out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ims = [Image.open(p).convert("RGB") for p in sys.argv[4:]]
ims = [i.resize((w, round(i.height * w / i.width)), Image.LANCZOS) for i in ims]
h = max(i.height for i in ims)
s = Image.new("RGB", (w * min(cols, len(ims)), h * -(-len(ims) // cols)), (16, 18, 24))
for n, i in enumerate(ims):
    s.paste(i, (n % cols * w, n // cols * h))
s.save(out, quality=90)
