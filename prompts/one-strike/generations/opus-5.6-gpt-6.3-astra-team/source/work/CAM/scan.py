import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import sys,glob,numpy as np,cv2; cv2.setNumThreads(1); k=sys.argv[1]; F=sorted(glob.glob(f'render/graded/{k}/[0-9]*.png')); T=[];S=[]
for p in F:
    a=cv2.cvtColor(cv2.imread(p,1),cv2.COLOR_BGR2GRAY); T.append(cv2.resize(a,(240,135),interpolation=cv2.INTER_AREA).astype(np.float32)); m=cv2.medianBlur(a,5); S.append(int(((a.astype(int)-m)>110).sum()))
T=np.array(T); n=[int(os.path.basename(p)[:4]) for p in F]; m=T.mean((1,2)); d=np.sqrt(((T[1:]-T[:-1])**2).mean((1,2))); c=T[1:-1]-(T[:-2]+T[2:])/2; o=np.sqrt((c**2).mean((1,2))); S=np.array(S)
med=lambda v:np.array([np.median(v[max(0,i-5):i+6]) for i in range(len(v))])
print(k,len(F),'frames | gaps',[a for a,b in zip(n,n[1:]) if b-a!=1],'| mean %.0f..%.0f'%(m.min(),m.max()),'| stuck',[n[i+1] for i in np.where(d<.05)[0]],'| odd one out',[(n[i+1],round(float(o[i]),1)) for i in np.where(o>2.2*med(o)+.4)[0]],'| brightness steps >6 %',[(n[i+1],f'{m[i]:.0f}>{m[i+1]:.0f}') for i in np.where(np.abs(np.diff(m))/m[:-1]>.06)[0]][:12],'| hot pixels med %d max %d @%d'%(np.median(S),S.max(),n[int(S.argmax())]))
