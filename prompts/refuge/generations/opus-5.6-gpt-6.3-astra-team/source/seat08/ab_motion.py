"""Track recorded motion, camera data, screen cues and their visual duration."""
from ab_review import *
def camera():
    old=read(OUT/'macroA2/camera.json')['frames'];new=read(OUT/'wide/camera.json')['frames'];tail=read(OUT/'birds/camera.json')['frames']
    frames=old[:108]+new[108:]+[]
    mat=np.array([row['matrix'] for row in frames])
    width=np.array([row['width_at_aim'] for row in frames])
    def project(v):
        p=np.einsum('ij,ijk->ik',np.array(v)-mat[:,:3,3],mat[:,:3,:3])
        return [960,540]+p[:,:2]/np.minimum(p[:,2,None],-.01)*[-1920/.72,1920/.72]
    diameter=np.linalg.norm(project((.09,0,.70))-project((-.09,0,.70)),axis=1)
    loc=project((0,0,.7))
    trans=np.linalg.norm(np.diff(mat[:,:3,3],axis=0),axis=-1)
    frame_width=np.diff(np.log(width))*100
    relsize=np.diff(np.log(diameter))*100
    focus=np.diff([q['focus'] for q in frames])
    for start,end in [(109,260),(410,486)]:
        fs=np.arange(start,end+1)
        for k,s in [('m/frame',trans),('FOV log-delta%',frame_width),('nest scale log-delta%',relsize),('focus m',focus)]:
            d=s[fs-2]
            print(k,start,end,'first/last/min/max f_min,f_max,peak delta',*(np.round(v,5) for v in (d[0],d[-1],d.min(),d.max(),fs[d.argmin()],fs[d.argmax()],np.max(abs(np.diff(d))))))
    for f in (108,109,125,135,141,150,157,167,181,195,221,260,397,410,427,439,452,467,478,486,487,505):
        print(f,'width, speed, nest/px, fstop',round(width[f-1],3),round(trans[f-2],4),round(diameter[f-1],1),frames[f-1]['fstop'])
    print('A/B cam join delta',np.max(abs(np.array(old[108]['matrix'])-mat[108])))
    print('B/C camera delta over f486-509',np.max(abs(np.array([row['matrix'] for row in tail])[485:509]-mat[485:509])))
def track(prev,a,b,f):
    # Sample decoded corners which stay well-tracked for three frames. Reject emerging edges and occlusion.
    p=c.goodFeaturesToTrack(a,420,.015,8,blockSize=5).reshape(-1,2)
    def tracks(img):
        q,ok,e=c.calcOpticalFlowPyrLK(a,img,p,None,winSize=(19,19),maxLevel=3)
        q2,ok2,e2=c.calcOpticalFlowPyrLK(img,a,q,None,winSize=(19,19),maxLevel=3)
        return q-p,(np.linalg.norm(q2-p,axis=1)<.5)&(ok[:,0]>0)&(ok2[:,0]>0)&(e[:,0]<14.)
    before,valid1=tracks(prev)
    after,valid2=tracks(b)
    ok=valid1&valid2
    # Mask the white line and the strip its motion uncovers at either side.
    line_positions=np.array([wipes[t-1] for t in (f-1,f,f+1)])*960
    if np.ptp(line_positions)>0:
        ok&=(p[:,0]<line_positions.min()-12)|(p[:,0]>line_positions.max()+12)
    if np.count_nonzero(ok)<8: return [f,int(ok.sum()),np.nan,np.nan,np.nan,np.nan,np.nan]
    vel=2*np.linalg.norm(after[ok],axis=1)
    acc=2*np.linalg.norm((after+before)[ok],axis=1)
    scale=c.estimateAffinePartial2D(p[ok],(p+after)[ok],method=c.RANSAC,ransacReprojThreshold=1.75)[0]
    return (f,ok.sum(),np.median(vel),np.median(acc),np.percentile(acc,90),(np.linalg.norm(scale[0,:2])-1)*100,np.mean(np.sum(after[ok]*before[ok],axis=1)>0))
