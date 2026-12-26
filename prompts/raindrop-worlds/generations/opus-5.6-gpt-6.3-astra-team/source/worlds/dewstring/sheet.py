"""python sheet.py out.jpg w cols f1 f2 ... : contact sheet with frame numbers"""
import sys, os, glob
from PIL import Image, ImageDraw
out, w, cols, *fs = sys.argv[1:]; w, cols = int(w), int(cols)
if len(fs) == 1 and os.path.isdir(fs[0]): fs = sorted(glob.glob(fs[0]+"/*.png"))
ims = []
for f in fs:
    im = Image.open(f).convert("RGB"); im = im.resize((w, round(im.height*w/im.width)), Image.LANCZOS); ImageDraw.Draw(im).text((4, 3), os.path.basename(f)[-8:-4], fill=(255, 255, 0)); ims.append(im)
h = ims[0].height; S = Image.new("RGB", (cols*w, -(-len(ims)//cols)*h))
for k, im in enumerate(ims): S.paste(im, (k % cols*w, k//cols*h))
S.save(out, quality=90)
