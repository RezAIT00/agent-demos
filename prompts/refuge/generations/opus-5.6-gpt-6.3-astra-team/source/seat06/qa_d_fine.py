"""High-pass continuity after shared subpixel optical flow, processed only from the verified batch list."""
from qa_d_deltas import *
def detail_pair(f):
    prev=loaded(f-1)[2]; now=loaded(f)[2]
    ar=[cv2.resize(cv2.addWeighted(g[0],.5,g[1],.5,0),(960,540),interpolation=cv2.INTER_AREA) for g in (now,prev)]
    match=GRID+cv2.resize(FLOW.calc(*ar,None),(1920,1080))*2.
    regs=regions(f)
    items={k:[] for k,m in regs.items() if int(m.sum())>10}
    for before,after in zip(prev,now):
        # Shape comparison on a matched spatial band. Avoid sharpening bias
        # from resampling just one of the frames when motion is subpixel.
        b=cv2.remap(before,match,None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        def band(x):
            x=x.astype(np.float32)
            return cv2.GaussianBlur(x,(3,3),.58)-cv2.GaussianBlur(x,(9,9),1.65)
        m,n=band(b),band(after)
        diff=quarter(np.abs(n-m))
        amp=quarter(.5*(np.abs(m)+np.abs(n)))
        for k in items:
            x=cv2.mean(diff,mask=regs[k])[0]
            y=cv2.mean(amp,mask=regs[k])[0]
            items[k].append([val(x),val(y),val(x/max(y,1.e-5))])
    return items
def fine():
    low_priority()
    d=open_set()
    path=out/'fine.json'
    old=jread('fine.json') if path.exists() else {}
    trusted=d['stamps']['beauty']
    info=old.get('pairs',{})
    for j in d['pairs']:
        if j in info and all(old['stamps'].get(str(f))==trusted[str(f)] for f in (int(j),int(j)-1)):continue
        info[j]=detail_pair(int(j))
    atomic_json(path,dict(stamps=trusted,pairs=info))
    return info
def describe(items,a,b):
    print('Fine detail',a,b)
    for k in ('bird','crest','fuzz','straw','other'):
        pairs={int(j):z[k] for j,z in items.items() if k in z and a<=int(j)<=b}
        if not pairs:continue
        s=np.array(list(pairs.values()))
        print(k,len(s),'median [resid,band,resid/band]',np.median(s,axis=0).round(3).tolist(),'largest normalized increases',sorted([(round(row[1][-1]-row[0][-1],3),f) for f,row in pairs.items()],reverse=True)[:3])
if __name__=='__main__':
    q=fine()
    for ab in [(540,557),(558,581),(582,620),(621,670),(671,693),(694,720)]:describe(q,*ab)
    print(clock())
