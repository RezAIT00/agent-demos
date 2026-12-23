"""Camera and motion measurements. All image coordinates in 960 x 540 source unless stated."""
from review_motion import *
import csv
def proj(cam):
    data=cam['frames']
    m=np.array([k['matrix'] for k in data])
    width=np.array([k['width_at_aim'] for k in data])
    def project(xyz):
        p=np.einsum('ni,nij->nj',(np.array(xyz)-m[:,:3,3]),m[:,:3,:3])
        return [960,540]+p[:,:2]/p[:,2,None]*[-1920/.72,1920/.72]
    nest=project((0,0,.70))
    diameter=np.linalg.norm(project((.09,0,.70))-project((-.09,0,.70)),axis=1)
    delta=np.diff(nest,axis=0)
    vel=np.linalg.norm(np.diff(m[:,:3,3],axis=0),axis=1)
    dv=np.diff(np.log(diameter))*100
    print('Camera f, m/frame, nest xy, px diam., change %, width, focus, fstop')
    for f in [366,380,390,397,403,410,415,420,425,430,435,440,445,450,455,460,465,470,475,480,486,490]:
        print(f,round(vel[f-2],4),np.round(nest[f-1],1),round(diameter[f-1],1),round(dv[f-2],3),round(width[f-1],3),data[f-1]['focus'],data[f-1]['fstop'])
    fg=np.arange(397,487)
    for v in (vel,dv,np.linalg.norm(delta,axis=1)):
        print('peak',fg[v[fg-2].argmax()], round(v[fg-2].max(),4))
    return nest,diameter
def clouds(series,frs,step,tag):
    # Template correlation in the upper right, away from helmet and horizon.
    # Median signed horizontal displacement is in output px per film frame.
    vals=[]
    for f in frs:
        a,b=series[f],series[f+step]
        pts=[]
        for x in (578,670,765):
            for y in (14,55):
                q=a[y:y+56,x:x+124]
                r=b[y-14:y+70,x-90:x+214]
                v=c.matchTemplate(r,q,c.TM_CCOEFF_NORMED)
                _,corr,_,(dx,dy)=c.minMaxLoc(v)
                if corr>.78 and abs(dx-90)<89:
                    pts.append((dx-90,dy-14,corr))
        if pts:
            dx,dy,corr=np.median(pts,axis=0)
            vals.append((f,dx*2/step,dy*2/step,corr))
    print('Cloud field',tag)
    for lo,hi in [(175,191),(191,201),(201,213),(213,227),(227,243),(243,253),(253,261)]:
        part=[row[1:] for row in vals if lo<=row[0]<hi]
        if part: print(lo,hi,'median shift',np.round(np.median(part,axis=0),2),'n',len(part))
    print('f / dx',[(f,round(float(x),1)) for f,x,y,corr in vals])
def residual(seq,frames,box):
    x,y,w,h=box; arr=[]
    gx,gy=np.meshgrid(np.arange(w,dtype=np.float32),np.arange(h,dtype=np.float32))
    def roi(f):
        return seq[f][y:y+h,x:x+w].copy()
    def sample(a,b):
        flow=c.calcOpticalFlowFarneback(a,b,None,.5,3,17,3,5,1.1,0)
        aligned=c.remap(b,gx+flow[:,:,0],gy+flow[:,:,1],c.INTER_CUBIC,borderMode=c.BORDER_REFLECT_101).astype('f')
        return aligned,flow
    for f in frames:
        md=roi(f);p,fp=sample(md,roi(f-2));n,fn=sample(md,roi(f+2))
        ok=(np.linalg.norm(fp+fn,axis=-1)<.75)
        ok[:5,:]=ok[-5:,:]=False;ok[:,:5]=ok[:,-5:]=False
        # A temporal extremum must be above or below BOTH neighbours after local motion compensation.
        d=np.maximum(np.maximum(md-np.maximum(p,n),np.minimum(p,n)-md),0)
        good=d[ok]
        if good.size:
            arr.append((f,np.mean(good),np.percentile(good,95),np.mean(good>14)*100,np.mean(good>42)*100,np.mean(ok)))
    return np.array(arr)
def main():
    nest,diam=proj(cam)
    nest2,diam2=proj(live)
    print('max current vs v1 delta, px x,y,diam',np.max(abs(nest-nest2)[396:486],axis=0),np.max(abs(diam-diam2)[396:486]))
    seq={f:c.cvtColor(img,c.COLOR_BGR2GRAY) for f,img in extract().items()}
    clouds(seq,range(175,261,2),2,'v1 MP4')
    fixed={f:c.resize(c.imread(str(root/'seat10'/'tests'/'seed'/'fixed'/('%04d.png'%f)),0),(960,540),interpolation=c.INTER_AREA) for f in range(230,242)}
    clouds(fixed,range(230,241),1,'seat10 13:30:35 full-res')
    sheet({k:c.cvtColor(img,c.COLOR_GRAY2BGR) for k,img in fixed.items()},'newsky',range(230,242),2,(0,0,960,130),.9)
    with (reports/'shimmer.csv').open('w',newline='') as fp:
        w=csv.writer(fp)
        w.writerow(('sample','frame','mean','p95','over14_pct','over42_pct','share_valid'))
        for label,frames,box in [
            ('wire upper left',range(319,351,2),(5,5,210,155)),('wire between arm and ribs',range(319,351,2),(230,410,151,109)),
            ('early crown',range(331,357,2),(771,35,171,146)),('early fern',range(331,357,2),(799,334,151,157)),
            ('left crown',range(369,397,2),(7,15,202,133)),('right crown',range(369,397,2),(775,35,171,146)),
            ('left grass',range(369,397,2),(7,427,151,105)),('left fern',range(369,397,2),(34,384,133,89)),
            ('right fern',range(369,397,2),(785,321,95,85)),('visor',range(369,397,2),(315,70,132,78)),
            ('mist',range(369,397,2),(506,157,117,61)),('shoulder',range(369,397,2),(250,175,102,44)),
            ('push left grass',range(399,419,2),(4,408,86,98)),('push right crown',range(399,419,2),(792,41,133,107)),
            ('push fern',range(421,437,2),(885,360,69,149)),('push left crown',range(421,437,2),(5,6,140,60))]:
            data=residual(seq,frames,box)
            w.writerows([[label,*row] for row in data])
            print(label,'mean/p95, %>14 %>42 valid',np.round(np.median(data[:,1:],axis=0),3),'worst %>14',np.round(data[data[:,3].argmax(),[0,3]],2))
if __name__=='__main__':main()
