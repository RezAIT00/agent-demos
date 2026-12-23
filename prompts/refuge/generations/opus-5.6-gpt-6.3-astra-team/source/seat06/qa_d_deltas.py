"""D vs C/C2. All reads are of already verified images in the local scanner manifest."""
from qa_frames import *
import cv2
cv2.setNumThreads(1)
cv2.ocl.setUseOpenCL(False)
from qa_views import read
import qa_birdpins
out=HERE/'qa/birds2'
pose={int(k):v for k,v in json.loads((out/'pose.json').read_text()).items()}
masks=np.load(out/'masks.npz')
def jread(p):
    return json.loads((out/p).read_text())
def manifest():
    return jread('report.json')
def open_set():
    return jread('deltas.json') if (out/'deltas.json').exists() else dict(static={},pairs={},wire={},spark={})
def nread(k,f):
    return read('birds2/'+k,f)
def rectangles(k,n):
    return np.ones((k,n),np.uint8)
def mask(f,part):
    key=f"{f}_{part}"
    if key not in masks:return np.zeros((270,480),np.uint8)
    return np.unpackbits(masks[key],axis=1)
def expand(a,r):
    return cv2.dilate(a,rectangles(r,r))
def compact(a,r):
    return cv2.erode(a,rectangles(r,r))
@lru_cache(5)
def regions(f):
    aa,bb=mask(f,'A'),mask(f,'B')
    birds=compact(expand(aa|bb,9),7)
    coarse=compact(expand(mask(f,'nest'),13),9)
    crest=expand(mask(f,'crest'),3)
    body=compact(expand(mask(f,'fuzz'),7),5)
    fuzz=body&(1-compact(body,7))
    ok=1-expand(birds,7)
    straw=coarse & ok
    other=ok & (1-expand(coarse,25))
    return dict(A=compact(expand(aa,7),5),B=compact(expand(bb,7),5),bird=birds,crest=crest,fuzz=fuzz,straw=straw,other=other)
@lru_cache(5)
def loaded(f):
    old,new=[np.asarray(im) for im in [read('beauty',f),nread('beauty',f)]]
    return old,new,np.stack([cv2.cvtColor(im,cv2.COLOR_RGB2GRAY) for im in (old,new)])
@lru_cache(4)
def gload(f):
    return loaded(f)[2][1]
qa_birdpins.load=gload
def quarter(a):
    return cv2.resize(a,(480,270),interpolation=cv2.INTER_AREA)
def val(x):
    return round(float(x),4)
def peak(im,mask=None,area=6):
    smooth=cv2.boxFilter(im.astype(np.float32),-1,(area,area))
    if mask is not None:smooth*=mask
    _,v,_,(x,y)=cv2.minMaxLoc(smooth)
    return {'x':x*4+2,'y':y*4+2,'score':val(v)}
def metrics(f):
    a,b,g=loaded(f)
    m=regions(f)
    y=quarter(cv2.absdiff(*g).astype(np.float32))
    direct=y.mean()
    delta=quarter(b.astype(np.float32)-a)
    off=m['other']
    # Keep coherent source-to-source colour differences, downweight diffuse Monte Carlo grain.
    bias=cv2.blur(delta,(8,8))
    scalar=np.max(np.abs(bias),axis=2)
    return dict(mean=val(direct),outside=val(cv2.mean(y,mask=off)[0]),worst=peak(scalar,compact(off,9),3),
        broad=peak(scalar,compact(off,17),14),off12=int(((scalar>12)&(compact(off,9)>0)).sum()),off_area=int(off.sum()),
        drift=[val(v) for v in cv2.mean(delta,mask=off)[:3]])
