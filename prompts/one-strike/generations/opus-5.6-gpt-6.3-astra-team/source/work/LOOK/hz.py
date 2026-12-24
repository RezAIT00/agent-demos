import os,sys; os.environ['OPENBLAS_NUM_THREADS']='1'; sys.path.insert(0,'post')
import OpenEXR,numpy as np,cv2
def rd(p):
    with OpenEXR.File(p,separate_channels=True) as f: c={k:np.asarray(v.pixels).astype(np.float32) for q in f.parts for k,v in q.channels.items()}
    g=lambda s:next(c[k] for k in c if k.endswith(s))
    return np.stack([g('Combined.'+x) for x in 'RGB'],-1),g('Mist.Z'),g('Depth.Z')
sm=lambda a:cv2.resize(cv2.GaussianBlur(a,(0,0),6),(480,270),interpolation=cv2.INTER_AREA)
P={'S03':('S03_base_0035','S03_haze0_0035'),'S08':('S08_base_0033','S08_haze0_0033'),'S09':('S09_base_0061','S09_nohaze_0061'),'S10':('S10_base_0050','S10_haze0_0050')}
if __name__=='__main__':
    R=[]
    for s,(b,n) in P.items():
        A,m,z=rd(f'tmp/final/{b}.exr'); B,m2,z2=rd(f'tmp/final/{n}.exr'); D=sm(np.minimum(A,8))-sm(np.minimum(B,8)); zz=cv2.resize(np.minimum(z2,60),(480,270),interpolation=cv2.INTER_NEAREST)
        print(s,'mean base',A.mean((0,1)).round(4),'none',B.mean((0,1)).round(4))
        for a,c in ((0,1),(1,2),(2,4),(4,8),(8,14),(14,20),(20,40),(40,61)):
            k=(zz>=a)&(zz<c)
            if k.mean()>.005: print('  depth %2d-%2d  %4.1f%% dRGB'%(a,c,k.mean()*100),np.median(D[k],0).round(4),'p10/p90 G',np.percentile(D[k][:,1],(10,90)).round(4),'none',np.median(sm(B)[k],0).round(4))
        v=lambda a:(np.clip(a,0,1)**(1/2.2)*255)[...,::-1].astype(np.uint8)
        R.append(np.hstack([v(sm(A)*2),v(sm(B)*2),v(D*8),v(np.repeat(zz[...,None]/40,3,-1))]))
    cv2.imwrite('stills/LOOK/_peek.png',np.vstack(R))
