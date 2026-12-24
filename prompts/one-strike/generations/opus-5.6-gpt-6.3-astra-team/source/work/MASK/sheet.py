import sys; from PIL import Image
o=sys.argv[1]; ims=[Image.open(f).convert('RGB') for f in sys.argv[2:]]; h=min(i.height for i in ims); ims=[i.resize((i.width*h//i.height,h)) for i in ims]
W=Image.new('RGB',(sum(i.width for i in ims),h)); x=0
for i in ims: W.paste(i,(x,0)); x+=i.width
W.save(o)
