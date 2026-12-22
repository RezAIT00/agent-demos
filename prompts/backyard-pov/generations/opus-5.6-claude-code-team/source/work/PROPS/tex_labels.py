import numpy as np,cv2,random,os
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageChops
O='assets/props_tex/';F='C:/Windows/Fonts/';random.seed(5);R=np.random.default_rng(5)
def ft(n,s): return ImageFont.truetype(F+n,s)
def noise(w,h,c,a):
    g=R.random((max(2,h//c),max(2,w//c)),dtype=np.float32);return (cv2.resize(g,(w,h),interpolation=cv2.INTER_CUBIC)-.5)*2*a
def age(im,tint=(1,.985,.95),a=.035,edge=.06):
    x=np.asarray(im.convert('RGB')).astype(np.float32)/255;h,w=x.shape[:2];n=noise(w,h,90,a)+noise(w,h,18,a*.5)+R.normal(0,.006,(h,w));yy,xx=np.mgrid[0:h,0:w];d=np.minimum.reduce([xx,yy,w-1-xx,h-1-yy])/min(w,h);e=edge*np.exp(-d/.03)
    x=x*(1+n[...,None])*np.array(tint)*(1-e[...,None]*np.array([.6,1,1.6]));return Image.fromarray((np.clip(x,0,1)*255).astype(np.uint8))
# calendar: picture on top, month grid below, notes in pen
W,H=800,1180;c=Image.new('RGB',(W,H),(246,244,238));a=Image.open(O+'art/cliff.jpg');k=max(W/a.width,560/a.height);a=a.resize((int(a.width*k)+1,int(a.height*k)+1));c.paste(a.crop((0,0,W,560)),(0,0));d=ImageDraw.Draw(c)
d.text((W/2,615),'AUGUST',font=ft('GILSANUB.TTF' if os.path.exists(F+'GILSANUB.TTF') else 'georgiab.ttf',44),fill=(60,70,78),anchor='mm')
gx,gy,cw,ch=36,690,104,88
for i,n in enumerate(('Sun','Mon','Tue','Wed','Thu','Fri','Sat')):d.text((gx+i*cw+cw/2,668),n,font=ft('georgia.ttf',18),fill=(120,60,50) if i==0 else (90,90,90),anchor='mm')
day=1
for r in range(5):
    for q in range(7):
        x,y=gx+q*cw,gy+r*ch;d.rectangle((x,y,x+cw,y+ch),outline=(178,176,170))
        if (r==0 and q<4) or day>31: continue
        d.text((x+8,y+5),str(day),font=ft('georgia.ttf',22),fill=(150,55,45) if q==0 else (50,50,52))
        if day<27:d.line((x+22+R.integers(-4,4),y+ch-14,x+cw-18,y+22+R.integers(-4,4)),fill=(48,60,120),width=3)
        n={5:'dentist\n9.15',11:'trash',14:'Mom bday',19:'oil change',25:'trash',28:'dog - vet\n4.30',30:'BBQ??'}.get(day)
        if n:d.multiline_text((x+10,y+34),n,font=ft('Inkfree.ttf',21),fill=(35,45,110) if day%2==0 else (30,30,34),spacing=0)
        day+=1
age(c).save(O+'calendar.jpg',quality=92)
# clock face
N=640;s=Image.new('RGB',(N*2,N*2),(240,236,225));d=ImageDraw.Draw(s);C=N
for i in range(60):
    t=np.radians(i*6);r0,r1=(.86,.93) if i%5==0 else (.9,.93);d.line([(C+C*r*np.sin(t),C-C*r*np.cos(t)) for r in (r0,r1)],fill=(28,28,30),width=16 if i%5==0 else 6)
for i in range(1,13):
    t=np.radians(i*30);d.text((C+C*.7*np.sin(t),C-C*.7*np.cos(t)),str(i),font=ft('GIL_____.TTF' if os.path.exists(F+'GIL_____.TTF') else 'arial.ttf',190),fill=(28,28,30),anchor='mm')
d.text((C,C*1.36),'QUARTZ',font=ft('arial.ttf',38),fill=(90,90,90),anchor='mm');age(s.resize((N,N),Image.LANCZOS),(1,.98,.92)).save(O+'clockface.jpg',quality=93)
# receipt
w,h=300,820;c=Image.new('RGB',(w,h),(247,247,245));d=ImageDraw.Draw(c);y=24;f=ft('consola.ttf',17)
for t in ('HOLLIN GARDEN & DIY','Unit 4, Mill Lane','','SERVED BY: TILL 3','--------------------------'):d.text((w/2,y),t,font=f,fill=(70,70,80),anchor='mm');y+=22
for t,p in (('COMPOST 50L','6.99'),('TWINE GRN 40M','2.49'),('LED BULB E27 2PK','7.50'),('BIRD SEED 2KG','4.25'),('SANDPAPER ASST','3.10'),('PAINT BRUSH 2IN','2.95')):d.text((14,y),t,font=f,fill=(70,70,80));d.text((w-14,y),p,font=f,fill=(70,70,80),anchor='ra');y+=26
for t in ('--------------------------','TOTAL          27.28','CARD           27.28','','THANK YOU','PLEASE KEEP YOUR RECEIPT'):d.text((w/2,y+8),t,font=ft('consolab.ttf',18),fill=(60,60,70),anchor='mm');y+=26
x=20
while x<w-24:q=int(R.integers(2,6));d.rectangle((x,y+20,x+q,y+78),fill=(60,60,70));x+=q+int(R.integers(2,6))
age(c,(1,.995,.98),.03,.04).save(O+'receipt.jpg',quality=92)
# newspaper front (folded half)
w,h=1000,1300;c=Image.new('RGB',(w,h),(222,217,204));d=ImageDraw.Draw(c);d.text((w/2,70),'The Valley Courier',font=ft('OLDENGL.TTF' if os.path.exists(F+'OLDENGL.TTF') else 'georgiab.ttf',92),fill=(28,28,30),anchor='mm');d.line((40,130,w-40,130),fill=(40,40,42),width=3);d.line((40,160,w-40,160),fill=(40,40,42),width=1)
d.text((w/2,146),'LOCAL NEWS  .  WEATHER  .  GARDENS',font=ft('georgia.ttf',17),fill=(50,50,50),anchor='mm');d.multiline_text((44,176),'River path to reopen\nafter summer repairs',font=ft('georgiab.ttf',62),fill=(25,25,27),spacing=2)
g=Image.open(O+'art/forest.jpg').convert('L').resize((560,400));c.paste(Image.merge('RGB',[g.point(lambda v:int(40+v*.68))]*3),(44,340));L='the of and to in a is that for it was on are as with his they at be this from have or by one had not but what all were when we there can an your which their said if do will each about how up out them then she many some so these would other into has more her two like him see time could no make than first been its who now people my made over did down only way find use may water long little very after words called just where most know'.split()
def col(x,y0,y1,cw,s=15):
    f=ft('times.ttf',s);y=y0
    while y<y1:
        t=''
        while d.textlength(t,font=f)<cw-34:t+=random.choice(L)+' '
        d.text((x,y),t.strip(),font=f,fill=(48,48,50));y+=s+2
for i in range(3):col(44+i*190,760,1260,180)
for i in range(2):col(624+i*170,340,1260,162)
age(c,(1,.98,.93),.05,.05).save(O+'newspaper.jpg',quality=90)
# coffee top view: film + ring, 512 = mug inner diameter
n=512;yy,xx=np.mgrid[0:n,0:n];r=np.hypot(xx-n/2,yy-n/2)/(n/2);q=noise(n,n,64,.5)+noise(n,n,26,.35)+noise(n,n,10,.2);film=np.clip((q+.12)*2.2,0,1);rim=np.exp(-((r-.965)/.03)**2);bub=np.zeros((n,n),np.float32)
for _ in range(46):
    t=R.uniform(.2,1.5)+(R.random()<.3)*3;z=R.uniform(.86,.95);cv2.circle(bub,(int(n/2+n/2*z*np.cos(t)),int(n/2+n/2*z*np.sin(t))),int(R.integers(2,7)),float(R.uniform(.4,.9)),1,cv2.LINE_AA)
b=np.array([.032,.014,.006]);l=np.array([.115,.062,.032]);x=b+(l-b)*(film*.55)[...,None]+rim[...,None]*np.array([.03,.012,.004])+bub[...,None]*.09;cv2.imwrite(O+'coffee.png',(np.clip(x,0,1)**(1/2.2)*255).astype(np.uint8)[...,::-1]);cv2.imwrite(O+'coffee_rough.png',(np.clip(.03+.2*film+.25*bub,0,1)*255).astype(np.uint8))
# dried ring stain (alpha), 512 = 0.12 m
def ring(cx,cy,rr,wd,st,sd):
    rn=np.random.default_rng(sd);t=np.arctan2(yy-cy,xx-cx);w1=sum(rn.normal(0,1)*np.sin(k*t+rn.uniform(0,6))/k for k in range(1,9));rad=np.hypot(xx-cx,yy-cy)+w1*1.6;a=np.exp(-((rad-rr)/wd)**2)*.55+np.exp(-((rad-rr-wd*1.1)/1.8)**2)*.8;m=np.clip(.62+.5*w1,0.05,1);return a*m*st
al=ring(262,250,152,8,.95,1)+ring(230,290,150,6,.35,2);
for _ in range(7):cv2.circle(al,(int(R.integers(70,450)),int(R.integers(70,450))),int(R.integers(3,8)),float(R.uniform(.15,.4)),-1,cv2.LINE_AA)
cv2.imwrite(O+'ring_alpha.png',(np.clip(cv2.GaussianBlur(al.astype(np.float32),(0,0),.8),0,1)*255).astype(np.uint8))
# board game box top + sides
w,h=900,900;a=Image.open(O+'art/mountain.jpg').resize((1260,900)).crop((180,0,1080,900));a=Image.blend(a,Image.new('RGB',a.size,(28,60,70)),.35);d=ImageDraw.Draw(a);d.text((w/2,170),'RAVENSMOOR',font=ft('georgiab.ttf',112),fill=(236,214,160),anchor='mm',stroke_width=4,stroke_fill=(30,26,22));d.text((w/2,250),'a game of trade and weather',font=ft('georgiai.ttf',42),fill=(236,226,200),anchor='mm');d.text((w/2,850),'2-5 PLAYERS     60 MIN     AGE 10+',font=ft('georgia.ttf',30),fill=(236,226,200),anchor='mm');a.save(O+'gamebox.jpg',quality=90)
s=Image.new('RGB',(900,220),(30,58,66));d=ImageDraw.Draw(s);d.text((450,110),'RAVENSMOOR',font=ft('georgiab.ttf',96),fill=(226,204,150),anchor='mm');age(s,a=.06).save(O+'gamebox_side.jpg',quality=90)
