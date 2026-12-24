import sys,glob,os
from PIL import Image,ImageDraw
sh=sys.argv[1]; out=sys.argv[2]; I=[]
for a in sys.argv[3:]:
    f,x,y=map(int,a.split(',')); g=[p for p in glob.glob(f'render/graded/{sh}/*{f:04d}.png')]; im=Image.open(sorted(g)[0]).convert('RGB'); c=im.crop((x-150,y-130,x+150,y+130)).resize((600,520)); ImageDraw.Draw(c).text((8,8),a+' '+os.path.basename(g[0]),fill=(0,255,0)); I.append(c)
n=4; s=Image.new('RGB',(600*n,520*((len(I)+n-1)//n)))
for i,c in enumerate(I): s.paste(c,(i%n*600,i//n*520))
s.save(out)
