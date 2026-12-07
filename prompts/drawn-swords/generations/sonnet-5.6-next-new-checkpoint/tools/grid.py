# Tile stills into one sheet for inspection: python tools/grid.py out.jpg cols width a.jpg b.jpg ...
import sys
from PIL import Image
out, cols, width, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in files]
cw = width // cols
ch = round(cw * ims[0].height / ims[0].width)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cw * cols + 4 * (cols - 1), ch * rows + 4 * (rows - 1)), (12, 10, 14))
for i, im in enumerate(ims):
    sheet.paste(im.resize((cw, ch), Image.LANCZOS), ((i % cols) * (cw + 4), (i // cols) * (ch + 4)))
sheet.save(out, quality=92)
