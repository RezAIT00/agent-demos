import numpy as np, bpy, armour_kit as K, lmats, math
from common import P as PP
D=np.load(PP('work','LEGS','legR.npz')); Z,RR,CC,F2,G2=[D[k] for k in ('z','R','C','f','g')]; NTH=RR.shape[1]; DEG=math.pi/180
nz=K.nz; sst=K.sst
def bi(A,z,th):
    i=np.clip((z-Z[0])/.01,0,len(Z)-1.001); j=(th/(2*np.pi)*NTH)%NTH; a=i.astype(int); b=j.astype(int)%NTH; fa=i-a; fb=j-np.floor(j); b2=(b+1)%NTH
    return (A[a,b]*(1-fa)+A[a+1,b]*fa)*(1-fb)+(A[a,b2]*(1-fa)+A[a+1,b2]*fa)*fb
HANG=np.maximum.accumulate(RR[::-1],0)[::-1]              # cloth hangs from the widest point above
def pt(th,z,off,A=RR):
    th,z,off=np.broadcast_arrays(np.asarray(th,float),np.asarray(z,float),np.asarray(off,float)); r=bi(A,z,th)+off
    c=np.stack([np.interp(z,Z,CC[:,k]) for k in (0,1)],-1); d=np.cos(th)[...,None]*F2+np.sin(th)[...,None]*G2
    return np.concatenate([c+d*r[...,None],z[...,None]],-1)
def nrm(th): return np.concatenate([np.cos(th)[...,None]*F2+np.sin(th)[...,None]*G2,np.zeros(np.shape(th)+(1,))],-1)
def mirror(mb,side):
    if side=='R': mb.v=[v*np.array([-1,1,1.]) for v in mb.v]; mb.f=[np.where((f[:,3]==f[:,2])[:,None],f[:,[1,0,2,2]],f[:,::-1]) for f in mb.f]
def rings(mb,mat,C,N,U,r=.0027,rr=.00055,k=3,m=9):
    """C centres, N ring axes, U in-plane x axis"""
    C,N,U=map(np.asarray,(C,N,U)); V=np.cross(N,U); a=np.arange(m)/m*2*np.pi; b=np.arange(k)/k*2*np.pi; S=len(C)
    e=U[:,None]*np.cos(a)[None,:,None]+V[:,None]*np.sin(a)[None,:,None]
    X=C[:,None,None]+e[:,:,None]*(r+rr*np.cos(b))[None,None,:,None]+N[:,None,None]*(rr*np.sin(b))[None,None,:,None]
    i=np.arange(S*m*k).reshape(S,m,k); j=np.roll(i,-1,1); q=np.roll(i,-1,2); w=np.roll(j,-1,2)
    mb.add(X,np.stack([i,j,w,q],-1).reshape(-1,4),mat,rnd=np.repeat(np.random.rand(S),m*k),wear=.4)
