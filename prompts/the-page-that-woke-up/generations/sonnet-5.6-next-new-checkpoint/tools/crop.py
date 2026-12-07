import sys
from PIL import Image, ImageDraw
# crop.py out x y w h scale img1 img2 ...
out=sys.argv[1]; x,y,w,h,s=map(float,sys.argv[2:7]); imgs=sys.argv[7:]
tiles=[Image.open(p).convert('RGB').crop((int(x),int(y),int(x+w),int(y+h))).resize((int(w*s),int(h*s)),Image.NEAREST) for p in imgs]
W=tiles[0].width; H=tiles[0].height
canvas=Image.new('RGB',(W,H*len(tiles)+6*(len(tiles)-1)),(255,0,255))
for i,t in enumerate(tiles): canvas.paste(t,(0,i*(H+6)))
canvas.save(out)
