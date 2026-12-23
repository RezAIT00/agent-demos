"""python a4sheet.py out.jpg cols w img... contact sheet"""
import sys
from PIL import Image,ImageDraw
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);im=[Image.open(p).convert('RGB') for p in sys.argv[4:]];h=int(w*im[0].height/im[0].width);S=Image.new('RGB',(c*w,-(-len(im)//c)*h))
for i,(p,q) in enumerate(zip(im,sys.argv[4:])): S.paste(p.resize((w,h),Image.LANCZOS),(i%c*w,i//c*h));ImageDraw.Draw(S).text((i%c*w+6,i//c*h+4),q.split('/')[-1],fill=(255,255,255),stroke_width=2,stroke_fill=(0,0,0))
S.save(o,quality=88)
