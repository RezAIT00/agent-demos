from PIL import Image, ImageDraw, ImageFont
import json,sys
chars="雷門祭花火大会金魚すくいたこ焼き氷茶酒寿司ラーメン居屋薬本カラオケ浅草御神灯東京太鼓電気宿湯そばうどん団子りんごあめ"
seen=[];[seen.append(c) for c in chars if c not in seen]
f=ImageFont.truetype("C:/Windows/Fonts/msgothic.ttc",16)
out={}
for c in seen:
    im=Image.new('1',(16,16),0);d=ImageDraw.Draw(im);d.fontmode='1';d.text((0,0),c,font=f,fill=1)
    rows=[]
    for y in range(16):
        v=0
        for x in range(16): v=v*2+(1 if im.getpixel((x,y)) else 0)
        rows.append('%04x'%v)
    out[c]=''.join(rows)
json.dump(out,open('glyphs.json','w',encoding='utf8'),ensure_ascii=False)
n=len(seen);cols=14;S=Image.new('L',(cols*18,((n+cols-1)//cols)*18),40)
for i,c in enumerate(seen):
    for y in range(16):
        v=int(out[c][y*4:y*4+4],16)
        for x in range(16):
            if v>>(15-x)&1:S.putpixel(((i%cols)*18+1+x,(i//cols)*18+1+y),255)
S.resize((S.width*6,S.height*6),0).save('refs/glyphs.png');print(n)
