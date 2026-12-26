r"""before/after crops at 100 %: python director/ba.py out.jpg before.png after.png x,y,w,h [x,y,w,h ...]   (left before, right after, one row per crop, no scaling)"""
import sys; from PIL import Image, ImageDraw
out, b, a = sys.argv[1:4]; crops = [tuple(int(v) for v in c.split(",")) for c in sys.argv[4:]]; B, A = Image.open(b).convert("RGB"), Image.open(a).convert("RGB")
W = max(c[2] for c in crops)*2+12; H = sum(c[3]+8 for c in crops); im = Image.new("RGB", (W, H), (255, 255, 255)); y = 0
for x0, y0, w, h in crops:
    for k, s in enumerate((B, A)): im.paste(s.crop((x0, y0, x0+w, y0+h)), (k*(w+12), y))
    y += h+8
d = ImageDraw.Draw(im); d.text((8, 6), "BEFORE", fill=(255, 255, 0)); d.text((crops[0][2]+20, 6), "AFTER", fill=(255, 255, 0)); im.save(out, quality=94); print(out, im.size)
