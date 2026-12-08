"""Contact sheet: python -I tools/sheet.py out.png img1 img2 ... [--cols N] [--w 540]"""
import sys
from PIL import Image

args = sys.argv[1:]
cols = 0
width = 540
if '--cols' in args:
    i = args.index('--cols'); cols = int(args[i + 1]); del args[i:i + 2]
if '--w' in args:
    i = args.index('--w'); width = int(args[i + 1]); del args[i:i + 2]
out, files = args[0], args[1:]
ims = [Image.open(f).convert('RGB') for f in files]
cols = cols or min(4, len(ims))
h = int(width * ims[0].height / ims[0].width)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * width + (cols - 1) * 6, rows * h + (rows - 1) * 6), (255, 255, 255))
for k, im in enumerate(ims):
    sheet.paste(im.resize((width, h), Image.LANCZOS), ((k % cols) * (width + 6), (k // cols) * (h + 6)))
sheet.save(out)
print(out, sheet.size)
