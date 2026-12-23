"""road signs for the Route 66 strip and the rim village -> countries/us/assets/tex/signs_us.jpg (4x8 boards of 512x128). python countries/us/scripts/gen_signs.py"""
from PIL import Image,ImageDraw,ImageFont;import numpy as np,os
R='{{FOLDER}}/countries/us/assets/tex/';os.makedirs(R,exist_ok=True)
F=lambda f,s:ImageFont.truetype('C:/Windows/Fonts/'+f,s)
L=[('DINER',(200,30,25),(245,235,215),'impact.ttf'),('MOTEL',(20,60,120),(250,220,90),'impact.ttf'),('VACANCY',(20,20,24),(255,70,50),'arialbd.ttf'),('GAS',(230,225,210),(200,30,25),'impact.ttf'),('TRADING POST',(150,60,25),(250,225,160),'rockb.ttf'),('LAST GAS 40 MI',(245,240,225),(30,30,30),'impact.ttf'),('CURIOS & JERKY',(240,190,60),(110,30,20),'impact.ttf'),('INDIAN JEWELRY',(35,110,115),(250,240,215),'rockb.ttf'),
('GRAND CANYON RAILWAY',(30,55,40),(240,215,140),'georgiab.ttf'),('RIM VILLAGE STORE',(95,55,30),(245,230,195),'georgiab.ttf'),('POST OFFICE',(225,220,205),(30,45,90),'georgiab.ttf'),('ICE COLD DRINKS',(200,30,25),(255,250,240),'impact.ttf'),('TIRES',(245,200,40),(20,20,20),'impact.ttf'),('DINOSAUR TRACKS',(70,110,60),(250,240,200),'impact.ttf'),('COFFEE & PIE',(60,40,30),(250,225,170),'georgiab.ttf'),('SLEEP IN A TEEPEE',(180,75,30),(255,240,210),'impact.ttf'),
('PHANTOM RANCH',(90,50,28),(245,230,195),'georgiab.ttf'),('MULE RIDES',(110,65,35),(245,230,195),'georgiab.ttf'),('HELI TOURS',(20,70,140),(255,255,255),'impact.ttf'),('CAMPGROUND',(85,55,35),(245,225,180),'georgiab.ttf'),('LOST ADIT MINE',(120,95,65),(40,25,15),'impact.ttf'),('DANGER KEEP OUT',(235,190,40),(20,20,20),'impact.ttf'),('NO LIFEGUARD',(240,240,235),(190,30,25),'arialbd.ttf'),('ROUTE 66',(245,243,235),(25,25,25),'impact.ttf'),
('HIGHWAY 66 CAFE',(25,95,100),(255,235,170),'impact.ttf'),('USED CARS',(190,35,30),(255,240,120),'impact.ttf'),('SODA FOUNTAIN',(240,120,130),(255,255,245),'georgiab.ttf'),('DRIVE-IN THEATRE',(35,30,70),(255,210,90),'impact.ttf'),('SUPAI GENERAL STORE',(130,70,45),(250,235,205),'georgiab.ttf'),('VISITOR CENTER',(75,50,35),(240,225,190),'georgiab.ttf'),('EAT',(210,40,30),(255,245,200),'impact.ttf'),('POOL',(30,130,170),(255,255,255),'impact.ttf')]
im=Image.new('RGB',(2048,1024));d=ImageDraw.Draw(im)
for i,(t,a,b,f) in enumerate(L):
    x,y=i%4*512,i//4*128;d.rectangle([x,y,x+511,y+127],fill=a);d.rectangle([x+7,y+7,x+504,y+120],outline=b,width=4);s=104
    if not os.path.exists('C:/Windows/Fonts/'+f): f='georgiab.ttf'
    while True:
        q=F(f,s);bb=d.textbbox((0,0),t,font=q)
        if bb[2]-bb[0]<460 and bb[3]-bb[1]<90: break
        s-=3
    d.text((x+256-(bb[0]+bb[2])/2,y+64-(bb[1]+bb[3])/2),t,font=q,fill=b)
a=np.asarray(im).astype(float);g=np.random.default_rng(2);n=np.asarray(Image.fromarray((g.random((90,180))*255).astype('u1')).resize((2048,1024),Image.BICUBIC))/255.;a=a*(.78+.28*n[...,None]);r=(n>.80);a[r]=a[r]*.6+np.array([110,70,45])*.4;Image.fromarray(np.clip(a,0,255).astype('u1')).save(R+'signs_us.jpg',quality=91);print('ok')
