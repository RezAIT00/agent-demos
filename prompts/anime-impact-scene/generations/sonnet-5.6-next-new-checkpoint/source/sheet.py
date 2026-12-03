import sys
from PIL import Image, ImageDraw
files = sys.argv[2:]
cols = 2
w, h = 960, 540
rows = (len(files) + 1) // 2
im = Image.new('RGB', (w * cols, h * rows), (255, 0, 255))
d = ImageDraw.Draw(im)
for i, f in enumerate(files):
    x, y = (i % cols) * w, (i // cols) * h
    im.paste(Image.open(f).resize((w - 4, h - 4), Image.LANCZOS), (x + 2, y + 2))
    d.rectangle([x + 4, y + 4, x + 90, y + 20], fill=(0, 0, 0))
    d.text((x + 8, y + 6), f.split('/')[-1], fill=(255, 255, 0))
im.save(sys.argv[1])
