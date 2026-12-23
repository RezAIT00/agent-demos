"""Independent REFUGE picture QC. CPU only, read-only on frames, no Blender or GPU.

python -B seat06/qa_frames.py --preview
python -B seat06/qa_frames.py --start 1 --end 108 --watch
python -B seat06/qa_frames.py --start 109 --end 485
The published frame directories are never modified. Results go to seat06/qa/<name>.
Each JSON entry is reproducible at pixel coordinates from the top left of the
source. Candidate rankings are inspection priorities, not automatic failures.
"""
from __future__ import annotations
import os
for key in ("OMP_NUM_THREADS","OPENBLAS_NUM_THREADS","MKL_NUM_THREADS"):
    os.environ[key]="1"
from pathlib import Path
import argparse, json, time, sys, hashlib, math, collections
from functools import lru_cache
from dataclasses import dataclass
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
KINDS=("beauty","wire")
WIPES=((56,109),(260,367),(486,555))
FULL=((289,317),(510,538))
IEND=b"\0\0\0\0IEND\xaeB\x60\x82"
def clock():return time.strftime("%H:%M:%S")
def log(*a):print(clock(),*a,flush=True)
def low_priority():
    if os.name=="nt":
        import ctypes
        k=ctypes.windll.kernel32
        k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
    else:os.nice(10)

def atomic_json(p,value):
    tmp=p.with_suffix(".tmp")
    tmp.write_text(json.dumps(value,ensure_ascii=False,indent=1,allow_nan=False),encoding="utf-8")
    os.replace(tmp,p)
def png(im,p):
    t=p.with_suffix(".part")
    im.save(t,"PNG",compress_level=2)
    os.replace(t,p)
def ranges(seq,step=1):
    out=[]
    for f in sorted(set(seq)):
        if out and f-out[-1][-1]==step:out[-1][-1]=f
        else:out.append([f,f])
    return ", ".join(str(a) if a==b else f"{a}-{b}" for a,b in out) or "none"

def limits(start,end,preview,wipe):
    """Match the scheduled raw passes. The first/last wire samples can be hidden."""
    frames=list(range(start+(preview and start%2==0),end+1,2 if preview else 1))
    return {"beauty":[f for f in frames if wipe[f-1]<.999999],
            "wire":[f for f in frames if any(a<=f<=b for a,b in WIPES) or wipe[f-1]>.000001]}

def fractions(preview):
    """Use the exported CTRL per section. v1 is a fallback before a lock exists."""
    base=ROOT/"seat10/out"
    used={}
    wipe=[]
    for section,n in (("macro",108),("wide",485),("birds",720)):
        tags=["v1",""] if preview else [section,"","v1"]
        path=next((base/t/"scene.json" for t in tags if (base/t/"scene.json").exists()),None)
        if path is None:
            raise FileNotFoundError("Missing CTRL export from Seat 10")
        data=json.loads(path.read_text(encoding="utf-8-sig"))["wipe"]
        if len(data)!=720 or not all(0<=x<=1 for x in data): raise ValueError(path)
        used[section]=str(path.relative_to(ROOT))
        wipe.extend(data[len(wipe):n])
    return wipe,used

def verify(p,size):
    """Check PNG signature, complete IEND (including its CRC), chunks and scanlines."""
    with p.open("rb") as stream:
        stream.seek(-12,2)
        if stream.read()!=IEND:raise ValueError("bad or missing PNG end")
        stream.seek(0)
        with Image.open(stream) as im:
            if im.format!="PNG":raise ValueError("not PNG")
            if im.size!=size:raise ValueError(f"size {im.size} expected {size}")
            im.verify()
    with Image.open(p) as im:
        im.load()
        if "A" in im.getbands() and im.getchannel("A").getextrema()!=(255,255):
            raise ValueError("unexpected transparency")
        return im.convert("RGB")

def top_indices(a,n):
    a=a.ravel()
    if len(a)<=n:return np.argsort(-a)
    subset=np.argpartition(a,-n)[-n:]
    return subset[np.argsort(-a[subset])]

