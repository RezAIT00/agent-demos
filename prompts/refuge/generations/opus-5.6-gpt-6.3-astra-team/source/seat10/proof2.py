"""CPU-only source checks for the second cut, run during or after the D render."""
from film2 import *
from shimmer import sheet,luma
def early():
    record=read(INDEX)
    _,plan_v2=plan(True)
    assert record['dependencies']==dependencies() and record['routes']==plan_v2[:485]
    base=ROOT/'frames/beauty'
    count=0
    data=[]
    images=[];labels=[]
    with CACHE.open('rb') as f:
        lookup=supply(record,f)
        for n in range(1,486):
            rgb=lookup(n)
            count+=1
            if not 159<=n<=269:continue
            details=read(ROOT/'seat06/mine'/f'{n:04}_diff.json')
            orig=load_frame(base/f'{n:04}.png')
            corrected=load_frame(ROOT/plan_v2[n-1]['paths']['beauty'])
            diff=cv2.absdiff(orig,corrected)
            mask=cv2.cvtColor(diff,cv2.COLOR_RGB2GRAY)
            mask=np.maximum(np.maximum(diff[:,:,0],diff[:,:,1]),diff[:,:,2])
            x,y,w,h=cv2.boundingRect(mask)
            assert details['rect']==[x,y,x+w-1,y+h-1],n
            assert details['pixels']==cv2.countNonZero(mask) and details['peak']==int(diff.max())
            dx=max(0,x-90);dy=max(0,y-56)
            data.append((n,details['pixels'],w,h))
            if n in (159,181,214,240,261,269):
                for src in [orig,rgb]:
                    images.append(src[dy:dy+100,dx:dx+220])
                    labels.append(n)
        assert not f.read(1)
    sheet(images,labels,2,D/'mine17_review.png')
    ab=read(D/'alignment/report.json')
    assert ab['max_px']==0 and not ab['issues']
    clearance={}
    for name in ('wide','birds2'):
        rows=read(D/(name+'_box.json'))
        assert [q['f'] for q in rows]==list(range(486,510))
        nearest=min(rows,key=lambda q:q['clearance'])
        assert nearest['clearance']>48
        clearance[name]=[nearest['f'],nearest['clearance']]
    report=dict(verified_cache=count,patches=len(data),largest_change_pixels=max(x[1] for x in data),
        max_patch_size=[max(x[2] for x in data),max(x[3] for x in data)],background_checks=ab['samples'],
        max_px=ab['max_px'],minimum_bird_clearance=clearance)
    print(report,flush=True)
    (D/'opening_qa.json').write_text(json.dumps(report,indent=1))
def late():
    folder=D/'frames_qc'
    folder.mkdir(exist_ok=True)
    history={}
    saved=folder/'images.json'
    if saved.exists():history=read(saved)
    rows=birds2.rows()
    for k,n in birds2.JOBS:
        p=birds2.output(k,n)
        if (k,n) not in rows or not valid(p,(1920,1080)):continue
        key=k+'_'+str(n)
        if key in history and history[key]['sha256']==sha(p):continue
        im=load_frame(p)
        assert im.shape==(1080,1920,3)
        small=luma(cv2.resize(im,(320,180),interpolation=cv2.INTER_AREA))
        assert small.mean()>4 and small.max()>25,(k,n)
        history[key]=dict(sha256=sha(p),mean=round(small.mean(),3),top=int(small.max()),samples=rows[k,n]['samples'])
    assert len(set(r['sha256'] for r in history.values()))==len(history)
    saved.write_text(json.dumps(history,indent=1))
    print(len(history),'D PNGs audited, no corrupt, duplicate or black source',flush=True)
    for k,first,last in [('beauty',539,720),('wire',486,555)]:
        for a in range(first,last+1,24):
            b=min(last,a+23)
            target=folder/f'{k}_{a}_{b}.jpg'
            if target.exists() or not all(f'{k}_{i}' in history for i in range(a,b+1)):continue
            nn=range(a,b+1)
            imgs=[cv2.resize(load_frame(birds2.output(k,i)),(280,157),interpolation=cv2.INTER_AREA) for i in nn]
            sheet(imgs,nn,4,target)
if __name__=='__main__':
    (early if '--early' in sys.argv else late)()
