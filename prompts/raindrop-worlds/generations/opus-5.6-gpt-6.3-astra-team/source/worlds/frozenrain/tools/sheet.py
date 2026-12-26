"""python sheet.py out.jpg cols width img-or-glob..."""
import sys, glob; from PIL import Image, ImageDraw
o, c, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); L = sum([sorted(glob.glob(q)) or [q] for q in sys.argv[4:]], [])
im = [Image.open(p).convert("RGB") for p in L]; h = int(w*im[0].height/im[0].width); R = -(-len(im)//c); S = Image.new("RGB", (c*w, R*h))
for i, (m, p) in enumerate(zip(im, L)): S.paste(m.resize((w, h), Image.LANCZOS), (i % c*w, i//c*h)); ImageDraw.Draw(S).text((i % c*w+4, i//c*h+3), p[-8:-4], fill=(255, 255, 0))
S.save(o, quality=92)
