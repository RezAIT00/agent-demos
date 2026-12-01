import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
rd=sys.argv[1]; out=sys.argv[2]; fr=[int(x) for x in sys.argv[3].split(',')]
font=ImageFont.truetype('C:/Windows/Fonts/consolab.ttf',20)
pw,ph=960,540
s=Image.new('RGB',(pw*2+6,((len(fr)+1)//2)*(ph+6)),(255,0,255))
for i,f in enumerate(fr):
    a=np.asarray(Image.open('frames/f%04d.png'%(f+1)).convert('L').resize((pw,ph),Image.LANCZOS))
    b=np.asarray(Image.open('%s/f%04d.png'%(rd,f)).convert('L').resize((pw,ph),Image.LANCZOS))
    im=Image.fromarray(np.stack([a,b,b],2))
    ImageDraw.Draw(im).text((8,6),'f%d  red=original  cyan=mine'%f,fill=(255,255,0),font=font)
    s.paste(im,((i%2)*(pw+6),(i//2)*(ph+6)))
s.save('crops/'+out)
