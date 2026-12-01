import json, sys
from PIL import Image, ImageDraw, ImageFont
rd=sys.argv[1]; tag=sys.argv[2]
shots=json.load(open('../project/tools/shots.json'))
font=ImageFont.truetype('C:/Windows/Fonts/consolab.ttf',18)
pw,ph=640,360
def panel(rows,name):
    s=Image.new('RGB',(pw*2+6,rows.__len__()*(ph+4)),(255,0,255)); d=ImageDraw.Draw(s)
    for i,(sid,f) in enumerate(rows):
        a=Image.open('frames/f%04d.png'%(f+1)).convert('RGB').resize((pw,ph),Image.LANCZOS)
        b=Image.open('%s/f%04d.png'%(rd,f)).convert('RGB').resize((pw,ph),Image.LANCZOS)
        y=i*(ph+4); s.paste(a,(0,y)); s.paste(b,(pw+6,y))
        d.rectangle([0,y,150,y+22],fill=(0,0,0)); d.text((4,y+2),'shot %s f%d'%(sid,f),fill=(255,255,0),font=font)
    s.save('crops/%s'%name); print(name,s.size)
pick=[]
for sh in shots:
    f=(sh['from']+sh['to'])//2
    pick.append((sh['id'],f))
for k in range(4): panel(pick[k*8:(k+1)*8],'mids_%s_%d.png'%(tag,k))