def inspect():
    imgs={};direct={};tracks=[]; edge=[]; prev=[None,None];sets={}
    pulls=read(OUT/'macroA2'/'scene.json')['pull']
    with av.open(str(source)) as clip:
        v=clip.streams.video[0];v.thread_count=3
        for frame in clip.decode(v):
            f=round(frame.pts*frame.time_base*24)+1
            if f>509: break
            im=frame.to_ndarray(format='bgr24')
            a=c.resize(im,(960,540),interpolation=c.INTER_AREA)
            if 103<=f<=261 or 365<=f<=487:
                gray=c.cvtColor(a,c.COLOR_BGR2GRAY)
                if prev[0] is not None:
                    tracks.append(track(*prev,gray,f-1))
                prev=prev[1],gray
            else:prev=[None,None]
            if 65<=f<=105:
                pos=np.array(pulls[str(f)]['p'][:2])*[1920,1080]
                x,y=np.rint(pos).astype(int)
                sets[f]=im[y-110:y+110,x-228:x+105].copy()
                edge.append((f,*pos,wipes[f-1]*1920,pulls[str(f)]['mm']))
            if 487<=f<=495:
                patch=im[:555,:520].copy()
                img=patch.astype(np.int16)
                teal=(img[:,:,0]-img[:,:,2]>68)&(img[:,:,0]-img[:,:,1]>22)
                print('BLUE',f,int(teal.sum()),'maxB-R',np.max(img[:,:,0]-img[:,:,2]))
                direct[f]=patch
            if 480<=f<=492 or 125<=f<=145 or 291<=f<=302 or 390<=f<=399 or 333<=f<=341:
                imgs[f]=a
            if 0<wipes[f-1]<1:
                Y=c.cvtColor(im,c.COLOR_BGR2GRAY)
                curve=Y[::5,:].mean(0)
                # centre of the brightest 2.5 pixels, with fixed offset to remove surrounding image
                k=int(round(wipes[f-1]*1920))
                portion=np.clip(curve[k-3:k+3]-202.,0.,None)
                x=np.arange(k-3,k+3)+.5
                if np.sum(portion)>0: direct[f+1000]=np.average(x,weights=portion)
    grid(imgs,'approach',range(480,492),4,380)
    grid(imgs,'fast',range(125,145),4,325)
    grid(imgs,'sapling',range(293,301),4,252,(620,0,207,360))
    grid(imgs,'grass',range(333,342),3,395,(204,383,219,155))
    grid(imgs,'branches',range(390,400),5,292,(0,0,232,151))
    grid(sets,'point',list(range(68,104,2)),6,276)
    grid(direct,'bird_in',range(487,496),3,346)
    vals=np.array(tracks)
    np.savetxt(save/'tracking.csv',vals,delimiter=',',fmt='%.4f',header='f,n,med_speed_px,med_acc_px,p90_acc_px,scale_pct,frac_reverse')
    np.savetxt(save/'point.csv',np.array(edge),delimiter=',',fmt='%.4f',header='f,x,y,wipe,mm')
    print('mm peak and rest',max(edge,key=lambda e:e[-1]))
    for start,end in [(105,110),(109,154),(155,181),(182,260),(367,396),(397,409),(410,444),(445,486)]:
        group=vals[(vals[:,0]>=start)&(vals[:,0]<=end)]
        print('tracking f',start,end,'n min',int(group[:,1].min()),'median / max speed, acc maximized at, p90acc max',round(np.median(group[:,2]),2),round(np.max(group[:,2]),2),np.round(group[np.argmax(group[:,3]),:5],2),'min max scale pct',np.round([group[:,5].min(),group[:,5].max()],3))
    x=np.array([direct.get(f+1000,round(wipes[f-1])*1920) for f in range(1,510)])
    print('Wipe centroid max discrepancy px',np.max(abs(x-np.array(wipes[:509])*1920)))
    for start,end in [(56,78),(78,89),(89,109),(260,289),(317,334),(334,353),(353,367),(486,509)]:
        vals=x[start-1:end]
        dx=np.diff(vals)
        print('WIPE',start,end,'x1, x2, step min, step max, times',np.round([vals[0],vals[-1],dx.min(),dx.max(),(end-start)/24],3))
    print('Done')
if __name__=='__main__':
    camera()
    inspect()
