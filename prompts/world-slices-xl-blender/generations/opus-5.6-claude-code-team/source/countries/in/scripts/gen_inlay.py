"""Draws the Taj inlay patterns ourselves (no downloads): arabesque spandrel, calligraphy band, flower border, dado flower, floor star. system python"""
import numpy as np,math,random
from PIL import Image,ImageDraw,ImageFilter
O='countries/in/assets/tex/';SS=3
RED,GRN,BLK,YEL,ORG,BLU=(128,34,26),(44,76,52),(26,24,26),(176,128,48),(168,78,36),(52,66,98)
BG=(236,230,220)
def leaf(d,x,y,a,l,w,c):
    t=np.linspace(0,1,14);px=np.r_[t,t[::-1]]*l;hw=np.sin(t*math.pi)**.8*w*(1-t*.35);py=np.r_[hw,-hw[::-1]]+np.r_[t,t[::-1]]**2*l*.18;ca,sa=math.cos(a),math.sin(a);d.polygon([(x+u*ca-v*sa,y+u*sa+v*ca) for u,v in zip(px,py)],fill=c)
def flower(d,x,y,r,c,c2,n=6,rot=0.):
    for i in range(n): a=rot+i*2*math.pi/n;leaf(d,x+math.cos(a)*r*.15,y+math.sin(a)*r*.15,a-.1,r,r*.30,c)
    for i in range(n): a=rot+(i+.5)*2*math.pi/n;leaf(d,x,y,a-.05,r*.62,r*.16,c2)
    d.ellipse((x-r*.2,y-r*.2,x+r*.2,y+r*.2),fill=YEL)