def suneate(col,suit,side,seed):
    rs=np.random.RandomState(seed); np.random.seed(seed); M=K.mats(suit); mb=K.MB(); IN=-1   # negative theta = inner side of the leg
    zt,zb=.462,.122
    # cloth backing
    th=np.linspace(-122,122,52)*DEG; zz=np.linspace(zt,zb-.012,40); TH,ZZ=np.meshgrid(th,zz,indexing='ij')
    of=.0135+.0016*K.wob(TH*3+ZZ*20,seed,2)+.0012*K.wob(TH*9-ZZ*30,seed+2,2); zq=ZZ+.004*K.wob(TH,seed+4,5)*(ZZ<.2)
    X=pt(TH,zq,of); uv=np.stack([TH*.085,ZZ],-1); K.solid(mb,lmats.asa(suit),X,.0028,nrm(TH),uv=uv)
    rim=np.concatenate([X[:,0],X[-1,1:],X[::-1,-1][1:],X[0,::-1][1:]]); K.tube(mb,M['leather'],rim[::2],.0030,k=7,step=.004)
    # dark cloth gaiter (kyahan) wound round the whole shin and calf, closes the back
    tg=np.linspace(0,2*np.pi,72,endpoint=False); zg=np.linspace(.474,.112,54); TH,ZZ=np.meshgrid(tg,zg,indexing='ij'); wr=.5+.5*np.sin(ZZ*150+TH*2.0+1.3*np.sin(TH*3+seed)); X=pt(TH,ZZ,.0088+.0016*wr**2+.0009*K.wob(TH*4+ZZ*30,seed+6,2)+.0045*sst(.135,.112,ZZ)); mb.grid(X[:,::-1].transpose(1,0,2),lmats.asa(suit,1),np.stack([TH*.055,ZZ],-1)[:,::-1].transpose(1,0,2),close=True)
    # splints
    angs=np.array([-94,-63,-32,-1,30,61,92.])+rs.normal(0,.8,7); wid=np.array([20,21,22,24,22,21,20.]); 
    ends=np.array([.262,.258,zb,zb-.004,zb,zb+.004,zb+.010])+rs.normal(0,.0025,7); tops=np.array([.448,.452,.456,.460,.456,.452,.446])+rs.normal(0,.0015,7); spl=[]
    for a,w,e,t in zip(angs,wid,ends,tops):
        u=np.linspace(-1,1,9); z=np.linspace(t,e,18); U,ZQ=np.meshgrid(u,z,indexing='ij'); tt=(a+U*w/2)*DEG
        o=.0185+.0048*np.sqrt(np.clip(1-(U*.93)**2,0,1))+.0045*sst(e+.022,e,ZQ)+.0014*K.wob(ZQ,seed+a,14)
        rad=bi(RR,ZQ,np.full_like(ZQ,a*DEG)); C=pt(tt,ZQ,o+.35*(rad-bi(RR,ZQ,tt)))
        L=K.Lame(C,thick=.0023,curl=.0022,rows=24,res=.0022,seed=int(rs.randint(9999)),dent=1.4); L.add(mb,M['lacquer']); spl.append((L,a,e,t))
        for fr in (.035,.36,.68,.97):                              # rivets
            p,n=L.at(L.L/2+rs.normal(0,.0004),L.H*fr); g=np.linspace(0,np.pi/2,5); ph=np.arange(9)/9*2*np.pi; x=nz(np.cross(n,[0,0,1.])); y=np.cross(n,x); rv=.0024
            V=p+rv*(np.cos(g)[:,None,None]*(np.cos(ph)[None,:,None]*x+np.sin(ph)[None,:,None]*y))+n*(np.sin(g)[:,None,None]*rv*.62-.0002); mb.grid(V[:,::-1],M['iron'],wear=.7,rnd=rs.rand(),close=True)
    # mail between the splints
    c=[];nn=[];uu=[]; c2=[];n2=[];u2=[]; pz=.0047
    for i in range(6):
        zlo=max(ends[i],ends[i+1]) if i!=1 else ends[1]; zlo=max(ends[i],ends[i+1]); am=(angs[i]+angs[i+1])/2; z=np.arange(zlo+.004,.446,pz)
        for q in (-1,0,1):
            zq=z+rs.normal(0,.0003,len(z))+(pz/2 if q else 0); r0=bi(RR,zq,np.full_like(zq,am*DEG))+.0195; tq=am*DEG+q*.0046/r0+rs.normal(0,.0003,len(z))/r0; p=pt(tq,zq,.0186+rs.normal(0,.0003,len(z))); n=nz(nrm(tq)+rs.normal(0,.16,(len(z),3))); x=nz(np.cross(n,[0,0,1.])); c.append(p);nn.append(n);uu.append(x)
            if q<1:   # links between columns
                p2=pt(tq+.0023/r0,zq+(pz/4 if q else -pz/4),.0188); t3=nz(np.cross(nrm(tq),[0,0,1.])*.9+np.array([0,0,.45*(1 if q else -1)])+rs.normal(0,.15,(len(z),3))); c2.append(p2);n2.append(nz(np.cross(t3,nrm(tq))));u2.append(t3)
    rings(mb,lmats.mail(suit),np.concatenate(c),np.concatenate(nn),np.concatenate(uu)); rings(mb,lmats.mail(suit),np.concatenate(c2),np.concatenate(n2),np.concatenate(u2),r=.0021,rr=.0005,k=3,m=8)
    # leather patch low on the inner side (stirrup leather)
    TH,ZZ=np.meshgrid(np.linspace(-112,-44,30)*DEG,np.linspace(.247,.126,26),indexing='ij'); X=pt(TH,ZZ,.0178+.0011*K.wob(TH*5+ZZ*30,seed+8,2)); K.solid(mb,M['leather'],X,.0022,nrm(TH),wear=sst(.12,0,np.minimum(np.minimum(TH-TH.min(),TH.max()-TH),np.minimum(ZZ-ZZ.min(),ZZ.max()-ZZ)*8)))
    # knee guard: padded hexagons stitched on cloth
    s=np.linspace(-1,1,116); q=np.linspace(0,1,74); S,Q=np.meshgrid(s,q,indexing='ij'); TH=S*82*DEG; z0=.447; zt_=.592-.050*np.abs(S)**2.6-.012*np.exp(-(S/.10)**2)*0
    ZZ=z0+(zt_-z0)*Q; a=TH*.102; b=ZZ-.45; hx=.0205; q3=math.sqrt(3); cand=[]
    for ox,oy in ((0,0),(hx/2,hx*q3/2)):
        i=np.round((a-ox)/hx); j=np.round((b-oy)/(hx*q3)); cand.append(np.stack([a-ox-i*hx,b-oy-j*hx*q3],-1))
    dd=np.where((cand[0]**2).sum(-1,keepdims=True)<(cand[1]**2).sum(-1,keepdims=True),*cand); hd=np.maximum.reduce([np.abs(dd[...,0]),np.abs(dd[...,0]*.5+dd[...,1]*q3/2),np.abs(dd[...,0]*.5-dd[...,1]*q3/2)]); ed=hx/2-hd
    bord=np.minimum(np.minimum(Q*.14,(1-Q)*(zt_-z0)),(1-np.abs(S))*.14); pad=.0034*sst(0,.0045,ed)*sst(.004,.010,bord)-.0008*np.exp(-((dd**2).sum(-1))/(.0022**2))*sst(.004,.010,bord)
    def kg(TH,ZZ,o): zc=np.minimum(ZZ,.60); return pt(TH*(1-.0),zc,.021+.018*sst(.46,.60,ZZ)+.012*sst(.5,1.4,np.abs(TH))*sst(.46,.60,ZZ)+o)
    KX=kg(TH,ZZ,pad+.0007*K.wob(a*60+b*40,seed+3,1)); K.solid(mb,lmats.kikko(suit),KX,.004,None if side=='x' else -K._normals(KX) if (K._normals(KX)*nrm(TH)).sum(-1).mean()<0 else K._normals(KX),uv=np.stack([a,b],-1),rnd=.3,wear=sst(.4,1.,pad/.0034)*.5)
    # stitching on the hexagon edges + little crosses
    zlim=lambda x:.592-.050*np.abs(x/(.102*82*DEG))**2.6-.45
    for ox,oy in ((0,0),(hx/2,hx*q3/2)):
        for i in range(-9,10):
            for j in range(-2,6):
                cx,cy=ox+i*hx,oy+j*hx*q3
                if abs(cx)>.137 or cy<-.004 or cy>zlim(cx)-.002: continue
                rad=hx/q3
                for e in range(3):
                    v0=np.array([cx+rad*math.sin(e*math.pi/3),cy+rad*math.cos(e*math.pi/3)]); v1=np.array([cx+rad*math.sin((e+1)*math.pi/3),cy+rad*math.cos((e+1)*math.pi/3)])
                    for f0 in (.10,.42,.74):
                        if rs.rand()<.05: continue
                        g=np.linspace(f0,f0+.22,5)[:,None]; w=v0*(1-g)+v1*g
                        if (np.abs(w[:,0])>.139).any() or (w[:,1]>zlim(w[:,0])-.006).any() or (w[:,1]<.003).any(): continue
                        K.tube(mb,lmats.thread(suit),kg(w[:,0]/.102,w[:,1]+.45,np.array([.0002,.0011,.0014,.0011,.0002])),.00055,k=5,step=.0012,wear=0)
                if cy>.006 and cy<zlim(cx)-.010 and abs(cx)<.13:
                    for an in (.5,2.1,3.7) if suit=='B' else (.79,2.36):
                        dx=np.array([math.cos(an),math.sin(an)])*.0026; w=np.array([cx,cy])+np.linspace(-1,1,5)[:,None]*dx; K.braid(mb,M['lace'],kg(w[:,0]/.102,w[:,1]+.45,.0027+np.array([-.001,.0009,.0012,.0009,-.001])),nrm(np.array([cx/.102]))[0],.0019,.0010,k=6)
    rim=np.concatenate([KX[:,-1],KX[-1,::-1][1:],KX[::-1,0][1:],KX[0,1:]]); K.cord(mb,M['cord'],rim[::3],r=.0030,ply=2)
    # join band + ties
    def band(z,off,w,mat,h=.002,t0=-180,t1=180,wv=.002):
        t=np.linspace(t0,t1,120)*DEG; zz=z+wv*K.wob(t,seed+z*50,2.2); r=bi(RR,zz,t)+off(t); r=np.maximum(r,np.convolve(np.r_[r[-6:],r,r[:6]],np.ones(13)/13,'same')[6:-6]); p=pt(t,zz,r-bi(RR,zz,t)); K.braid(mb,mat,p,nrm(t),w,h,step=.0016); return p
    band(.4535,lambda t:.0262+0*t,.010,M['lace'],.0024,-84,84,.0008)
    ov=lambda t:.0185+.0062*sst(2.0,1.75,np.abs(t))
    for z in (.428,.160):
        band(z,ov,.0125,M['lace']); band(z-.004,lambda t:ov(t)+.0024,.0125,M['lace'],wv=.003)
        ka=(-2.35 if rs.rand()<.6 else 2.5)+rs.normal(0,.1); p=pt(ka,z-.002,.026); n=nrm(np.array(ka)); x=np.cross([0,0,1.],n); q=np.array([0,0,1.])
        an=np.linspace(0,2*np.pi,12); K.braid(mb,M['lace'],[p+n*(.001+.005*math.sin(g))+x*.0075*math.cos(g)*.8+q*.004*math.sin(g*2) for g in an],n,.010,.0024)
        for sg in (1,-1):
            l=rs.uniform(.026,.036); K.braid(mb,M['lace'],[p+n*.003,p+x*sg*l*.5+q*.010+n*.008,p+x*sg*l+q*.002+n*.008,p+x*sg*l*.9-q*.012+n*.006,p+x*sg*l*.4-q*.006+n*.005,p+n*.004],n,.0095,.0018)
            l=rs.uniform(.045,.085); e=p+x*sg*(.012+l*.2)-q*l+n*.004; K.braid(mb,M['lace'],[p+n*.004,p+x*sg*.010-q*l*.3+n*.007,p+x*sg*.014-q*l*.7+n*.004,e],n,.0095,.0018); K.fray(mb,M['lace'],e,(0,0,-1),14,.012)
    mirror(mb,side); n=mb.faces(); o=mb.object(f'LEGS_{suit}_suneate.{side}',col,bone=f'shin.{side}'); print(o.name,n); return o
