import sys,os
from PIL import Image, ImageDraw
w=int(sys.argv[1]);h=int(w*1.25);n=int(sys.argv[2]);items=sys.argv[3:]
out=Image.new("RGB",(w*n,(h+17)*((len(items)+n-1)//n)))
d=ImageDraw.Draw(out)
for i,f in enumerate(items):
 p=f if os.path.isfile(f) else 'work/review/'+f+'.png'
 im=Image.open(p).convert("RGB").resize((w,h),Image.Resampling.LANCZOS)
 x=(i%n)*w;y=i//n*(h+17);out.paste(im,(x,y));d.text((x+4,y+h+1),f,fill='white')
out.save("work/grid.jpg",quality=92)
