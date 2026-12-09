import sys
from PIL import Image, ImageDraw
out, cols, scale = sys.argv[1], int(sys.argv[2]), float(sys.argv[3])
ims = [Image.open(p).convert('RGB') for p in sys.argv[4:]]
w, h = int(ims[0].width*scale), int(ims[0].height*scale)
rows = (len(ims)+cols-1)//cols
S = Image.new('RGB', (cols*w + (cols-1)*6, rows*h + (rows-1)*6), (255,255,255))
for i, im in enumerate(ims):
    S.paste(im.resize((w, h), Image.LANCZOS), ((i%cols)*(w+6), (i//cols)*(h+6)))
S.save(out)
print(out, S.size)
