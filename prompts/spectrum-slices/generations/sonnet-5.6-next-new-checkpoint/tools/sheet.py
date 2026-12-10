import sys, glob, os
from PIL import Image, ImageDraw
# usage: python tools/sheet.py outfile cols width files...
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
files = []
for p in sys.argv[4:]:
    files += sorted(glob.glob(p)) if '*' in p else [p]
ims = [Image.open(f).convert('RGB') for f in files]
h = int(w * ims[0].height / ims[0].width)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * w + (cols - 1) * 4, rows * h + (rows - 1) * 4), (255, 0, 255))
for i, im in enumerate(ims):
    sheet.paste(im.resize((w, h), Image.LANCZOS), ((i % cols) * (w + 4), (i // cols) * (h + 4)))
sheet.save(out)
