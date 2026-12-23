"""CPU compositing from the actual shot data. Coordinates are in the 1920 x 1080 display."""
from pathlib import Path
import math,os,sys,json,argparse
from functools import lru_cache
import cv2,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
cv2.setNumThreads(3)
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
W,H=1920,1080
BLUE=(142,197,255)
AMBER=(255,180,84)
WHITE=(249,251,253)
NAVY=(8,16,25)
FONT=Path(os.environ.get('WINDIR',r'C:\Windows'))/'Fonts'
@lru_cache(None)
def font(sz,bold=False):return ImageFont.truetype(str(FONT/('arialbd.ttf' if bold else 'arial.ttf')),sz)
def read(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def ease(t):
    t=min(1,max(0,t))
    return t*t*(3-2*t)
def fade(f,a,b,d=9):return ease((f-a)/d)*ease((b-f)/d)
def frame_path(kind,f,preview=False):
    return ROOT/'frames'/(('preview_' if preview else '')+kind)/('%04d.png'%f)
def load_frame(p):
    im=cv2.imread(str(p),cv2.IMREAD_COLOR)
    if im is None:raise OSError(str(p))
    if im.shape[:2]!=(H,W): im=cv2.resize(im,(W,H),interpolation=cv2.INTER_CUBIC)
    return cv2.cvtColor(im,cv2.COLOR_BGR2RGB)
def title_one(f):
    # The right edge of the type is x614. The wipe clears it at f68 and returns at f99.
    phase=min(1.,max(0.,(f-56)/12.))
    return ease(1-(1-phase)**1.86)*ease((99-f)/5.)

def wipe_image(beauty,wire,w,shield=None):
    if w>=.999999:return wire.copy()
    if w<=.000001:return beauty.copy()
    x=w*W
    k=round(x)
    dst=beauty.copy()
    dst[:,:k]=wire[:,:k]
    a,b=max(0,k-23),min(W,k+24)
    d=np.abs(np.arange(a,b,dtype='float32')+.5-x)
    glow=.22*np.exp(-d*d/40.)+.15*np.exp(-d*d/6.)
    core=np.clip(1.75-d,0,1)
    factor=(glow+(1-glow)*core)[None,:,None]*min(1.,x/4.,(W-x)/4.)
    if shield:
        # The native wipe boundary continues through the graphic. Only the rule and glow
        # fade behind the lower third, so the text and moving markers never get a white slash.
        top,bottom,right,strength=shield
        falloff=255. if top<800 else 123.
        weight=ease((right+falloff-x)/falloff)*ease((x-12)/48.)*min(1.,strength)
        if weight>0:
            y=np.arange(H,dtype='float32')
            t=np.clip(np.maximum(top-y,y-bottom)/40.,0.,1.)
            factor=factor*(1-weight*(1-t*t*(3-2*t)))[:,None,None]
    region=dst[:,a:b]
    region[:]=np.clip(region*(1-factor)+np.float32([245,250,254])*factor+.5,0,255).astype('uint8')
    return dst

class Overlay:
    """Supersampled strokes and narrow ambient shadows, cropped to the active region."""
    def __init__(self,rect,s=2):
        x0,y0,x1,y1=map(round,rect)
        self.x,self.y=max(x0,0),max(y0,0)
        self.size=(min(x1,W)-self.x,min(y1,H)-self.y)
        self.s=s
        self.im=Image.new('RGBA',tuple(i*s for i in self.size))
        self.d=ImageDraw.Draw(self.im)
    def pos(self,p):return (round((p[0]-self.x)*self.s),round((p[1]-self.y)*self.s))
    def line(self,pts,col,width=2):
        if len(pts)>1:self.d.line([self.pos(p) for p in pts],fill=col,width=max(1,round(width*self.s)),joint='curve')
    def text(self,xy,text,px,col=WHITE,anchor='lm',bold=False):
        self.d.text(self.pos(xy),text,font=font(px*self.s,bold),fill=col,anchor=anchor,stroke_width=0)
    def dot(self,pt,r,fill,outline=None,width=1):
        x,y=self.pos(pt)
        a=r*self.s
        self.d.ellipse((x-a,y-a,x+a,y+a),fill=fill,outline=outline,width=round(width*self.s))
    def diamond(self,pt,r,col):
        x,y=pt
        self.d.polygon([self.pos(p) for p in ((x,y-r),(x+r,y),(x,y+r),(x-r,y))],fill=col)
    def arrow(self,pt,end,col):
        dx,dy=end[0]-pt[0],end[1]-pt[1]
        self.line((pt,end),col,2)
        dx,dy=np.array((dx,dy))/max(1,math.hypot(dx,dy))
        x,y=end
        self.d.polygon([self.pos(p) for p in ((x+dx*3,y+dy*3),(x-10*dx+4.5*dy,y-10*dy-4.5*dx),(x-10*dx-4.5*dy,y-10*dy+4.5*dx))],fill=col)
    def apply(self,img,alpha=1.,glow=0):
        if alpha<=0:return
        x,y=self.x,self.y
        w,h=self.size
        rgba=np.asarray(self.im.resize(self.size,Image.Resampling.LANCZOS))
        mask=rgba[:,:,3].astype('float32')/255
        roi=img[y:y+h,x:x+w]
        shadow=cv2.GaussianBlur(mask,(0,0),3.6)
        dark=1-np.clip(shadow*1.65,0,.85)*alpha
        value=roi.astype('float32')*dark[:,:,None]
        if glow:
            halo=cv2.GaussianBlur(mask,(0,0),4.8)*glow*alpha
            value+=np.float32([123,175,224])*halo[:,:,None]
        q=alpha*mask[:,:,None]
        roi[:]=np.clip(value*(1-q)+rgba[:,:,:3]*q+.5,0,255).astype('uint8')

@lru_cache(4)
def shade_mask(y0,w):
    xx=np.arange(w,dtype='float32')[None,:]/w
    yy=np.arange(H-y0,dtype='float32')[:,None]/(H-y0)
    return (.61*np.clip((1-xx)*3.4,0,1)**1.5*np.clip(yy*2.55,0,1)**1.6)[:,:,None]
def caption_back(img,on,curves):
    y=688 if curves else 783
    w=872 if curves else 769
    v=img[y:,:w]
    q=shade_mask(y,w)*on
    v[:]=(v*(1-q)+np.float32([7,13,21])*q).astype('uint8')
def title(img,text,on,y=962):
    lay=Overlay((56,y-58,825,y+65))
    lay.text((.045*W,y),text,45)
    lay.apply(img,on)

class Data:
    def __init__(self,lock=None):
        self.d=HERE/'out'/lock if lock else HERE/'out'
        self.info=read(self.d/'scene.json')
        self.wipe=self.info['wipe']
        self.pull=self.info['pull']
        self.camera=read(self.d/'camera.json' if (self.d/'camera.json').exists() else ROOT/'seat01/out/camera.json')
        self.curves=read(self.d/'curves.json' if (self.d/'curves.json').exists() else ROOT/'seat03/out/curves.json')
        self.mat=np.array([p['matrix'] for p in self.camera['frames']])
        assert len(self.wipe)==len(self.mat)==720
    def handle(self,img,f,on):
        a=self.pull[str(f)]
        x,y=np.array(a['p'][:2])*(W,H)
        x0,y0=np.array(a['base'][:2])*(W,H)
        lay=Overlay((min(x,x0)-211,min(y,y0)-110,max(x,x0)+96,max(y,y0)+90))
        if a['mm']>1.1:
            lay.dot((x0,y0),5,None,(*WHITE,190),1.5)
            n=max(1,int(math.hypot(x0-x,y0-y)//11))
            for i in range(n):
                lay.line([(x+(x0-x)*t,y+(y0-y)*t) for t in (i/n,(i+.45)/n)],(*WHITE,200),1.6)
        lay.arrow((x,y),(x+41,y),(246,140,100))
        lay.arrow((x,y),(x,y-47),BLUE)
        lay.dot((x,y),10,NAVY,WHITE,1.8)
        lay.dot((x,y),5,AMBER)
        lay.line([(x-12,y),(x-32,y),(x-40,y-8)],WHITE,1.5)
        lay.text((x-47,y-10),'%.1f mm'%a['mm'],23,WHITE,'rm')
        lay.apply(img,on,.76)
    def path(self,img,f,on):
        a=self.camera
        lens=a['frames'][f-1].get('lens',a['lens'])
        k=W*lens/a['sensor_width']
        view=np.linalg.inv(self.mat[f-1])
        end=min(720,a.get('caption_range',[317,486])[-1])
        # Matrix origins are the sampled future camera locations on the constrained path.
        keys=set(t['f'] if isinstance(t,dict) else t for t in a['caption_keys'])
        pts=[];marks=[]
        for frame in range(f+1,end+1):
            p=view@self.mat[frame-1][:,3]
            if p[2]>=-.01:continue
            x,y=W*.5+k*p[0]/-p[2],H*.5-k*p[1]/-p[2]
            if -80<x<W+80 and -80<y<H+80:
                pts.append((x,y))
                if frame in keys:marks.append((x,y))
        if len(pts)<2:return
        xs,ys=zip(*pts)
        lay=Overlay((min(xs)-38,min(ys)-38,max(xs)+38,max(ys)+38),3)
        lay.line(pts,(*NAVY,215),5.6)
        lay.line(pts,(184,220,255),2.7)
        for pt in marks:
            lay.diamond(pt,11,NAVY)
            lay.diamond(pt,8,WHITE)
        lay.apply(img,on,.94)
    def graph(self,img,f,on):
        lay=Overlay((50,833,798,1040),3)
        frames=np.asarray(self.curves['frames'],dtype=float)
        left=198
        right=695
        def X(t):return left+(right-left)*(t-frames[0])/(frames[-1]-frames[0])
        for key,y,col in [('wing',901,BLUE),('head',981,AMBER)]:
            row=self.curves[key]
            vals=np.array(row['value'])
            points=dict(zip(frames,vals))
            keys=[(p['f'],p['value']) for p in row['keys'] if frames[0]<=p['f']<=frames[-1]]
            points.update(keys)
            lo,hi=min(points.values()),max(points.values())
            def Y(v):return y+22-44*(v-lo)/max(hi-lo,1e-6)
            data=sorted(points.items())
            xs,ys=zip(*data)
            pts=[(X(t),Y(v)) for t,v in data]
            lay.text((.045*W,y),key.capitalize(),28,col)
            lay.line([(left,y+23),(right,y+23)],(*col,45),1)
            lay.line(pts,(*NAVY,205),4)
            lay.line(pts,col,2)
            for t,v in keys: lay.diamond((X(t),Y(v)),4.3,col)
            pt=(X(f),Y(np.interp(f,xs,ys)))
            lay.dot(pt,12,(*col,60))
            lay.dot(pt,7,col,NAVY,1)
            lay.dot(pt,3.4,WHITE)
        lay.apply(img,on,.35)
    def composite(self,f,beauty,wire):
        shield=None
        if 56<f<71:shield=(924,H,625,title_one(f)*2)
        if 538<f<555:shield=(776,H,713,1.)
        img=wipe_image(beauty,wire,self.wipe[f-1],shield)
        if 56<f<99:
            on=title_one(f)
            caption_back(img,on,False)
            title(img,'One point bends the hose.',on)
        # The displacement marker has its own timing, preserving the complete return motion.
        if 62<=f<=106:self.handle(img,f,fade(f,62,106))
        if 286<=f<=336:
            on=fade(f,286,336)
            caption_back(img,on,False)
            title(img,'One path flies the camera.',on)
            self.path(img,f,on)
        if 517<=f<=590:
            on=fade(f,517,590,10)
            caption_back(img,on,True)
            title(img,'Keyframes time the flinch.',on,816)
            self.graph(img,f,on)
        return img

def save_rgb(path,arr):
    path=Path(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    if not cv2.imwrite(str(path),cv2.cvtColor(arr,cv2.COLOR_RGB2BGR)): raise IOError(str(path))
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('frames',type=int,nargs='+')
    p.add_argument('--lock')
    p.add_argument('--wire-only',action='store_true')
    p.add_argument('--wire-dir',type=Path)
    p.add_argument('--out',type=Path,default=HERE/'tests')
    opt=p.parse_args()
    data=Data(opt.lock)
    for f in opt.frames:
        def find(kind):
            if kind=='wire' and opt.wire_dir:return load_frame(opt.wire_dir/('%04d.png'%f))
            for prev in (False,True):
                a=frame_path(kind,f,prev)
                if a.exists():return load_frame(a)
            raise FileNotFoundError(str(a))
        wire=find('wire') if data.wipe[f-1]>1e-6 or opt.wire_only else None
        beauty=wire if opt.wire_only else (find('beauty') if data.wipe[f-1]<.999999 else None)
        save_rgb(opt.out/('comp_%04d.png'%f),data.composite(f,beauty,wire))
