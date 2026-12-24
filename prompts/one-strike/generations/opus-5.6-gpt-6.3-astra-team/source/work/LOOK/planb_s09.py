"""PLAN B, not applied: A's sash in S09 looks like a bare arm. planb_s09.py FRAMES|all [--write]   without --write: only stills/LOOK/planb_S09.png
Tracked soft mask; only the smooth cloth under the drops goes down (-1.6 stops, less blue), drops and spray keep their light. Works on the linear EXR, then the normal grade."""
import sys; sys.path.insert(0,'post'); import grade as G,cv2,numpy as np,os
cv2.setNumThreads(1)
K={104:[(70,105),(90,55),(130,35),(240,95),(390,85),(390,135),(260,140),(150,125)],112:[(75,155),(95,110),(140,65),(290,125),(380,155),(375,205),(250,195),(150,175)],120:[(85,200),(125,115),(180,105),(310,170),(400,160),(400,235),(270,255),(150,225)],
 128:[(85,250),(135,160),(210,145),(320,225),(375,235),(355,305),(230,325),(115,290)],134:[(80,295),(135,185),(215,170),(330,275),(355,285),(335,365),(210,375),(105,335)],140:[(75,315),(135,200),(230,190),(320,285),(345,320),(330,405),(220,425),(105,370)],
 148:[(65,350),(115,230),(225,210),(330,320),(362,350),(335,445),(200,455),(100,430)],156:[(95,355),(170,240),(250,215),(345,320),(385,360),(355,455),(240,460),(115,455)]}
GAIN=np.float32([.10,.085,.07])
def fix(a,f):
    n=sorted(K); P=np.array([[np.interp(f,n,[K[k][i][c] for k in n])*1.2+(540 if c else 0) for c in (0,1)] for i in range(8)]); st=np.interp(f,(97,107),(0,1))
    if st==0: return a
    M=np.zeros(a.shape[:2],np.float32); cv2.fillPoly(M,[P.round().astype(np.int32)],1); M=cv2.dilate(M,np.ones((9,9),np.uint8)); M=cv2.GaussianBlur(M,(0,0),14)*st
    s=cv2.resize(a,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA); b=np.stack([cv2.medianBlur(np.ascontiguousarray(s[...,c]),5) for c in range(3)],-1); b=cv2.resize(cv2.GaussianBlur(b,(0,0),1),(a.shape[1],a.shape[0]),interpolation=cv2.INTER_LINEAR)
    return a-np.minimum(a,b)*(1-GAIN)*M[...,None]
if __name__=='__main__':
    F=range(98,157) if sys.argv[1]=='all' else [int(x) for x in sys.argv[1].split(',')]; R=[]; w='--write' in sys.argv
    for f in F:
        p=f'render/frames/S09/{f:04d}.exr'; a,m=G.read(p); d=G.DEPTH.get(p); o=G.grade(fix(a,f),m,'S09',f,None,d)
        if w: q=f'render/graded/S09/{f:04d}.png'; cv2.imwrite(q+'.t.png',o,[cv2.IMWRITE_PNG_COMPRESSION,2]); os.replace(q+'.t.png',q)
        else: R.append(np.hstack([cv2.resize(x[540:,:960],(800,450),interpolation=cv2.INTER_AREA) for x in (cv2.imread(f'render/graded/S09/{f:04d}.png'),o)]))
    if R: cv2.imwrite('stills/LOOK/planb_S09.png',np.vstack(R))
