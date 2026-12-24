import sys; from PIL import Image
d,box,out,k=sys.argv[1],[float(x) for x in sys.argv[2].split(',')],sys.argv[3],float(sys.argv[4]); import glob
I=[Image.open(f).convert('RGB') for f in sorted(glob.glob(d+'/*.png'))]; W,H=I[0].size; b=(int(box[0]*W),int(box[1]*H),int(box[2]*W),int(box[3]*H)); I=[i.crop(b) for i in I]; I=[i.resize((int(i.width*k),int(i.height*k)),3) for i in I]; n=len(I); c=4 if n>6 else 3; w,h=I[0].size
o=Image.new('RGB',((w+4)*c,(h+4)*-(-n//c))); [o.paste(i,((j%c)*(w+4),(j//c)*(h+4))) for j,i in enumerate(I)]; o.save(out); print(o.size)
