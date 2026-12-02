import sys, glob, os
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]
fs = sorted(glob.glob(d + '/*.png'), key=lambda p: float(os.path.basename(p)[1:-4]))
W, H, cols, per = 320, 180, 6, 36
for page in range((len(fs) + per - 1) // per):
    sub = fs[page * per:(page + 1) * per]
    s = Image.new('RGB', (cols * W + cols, ((len(sub) + cols - 1) // cols) * (H + 1)), (90, 90, 90))
    for i, f in enumerate(sub):
        im = Image.open(f).convert('RGB').resize((W, H)); dr = ImageDraw.Draw(im); dr.rectangle([0, 0, 40, 12], fill=(0, 0, 0)); dr.text((3, 1), '%.2f' % float(os.path.basename(f)[1:-4]), fill=(255, 255, 0))
        s.paste(im, ((i % cols) * (W + 1), (i // cols) * (H + 1)))
    s.save(f'{out}_{page}.png')
