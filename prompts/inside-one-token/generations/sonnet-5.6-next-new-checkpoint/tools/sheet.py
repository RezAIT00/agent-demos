# contact sheet of test frames: sheet.py <dir> <out.png> [cols] [width]
import sys, os
from PIL import Image, ImageDraw, ImageFont
d, out = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 3
tw = int(sys.argv[4]) if len(sys.argv) > 4 else 640
th = tw * 9 // 16
names = sorted(f for f in os.listdir(d) if f.endswith('.png'))
rows = (len(names) + cols - 1) // cols
sheet = Image.new('RGB', (cols * tw, rows * th), (40, 0, 40))
font = ImageFont.truetype('arial.ttf', max(14, tw // 36))
for i, n in enumerate(names):
    im = Image.open(os.path.join(d, n)).convert('RGB').resize((tw, th), Image.LANCZOS)
    g = ImageDraw.Draw(im)
    g.text((6, 4), n[:-4], fill=(0, 255, 120), font=font)
    sheet.paste(im, ((i % cols) * tw, (i // cols) * th))
sheet.save(out)
print(out, sheet.size, len(names))
