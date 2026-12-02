"""Contact sheets for visual review: python sheet.py <frames dir> <output prefix>"""
import sys, glob, os, re
from PIL import Image, ImageDraw

d, out = sys.argv[1], sys.argv[2]
key = lambda p: float(re.sub(r'[^0-9.]', '', os.path.basename(p)[:-4]) or 0)
fs = sorted(glob.glob(d + '/*.png'), key=key)
W, H, cols = 640, 360, 3
for page in range((len(fs) + 11) // 12):
    sub = fs[page * 12:(page + 1) * 12]
    rows = (len(sub) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * W, rows * H), (0, 0, 0))
    for i, f in enumerate(sub):
        im = Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS)
        dr = ImageDraw.Draw(im)
        dr.rectangle([0, 0, 64, 18], fill=(0, 0, 0))
        dr.text((6, 3), os.path.basename(f)[1:-4], fill=(255, 255, 255))
        sheet.paste(im, ((i % cols) * W, (i // cols) * H))
    sheet.save(f'{out}_{page}.png')
    print(f'{out}_{page}.png')
