"""real Hindi words -> assets/tex/hi/*.png (white on clear), then the painted-truck atlas and the shop sign atlas. python -X utf8 countries/in/scripts/gen_signs.py"""
import json,subprocess,os,math,random,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
R='{{FOLDER}}/countries/in/';T=R+'assets/tex/';H=T+'hi/'
W=dict(gupta='गुप्ता ट्रांसपोर्ट',shubh='शुभ यात्रा',phir='फिर मिलेंगे',jai='जय माता दी',buri='बुरी नज़र वाले तेरा मुँह काला',mera='मेरा भारत महान',agra='आगरा - दिल्ली - जयपुर',rajsthan='राजस्थान परिवहन',up='उत्तर प्रदेश परिवहन',
 chai='चाय',masale='मसाले',kirana='गुप्ता किराना स्टोर',saree='साड़ी सेंटर',medical='मेडिकल स्टोर',paan='पान भंडार',petha='आगरा पेठा',mithai='मिठाई',juta='जूता घर',book='पुस्तक भंडार',zari='ज़री वर्क',halwai='श्याम हलवाई',cloth='कपड़ा बाज़ार',marble='संगमरमर शिल्प',hotel='होटल ताज दर्शन',dhaba='पंजाबी ढाबा',lassi='लस्सी',bartan='बर्तन भंडार',chudi='चूड़ी वाला',phool='फूल माला',tel='शुद्ध सरसों तेल',cycle='साइकिल मरम्मत',photo='फोटो स्टूडियो',barber='नाई की दुकान',station='सूरजपुर',school='प्राथमिक विद्यालय',mandir='श्री शिव मंदिर',cricket='क्रिकेट क्लब',ghat='दशाश्वमेध घाट')
os.makedirs(H,exist_ok=True)
if not all(os.path.exists(H+k+'.png') for k in W):
    json.dump([dict(id=k,t=v,font='Nirmala UI',size=150,style='Bold') for k,v in W.items()],open(R+'cache/hindi.json','w',encoding='utf8'),ensure_ascii=False)
    subprocess.run(['powershell','-NoProfile','-ExecutionPolicy','Bypass','-File',R+'scripts/hindi.ps1',R+'cache/hindi.json',H],check=True)
