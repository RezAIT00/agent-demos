import numpy as np, json, sys
from scipy.optimize import least_squares

def rrect(w,d,r,n=60):
    pts=[]
    corners=[(w/2-r,d/2-r,0),(-(w/2-r),d/2-r,90),(-(w/2-r),-(d/2-r),180),(w/2-r,-(d/2-r),270)]
    for k,(cx,cz,a0) in enumerate(corners):
        for i in range(n+1):
            a=np.radians(a0+90*i/n); pts.append((cx+r*np.cos(a),cz+r*np.sin(a)))
        nx,nz,_=corners[(k+1)%4]; a1=np.radians(a0+90)
        s=np.array((cx+r*np.cos(a1),cz+r*np.sin(a1))); e=np.array((nx+r*np.cos(a1),nz+r*np.sin(a1)))
        for i in range(1,n):
            pts.append(tuple(s+(e-s)*i/n))
    pts.append(pts[0]); return np.array(pts)

def lookat(pos,tgt):
    f=tgt-pos; f/=np.linalg.norm(f); up=np.array([0,1,0.])
    s=np.cross(f,up); s/=np.linalg.norm(s); u=np.cross(s,f)
    return s,u,f

def project(P,cam):
    pos,tgt,fov=cam
    s,u,f=lookat(pos,tgt); q=P-pos
    x=q@s; y=q@u; z=q@f
    fp=540/np.tan(np.radians(fov)/2)
    return np.stack([960+fp*x/z, 540-fp*y/z],1)

def model(p):
    dist,el,fov,tx,ty,tz,yaw,depth,rc,hr,slope=p
    el=np.radians(el); yaw=np.radians(yaw)
    tgt=np.array([tx,ty,tz]); pos=tgt+dist*np.array([0,np.sin(el),np.cos(el)])
    W=1000.0
    rim=rrect(W,depth,rc); bot=rrect(W-2*slope,depth-2*slope,max(rc-slope*0.7,5))
    c,s=np.cos(yaw),np.sin(yaw)
    def to3(a,h):
        x=a[:,0]; z=a[:,1]; return np.stack([c*x+s*z, np.full(len(x),h), -s*x+c*z],1)
    return (pos,tgt,fov), to3(rim,hr), to3(bot,0.0)

def segdist(pts,poly):
    a=poly[:-1]; b=poly[1:]; ab=b-a; L=(ab**2).sum(1)+1e-9
    out=[]
    for p in pts:
        t=np.clip(((p-a)*ab).sum(1)/L,0,1); q=a+ab*t[:,None]; d=q-p; j=np.argmin((d**2).sum(1)); out.append(d[j])
    return np.array(out)

def fit(obs, init, fixed={}, extra=None, verbose=True):
    keys=['dist','el','fov','tx','ty','tz','yaw','depth','rc','hr','slope']
    free=[i for i,k in enumerate(keys) if k not in fixed]
    full=np.array([fixed.get(k,init[i]) for i,k in enumerate(keys)],float)
    def res(q):
        p=full.copy(); p[free]=q
        cam,rim,bot=model(p); R=project(rim,cam); B=project(bot,cam)
        out=[]
        for kind,pts in obs.items():
            pts=np.array(pts,float)
            if kind in ('rim_front','rim_back'): out.append(segdist(pts,R).ravel())
            elif kind=='bot': out.append(segdist(pts,B).ravel())
            elif kind=='rim_left':
                i=np.argmin(R[:,0]); out.append((R[i]-pts[0])*2.0)
            elif kind=='rim_right':
                i=np.argmax(R[:,0]); out.append((R[i]-pts[0])*2.0)
            elif kind=='bot_low':
                i=np.argmax(B[:,1]); out.append((B[i]-pts[0])*1.0)
        # soft priors
        pr=[(p[2]-24)*0.8,(p[8]-90)*0.05,(p[10]-30)*0.1,(p[9]-45)*0.1,(p[7]-700)*0.01]
        out.append(np.array(pr))
        return np.concatenate(out)
    lb=np.array([500,1,8,-800,-400,-600,-60,300,30,15,5.]); ub=np.array([20000,60,55,800,400,600,60,1200,250,90,90.])
    best=None
    for yaw0 in [init[6], init[6]+10, init[6]-10]:
        x0=full.copy(); x0[6]=yaw0 if 'yaw' not in fixed else full[6]
        s=least_squares(res,np.clip(x0[free],lb[free]+1e-3,ub[free]-1e-3),bounds=(lb[free],ub[free]),loss='soft_l1',f_scale=4,max_nfev=400)
        if best is None or s.cost<best.cost: best=s
    p=full.copy(); p[free]=best.x
    if verbose:
        r=res(best.x)[:-5]; print('rms px',np.sqrt(np.mean(r**2)).round(2)); print({k:round(float(v),2) for k,v in zip(keys,p)})
    return dict(zip(keys,[float(v) for v in p]))

def draw(frame,p,out):
    from PIL import Image, ImageDraw
    im=Image.open('frames/f%04d.png'%(frame+1)).convert('RGB'); d=ImageDraw.Draw(im)
    cam,rim,bot=model([p[k] for k in ['dist','el','fov','tx','ty','tz','yaw','depth','rc','hr','slope']])
    for poly,col in [(rim,(0,255,255)),(bot,(255,0,255))]:
        q=project(poly,cam); d.line([tuple(v) for v in q],fill=col,width=2)
    im.save(out)

if __name__=='__main__':
    obs63={
     'rim_front':[(200,782),(300,795),(450,820),(600,842),(750,850),(850,849),(960,837),(1210,800),(1410,775),(1610,745)],
     'rim_back':[(195,744),(300,739),(385,737),(1560,716),(1650,718),(1740,720)],
     'rim_left':[(142,765)], 'rim_right':[(1780,732)],
     'bot':[(215,817),(350,860),(500,887),(650,915),(750,926),(850,927),(950,922),(960,915),(1200,875),(1460,825),(1685,790)],
    }
    init=[3000,10,24,0,60,0,20,700,90,45,30]
    p=fit(obs63,init)
    draw(63,p,'crops/fit63.png')
    json.dump({'63':p},open('tray_fit.json','w'))
