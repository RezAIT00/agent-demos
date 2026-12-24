import sys,glob
from PIL import Image
fs=sys.argv[2:]; W=480;H=320;c=4
s=Image.new('RGB',(W*c,H*((len(fs)+c-1)//c)))
for i,f in enumerate(fs):
    im=Image.open(f).convert('RGB'); im.thumbnail((W,H)); s.paste(im,((i%c)*W,(i//c)*H))
s.save(sys.argv[1])
