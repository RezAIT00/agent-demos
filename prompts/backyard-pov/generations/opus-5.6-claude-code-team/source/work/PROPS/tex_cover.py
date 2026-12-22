"""Own paperback cover (invented title and author), faded blue-grey so it does not match the green magazine. Same layout as the scan: back | spine | front, 1448 x 1000.  Args: art file"""
import sys,os,numpy as np;from PIL import Image,ImageDraw,ImageFont,ImageFilter
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));T=os.path.join(R,"assets","props_tex");F="C:/Windows/Fonts/";W,H=2172,1500;K=1.5;rn=np.random.default_rng(3)
ft=lambda n,s:ImageFont.truetype(F+n,int(s*K));sx0,sx1=int(668*K),int(766*K)
c=Image.new("RGB",(W,H),(92,112,126));d=ImageDraw.Draw(c);a=Image.open(os.path.join(T,"art",sys.argv[1])).convert("RGB");fw=W-sx1;h=int(560*K);k=max(fw/a.width,h/a.height);a=a.resize((int(a.width*k)+1,int(a.height*k)+1),3);x=(a.width-fw)//2;y=(a.height-h)//2;a=a.crop((x,y,x+fw,y+h))
q=np.asarray(a).astype(float);g=q.mean(2,keepdims=True);q=(g*.62+q*.38)*np.array([.92,.98,1.06])+10;c.paste(Image.fromarray(np.clip(q,0,255).astype("uint8")),(sx1,H-h))
cr=(233,226,206);cx=(sx1+W)//2
for t,yy,s in (("THE HOUSE AT",112,40),("MARROW",190,92),("POINT",290,92)):d.text((cx,yy*K),t,font=ft("georgiab.ttf",s),fill=cr,anchor="mm")
d.line((cx-95*K,365*K,cx+95*K,365*K),fill=cr,width=3);d.text((cx,402*K),"E. J. Tarling",font=ft("georgiai.ttf",36),fill=cr,anchor="mm")
sp=Image.new("RGBA",(H,sx1-sx0),(0,0,0,0));e=ImageDraw.Draw(sp);m=(sx1-sx0)//2;e.text((70*K,m),"TARLING",font=ft("georgia.ttf",27),fill=cr,anchor="lm");e.text((270*K,m),"THE HOUSE AT MARROW POINT",font=ft("georgiab.ttf",32),fill=cr,anchor="lm");sp=sp.rotate(-90,expand=True);c.paste(sp,(sx0,0),sp)
tx="Every autumn the Hales close up the house\nat Marrow Point, and every spring someone\nhas slept in the upstairs room.\n\nThis year Ruth decides to stay for the winter\nand find out who."
d.multiline_text((70*K,130*K),tx,font=ft("georgia.ttf",24),fill=cr,spacing=int(11*K));d.multiline_text((70*K,440*K),"\u201cQuiet, exact, and then suddenly\nvery frightening.\u201d",font=ft("georgiai.ttf",25),fill=cr,spacing=int(9*K))
bx,by=430*K,830*K;d.rectangle((bx,by,bx+170*K,by+105*K),fill=(236,232,222));xx=bx+12*K
while xx<bx+158*K:w=int(rn.integers(2,7));d.rectangle((xx,by+10*K,xx+w,by+82*K),fill=(25,25,28));xx+=w+int(rn.integers(2,8))
p=np.asarray(c.resize((1448,1000),3)).astype(float);Y,X=np.mgrid[0:1000,0:1448];n=lambda s:np.asarray(Image.fromarray(rn.normal(0,1,(1000//s+2,1448//s+2)).astype("f")).resize((1448,1000),3))
p=p*(1+.035*n(60)+.02*n(6))[...,None]+(14*np.clip((X-1448*.55)/1448,0,1))[...,None]                                                # sun-faded toward the front edge
ed=np.minimum.reduce([X,Y,1447-X,999-Y])+1.6*n(9)+1.1*n(3);we=np.clip(1-ed/3.2,0,1)[...,None];p=p*(1-we)+np.array([214,207,192])*we                       # rubbed white edges
for x0,s,am in ((668,1.3,.95),(766,1.3,.85),(700,1.,.8),(717,1.,.95),(735,1.,.7),(818,1.1,.55)):                                                                         # reading creases on and beside the spine
    l=np.exp(-((X-x0-.55*n(120))/s)**2)*np.clip(am+.35*n(14),0,1);p=p*(1-l[...,None])+np.array([205,198,184])*l[...,None]
co=np.hypot(1447-X,999-Y)/95;fold=np.exp(-((co-1)/.018)**2)[...,None]*.7;p=p*(1-fold)+np.array([215,208,194])*fold                                      # dog-ear crease
Image.fromarray(np.clip(p,0,255).astype("uint8")).filter(ImageFilter.GaussianBlur(.4)).save(os.path.join(T,"paperback_new.jpg"),quality=93);print("ok")
