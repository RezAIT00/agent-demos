import numpy as np, json, re, cv2
from PIL import Image
from scipy.optimize import minimize
db=json.load(open('../project/src/text/traced.json'))
def polys(d):
    out=[];cur=None;pos=None
    for cmd,args in re.findall(r'([MLCZ])([^MLCZ]*)',d):
        v=[float(s) for s in args.split()]
        if cmd=='M': cur=[(v[0],v[1])];pos=cur[0]
        elif cmd=='L': pos=(v[0],v[1]);cur.append(pos)
        elif cmd=='C':
            p0=np.array(pos);c1=np.array(v[0:2]);c2=np.array(v[2:4]);p1=np.array(v[4:6])
            for t in np.linspace(0,1,7)[1:]:
                cur.append(tuple((1-t)**3*p0+3*(1-t)**2*t*c1+3*(1-t)*t*t*c2+t**3*p1))
            pos=tuple(p1)
        elif cmd=='Z': out.append(np.array(cur))
    return out
def raster(ps,sx,sy,tx,ty,W=480,H=270):
    m=np.zeros((H,W),np.uint8)
    for p in ps:
        one=np.zeros_like(m); q=(p*[sx,sy]+[tx,ty])/4; cv2.fillPoly(one,[np.round(q*16).astype(np.int32)],1,cv2.LINE_8,4); m^=one
    return m
def load(f): return np.asarray(Image.open('frames/f%04d.png'%(f+1)).convert('RGB')).astype(np.float32)
P=polys(db['whopper_red']['d'])
for f in [69,70,71,75,80,81,82]:
    im=load(f); col=np.median(im[:430][(im[:430,:,0]-im[:430,:,2]>80)&(im[:430,:,1]<90)],axis=0)
    tm=(np.linalg.norm(im-col,axis=2)<55).astype(np.uint8)
    tm[460:]=0
    tm=cv2.resize(tm*255,(480,270),interpolation=cv2.INTER_AREA)>127
    def loss(p):
        m=raster(P,p[0],p[0]*p[3],p[1],p[2]).astype(bool); m[115:]=0
        return 1-(m&tm).sum()/max(1,(m|tm).sum())
    best=None
    for s0,tx0 in [(1.0,0),(1.05,-40),(0.95,40),(1.1,-80)]:
        r=minimize(loss,[s0,tx0,0,1.0],method='Nelder-Mead',options={'maxiter':1500,'xatol':0.01,'initial_simplex':[[s0,tx0,0,1],[s0+0.08,tx0,0,1],[s0,tx0+40,0,1],[s0,tx0,30,1],[s0,tx0,0,1.08]]})
        if best is None or r.fun<best.fun: best=r
    s,tx,ty,k=best.x
    bx=db['whopper_red']['box']
    out=[bx[0]*s+tx,bx[1]*s*k+ty,bx[2]*s+tx,bx[3]*s*k+ty]
    print(f,'iou',round(1-best.fun,3),'sx',round(s,4),'sy',round(s*k,4),'box',[round(v,1) for v in out])
