"""python lead/stack.py folder out.png : stack the crops made by crops.sh"""
from PIL import Image; import glob,sys
f=sorted(glob.glob(sys.argv[1]+'/*/*.png')); ims=[Image.open(x).convert('RGB') for x in f]; w=max(i.width for i in ims); s=Image.new('RGB',(w,sum(i.height for i in ims))); y=0
for i in ims: s.paste(i,(0,y)); y+=i.height
s.save(sys.argv[2]); print(s.size)
