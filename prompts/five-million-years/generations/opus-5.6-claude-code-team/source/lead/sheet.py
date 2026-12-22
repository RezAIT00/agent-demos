"""python lead/sheet.py folder out.png [cols] [width]: contact sheet of the PNGs in a folder"""
import sys,glob,os
from PIL import Image
f=sorted(glob.glob(os.path.join(sys.argv[1],'*.png'))); c=int(sys.argv[3]) if len(sys.argv)>3 else 4; w=int(sys.argv[4]) if len(sys.argv)>4 else 480
ims=[Image.open(x).convert('RGB') for x in f]; h=round(w*ims[0].height/ims[0].width); r=(len(ims)+c-1)//c
s=Image.new('RGB',(c*w,r*h))
for i,m in enumerate(ims): s.paste(m.resize((w,h),Image.LANCZOS),((i%c)*w,(i//c)*h))
s.save(sys.argv[2])
