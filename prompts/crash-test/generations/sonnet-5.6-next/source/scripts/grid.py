"""Tile rendered stills into one review image: python grid.py OUT.png COLS FILE..."""
import sys, os
from PIL import Image, ImageDraw, ImageFont
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f).convert("RGB") for f in files]
w, h = ims[0].size
rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (cols * w + (cols - 1) * 6, rows * h + (rows - 1) * 6), (255, 0, 255))
d = ImageDraw.Draw(sheet)
font = ImageFont.load_default(size=22)
for i, (f, im) in enumerate(zip(files, ims)):
    x, y = (i % cols) * (w + 6), (i // cols) * (h + 6)
    sheet.paste(im.resize((w, h)), (x, y))
    d = ImageDraw.Draw(sheet)
    d.rectangle([x, y, x + 150, y + 28], fill=(0, 0, 0))
    d.text((x + 6, y + 2), os.path.splitext(os.path.basename(f))[0], font=font, fill=(255, 255, 255))
sheet.save(out)
print(out, sheet.size)
