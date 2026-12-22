"""python lead/row.py renders/<folder> out.jpg 0 1 2 ... : those numbered crops side by side at full size"""
import sys
from PIL import Image
I=[Image.open(f'{sys.argv[1]}/{k}.png').convert('RGB') for k in sys.argv[3:]]
S=Image.new('RGB',(sum(i.width for i in I)+8*(len(I)-1),max(i.height for i in I))); x=0
for i in I: S.paste(i,(x,0)); x+=i.width+8
S.save(sys.argv[2],quality=95); print(S.size)
