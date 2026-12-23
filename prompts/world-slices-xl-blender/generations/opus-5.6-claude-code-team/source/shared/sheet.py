"""python shared/sheet.py out.jpg COLS WIDTH img img ...  labelled contact sheet"""
import sys,os
from PIL import Image,ImageDraw
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);im=[Image.open(f).convert('RGB') for f in sys.argv[4:]];h=w*im[0].height//im[0].width;r=-(-len(im)//c);S=Image.new('RGB',(c*w,r*h))
for i,(m,f) in enumerate(zip(im,sys.argv[4:])):
    m=m.resize((w,h),Image.LANCZOS);d=ImageDraw.Draw(m);d.rectangle((0,0,90,14),fill=(0,0,0));d.text((3,1),os.path.basename(f)[:-4],fill=(255,255,255));S.paste(m,(i%c*w,i//c*h))
S.save(o,quality=92)
