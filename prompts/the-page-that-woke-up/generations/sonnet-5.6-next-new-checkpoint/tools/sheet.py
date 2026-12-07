"""Contact sheet: python sheet.py out.png cols width file..."""
import sys, os
from PIL import Image, ImageDraw
out, cols, w, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in files]
h = int(w * ims[0].height / ims[0].width)
rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * (w + 4), rows * (h + 4)), (255, 0, 255))
d = ImageDraw.Draw(S)
for i, (f, im) in enumerate(zip(files, ims)):
    x, y = (i % cols) * (w + 4), (i // cols) * (h + 4)
    S.paste(im.resize((w, h), Image.LANCZOS), (x, y))
    name = os.path.splitext(os.path.basename(f))[0]
    d.rectangle([x, y, x + 7 * len(name) + 6, y + 13], fill=(0, 0, 0))
    d.text((x + 3, y + 1), name, fill=(255, 255, 0))
S.save(out)
