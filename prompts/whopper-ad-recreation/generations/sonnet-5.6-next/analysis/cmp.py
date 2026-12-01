import sys, os
from PIL import Image, ImageDraw, ImageFont
# python cmp.py <render_dir> <out.png> f1,f2,... [panel_width]
rd, out = sys.argv[1], sys.argv[2]
fr=[int(x) for x in sys.argv[3].split(',')]
pw=int(sys.argv[4]) if len(sys.argv)>4 else 960
ph=pw*9//16
sheet=Image.new('RGB',(pw*2+8,len(fr)*(ph+6)),(255,0,255))
font=ImageFont.truetype('C:/Windows/Fonts/consolab.ttf',18)
for k,f in enumerate(fr):
    a=Image.open('frames/f%04d.png'%(f+1)).convert('RGB').resize((pw,ph),Image.LANCZOS)
    p=os.path.join(rd,'f%04d.png'%f)
    b=Image.open(p).convert('RGB').resize((pw,ph),Image.LANCZOS) if os.path.exists(p) else Image.new('RGB',(pw,ph))
    y=k*(ph+6); sheet.paste(a,(0,y)); sheet.paste(b,(pw+8,y))
    d=ImageDraw.Draw(sheet); d.rectangle([0,y,86,y+22],fill=(0,0,0)); d.text((4,y+2),'orig %d'%f,fill=(255,255,0),font=font)
    d.rectangle([pw+8,y,pw+8+70,y+22],fill=(0,0,0)); d.text((pw+12,y+2),'mine',fill=(0,255,255),font=font)
sheet.save(out); print(out, sheet.size)
