import sys
from PIL import Image,ImageDraw
o,n,*f=sys.argv[1:]; n=int(n); I=[Image.open(x).convert('RGB') for x in f]; w,h=I[0].size; S=Image.new('RGB',(w*n,h*((len(I)+n-1)//n)))
for i,x in enumerate(I): S.paste(x.resize((w,h)),(i%n*w,i//n*h)); ImageDraw.Draw(S).text((i%n*w+5,i//n*h+5),str(i),fill='yellow')
S.save(o)