@dataclass
class Frame:
    im: Image.Image
    def __post_init__(self):
        self.w,self.h=self.im.size
        self.s=8 if self.w>1000 else 4
        self.tile=self.s*4
        self.rgb=np.asarray(self.im)
        self.gray=self.im.convert("L")
        self.y=np.asarray(self.gray)
        # 4 pixels in a small cell for native HD, 2 for preview.
        self.small=np.asarray(self.im.reduce(self.s//2),dtype=np.int16)
        self.pyramid={1:self.y}
        k=self.s
        while k>=2:
            self.pyramid[k]=np.asarray(self.gray.reduce(k))
            k//=2
    def stats(self):
        hist=np.asarray(self.gray.histogram())
        dist=hist.cumsum()/self.y.size
        p10,p99,p999=(int(np.searchsorted(dist,x)) for x in (.1,.99,.999))
        rgb=[round(float(self.rgb[:,:,i].mean()),4) for i in range(3)]
        mean=float(self.y.mean())
        std=float(self.y.std(dtype=np.float32))
        flags=[]
        if mean<5 or p999<=10:flags.append("near_black")
        if std<1.25 or p999-p10<4:flags.append("flat")
        if p10>249:flags.append("white")
        return dict(y=round(mean,4),rgb=rgb,std=round(std,3),p99=p99,p999=p999,
                    digest=hashlib.blake2s(self.rgb,digest_size=12).hexdigest(),flags=flags)

def pair(a,b,sa,sb):
    """Global jump and freeze metrics. Use decoded pixels, independent of PNG metadata."""
    rgb=np.array(sb["rgb"])-sa["rgb"]
    dy=sb["y"]-sa["y"]
    uv=rgb-rgb.mean()
    delta=np.abs(a.y.astype(np.int16)-b.y)
    still=np.count_nonzero(delta<2)/delta.size
    mae=float(delta.mean())
    color=float(np.max(uv)-np.min(uv))
    same=sa["digest"]==sb["digest"]
    fr="duplicate" if same else "near_frozen" if mae<.10 and still>.999 and max(abs(rgb))<.08 else None
    return dict(dy=round(dy,4),chroma=round(color,4),drgb=[round(float(x),4) for x in rgb],
                mad=round(mae,4),still=round(float(still),6),freeze=fr)

# Coarse-to-fine grid matching. Search each tile in both temporal directions
# independently. Capped L1 losses keep a hot pixel from steering the match.
@lru_cache(None)
def grid(h,w,tile):
    y,x=np.mgrid[tile//2:h+tile//2:tile,tile//2:w+tile//2:tile].astype(np.int32)
    return y,x

def motion(b,a):
    """Map each centre-frame tile into a neighbour, in native pixels, (dy,dx)."""
    t=b.tile
    yy,xx=grid(b.h,b.w,t)
    y,x=yy.reshape(-1,1),xx.reshape(-1,1)
    v=np.zeros((len(y),2),np.int32)
    dy,dx=np.mgrid[-3:4:2,-3:4:2].astype(np.int32)*(t//8)
    by,bx=y+dy.ravel(),x+dx.ravel()
    k=b.s
    while k:
        h,w=b.pyramid[k].shape
        iy,ix=(by//k).clip(0,h-1),(bx//k).clip(0,w-1)
        target=b.pyramid[k][iy,ix].astype(np.int16)
        border=7*b.s//k+2
        ref=np.pad(a.pyramid[k],border,mode="edge").ravel()
        stride=w+2*border
        index=(iy+border+v[:,0:1]//k)*stride+ix+border+v[:,1:2]//k
        r=5 if k==b.s else 1
        best=np.full(len(y),10000,np.int32)
        update=np.zeros_like(v)
        # Tie break towards the previous level for untextured regions.
        for u in range(-r,r+1):
            for z in range(-r,r+1):
                guess=ref[index+u*stride+z]
                loss=np.minimum(55,np.abs(guess-target)).sum(axis=1,dtype=np.int32)
                cost=loss*5+(abs(u)+abs(z))*(2 if k==b.s else 1)
                improved=cost<best
                best[improved]=cost[improved]
                update[improved]=(u*k,z*k)
        v+=update
        k//=2
    v=v.reshape(yy.shape+(2,))
    # Median over adjacent blocks is an independent background prediction, so
    # a disappearing object cannot explain itself by copying a distant sample.
    pad=np.pad(v,((1,1),(1,1),(0,0)),mode="edge")
    sm=np.median(np.lib.stride_tricks.sliding_window_view(pad,(3,3),axis=(0,1)),axis=(3,4)).astype(np.int32)
    return v,sm

def cell_candidates(b):
    """Find localized extrema in luma and colour saturation, including 1-pixel dots."""
    # Eight samples outside the peak, including off-axis points, rule out edges.
    sat=np.maximum.reduce((b.rgb[:,:,0],b.rgb[:,:,1],b.rgb[:,:,2]))-np.minimum.reduce((b.rgb[:,:,0],b.rgb[:,:,1],b.rgb[:,:,2]))
    contrast=np.zeros_like(b.y)
    # Opponent channels catch hue flashes of equal luminance and saturation.
    red,green,blue=[b.rgb[:,:,j].astype(np.int16) for j in range(3)]
    for field in (b.y,sat,((red-green+255)//2).astype(np.uint8),((blue-green+255)//2).astype(np.uint8)):
        r=3
        pad=np.pad(field,r,mode="edge")
        hi=np.zeros_like(field)
        lo=np.full_like(field,255)
        for j,i in ((0,3),(3,0),(0,-3),(-3,0),(2,2),(-2,2),(2,-2),(-2,-2)):
            q=pad[r+j:r+j+b.h,r+i:r+i+b.w]
            np.maximum(hi,q,out=hi)
            np.minimum(lo,q,out=lo)
        np.maximum(contrast,np.maximum(field,hi)-hi,out=contrast)
        np.maximum(contrast,lo-np.minimum(lo,field),out=contrast)
    valid=np.flatnonzero(contrast>=32)
    if len(valid)>12000:
        valid=valid[top_indices(contrast.ravel()[valid],12000)]
    y,x=np.unravel_index(valid,b.y.shape)
    return y,x,contrast[y,x].astype(np.float32)

def separated(order,y,x,score,limit,d):
    points=[]
    for i in order:
        if score[i]<=0:break
        if any((y[i]-y[j])**2+(x[i]-x[j])**2<d*d for j in points):continue
        points.append(i)
        if len(points)>=limit:break
    return points

def spots(a,b,c,va,vc):
    """Small RGB outliers absent from BOTH motion-compensated neighbourhoods."""
    y,x,spatial=cell_candidates(b)
    if not len(y):return dict(count=0,points=[],isolated=[])
    gy,gx=y//b.tile,x//b.tile
    target=b.rgb[y,x].astype(np.int16)
    best=[]
    means=[]
    for im,flow in ((a,va),(c,vc)):
        # Permit residual subpixel motion and check the unwarped neighbourhood too.
        distance=np.full(len(y),256,np.int16)
        raw,med=flow
        for vec,r in ((raw[gy,gx],2),(med[gy,gx],2),(None,1)):
            yy,xx=(y,x) if vec is None else (y+vec[:,0],x+vec[:,1])
            for j in range(-r,r+1):
                for i in range(-r,r+1):
                    pixels=im.rgb[(yy+j).clip(0,b.h-1),(xx+i).clip(0,b.w-1)]
                    err=np.abs(pixels-target)
                    np.minimum(distance,np.maximum.reduce((err[:,0],err[:,1],err[:,2])),out=distance)
        means.append(im.rgb[(y+med[gy,gx,0]).clip(0,b.h-1),(x+med[gy,gx,1]).clip(0,b.w-1)].astype(np.int16))
        best.append(distance)
    temporal=np.minimum(*best)
    disagreement=np.abs(means[0]-means[1]).mean(axis=1)
    score=np.minimum(spatial*1.32,temporal)-.60*disagreement
    # A bright specular on a moving edge can score highly. Rank over an
    # additional, wider local context to favour isolated points on quiet surfaces.
    context=np.zeros(len(y),np.float32)
    for j,i in ((-6,-3),(-5,4),(3,-6),(5,5),(-1,-6),(0,6),(6,0),(-6,1)):
        context+=b.y[(y+j).clip(0,b.h-1),(x+i).clip(0,b.w-1)]
    context/=8
    score-=np.maximum(0,spatial*.5-np.abs(context-b.y[y,x]))*.35
    # Isolated one-to-two pixel sparks get an independent ranking: the small,
    # sharp pinprick inside defocused water can otherwise lose to a moving glint.
    own=b.y[y,x].astype(np.float32)
    context_delta=np.abs(own-context)
    dots=[]
    for j in (-1,0,1):
        for i in (-1,0,1):
            if i or j:dots.append(b.y[(y+j).clip(0,b.h-1),(x+i).clip(0,b.w-1)])
    ring=np.stack(dots).astype(np.float32)
    mean=np.mean(ring,axis=0)
    pin=np.minimum(own-mean,temporal)-.35*disagreement-.3*np.std(ring,axis=0)
    pin=np.minimum(pin,context_delta*1.5+5)
    pins=[]
    for i in separated(top_indices(pin,120),y,x,pin,3,40):
        if pin[i]<12:break
        pins.append(dict(x=int(x[i]),y=int(y[i]),score=round(float(pin[i]),1),
                         rgb=target[i].tolist(),surround=round(float(mean[i]),1),
                         temporal=int(temporal[i]),flow=[m[1][gy[i],gx[i]].tolist() for m in (va,vc)]))
    points=[]
    for i in separated(top_indices(score,120),y,x,score,5,65):
        item=dict(x=int(x[i]),y=int(y[i]),score=round(float(score[i]),1),temporal=int(temporal[i]),
                  ring=int(spatial[i]),rgb=target[i].tolist(),refs=[m[i].tolist() for m in means])
        item["flow"]=[m[1][gy[i],gx[i]].tolist() for m in (va,vc)]
        points.append(item)
    return dict(count=int((score>=85).sum()),points=points,isolated=pins)



def warped(frame,flow):
    """Sample the downfiltered image through the smooth or local motion estimate."""
    s=frame.s//2
    h,w=frame.small.shape[:2]
    y,x=np.arange(h,dtype=np.int32)[:,None],np.arange(w,dtype=np.int32)[None,:]
    offset=np.rint(flow/s).astype(np.int32)[y//8,x//8]
    return frame.small[(y+offset[:,:,0]).clip(0,h-1),(x+offset[:,:,1]).clip(0,w-1)]

def pops(a,b,c,va,vc):
    """Multi-scale patches with coherent centre-only deviations in any channel."""
    raw=b.small
    # Minimise error over motion hypotheses, including no motion. This rejects
    # moving edges, disocclusion and static backgrounds near the moving subject.
    evidence=None
    for pa,pc in [(warped(a,va[i]),warped(c,vc[i])) for i in (0,1)]+[(a.small,c.small)]:
        # Colour beyond the interval formed by both neighbours. Suppress
        # regions where the two adjacent frames have different content.
        q=np.abs(raw-pa)+np.abs(raw-pc)-np.abs(pa-pc)
        e=(q.sum(axis=2,dtype=np.int16)+q.max(axis=2))*.125
        e-=np.abs(pa-pc).sum(axis=2,dtype=np.int16)*.09
        evidence=e if evidence is None else np.minimum(evidence,e)
    img=np.maximum(evidence-2,0).astype(np.float32)
    summed=np.pad(img,((1,0),(1,0))).cumsum(0).cumsum(1)
    s=b.s//2
    hits=[]
    for n in (3,6,12,24):
        # All possible window origins at quarter res, not just the tile grid.
        score=(summed[n:,n:]+summed[:-n,:-n]-summed[n:,:-n]-summed[:-n,n:])/(n*n)
        score*=math.sqrt(n/6)
        y,x=np.unravel_index(top_indices(score,200),score.shape)
        values=score[y,x]
        for i in separated(np.arange(len(y)),y,x,values,4,50/s):
            yy,xx=int((y[i]+n*.5)*s),int((x[i]+n*.5)*s)
            hits.append(dict(x=xx,y=yy,size=n*s,score=round(float(values[i]),2),
                             flow=[m[1][yy//b.tile,xx//b.tile].tolist() for m in (va,vc)]))
    chosen=[]
    for h in sorted(hits,key=lambda p:-p["score"]):
        if all((h["x"]-q["x"])**2+(h["y"]-q["y"])**2>85**2 for q in chosen):
            chosen.append(h)
        if len(chosen)==3:break
    return dict(area=int((img>32).sum()*s*s),points=chosen)

def temporal(a,b,c):
    va,vc=motion(b,a),motion(b,c)
    specks=spots(a,b,c,va,vc)
    return dict(spots=specks,pops=pops(a,b,c,va,vc),sparks=dict(points=specks.pop("isolated")))

def landmarks(beauty):
    """Extract uncluttered, oriented landmarks from RGB silhouette gradients."""
    a=beauty.im.filter(ImageFilter.GaussianBlur(1.35))
    g=np.asarray(a,dtype=np.int16)
    # Derivatives in luminance plus a contribution from each colour boundary.
    y=np.asarray(a.convert("L"),np.int16)
    dx=np.roll(y,-2,1)-np.roll(y,2,1)
    dy=np.roll(y,-2,0)-np.roll(y,2,0)
    for channel in (0,2):
        z=g[:,:,channel]
        tx=np.roll(z,-2,1)-np.roll(z,2,1)
        ty=np.roll(z,-2,0)-np.roll(z,2,0)
        pick=(np.abs(tx)+np.abs(ty))>1.6*(np.abs(dx)+np.abs(dy))
        dx[pick]=tx[pick]
        dy[pick]=ty[pick]
    mag=np.hypot(dx,dy)
    mag[:16]=mag[-16:]=0
    mag[:,:16]=mag[:,-16:]=0
    # At most one point per 12x12 cell. This keeps a dense moss patch from
    # outweighing long mechanical silhouettes.
    n=12
    h,w=mag.shape[0]//n,mag.shape[1]//n
    m=mag[:h*n,:w*n].reshape(h,n,w,n).transpose(0,2,1,3).reshape(h,w,n*n)
    idx=m.argmax(axis=2)
    ly,lx=np.where(m.max(axis=2)>12)
    py,px=ly*n+idx[ly,lx]//n,lx*n+idx[ly,lx]%n
    weight=np.minimum(96,mag[py,px])
    orient=(np.rint(np.arctan2(dy[py,px],dx[py,px])*4/np.pi).astype(np.int32))%4
    if len(py)>4500:
        sel=np.random.default_rng(19).choice(len(py),size=4500,replace=False,p=weight/weight.sum())
        py,px,weight,orient=py[sel],px[sel],weight[sel],orient[sel]
    return py,px,weight,orient

def align(beauty,wire,fraction):
    """Register bright ink ridges with parallel photo edges at native resolution.
    Combine full-frame and local seam estimates. No need to match albedo to ink.
    """
    py,px,wt,ori=landmarks(beauty)
    seam=round(beauty.w*fraction)
    if len(py)<8:
        return dict(seam=seam,weak=True,score=0,points=len(py),x=seam,y=beauty.h//2)
    # A line plus a step responds to either an ink outline or a material edge.
    ink=np.asarray(wire.gray.filter(ImageFilter.GaussianBlur(1.15)),np.float32)
    r=10
    shifts=np.mgrid[-r:r+1,-r:r+1].reshape(2,-1)
    at=(shifts[0]*beauty.w+shifts[1]).astype(np.int32)
    global_v=np.zeros(len(at),np.float64)
    local_v=global_v.copy()
    strength=np.zeros(len(py),np.float32)
    localwt=wt*np.maximum(1-np.abs(px-seam)/(beauty.w*.12),0)
    for i,(dy,dx) in enumerate(((0,3),(2,2),(3,0),(2,-2))):
        ids=np.flatnonzero(ori==i)
        if not len(ids):continue
        # Form a normal filter only at the potential match sites.
        idx=(py[ids]*beauty.w+px[ids]).astype(np.int32)[:,None]+at
        d=dy*beauty.w+dx
        p=ink.ravel()
        middle=p[idx]
        u,v=p[idx-d],p[idx+d]
        response=np.clip(middle-.5*(u+v),0,65)+.23*np.abs(u-v)
        global_v+=(wt[ids,None]*response).sum(axis=0)
        local_v+=(localwt[ids,None]*response).sum(axis=0)
        strength[ids]=response[:,len(at)//2]
    def peak(v,weights):
        a=v/max(1,weights.sum())
        j=int(a.argmax())
        y,x=map(int,shifts[:,j])
        z=a[len(at)//2]
        centre=np.median(a)
        scale=max(.15,float(np.median(np.abs(a-centre)))*1.4826)
        return dict(dx=x,dy=y,peak=round(float(a[j]),3),zero=round(float(z),3),
                    ratio=round(float(z/max(a[j],.01)),4),snr=round(float((a[j]-centre)/scale),2))
    g,l=peak(global_v,wt),peak(local_v,localwt)
    # A strong edge crossing the wipe but without corresponding ink gets a crop.
    deficit=localwt*(1.0-np.minimum(strength/18,1.))
    j=int(np.argmax(deficit)) if deficit.max()>0 else int(np.argmin(abs(px-seam)))
    def trouble(p):
        return math.hypot(p["dx"],p["dy"])*max(0,1-p["ratio"])*min(1,p["snr"]/4)
    sparse=np.count_nonzero(localwt>0)<30 or localwt.sum()<750
    score=max(trouble(g),.65*trouble(l) if not sparse else 0)
    return dict(seam=seam,x=int(px[j]),y=int(py[j]),points=len(px),weak=bool(sparse),
                global_fit=g,seam_fit=l,score=round(float(score),3))


def abnormal(pairs,step,kind="beauty"):
    """Outliers in local changes, respecting breaks in the schedule."""
    events=[]
    for f,p in pairs.items():
        window=[pairs[k] for k in range(f-6*step,f+7*step,step) if k in pairs and k!=f]
        flags=[]
        if p["freeze"]:flags.append(p["freeze"])
        severity=0.
        for field,floor,limit in (("dy",1.4,7.),("chroma",2.1,8.),("mad",7.,49. if kind=="wire" else 32.)):
            vals=[q[field] for q in window]
            mid=float(np.median(vals)) if vals else 0
            sigma=float(np.median(np.abs(np.array(vals)-mid)))*1.4826 if vals else 0
            delta=abs(p[field]-mid) if field=="dy" else p[field]-mid
            score=max(abs(p[field])/limit,delta/max(floor,6*sigma)) if len(vals)>=3 else abs(p[field])/limit
            if score>1:flags.append(field)
            severity=max(score,severity)
        if p["freeze"]:severity=max(severity,10.)
        events.append(dict(f=f,flags=flags,score=round(severity,3),**p))
    return sorted(events,key=lambda x:-x["score"])

class Scan:
    def __init__(self,options):
        self.o=options
        self.step=2 if options.preview else 1
        self.size=(960,540) if options.preview else (1920,1080)
        self.out=HERE/"qa"/options.name
        self.out.mkdir(parents=True,exist_ok=True)
        self.root=options.root.resolve()
        self.sig=hashlib.sha256(Path(__file__).read_bytes()).hexdigest()[:12]
        self.stamps={}
        self.frames,self.pairs,self.triples=({k:{} for k in KINDS} for _ in range(3))
        self.alignment={}
        self.wipe=[]
        self.meta={}
        self.expected={}
        self.invalid={}
        self.load_wipe()
        self.cache=collections.OrderedDict()
        self.warned=set()
        old=self.out/"report.json"
        if old.exists() and not options.fresh:
            data=json.loads(old.read_text(encoding="utf-8"))
            if data.get("spec")==self.spec():
                for key in ["frames","pairs","triples"]:
                    setattr(self,key,{k:{int(f):r for f,r in value.items()} for k,value in data[key].items()})
                self.alignment={int(f):r for f,r in data["alignment"].items()}
                self.stamps={(k,int(f)):t for k,v in data["stamps"].items() for f,t in v.items()}
                self.invalid={(k,int(f)):t for k,v in data["invalid"].items() for f,t in v.items()}
                log("Resuming",len(self.stamps),"previously inspected sources")
    def load_wipe(self):
        w,m=fractions(self.o.preview)
        new=not self.wipe or self.wipe!=w or self.meta!=m
        if self.wipe and self.wipe!=w:
            for f in list(self.alignment):
                if w[f-1]!=self.wipe[f-1]:self.alignment.pop(f)
        self.wipe,self.meta=w,m
        self.expected=limits(self.o.start,self.o.end,self.o.preview,w)
        return new
    def spec(self):
        return dict(code=self.sig,root=str(self.root),step=self.step,size=list(self.size),
                    start=self.o.start,end=self.o.end,wipe=self.wipe[self.o.start-1:self.o.end])
    def path(self,k,f):
        return self.root/(("preview_" if self.o.preview else "")+k)/f"{f:04d}.png"
    def get(self,k,f):
        ident=(k,f)
        if ident in self.cache:
            self.cache.move_to_end(ident)
            return self.cache[ident]
        if ident in self.invalid or ident not in self.stamps:return None
        try:obj=Frame(verify(self.path(k,f),self.size))
        except Exception as e:
            self.invalid[ident]=f"{type(e).__name__} {e}"
            log("INVALID",k,f,self.invalid[ident])
            return None
        self.cache[ident]=obj
        if len(self.cache)>6:self.cache.popitem(last=False)
        return obj
    def invalidate(self,changes):
        s=self.step
        for key in changes:
            k,f=key
            self.cache.pop(key,None)
            self.invalid.pop(key,None)
            self.frames[k].pop(f,None)
            self.alignment.pop(f,None)
            for g in (f,f+s):self.pairs[k].pop(g,None)
            for g in (f-s,f,f+s):self.triples[k].pop(g,None)
    def scan(self):
        changed=self.load_wipe()
        fresh={}
        for k,ids in self.expected.items():
            for f in ids:
                try:stat=self.path(k,f).stat()
                except FileNotFoundError:continue
                fresh[k,f]=[stat.st_size,stat.st_mtime_ns]
        changes=[i for i in fresh.keys()|self.stamps.keys() if fresh.get(i)!=self.stamps.get(i)]
        if not changes and not changed:return False
        self.invalidate(changes)
        self.stamps=fresh
        s=self.step
        for k,ids in self.expected.items():
            data=self.frames[k]
            for f in ids:
                if (k,f) not in fresh:continue
                if f not in data:
                    a=self.get(k,f)
                    if a is None:continue
                    data[f]=a.stats()
                    if data[f]["flags"]:log("CHECK",k,f,data[f]["flags"])
                if f-s in data and f not in self.pairs[k]:
                    p=pair(self.get(k,f-s),self.get(k,f),data[f-s],data[f])
                    self.pairs[k][f]=p
                    if p["freeze"]:log("CHECK",k,f,p["freeze"])
                if (f-2*s in data and f-s in data and f-s not in self.triples[k]):
                    result=temporal(self.get(k,f-2*s),self.get(k,f-s),self.get(k,f))
                    self.triples[k][f-s]=result
                    if len(self.triples[k])%40==0:log(k,"temporal through",f-s)
        for f in sorted(self.frames["beauty"].keys()&self.frames["wire"].keys()):
            if f not in self.alignment:
                self.alignment[f]=align(self.get("beauty",f),self.get("wire",f),self.wipe[f-1])
        return True
    def report(self):
        def grouped(d):
            return {k:{f:v for (kind,f),v in d.items() if kind==k} for k in KINDS}
        missing={k:sorted(f for f in ids if (k,f) not in self.stamps) for k,ids in self.expected.items()}
        jumps={k:abnormal(self.pairs[k],self.step,k) for k in KINDS}
        repeats={}
        for k in KINDS:
            by_hash=collections.defaultdict(list)
            for f,m in self.frames[k].items():by_hash[m["digest"]].append(f)
            repeats[k]=[sorted(v) for v in by_hash.values() if len(v)>1]
        summary=dict(expected={k:len(self.expected[k]) for k in KINDS},
                     decoded={k:len(self.frames[k]) for k in KINDS},
                     pairs={k:len(self.pairs[k]) for k in KINDS},
                     triples={k:len(self.triples[k]) for k in KINDS},
                     aligned=len(self.alignment),missing=missing,invalid=grouped(self.invalid),
                     suspect_frames={k:{f:m["flags"] for f,m in ids.items() if m["flags"]} for k,ids in self.frames.items()},
                     jump_frames={k:[v["f"] for v in runs if v["flags"]] for k,runs in jumps.items()},
                     identical=repeats)
        return dict(spec=self.spec(),updated=clock(),summary=summary,controls=self.meta,stamps=grouped(self.stamps),
                    invalid=grouped(self.invalid),frames=self.frames,pairs=self.pairs,triples=self.triples,
                    jumps=jumps,alignment=self.alignment)
    def publish(self,images=False):
        out=self.out
        data=self.report()
        summary=data["summary"]
        atomic_json(out/"report.json",data)
        lines=[clock()+"   "+self.o.name]
        for k in KINDS:
            n=summary["decoded"][k]
            lines.append(f'{k} {n}/{len(self.expected[k])}   {len(self.pairs[k])} pairs   {len(self.triples[k])} triples')
            for field in ("missing","invalid","suspect_frames","jump_frames"):
                lines.append(f'  {field}   {ranges(summary[field][k],self.step)}')
            if summary["identical"][k]:lines.append(f'  identical groups   {summary["identical"][k]}')
            for key in (("spots","pops","sparks") if k=="beauty" else ("spots","pops")):
                points=self.points(k,key)
                lines.append("  "+key+"   "+" ".join(f'{p["f"]}({p["score"]:.1f})' for p in points[:10]))
        lines.append(f'wire pairs {len(self.alignment)}   largest offset scores   '+
                     " ".join(f'{p["f"]}({p["score"]:.2f})' for p in self.fits()[:8]))
        text="\n".join(lines)+"\n"
        (out/"summary.txt").write_text(text,encoding="utf-8")
        if images:
            print(text,flush=True)
            self.strips(data)
        return summary
    def points(self,k,key):
        # Prioritise visible content. Retain the unfiltered list in the JSON so
        # the covered half can still be inspected independently on request.
        values=[]
        for f,row in self.triples[k].items():
            seam=self.wipe[f-1]*self.size[0]
            for pt in row[key]["points"]:
                margin=pt.get("size",2)/2
                if (k=="beauty" and pt["x"]>=seam-margin) or (k=="wire" and pt["x"]<seam+margin):
                    values.append(dict(f=f,**pt))
                    break
        return sorted(values,key=lambda p:(-p["score"],p["f"]))
    def fits(self):
        return sorted([dict(f=f,**p) for f,p in self.alignment.items()],key=lambda p:-p["score"])
    def strips(self,data):
        n=self.o.top
        index={}
        for k in KINDS:
            for key in (("spots","pops","sparks") if k=="beauty" else ("spots","pops")):
                hits=self.points(k,key)[:n]
                index[k+"_"+key]=hits
                self.contact(k,key,hits)
            jumps=data["jumps"][k][:min(n,8)]
            for row in jumps:
                f=row["f"]
                a,b=self.get(k,f-self.step),self.get(k,f)
                delta=np.abs(a.small-b.small).sum(axis=2)
                pooled=delta[:264,:480].reshape(11,24,20,24).mean(axis=(1,3))
                j,i=np.unravel_index(pooled.argmax(),pooled.shape)
                row["x"],row["y"]=int((i*24+12)*b.s//2),int((j*24+12)*b.s//2)
            self.contact(k,"jumps",jumps)
        hits=self.fits()[:n]
        self.contact("both","alignment",hits)
        index["alignment"]=hits
        atomic_json(self.out/"crops.json",index)
    def contact(self,k,kind,hits):
        """Each sample uses actual source pixels. Labels and pointers stay outside."""
        for page in range(0,len(hits),8):
            group=hits[page:page+8]
            cw,ch=216,144
            tw,th=cw*3+16,ch+44
            dest=Image.new("RGB",(tw*2,th*((len(group)+1)//2)),(17,21,27))
            d=ImageDraw.Draw(dest)
            for n,hit in enumerate(group):
                f=hit["f"]
                x,y=hit["x"],hit["y"]
                seam=hit.get("seam")
                x0=max(0,min(self.size[0]-cw,(seam if seam is not None else x)-cw//2))
                y0=max(0,min(self.size[1]-ch,y-ch//2))
                dx,dy=(n%2)*tw+4,(n//2)*th+26
                title=f'{k} {kind}   f{f:04d}   ({x}, {y})    score {hit["score"]:.2f}'
                if "size" in hit:title+=f'    {hit["size"]} px'
                if kind=="jumps":title+=f'    dY {hit["dy"]:+.2f}   chroma {hit["chroma"]:.2f}'
                if seam is not None:
                    g=hit.get("global_fit",{})
                    title+=f'    offset ({g.get("dx")}, {g.get("dy")})    wipe x{seam}'
                d.text((dx,dy-23),title,font=font(14),fill="#f6d09c")
                box=(x0,y0,x0+cw,y0+ch)
                if seam is not None:
                    one,two=[self.get(q,f).im.crop(box) for q in KINDS]
                    mix=one.copy()
                    if seam>x0:mix.paste(two.crop((0,0,min(cw,seam-x0),ch)),(0,0))
                    tiles=[(one,"beauty"),(two,"wire"),(mix,"split (no overlay)")]
                else:
                    tiles=[]
                    for index,g in enumerate((f-self.step,f,f+self.step)):
                        fr=self.get(k,g)
                        if fr is None:tiles.append((None,"outside run"));continue
                        # Follow the detected patch. Keep every central image pristine.
                        j,i=(0,0) if index==1 or "flow" not in hit else hit["flow"][index//2]
                        crop=fr.im.crop((x0+i,y0+j,x0+cw+i,y0+ch+j))
                        tiles.append((crop,f"f{g:04d}    dx {i:+d}  dy {j:+d}"))
                for i,(im,txt) in enumerate(tiles):
                    sx=dx+i*(cw+4)
                    if im is not None:dest.paste(im,(sx,dy))
                    d.text((sx,dy+ch+2),txt,font=font(12),fill="#accbe4")
                    marker=sx+x-x0
                    col="#ffd366"
                    if sx<=marker<sx+cw:
                        d.line((marker,dy-5,marker,dy-1),col,2)
                    d.line((sx-3,dy+y-y0,sx-1,dy+y-y0),col,2)
            png(dest,self.out/f"{k}_{kind}_{page//8+1}.png")

@lru_cache(None)
def font(n):
    try:return ImageFont.truetype("arial.ttf",n)
    except OSError:return ImageFont.load_default(size=n)

def main():
    low_priority()
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--preview",action="store_true",help="odd frames, 960x540")
    p.add_argument("--start",type=int,default=1)
    p.add_argument("--end",type=int,default=720)
    p.add_argument("--watch",action="store_true",help="recheck as source files arrive")
    p.add_argument("--fresh",action="store_true",help="ignore cached inspections")
    p.add_argument("--top",type=int,default=16,help="native resolution crops per family")
    p.add_argument("--name")
    p.add_argument("--root",type=Path,default=ROOT/"frames")
    p.add_argument("--timeout",type=float,default=3600.,help="limit in seconds for watch mode")
    p.add_argument("--poll",type=float,default=4.)
    o=p.parse_args()
    if not (1<=o.start<=o.end<=720) or o.top<0 or o.poll<=0:p.error("invalid range, crop count or poll time")
    if not o.name:
        o.name="preview" if o.preview else "opening" if (o.start,o.end)==(1,108) else f"f{o.start:04d}_f{o.end:04d}"
    if not o.name.replace("_","").replace("-","").isalnum():p.error("invalid output name")
    t=time.monotonic()
    scan=Scan(o)
    count=-1
    last=0
    while True:
        changed=scan.scan()
        n=len(scan.stamps)
        if changed or n!=count:
            count=n
            summary=scan.publish()
            log("checked",summary["decoded"],"expected",summary["expected"])
        complete=n==sum(map(len,scan.expected.values()))
        if complete or not o.watch or time.monotonic()-t>=o.timeout:break
        if n and n-last>=24:
            scan.publish(images=True)
            last=n
        time.sleep(o.poll)
    summary=scan.publish(images=True)
    log("Wrote",scan.out,"after",round(time.monotonic()-t,2),"s")
    if not complete or scan.invalid or any(summary["suspect_frames"].values()) or any(summary["identical"].values()):return 1
    return 0

if __name__=="__main__":sys.exit(main())
