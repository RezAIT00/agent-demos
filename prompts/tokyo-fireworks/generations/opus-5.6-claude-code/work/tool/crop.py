import sys
from PIL import Image
# crop.py out in x0,y0,x1,y1 scale [in box scale ...]
out=sys.argv[1]; ims=[]
for i in range(2,len(sys.argv),3):
    im=Image.open(sys.argv[i]).convert('RGB').crop(tuple(int(v) for v in sys.argv[i+1].split(','))); s=float(sys.argv[i+2]); ims.append(im.resize((int(im.width*s),int(im.height*s)),Image.LANCZOS if s<1 else Image.NEAREST))
W=sum(i.width for i in ims)+8*(len(ims)-1); H=max(i.height for i in ims); o=Image.new('RGB',(W,H)); x=0
for i in ims: o.paste(i,(x,0)); x+=i.width+8
o.save(out)
