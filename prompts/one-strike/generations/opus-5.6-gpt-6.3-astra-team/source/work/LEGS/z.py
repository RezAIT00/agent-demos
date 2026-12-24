import sys
from PIL import Image
tag,ns=sys.argv[1],[int(x) for x in sys.argv[2].split(',')]; o=Image.new('RGB',(1600,820*((len(ns)+1)//2)))
f=Image.new('RGB',(1920,540*((len(ns)+1)//2)))
for i,n in enumerate(ns):
    im=Image.open(f'stills/LEGS/S10_{tag}_{n:04d}.png').convert('RGB').resize((960,540)); f.paste(im,((i%2)*960,(i//2)*540)); o.paste(im.crop((560,130,960,540)).resize((800,820)),((i%2)*800,(i//2)*820))
o.save('work/LEGS/_z.png'); f.save(f'stills/LEGS/S10_{tag}_sheet.png'); print('sheet ok')
