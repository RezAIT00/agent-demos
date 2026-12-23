"""Paired displays of the same Cycles rays, before and after the beauty compositor."""
from pathlib import Path
import sys,json,cv2,numpy as np
cv2.setNumThreads(3)
here=Path(__file__).resolve().parent
dest=here/'tests/bloom'
def im(p):
    v=cv2.imread(str(p))
    if v is None:raise RuntimeError('Unreadable '+str(p))
    return v
def pair(label):
    d=dest/label
    on=im(d/'glow.png')
    off=im(next(p for p in d.glob('*.png') if p.name!='glow.png'))
    return off,on
def y(i):return cv2.cvtColor(i,cv2.COLOR_BGR2GRAY).astype('float32')
def sheet(rows,p):
    cv2.imwrite(str(dest/p),np.vstack([np.hstack(row) for row in rows]))
def sm(a):return cv2.GaussianBlur(a,(0,0),3.)
def mini(a):return cv2.resize(a,(520,293),interpolation=cv2.INTER_AREA)
def water():
    stats={};rows=[];zoom=[]
    for name in ['normal','clamp']:
        off,on=pair(name+'_0050')
        v=y(on)
        med=cv2.medianBlur(v,5)
        res=v-med
        # Count isolated bright impulses and estimate the strength in dark, smooth areas.
        smooth=sm(v)
        flat=(smooth>5)&(smooth<140)&(sm((smooth-sm(smooth))**2)<4.)
        pk=v>med+22.
        isolated=pk&(cv2.boxFilter(pk.astype('float32'),-1,(7,7),normalize=False)<=3.)
        # Four fixed 80 x 130 crops of out-of-focus f50 streaks, excluding the textured hose.
        crops=np.hstack([on[365:495,1040:1120],on[190:320,1605:1685],on[75:205,1670:1750],on[765:895,1620:1700]])
        zoom.append(crops)
        z=y(crops)
        dz=z-cv2.medianBlur(z,3)
        specks=(dz>20)&(cv2.boxFilter((dz>20).astype('float32'),-1,(5,5),normalize=False)<4)
        stats[name]={'droplet_specks':int(specks.sum()),'droplet_spread':float(dz.std()),'mean':float(v.mean()),'p999':float(np.percentile(v,99.9)),'isolated':int(isolated.sum()),
                     'p995_flat':float(np.percentile(res[flat],99.5)),'rms_flat':float(np.sqrt(np.mean(res[flat]**2)))}
        dots=np.copy(on);dots[cv2.dilate(isolated.astype('uint8'),np.ones((7,7),'uint8'))>0]=(0,0,255)
        rows.append([mini(off),mini(on),mini(dots)])
    print('water',stats)
    sheet(rows,'water.jpg')
    cv2.imwrite(str(dest/'water_zoom.png'),cv2.resize(np.vstack(zoom),None,fx=3,fy=3,interpolation=0))
    return stats
def section(label,start):
    seq=[];rows=[];last=None
    for f in range(start,start+12):
        off,on=pair(label+'_%04d'%f)
        if f in (start,start+5,start+11):
            boost=np.clip((on.astype('float32')-off)*12.,0,255).astype('uint8')
            rows.append([mini(off),mini(on),mini(boost)])
        a,b=y(off),y(on)
        diff=sm(b-a)
        item=dict(f=f,off=float(a.mean()),on=float(b.mean()),lift=float(diff.mean()),p99=float(np.percentile(diff,99)))
        if last is not None:
            d=diff-last
            item.update(local_rms=float(np.sqrt(np.mean(d**2))),step=float(np.abs(d.mean())),local_p99=float(np.percentile(np.abs(d),99)))
        last=diff
        seq.append(item)
    sheet(rows,label+'.jpg')
    summary={'average_lift':float(np.mean([i['lift'] for i in seq])),'max_lift':max(i['lift'] for i in seq)}
    for k in ['step','local_rms','local_p99']:summary['max_'+k]=max(i[k] for i in seq[1:])
    print(label,summary)
    return dict(summary=summary,frames=seq)
if __name__=='__main__':
    report={}
    if (dest/'clamp_0050/glow.png').exists():report['water']=water()
    if (dest/'open_0012/glow.png').exists():report['f1_12']=section('open',1)
    if (dest/'bird_0611/glow.png').exists():report['f600_611']=section('bird',600)
    (here/'out/bloom_check.json').write_text(json.dumps(report,indent=2))