def haidate(col,suit,side,seed):
    rs=np.random.RandomState(seed+50); np.random.seed(seed+50); M=K.mats(suit); mb=K.MB(); ztop,zbot=1.0,.505
    t0,t1=-50*DEG,92*DEG
    def srf(f,z,o):    # f 0..1 across, hanging cloth with soft vertical folds
        th=t0+(t1-t0)*f; dn=sst(.96,.55,z); fold=.0035*dn*np.sin(f*21+seed+1.2*np.sin(z*9))+.0085*dn*np.sin(f*8.5+seed*2+z*6)+.003*np.sin(f*33+z*24+seed); flare=.016*dn
        h=.45*bi(HANG,np.minimum(z,.80),th)+.55*np.maximum(bi(RR,z,th),.080+0*th)+.004; return pt(th,z,h-bi(RR,z,th)+.034+flare*.4+fold+o)
    fr=np.linspace(0,1,70); zz=np.linspace(ztop,zbot,100); FR,ZZ=np.meshgrid(fr,zz,indexing='ij'); X=srf(FR,ZZ,.0006*K.wob(FR*40+ZZ*50,seed,1.)); wd=.33; Nn=K._normals(X); 
    if (Nn*nrm(t0+(t1-t0)*FR)).sum(-1).mean()<0: Nn=-Nn
    K.solid(mb,lmats.asa(suit),X,.0026,Nn,uv=np.stack([FR*wd,ZZ],-1))
    # five rows of small lacquered plates, laced
    rows=5; ph=.060; pit=.0465; lam=[]
    for r in range(rows):
        zt=.752-r*pit; u=np.linspace(.035,.965,40); v=np.linspace(0,1,8); U,V=np.meshgrid(u,v,indexing='ij'); zq=zt-ph*V+.0030*K.wob(U*6,seed+r*.3,1.2)
        C=srf(U,zq,.0105-.0052*V+.0006*r); lam.append(K.Lame(C,thick=.0021,curl=.0018,pitch=.0235 if suit=='A' else .0205,top='iyo',ridge=.0013,seed=int(rs.randint(9999)),var=1.6,rows=9))
    for L in lam: L.add(mb,M['lacquer'])
    for a,b in zip(lam[:-1],lam[1:]):
        if suit=='A': K.lace_sugake(mb,M['lace'],a,b,cols=(np.arange(7)+.5)/7,w=.0058,h=.0019,gap=.0075,seed=int(rs.randint(999)),broken=.05,step=.0016,k=8)
        else: K.lace_kebiki(mb,M['lace'],a,b,step=.0102,seed=int(rs.randint(999)),broken=.03)
    K.stitches(mb,M['lace'],lam[-1],t=ph*.62,step=.0085,slant=.0035); K.stitches(mb,M['lace'],lam[0],t=.012,step=.0085,slant=.0035)
    # leather/brocade border with a stitched edge, waist band
    def strip(pa,pb,mat,w,h): K.braid(mb,mat,pa,pb,w,h,step=.0025,k=10,relief=.0)
    zl=np.linspace(ztop,zbot,70)
    for f in (.012,.988): strip(srf(np.full(70,f),zl,.0022),nrm(np.full(70,t0+(t1-t0)*f)),M['leather'],.013,.0036)
    fl=np.linspace(.012,.988,60); strip(srf(fl,np.full(60,zbot+.004),.0022),nrm(t0+(t1-t0)*fl),M['leather'],.013,.0036); strip(srf(fl,np.full(60,.764),.004),nrm(t0+(t1-t0)*fl),M['leather'],.015,.0034)
    K.braid(mb,M['lace'],srf(fl,np.full(60,ztop-.008),.003),nrm(t0+(t1-t0)*fl),.024,.005,step=.0022)
    mirror(mb,side); n=mb.faces(); S=side
    def W(V): w=sst(.985,.80,V[:,2]); return {f'thigh.{S}':w,'pelvis':1-w}
    o=mb.object(f'LEGS_{suit}_haidate.{side}',col,weights=W,pivot=((.10 if side=='L' else -.10),-.10,.985)); print(o.name,n); return o
