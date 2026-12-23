import sys
from PIL import Image
t=r'{{FOLDER}}/seat05/tests/'; tag=sys.argv[1]; fs=[int(x) for x in sys.argv[2].split(',')]; c=int(sys.argv[3]) if len(sys.argv)>3 else 2
ims=[Image.open(t+'%s_%03d.png'%(tag,f)).convert('RGB') for f in fs]; w,h=ims[0].size; r=-(-len(ims)//c); o=Image.new('RGB',(w*c,h*r))
for i,m in enumerate(ims): o.paste(m,((i%c)*w,(i//c)*h))
o.save(t+tag+'_sheet.png')