def vine(d,pts,w,c): d.line([tuple(p) for p in pts],fill=c,width=int(w),joint='curve')
def scroll(d,x,y,a,R,turns,s,w,c,depth,rng):
    """spiral stem with leaves, ends in a flower; children branch off"""
    n=70;t=np.linspace(0,1,n);th=a+s*turns*2*math.pi*t;r=R*(1-t)**.75;cx,cy=x+R*math.cos(a+s*math.pi/2),y+R*math.sin(a+s*math.pi/2);ph=a-s*math.pi/2+s*turns*2*math.pi*t;P=np.stack([cx+r*np.cos(ph),cy+r*np.sin(ph)],1);vine(d,P,w,c)
    for i in range(6,n-14,8):
        k=P[i+1]-P[i];b=math.atan2(k[1],k[0]);sg=1 if (i//8)%2 else -1;leaf(d,*P[i],b+sg*.85,R*.30*(1-t[i]*.4),R*.075,c)
        if (i//8)%3==1: q=P[i]+R*.26*np.array([math.cos(b+sg*1.2),math.sin(b+sg*1.2)]);flower(d,q[0],q[1],R*.11,rng.choice([RED,ORG,BLU]),YEL,5,b)
    flower(d,P[-1][0],P[-1][1],R*.30,rng.choice([RED,ORG]),GRN,7,rng.random()*3)
    if depth:
        for i in(int(n*.16),): k=P[i+1]-P[i];b=math.atan2(k[1],k[0]);scroll(d,P[i][0],P[i][1],b,R*.62,turns*.95,-s,w*.75,c,depth-1,rng)
def tile_mirror(N,fn,bg=BG):
    im=Image.new('RGB',(N*SS//2,N*SS//2),bg);fn(ImageDraw.Draw(im),N*SS//2);q=np.asarray(im);h=np.concatenate([q,q[:,::-1]],1);f=np.concatenate([h,h[::-1]],0);return Image.fromarray(f).resize((N,N),Image.LANCZOS)
rng=random.Random(4)
def span(d,n):
    scroll(d,n*.02,n*.98,-1.2,n*.27,1.15,1,n*.013,GRN,1,rng);scroll(d,n*.98,n*.42,2.9,n*.25,1.1,-1,n*.012,GRN,1,rng);scroll(d,n*.55,n*.02,1.2,n*.22,1.1,1,n*.011,GRN,1,rng);flower(d,n,n,n*.17,RED,GRN,8);flower(d,0,0,n*.17,ORG,GRN,8);flower(d,n,0,n*.10,BLU,GRN,6);flower(d,0,n,n*.10,BLU,GRN,6)
tile_mirror(1536,span).save(O+'arabesque.png')
# calligraphy: tall strokes, swept bowls, stacked words, dots. tile 2048 x 256
W,H=2048*2,256*2;im=Image.new('RGB',(W,H),BG);d=ImageDraw.Draw(im)
def pen(P,w0,w1,ang=.9):        # broad nib
    P=np.asarray(P,float);w0,w1=w0*1.55,w1*1.55;w=np.linspace(w0,w1,len(P));o=np.stack([np.cos(ang)*w,-np.sin(ang)*w],1)/2;d.polygon([tuple(p) for p in np.r_[P+o,(P-o)[::-1]]],fill=BLK)
    d.line([tuple(p) for p in P],fill=BLK,width=max(2,int(min(w0,w1)*.35)))
def arc(cx,cy,rx,ry,a,b,n=26): t=np.linspace(a,b,n);return np.stack([cx+rx*np.cos(t),cy+ry*np.sin(t)],1)
x=40.;r=random.Random(9)
while x<W-150:
    k=r.random();b=H*.70
    if k<.42:
        h=r.uniform(.42,.58)*H;pen(np.stack([np.linspace(x+8,x-4,20),np.linspace(b-h,b+r.uniform(-6,10),20)],1),24,15);pen(arc(x+2,b-h+4,16,12,3.4,5.6,10),8,14);x+=r.uniform(40,62)
    elif k<.62: rx=r.uniform(60,105);pen(arc(x+rx,b-12,rx,r.uniform(48,74),3.0,.1),10,22);pen(np.stack([np.linspace(x+2*rx-4,x+2*rx+4,12),np.linspace(b-r.uniform(90,190),b-14,12)],1),18,18);x+=2*rx+34
    elif k<.8:
        for i in range(r.randint(2,4)): pen(arc(x+22,b-6,24,30,3.3,6.1),13,16);x+=40
        x+=12
    else: pen(arc(x+36,b-34,30,30,0,6.2,30),16,13);pen(arc(x+30,b+8,56,44,.2,2.2),9,20);x+=96
    if r.random()<.75:
        q=x-r.uniform(20,80);yy=b-r.uniform(120,250) if r.random()<.6 else b+r.uniform(40,70)
        for i in range(r.randint(1,3)): s=11;d.polygon([(q+i*26,yy-s),(q+i*26+s,yy),(q+i*26,yy+s),(q+i*26-s,yy)],fill=BLK)
    if r.random()<.5: X=x-r.uniform(60,160);Y=H*r.uniform(.14,.28);pen(arc(X,Y,r.uniform(34,70),18,3.1,.2),7,14)
im.resize((2048,256),Image.LANCZOS).save(O+'callig.png')
# border: rosettes and cypress leaves between two lines, 1024 x 256 = 2 m x .5 m
S=2;im=Image.new('RGB',(1024*S,256*S),BG);d=ImageDraw.Draw(im)
for y in(18,238): d.rectangle((0,y*S-7,1024*S,y*S+7),fill=BLK if y<99 else (120,90,60))
for i in range(5):
    x=i*256*S;flower(d,x,128*S,76*S,RED,GRN,8,.4);m=x+128*S
    for sg in(-1,1): leaf(d,m,128*S,sg*1.571,74*S,22*S,GRN);leaf(d,m,128*S,(0 if sg>0 else 3.1416),46*S,11*S,ORG)
    t=np.linspace(0,1,40);vine(d,np.stack([x+t*256*S,128*S+np.sin(t*2*math.pi)*70*S],1),5*S,GRN)
im.resize((1024,256),Image.LANCZOS).save(O+'border.png')
# dado: one flowering plant in a frame, used as relief + colour, 512 x 1024
im=Image.new('L',(1024,2048),90);d=ImageDraw.Draw(im);d.rectangle((40,40,984,2008),outline=190,width=26);d.rectangle((96,96,928,1952),outline=60,width=12)
for i,(dx,h,b) in enumerate([(0,1500,0),(-190,1180,-.22),(190,1180,.22),(-300,800,-.42),(300,800,.42)]):
    t=np.linspace(0,1,40);P=np.stack([512+dx*t**1.3+math.sin(b)*0*t,1880-h*t],1);d.line([tuple(p) for p in P],fill=215,width=16,joint='curve')
    for j in range(6,36,7): a=math.atan2(*(P[j+1]-P[j])[::-1]);leaf(d,*P[j],a+(.8 if j%2 else -.8),150,30,205)
    x,y=P[-1]
    for k in range(7): leaf(d,x,y,-math.pi+k*math.pi/6,135,38,250-k%2*25)
im.filter(ImageFilter.GaussianBlur(3)).resize((512,1024),Image.LANCZOS).save(O+'dado.png');print('ok')
