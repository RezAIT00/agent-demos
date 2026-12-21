# python tools/sheet.py out.jpg cols tileWidth img...
import sys
from PIL import Image
out,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); F=sys.argv[4:]; I=[Image.open(f).convert('RGB') for f in F]; h=round(w*I[0].height/I[0].width); r=(len(I)+c-1)//c
S=Image.new('RGB',(c*w,r*h))
for i,m in enumerate(I): S.paste(m.resize((w,h),Image.LANCZOS),((i%c)*w,(i//c)*h))
S.save(out,quality=91)
