from PIL import Image,ImageDraw
import glob,os,time,re
b={}
for p in glob.glob('stills/*/*.png')+glob.glob('stills/*/*/*.png'):
    m=re.search(r'(?i)(?<![a-z])s(\d\d)_',os.path.basename(p))
    if m and 'sheet' not in p and 'LOOK' not in p and int(m[1])<=10: b.setdefault(m[1],[]).append(p)
W=Image.new('RGB',(1600,1125)); D=ImageDraw.Draw(W); i=0
for k in sorted(b):
    for p in sorted(b[k],key=os.path.getmtime)[-1:]:
        im=Image.open(p).convert('RGB'); im.thumbnail((533,281)); x,y=(i%3)*533,(i//3)*281; W.paste(im,(x,y)); s=p[7:]+time.strftime(' %H:%M',time.localtime(os.path.getmtime(p))); D.text((x+4,y+4),s,fill=(255,255,0)); print(s); i+=1
W.save('stills/LOOK/latest.png')
