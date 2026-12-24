import glob
from PIL import Image,ImageDraw
fs=sorted(glob.glob('*.jpg'));W=480
S=Image.new('RGB',(W*5,W*((len(fs)+4)//5)))
for i,f in enumerate(fs):
    try: im=Image.open(f).convert('RGB')
    except Exception: continue
    im.thumbnail((W,W)); S.paste(im,(i%5*W,i//5*W)); ImageDraw.Draw(S).text((i%5*W+4,i//5*W+4),f,fill='red')
S.save('sheet.png')
