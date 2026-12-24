import sys;from PIL import Image,ImageDraw
out,c,*fs=sys.argv[1:];c=int(c);I=[Image.open(f).convert('RGB') for f in fs];w,h=I[0].size;S=Image.new('RGB',(w*c+4*(c-1),(h+4)*((len(I)+c-1)//c)-4))
for i,m in enumerate(I): ImageDraw.Draw(m).text((8,6),'f'+fs[i][-7:-4].lstrip('0'),fill=(230,200,120));S.paste(m,(i%c*(w+4),i//c*(h+4)))
S.save(out)
