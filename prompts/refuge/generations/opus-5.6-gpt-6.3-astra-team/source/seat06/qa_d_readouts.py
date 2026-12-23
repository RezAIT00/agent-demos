from qa_d_boards import *
def digest(a,b):
    d=open_set()
    fine=jread("fine.json")["pairs"]
    q={k:v for k,v in d["pairs"].items() if a<=int(k)<=b}
    measurements={}
    for key in ("bird","crest","fuzz","straw","other"):
        raw=np.array([v['regions'][key] for v in q.values() if key in v['regions']])
        det=np.array([x[key] for f,x in fine.items() if f in q and key in x])
        if not len(raw) or not len(det):continue
        measurements[key]=dict(n=len(raw),raw=np.median(raw[:,:,0],axis=0).round(3).tolist(),detail=np.median(det[:,:,0],axis=0).round(3).tolist(),ratio=np.median(det[:,:,2],axis=0).round(3).tolist())
    return measurements
def flash():
    r=manifest()
    tests={}
    for key,region in dict(lamp=(1010,421,1035,458),left=(20,40,233,300),gear=(361,45,665,276),stem=(1480,313,1730,490),nest=(873,748,1095,958)).items():
        tests[key]={}
    for f in range(691,721):
        if str(f) not in r['frames']['beauty']:continue
        g=loaded(f)[2]
        for key,(x,y,X,Y) in dict(lamp=(1010,421,1035,458),left=(20,40,233,300),gear=(361,45,665,276),stem=(1480,313,1730,490),nest=(873,748,1095,958)).items():
            tests[key][f]=np.mean(g[:,y:Y,x:X],axis=(1,2)).round(3).tolist()
    return tests
def summary():
    samples={f"{a}-{b}":digest(a,b) for a,b in ((540,720),(540,557),(558,579),(580,693),(694,720))}
    atomic_json(out/'readout.json',dict(samples=samples,lights=flash()))
    for name in ('540-720','580-693','694-720'):print(name,samples[name])
if __name__=='__main__':
    low_priority();summary()
