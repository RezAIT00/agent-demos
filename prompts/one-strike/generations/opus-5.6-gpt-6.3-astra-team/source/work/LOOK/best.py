from PIL import Image,ImageDraw
import json,os
b=json.load(open('work/LOOK/best.json')); W=Image.new('RGB',(1920,1440)); D=ImageDraw.Draw(W)
for i,(k,p) in enumerate(b.items()):
    im=Image.open(p).convert('RGB'); im=im.resize((640,360),Image.LANCZOS); W.paste(im,((i%3)*640,(i//3)*360)); D.text(((i%3)*640+8,(i//3)*360+6),k,fill=(255,220,120))
W.save('stills/LOOK/shots_v1.png')