FLOW=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
FLOW.setFinestScale(1)
GRID=np.dstack(np.meshgrid(np.arange(1920,dtype=np.float32),np.arange(1080,dtype=np.float32)))
def temporal_pair(f):
    m=regions(f)
    prev=loaded(f-1)[2]
    curr=loaded(f)[2]
    x,y=[cv2.resize(cv2.addWeighted(z[0],.5,z[1],.5,0),(960,540),interpolation=cv2.INTER_AREA) for z in (curr,prev)]
    flow=FLOW.calc(x,y,None)
    match=GRID+cv2.resize(flow,(1920,1080))*2.
    cube=[]
    for a,b in zip(prev,curr):
        before=cv2.remap(a,match,None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        raw=cv2.absdiff(a,b)
        signed=cv2.subtract(b,before,dtype=cv2.CV_32F)
        hi=np.abs(signed-cv2.GaussianBlur(signed,(7,7),1.2))
        cube.append([quarter(raw.astype(np.float32)),quarter(np.abs(signed)),quarter(hi)])
    result={'regions':{}}
    for k,v in m.items():
        if int(v.sum())<12:continue
        result['regions'][k]=[[val(cv2.mean(z,mask=v)[0]) for z in plate] for plate in cube]
    den,rev=cube
    diff=rev[2]-den[2]
    result['residual']={k:peak(diff,m[k],5) for k in ('bird','crest','fuzz','straw','other') if m[k].any()}
    result['jump']=peak(rev[1]-den[1],None,9)
    return result
def wire(f):
    x,y=[np.asarray(im) for im in (read('wire',f),nread('wire',f))]
    d=cv2.absdiff(x,y).max(axis=2)
    same=np.any(d)
    m=regions(f)
    off=1-expand(m['bird'],9)
    nest=m['straw']
    z=quarter(d.astype(np.float32))
    return dict(identical=not bool(same),changed=int(np.count_nonzero(d)),mean=val(d.mean()),off=val(cv2.mean(z,mask=off)[0]),nest=val(cv2.mean(z,mask=nest)[0]),peak=peak(z,off,4))
def scan():
    low_priority()
    r=manifest(); data=open_set()
    stamps=r['stamps']
    prev=data.get('stamps',{})
    for k in KINDS:
        ids=sorted(int(f) for f in r['frames'][k])
        for f in ids:
            if prev.get(k,{}).get(str(f))==stamps[k][str(f)]:continue
            if k=='wire':
                data['wire'].pop(str(f),None)
            else:
                data['static'].pop(str(f),None)
                for z in range(f-2,f+3):
                    data['pairs'].pop(str(z),None)
                    data['spark'].pop(str(z),None)
        for f in ids:
            j=str(f)
            if k=='wire':
                if j not in data['wire']:data['wire'][j]=wire(f)
                continue
            if j not in data['static']:data['static'][j]=metrics(f)
            if f-1 in ids and j not in data['pairs']:data['pairs'][j]=temporal_pair(f)
            nearby={539:[540,541],720:[718,719]}.get(f,[f-1,f+1])
            if j not in data['spark'] and all(t in ids for t in nearby):
                split=round(r['spec']['wipe'][f-486]*1920)
                data['spark'][j]=qa_birdpins.bright(f,nearby,split)
    data['stamps']=stamps
    data['updated']=clock()
    atomic_json(out/'deltas.json',data)
    return data
def report(data):
    print('Read', {k:len(data[k]) for k in ('static','pairs','spark','wire')})
    s=data['static']; q=data['pairs']
    for key in ('worst','broad'):
        best=sorted(s,key=lambda j:s[j][key]['score'],reverse=True)[:4]
        print('outside',key,[(f,s[f][key]) for f in best])
    print('off 12',sum(d['off12'] for d in s.values()),'high',max(d['outside'] for d in s.values()))
    print('spark',[(d['f'],d['x'],d['y'],d['peak']) for v in data['spark'].values() for d in v][:18])
    for k in ('bird','crest','fuzz','straw','other'):
        take={f:r for f,r in q.items() if k in r['regions']}
        if not take:continue
        a=np.array([r['regions'][k] for r in take.values()])
        print(k,'median old / new',np.median(a,axis=0).round(2).tolist(),'peak additions',sorted([(round(r['residual'][k]['score'],1),f) for f,r in take.items()],reverse=True)[:4])
    print('jump',sorted([(round(r['jump']['score'],1),f) for f,r in q.items()],reverse=True)[:5])
    if data['wire']:print('wire off/nest',max(v['off'] for v in data['wire'].values()),max(v['nest'] for v in data['wire'].values()))
if __name__=='__main__':
    report(scan())
    print(clock())
