import sys
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
def sheet(out,paths,cols=3,w=550,h=310,names=True):
 dst=Image.new('RGB',(cols*w,((len(paths)+cols-1)//cols)*h),'#0e1821')
 d=ImageDraw.Draw(dst)
 for i,p in enumerate(paths):
  x=i%cols*w;y=i//cols*h
  try:
   with Image.open(p) as src:
    src.thumbnail((w-2,h-2))
    dst.paste(src,(x+(w-src.width)//2,y+(h-src.height)//2))
  except: pass
  if names:
   label=Path(p).stem
   d.rectangle((x+2,y+2,x+10+len(label)*7,y+19),fill='#0e1821')
   d.text((x+6,y+4),label,'white')
 dst.save(out,quality=95)
if __name__=='__main__':
 sheet(sys.argv[1],sys.argv[4:],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[3])*9//16)
