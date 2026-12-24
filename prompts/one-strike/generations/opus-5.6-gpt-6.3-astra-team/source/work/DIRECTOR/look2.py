import sys
from PIL import Image
fs=sys.argv[2:]; W,H,g=960,540,12
im=Image.new('RGB',(W*2+g*3,(H+g)*((len(fs)+1)//2)+g),(12,12,14))
for i,f in enumerate(fs):
    a=Image.open(f).convert('RGB').resize((W,H),Image.LANCZOS); im.paste(a,(g+(i%2)*(W+g),g+(i//2)*(H+g)))
im.save(sys.argv[1],quality=93); print(im.size)
