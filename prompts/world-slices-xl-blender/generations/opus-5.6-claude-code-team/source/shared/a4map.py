"""plan of a wedge with grid, height shading, slope and object positions: python shared/a4map.py us|in   -> countries/<cc>/cache/plan.png (numpy+PIL)"""
import sys,json,math,numpy as np;from PIL import Image,ImageDraw
R='{{FOLDER}}/';cc=sys.argv[1];C=R+f'countries/{cc}/cache/'
a=[float(v) for v in sys.argv[2:6]] if len(sys.argv)>5 else [-480,480,40,1210];S=float(sys.argv[6]) if len(sys.argv)>6 else 1.
xs=np.arange(a[0],a[1]+.1,1/S);ys=np.arange(a[3],a[2],-1/S);X,Y=np.meshgrid(xs,ys)
if cc=='us':
    Z=np.load(C+'height.npy');z=Z[np.clip((Y*2).astype(int),0,Z.shape[0]-1),np.clip(((X+520)*2).astype(int),0,Z.shape[1]-1)]
else:
    sys.path[:0]=[R+'countries/in/scripts',R+'lib'];import layout as L
    import types
    sys.path.insert(0,R+'countries/us/scripts');from np3 import fbm2
    z=L.height(X,Y,lambda x,y,o=4,s=0,**k:fbm2(x,y,o,s))
gy,gx=np.gradient(z);sl=np.hypot(gx,gy);sh=np.clip(.62+(gx*.7+gy*.5)*.35,.1,1.2)
r=np.hypot(X,Y);ins=(np.abs(np.arctan2(X,Y))<math.radians(22.5))&(r<1200)&(r>60)
st=[(-150,(30,60,90)),(-146,(60,110,120)),(-120,(120,110,80)),(-75,(170,80,50)),(-40,(190,110,70)),(-15,(215,190,150)),(-2,(200,185,150)),(4,(150,160,110)),(25,(120,140,90))]
rgb=np.stack([np.interp(z,[s[0] for s in st],[s[1][i] for s in st]) for i in range(3)],-1)*sh[...,None];rgb[~ins]=20;im=Image.fromarray(np.clip(rgb,0,255).astype('u1'));d=ImageDraw.Draw(im)
P=lambda x,y:((x-a[0])*S,(a[3]-y)*S)
for g in range(-450,451,50): d.line([P(g,50),P(g,1210)],fill=(255,255,255) if g%100==0 else (90,90,90),width=1);d.text(P(g,a[3]-2/S),str(g),fill='yellow')
for g in range(50,1210,50): d.line([P(-480,g),P(480,g)],fill=(255,255,255) if g%100==0 else (90,90,90),width=1);d.text(P(a[0]+2/S,g+11/S),str(g),fill='yellow')
cam=json.load(open(C+'cam.json'));d.line([P(*k['pos'][:2]) for k in cam],fill=(255,0,255),width=3)

if S>1.5:
    from PIL import ImageFont;F=ImageFont.truetype('arial.ttf',11)
    for g in np.arange(math.ceil(a[0]/20)*20,a[1],20):
        for h in np.arange(math.ceil(a[2]/20)*20,a[3],20):
            i,j=int((a[3]-h)*S),int((g-a[0])*S)
            if 0<=i<z.shape[0] and 0<=j<z.shape[1] and ins[i,j]: d.text(P(g,h),str(int(round(z[i,j]))),fill='white',font=F,stroke_width=1,stroke_fill='black');d.point(P(g,h),fill='red')
im.save(C+(sys.argv[7] if len(sys.argv)>7 else 'plan')+'.png');print(im.size)
