from PIL import Image,ImageDraw
import sys,glob,os
dir=sys.argv[1]
files=sorted(glob.glob(dir+'/*.png'),key=lambda a:float(os.path.basename(a)[:-4]))
w=int(sys.argv[2]);h=w*5//4;n=int(sys.argv[3]);start=int(sys.argv[4]) if len(sys.argv)>4 else 0
files=files[start:start+(int(sys.argv[5]) if len(sys.argv)>5 else 120)]
out=Image.new("RGB",(w*n,(h+17)*((len(files)+n-1)//n)))
for j,f in enumerate(files):
 a=Image.open(f);a=a.resize((w,h),Image.Resampling.LANCZOS);x=j%n*w;y=j//n*(h+17)
 out.paste(a,(x,y));ImageDraw.Draw(out).text((x,y+h),os.path.basename(f))
out.save("work/contact.jpg",quality=94)
