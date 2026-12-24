"""Smoothness report for every camera: image-space speed (px/frame at 1080p) of the aim, dolly, focus (stops of log distance), lens. Prints peaks, jerk spikes, plateaus, hard ends. Writes a chart."""
import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import json, sys, numpy as np, cv2
def Rm(q):
    w,x,y,z=q.T; return np.stack([np.stack([1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],-1),np.stack([2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],-1),np.stack([2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)],-1)],-2)
def curves(k,d=None):
    d=d or json.load(open(f'core/cams/{k}.json')); F=d['f'][1:-1]; g=lambda n:np.array([e[n] for e in F],float); L=g('loc'); R=Rm(g('quat')); foc=g('focus'); lens=g('lens')
    px=1920*lens/36; r,u,f=R[:,:,0],R[:,:,1],-R[:,:,2]; dR=f[1:]-f[:-1]; pan=np.stack([(dR*r[:-1]).sum(1),(dR*u[:-1]).sum(1)],1)*px[:-1,None]; dL=L[1:]-L[:-1]; tr=np.stack([(dL*r[:-1]).sum(1),(dL*u[:-1]).sum(1)],1)/foc[:-1,None]*px[:-1,None]
    mv=pan+tr; dol=(dL*f[:-1]).sum(1)/foc[:-1]*960          # subject drift in frame ; edge growth from the push
    roll=(( r[1:]-r[:-1])*u[:-1]).sum(1)*960
    return dict(subj_x=mv[:,0],subj_y=mv[:,1],travel=np.linalg.norm(tr,axis=1),push=dol,zoom=np.diff(np.log(lens))*960,roll=roll,focus=np.diff(np.log(foc))*100)
if __name__=='__main__':
    K=sys.argv[1:] or [f'S{i:02d}' for i in range(1,11)]; pic=[]
    for k in K:
        C=curves(k); row=np.full((190,1500,3),18,np.uint8); cv2.putText(row,k,(4,16),0,.5,(80,220,255),1); print(k)
        cols=dict(subj_x=(90,90,255),subj_y=(90,255,90),travel=(255,160,60),push=(255,255,255),zoom=(200,80,200),roll=(0,200,255),focus=(160,160,160))
        for i,(n,v) in enumerate(C.items()):
            a=np.diff(v); j=np.diff(a); m=np.abs(v).max()
            if m<.05: continue
            w=int(np.abs(j).argmax()); print(f"  {n:7s} max {m:7.2f} @f{np.abs(v).argmax()+1:3d}  start {v[0]:7.2f} end {v[-1]:7.2f}  accel max {np.abs(a).max():6.2f}  jerk max {np.abs(j).max():6.2f} @f{w+2:3d}  jerk/speed {np.abs(j).max()/m:.2f}")
            y=95-v/m*85; x=60+np.arange(len(v))*1400/len(v); cv2.polylines(row,[np.stack([x,y],1).astype(np.int32)],False,cols[n],1,cv2.LINE_AA); cv2.putText(row,f'{n} {m:.1f}',(1300,14+i*13),0,.38,cols[n],1)
        pic.append(row)
    cv2.imwrite('tmp/cam/smooth.png',np.concatenate(pic)); print('chart tmp/cam/smooth.png')
