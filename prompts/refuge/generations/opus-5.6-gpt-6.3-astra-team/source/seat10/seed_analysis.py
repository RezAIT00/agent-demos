"""Compare temporal residuals on the same pixels of consecutive rendered camera frames."""
from pathlib import Path
import json,sys,statistics,cv2
import numpy as np
from PIL import Image,ImageDraw
cv2.setNumThreads(3)
here=Path(__file__).resolve().parent
root=here/'tests/seed'
def get(k,f):
    p=root/k/('%04d.png'%f)
    if not p.exists():raise FileNotFoundError(p)
    return cv2.imread(str(p),cv2.IMREAD_GRAYSCALE).astype('float32')
def g(x,s):return cv2.GaussianBlur(x,(0,0),s)
def flat(x):
    # A scene-independent, common mask discards texture, outlines and black pixels.
    blur=g(x,1.1)
    mean=cv2.boxFilter(blur,-1,(13,13))
    var=cv2.boxFilter(blur**2,-1,(13,13))-mean**2
    return (mean>8)&(mean<78)&(var<11.)
def motion(prev,cur):
    # Register real camera movement with one low-resolution flow shared by both seed trials.
    h,w=cur.shape
    def small(a):return cv2.resize(a,(w//3,h//3),interpolation=cv2.INTER_AREA).astype('uint8')
    flow=cv2.calcOpticalFlowFarneback(small(cur),small(prev),None,.5,3,15,3,5,1.1,0)
    full=cv2.resize(flow,(w,h))*3.
    full[:,:,0]+=np.arange(w,dtype='float32')[None,:]
    full[:,:,1]+=np.arange(h,dtype='float32')[:,None]
    return lambda a:cv2.remap(a,full,None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
def arm(start):
    ks=['fixed','animated']
    stats={k:[] for k in ks};pairs=[]
    prev=[get(k,start) for k in ks]
    for f in range(start+1,start+12):
        cur=[get(k,f) for k in ks]
        ref=(cur[0]+cur[1])*.5
        prevref=(prev[0]+prev[1])*.5
        remap=motion(prevref,ref)
        mask=flat(ref)&flat(remap(prevref))&(np.abs(g(ref-remap(prevref),3))<3)
        mask[:14,:]=False;mask[-14:,:]=False;mask[:,:14]=False;mask[:,-14:]=False
        assert mask.sum()>1000
        density=cv2.boxFilter(mask.astype('float32'),-1,(286,174))
        density[:92,:]=0;density[-92:,:]=0;density[:,:148]=0;density[:,-148:]=0
        y,x=np.unravel_index(np.argmax(density),density.shape)
        if f==start+1:
            rect=np.s_[y-87:y+87,x-143:x+143]
            pairs.append(ref[rect])
        for k,a,b in zip(ks,prev,cur):
            err=b-remap(a)
            hi=err-g(err,2.0)
            stats[k].append(dict(f=f,n=int(mask.sum()),mae=float(np.abs(err[mask]).mean()),rms=float(np.sqrt(np.mean(err[mask]**2))),hf_rms=float(np.sqrt(np.mean(hi[mask]**2)))))
            if f==start+1:pairs.append((np.abs(err)*20)[rect])
        prev=cur
    details={k:{name:round(statistics.mean(t[name] for t in seq),4) for name in ('n','mae','rms','hf_rms')} for k,seq in stats.items()}
    print('Frames',start,start+11,details,flush=True)
    return dict(means=details,frames=stats),pairs

def timing():
    allrows={}
    for p in (here/'tests').glob('*.log'):
        raw=p.read_bytes()
        txt=raw.decode('utf-16' if raw.startswith(b'\xff\xfe') else 'utf-8',errors='replace')
        for l in txt.splitlines():
            if not l.startswith('S10 FRAME {'):continue
            try:r=json.loads(l[10:])
            except ValueError:continue
            if 'kind' not in r or r['kind'] not in ('fixed','animated','quality48','quality64'):continue
            allrows.setdefault(r['kind'],{})[r['f']]=r['seconds']
    t={}
    for k,v in allrows.items():
        t[k]={}
        for label,a,b in [('wide',231,241),('chest',600,611)]:
            vals=[item for f,item in v.items() if a<=f<=b]
            if vals:t[k][label]=dict(n=len(vals),mean=round(statistics.mean(vals),3),median=round(statistics.median(vals),3))
    return t
def load_summary():
    # Bound each image by its write timestamp and the measured update-to-rename time.
    # Turn timestamps show shared GPU slots. They do not measure the other jobs' load.
    from datetime import datetime
    import re
    log=(Path.home()/'.gpu-turns/turns.log').read_text(encoding='utf-8',errors='replace').splitlines()
    jobs=[];active={}
    for line in log:
        match=re.search(r'(start|done) +([^ ]+) pid=(\d+)',line)
        if not match:continue
        event,name,pid=match.groups()
        if name=='refuge-seat10':continue
        ts=datetime.fromisoformat(line.split()[0].replace('Z','+00:00')).timestamp()
        if event=='start':active[pid]=(name,ts)
        elif pid in active:jobs.append((*active.pop(pid),ts))
    jobs.extend((*v,1.e12) for v in active.values())
    raw=(here/'tests/deliver.log').read_bytes()
    log=raw.decode('utf-16' if raw.startswith(b'\xff\xfe') else 'utf-8',errors='replace')
    timing=[]
    for line in log.splitlines():
        if not line.startswith('S10 FRAME {'):continue
        r=json.loads(line[10:])
        path=Path(r['path'])
        if root not in path.parents or not path.exists():continue
        stop=path.stat().st_mtime
        start=stop-r['seconds']
        overlaps=[max(0.,min(stop,b)-max(start,a)) for _,a,b in jobs if b>=start and start-1200.<=a<=stop]
        timing.append(dict(kind=r['kind'],frame=r['f'],seconds=r['seconds'],overlap_s=round(sum(overlaps),3)))
    p=here/'tests/seed_vram.jsonl'
    if p.exists():
        v=np.asarray([json.loads(l) for l in p.read_text().splitlines() if l.endswith(']')])
        print('Observed peak GPU dedicated/shared MiB',np.amax(v[:,4:],axis=0))
    print('Paired timings, wall time and seconds overlapping other jobs', [r for r in timing if r['frame'] in (600,608)])
    return timing

def main():
    results={};rows=[]
    for start in [230,600]:
        data,row=arm(start)
        results[str(start)]=data
        rows.append(row)
    image=Image.new('RGB',(286*3,2*211),(14,19,27))
    draw=ImageDraw.Draw(image)
    for i,row in enumerate(rows):
        for j,(name,arr) in enumerate(zip(['Dark patch','Fixed difference x20','Animated difference x20'],row)):
            image.paste(Image.fromarray(np.clip(arr,0,255).astype('uint8')),(j*286,i*211+25))
            draw.text((j*286+8,i*211+5),str([230,600][i])+' '+name,fill='white')
    image.save(here/'tests/seed_diff.png')
    results['timing']=timing()
    results['overlap']=load_summary()
    print('Times',results['timing'])
    quality=[]
    for f in (600,608):
        if not (root/'quality64'/('%04d.png'%f)).exists():continue
        vals=[get(k,f) for k in ('fixed','quality48','quality64')]
        mask=flat(np.mean(vals,axis=0))
        metrics=[float(np.sqrt(np.mean((im-g(im,1.8))[mask]**2))) for im in vals]
        results['noise_'+str(f)]=metrics
        print('f%d dark high-pass RMS 32/48/64'%f,metrics)
        row=[]
        for k in ('fixed','quality48','quality64'):
            im=cv2.imread(str(root/k/('%04d.png'%f)))
            row.append(np.vstack((im[452:763,458:968],im[85:274,953:1463])))
        quality.append(np.hstack(row))
    if quality:cv2.imwrite(str(here/'tests/quality_compare.png'),np.vstack(quality))
    (here/'out/seed_analysis.json').write_text(json.dumps(results,indent=1))
if __name__=='__main__':main()