def word(im,k,box,col,shadow=None):
    x0,y0,x1,y1=box;w=Image.open(H+k+'.png');w=w.crop(w.getbbox());s=min((x1-x0)/w.width,(y1-y0)/w.height);w=w.resize((max(1,int(w.width*s)),max(1,int(w.height*s))),Image.LANCZOS);x,y=int((x0+x1-w.width)/2),int((y0+y1-w.height)/2);a=w.getchannel('A')
    if shadow: im.paste(shadow,(x+int(4*s*8)//8+3,y+3),a)
    im.paste(col,(x,y),a)
def latin(d,t,box,col,f='impact.ttf'):
    x0,y0,x1,y1=box;s=int(y1-y0);
    while True:
        F=ImageFont.truetype('C:/Windows/Fonts/'+f,s);b=d.textbbox((0,0),t,font=F)
        if b[2]-b[0]<x1-x0 or s<10: break
        s=int(s*.92)
    d.text(((x0+x1-b[2]+b[0])/2-b[0],(y0+y1-b[3]+b[1])/2-b[1]),t,font=F,fill=col)
C=dict(r=(178,24,20),y=(240,180,24),g=(12,98,54),b=(18,62,140),o=(226,96,14),w=(238,226,200),p=(196,38,104),k=(30,20,18),t=(20,140,140))
def border(d,box,cols,n=14):
    x0,y0,x1,y1=box
    for i,c in enumerate(cols): d.rectangle([x0+i*5,y0+i*5,x1-i*5,y1-i*5],outline=C[c],width=5)
    k=len(cols)*5+3
    for ax in(0,1):
        L=(x1-x0-2*k) if ax==0 else (y1-y0-2*k);m=max(3,int(L/22))
        for i in range(m):
            u=k+(i+.5)*L/m
            for e in(0,1):
                p=(x0+u,(y0+k+8) if e==0 else (y1-k-8)) if ax==0 else ((x0+k+8) if e==0 else (x1-k-8),y0+u);q=9;d.polygon([(p[0]-q,p[1]),(p[0],p[1]-q),(p[0]+q,p[1]),(p[0],p[1]+q)],fill=C[cols[(i)%len(cols)]])
def flower(d,x,y,r,a,b,n=8):
    for k,(q,c) in enumerate(((1.,a),(.66,b),(.34,a))):
        for i in range(n): t=i*2*math.pi/n+k*.4;px,py=x+r*q*.62*math.cos(t),y+r*q*.62*math.sin(t);e=r*q*.40;d.ellipse([px-e,py-e,px+e,py+e],fill=C[c])
    d.ellipse([x-r*.18,y-r*.18,x+r*.18,y+r*.18],fill=C['y'])
def leafs(d,x,y,r,c='g'):
    for i in range(6): t=i*math.pi/3+.5;px,py=x+r*1.15*math.cos(t),y+r*1.15*math.sin(t);d.polygon([(px+r*.42*math.cos(t),py+r*.42*math.sin(t)),(px+r*.2*math.cos(t+1.57),py+r*.2*math.sin(t+1.57)),(px-r*.42*math.cos(t),py-r*.42*math.sin(t)),(px-r*.2*math.cos(t+1.57),py-r*.2*math.sin(t+1.57))],fill=C[c])
# truck atlas 2048x1024: rows of panels. (u0,v0,u1,v1 in pixels, y down) row A side planks 0-340, row B crown 340-560, row C tailgate 560-1024
def truck(name,base,alt,seed):
    r=random.Random(seed);im=Image.new('RGB',(2048,1024),C[base]);d=ImageDraw.Draw(im)
    for i in range(8):      # side boards: 8 panels
        x0=i*256;d.rectangle([x0,0,x0+255,339],fill=C[[base,alt][i%2]]);border(d,(x0+6,6,x0+249,333),['y','w','r'] if i%2 else ['w','b','y'])
        if i%4==1: word(im,'shubh',(x0+45,110,x0+210,230),C['y'],C['k'])
        else: leafs(d,x0+128,170,62);flower(d,x0+128,170,62,*r.choice([('p','w'),('r','y'),('o','w'),('b','w')]))
    d.rectangle([0,340,2047,559],fill=C['y'])          # crown board over the cab
    border(d,(6,346,2041,553),['r','w','g','b']);word(im,'gupta' if seed%2 else 'jai',(420,385,1628,515),C['r'],C['k'])
    for x in(160,320,1728,1888): leafs(d,x,450,56);flower(d,x,450,56,'p','w')
    d.rectangle([0,560,1023,1023],fill=C[alt]);border(d,(6,566,1017,1017),['y','r','w']);latin(d,'HORN OK PLEASE',(70,610,954,730),C['y']);word(im,'phir',(330,745,694,850),C['w'],C['k'])
    for x in(180,844): leafs(d,x,850,75);flower(d,x,850,75,'r','y')
    word(im,'buri',(300,880,724,970),C['y'],C['k'])
    d.rectangle([1024,560,2047,1023],fill=C[base]);border(d,(1030,566,2041,1017),['w','g','y'])   # cab doors and flanks
    for x in(1200,1530,1870): leafs(d,x,790,95);flower(d,x,790,95,*r.choice([('p','w'),('o','y'),('b','w')]))
    a=np.asarray(im).astype(float);g=np.random.default_rng(seed);n=np.asarray(Image.fromarray((g.random((64,128))*255).astype('u1')).resize((2048,1024),Image.BICUBIC)).astype(float)/255;f=g.random((1024,2048))
    a=a*(.80+.25*n[...,None]);sc=(n>.70)&(f>.55);a[sc]=a[sc]*.45+np.array([96,74,52])*.55;Image.fromarray(np.clip(a,0,255).astype('u1')).filter(ImageFilter.GaussianBlur(.6)).save(T+f'truck_{name}.jpg',quality=90)
truck('a','o','g',1);truck('b','b','r',2);truck('c','r','b',3)
# shop signs: 4x8 atlas of 512x128 boards
K=['kirana','saree','medical','paan','petha','mithai','juta','book','zari','halwai','cloth','marble','hotel','dhaba','lassi','bartan','chudi','phool','tel','cycle','photo','barber','chai','masale','up','rajsthan','school','mandir','cricket','ghat','agra','station']
P=[('y','r'),('w','b'),('w','r'),('g','w'),('r','y'),('b','w'),('b','y'),('p','w'),('w','g'),('t','w'),('o','w'),('r','w')];im=Image.new('RGB',(2048,1024));d=ImageDraw.Draw(im)
for i,k in enumerate(K):
    x,y=(i%4)*512,(i//4)*128;a,b=P[(i*5)%len(P)];d.rectangle([x,y,x+511,y+127],fill=C[a]);d.rectangle([x+5,y+5,x+506,y+122],outline=C[b],width=3);word(im,k,(x+30,y+16,x+482,y+112),C[b],C['k'] if a not in 'wy' else None)
a=np.asarray(im).astype(float);g=np.random.default_rng(5);n=np.asarray(Image.fromarray((g.random((90,180))*255).astype('u1')).resize((2048,1024),Image.BICUBIC)).astype(float)/255;a*=(.72+.36*n[...,None]);Image.fromarray(np.clip(a,0,255).astype('u1')).save(T+'signs_hi.jpg',quality=91)
print('ok',len(W))
