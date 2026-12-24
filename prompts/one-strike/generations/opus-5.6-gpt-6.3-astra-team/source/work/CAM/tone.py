"""exposure per shot from the final graded frames (or best preview): display code values 0-255 (luma), and seen on a phone at 30 % brightness"""
import os; os.environ['OPENBLAS_NUM_THREADS']='1'
import sys,numpy as np,cv2; sys.path.insert(0,'post'); import edit as E
cv2.setNumThreads(1); S={k:E.source(k) for k in sorted(E.SH)}
def st(p,box=None):
    a=cv2.imread(p,1); 
    if a.shape[1]>960: a=cv2.resize(a,(960,540),interpolation=cv2.INTER_AREA)
    if box: h,w=a.shape[:2]; a=a[int(box[1]*h):int(box[3]*h),int(box[0]*w):int(box[2]*w)]
    y=(a@np.float32([.0722,.7152,.2126])).ravel(); l=(y/255)**2.2; return y.mean(),*np.percentile(y,[50,75,95,99]),l.mean()*100,(y<16).mean()*100, *(a.reshape(-1,3).mean(0)[::-1])
if __name__=='__main__':
    print('shot src        mean  p50  p75  p95  p99  lin%  <16%   R G B')
    for k,(n,d,kind) in S.items():
        q=sorted(d); q=[q[int(i)] for i in np.linspace(0,len(q)-1,min(12,len(q)))]; r=np.array([st(d[f]) for f in q]); m=r.mean(0); print(f"{k} {kind:6s} "+' '.join(f'{x:5.1f}' for x in m)+f"   first {r[0][0]:.0f}/{r[0][3]:.0f} last {r[-1][0]:.0f}/{r[-1][3]:.0f} (mean/p95)")
