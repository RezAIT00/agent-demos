import sys; from PIL import Image
out=sys.argv[1]; cols=int(sys.argv[2]); ims=[Image.open(f).convert('RGB') for f in sys.argv[3:]]; w,h=ims[0].size; r=-(-len(ims)//cols); S=Image.new('RGB',(w*cols,h*r))
for i,m in enumerate(ims): S.paste(m,((i%cols)*w,(i//cols)*h))
S.save(out)
