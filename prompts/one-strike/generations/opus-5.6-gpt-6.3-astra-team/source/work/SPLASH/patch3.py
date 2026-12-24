p='work/SPLASH/sph.py';s=open(p).read()
def R(a,b,n=1):
    global s
    assert s.count(a)>=1,(a,s.count(a)); s=s.replace(a,b) if n==0 else s.replace(a,b,n)
# per particle mass fraction mu
R("H:float,M:float,c2:float,pr:wp.array(dtype=float)):","H:float,M:float,c2:float,pr:wp.array(dtype=float),mu:wp.array(dtype=float)):")
R("r+=M*wcub(l,H)","r+=M*mu[j]*wcub(l,H)")
R("n+=d*(dcub(l,H)/l*M/1000.0)","n+=d*(dcub(l,H)/l*M*mu[j]/1000.0)")
R("G:float,c:float,alpha:float):","G:float,c:float,alpha:float,mu:wp.array(dtype=float)):")
R("K=2000.0/(rho[i]+rho[j])","K=2000.0/(rho[i]+rho[j]);mj=M*mu[j]; tk=wp.min(1.0/wp.max(mu[i],0.05),5.0)*wp.max(wp.min(rho[i]/1000.0,1.0),0.25)")
R("acc-=n*(G*K*M*coh(l,H)); acc-=(nrm[i]-nrm[j])*(G*K*0.06)","acc-=n*(G*wp.min(K,2.0)*M*coh(l,H)*tk*wp.min(mu[j]*4.0,1.0)); acc-=(nrm[i]-nrm[j])*(G*wp.min(K,2.0)*0.06)")
R("p=pi*2.0; rm=ri; al=0.03","p=pi*2.0; rm=ri; al=0.03; mj=M")
R("acc-=n*(M*p*g)","acc-=n*(mj*p*g)")
R("a.c**2,pr],device=D)","a.c**2,pr,mu],device=D)");R("a.c,a.visc],device=D)","a.c,a.visc,mu],device=D)")
# split kernel
R("R,T=xf(0); sol=","""@wp.kernel
def split(grid:wp.uint64,x:wp.array(dtype=wp.vec3),v:wp.array(dtype=wp.vec3),rest:wp.array(dtype=wp.vec3),kind:wp.array(dtype=int),mu:wp.array(dtype=float),H:float,dx:float,cnt:wp.array(dtype=int),cap:int,seed:int,mumin:float):
    i=wp.hash_grid_point_id(grid,wp.tid())
    if kind[i]!=0 or mu[i]<mumin*2.0: return
    p=x[i]
    if p[2]<0.004: return
    n=int(0);m=wp.vec3(0.0,0.0,0.0);C=wp.mat33(0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0);RR=1.4*H;n1=int(0)
    for j in wp.hash_grid_query(grid,p,RR):
        d=x[j]-p;l=wp.length(d)
        if l<RR and kind[j]==0:
            n+=1;m+=d;C+=wp.outer(d,d)
            if l<H: n1+=1
    if n1>11 or n<7: return                       # dense enough / ligament or drop
    fn=float(n);m=m/fn;C=C*(1.0/fn)-wp.outer(m,m)
    U=wp.mat33();sg=wp.vec3();Vv=wp.mat33();wp.svd3(C,U,sg,Vv)
    if sg[1]<0.22*sg[0] or sg[2]>0.12*sg[1]: return   # only flat, two-dimensional neighbourhoods
    if wp.length(m)>0.32*RR: return               # rim: leave it, it must bead up
    q=rest[i]*55.0;lim=mumin*(1.0+5.0*wp.max(0.0,wp.sin(q[0]*1.3+q[2]*4.0)*wp.sin(q[1]*0.9+1.7*q[2]+1.0)-0.35))
    if mu[i]<lim*2.0: return
    k=wp.atomic_add(cnt,0,1)
    if k>=cap: return
    st=wp.rand_init(seed,i);a=wp.randf(st)*6.2831853;e=wp.vec3(U[0,0],U[1,0],U[2,0])*wp.cos(a)+wp.vec3(U[0,1],U[1,1],U[2,1])*wp.sin(a)
    mu[i]=mu[i]*0.5;mu[k]=mu[i];x[i]=p+e*(0.33*dx);x[k]=p-e*(0.33*dx);v[k]=v[i];rest[k]=rest[i];kind[k]=0
@wp.kernel
def gatherf(ids:wp.uint64,a:wp.array(dtype=float),b:wp.array(dtype=float)):
    b[wp.tid()]=a[wp.hash_grid_point_id(ids,wp.tid())]
R,T=xf(0); sol=""")
a=s.index("V=lambda z:");b=s.index("grid=wp.HashGrid(")
s=s[:a]+"""CAP=N+int(a.extra*N); 
def V(z):
    b=np.full((CAP,3),(0,0,-9.),np.float32);b[:len(z)]=z;return wp.array(b,dtype=wp.vec3,device=D)
bigk=np.full(CAP,3,np.int32);bigk[:N]=kind
X0=V(np.concatenate([fl,sol]));REST=V(np.concatenate([fl,solid]));V0=V(np.concatenate([v0,np.zeros_like(solid)]));KD=wp.array(bigk,dtype=int,device=D);MU=wp.full(CAP,1.,dtype=float,device=D)
B3=wp.zeros(CAP,dtype=wp.vec3,device=D);BI=wp.zeros(CAP,dtype=int,device=D);BF=wp.zeros(CAP,dtype=float,device=D);F_=wp.zeros(CAP,dtype=wp.vec3,device=D);NR=wp.zeros(CAP,dtype=wp.vec3,device=D);RH=wp.full(CAP,1000.,dtype=float,device=D);PR=wp.zeros(CAP,dtype=float,device=D);cnt=wp.array([N],dtype=int,device=D)
def views(n):
    global x,rest,v,kd,mu,b3,bi,bf,f,nrm,rho,pr
    x,rest,v,kd,mu,b3,bi,bf,f,nrm,rho,pr=[q[:n] for q in (X0,REST,V0,KD,MU,B3,BI,BF,F_,NR,RH,PR)]
views(N)
"""+s[b:]
R("wp.copy(kd,bi); grid.build(x,H)","""wp.copy(kd,bi); wp.launch(gatherf,N,[grid.id,mu,bf],device=D); wp.copy(mu,bf); grid.build(x,H)
        if s%25==0 and t>.004 and a.mumin<1:
            wp.launch(split,N,[grid.id,X0,V0,REST,KD,MU,H,dx,cnt,CAP,s,a.mumin],device=D); N=min(int(cnt.numpy()[0]),CAP); cnt.fill_(N); views(N); grid.build(x,H)""")
R("v=Ve[ok].astype(np.float16))","v=Ve[ok].astype(np.float16),mu=mu.numpy()[kk][ok].astype(np.float16))")
R("vmax=","N={N/1e6:.2f}M vmax=")
R("A('--d0',","A('--mumin',type=float,default=.08);A('--extra',type=float,default=.5);A('--d0',")
open(p,'w').write(s)
p='work/SPLASH/mesh.py';s=open(p).read()
R("dt:wp.array(dtype=float),rad:wp.array(dtype=float)):\n    i=","dt:wp.array(dtype=float),rad:wp.array(dtype=float),mu:wp.array(dtype=float),cmin:float):\n    i=")
R("dt[i]=1.0; rad[i]=h*0.62;","sm=wp.pow(wp.max(mu[i],0.02),0.33333); G[i]=wp.identity(n=3,dtype=float)*(1.0/(h*0.62*sm)); dt[i]=1.0/mu[i]; rad[i]=h*0.62*sm;")
R("c=wp.clamp(c/k,0.42,1.45)","c=wp.clamp(c/k,0.42,1.45)\n    ce=wp.max(c*mu[i],wp.min(c,cmin)); fl=c/ce/ wp.max(mu[i],0.01); c=ce; fl=fl*mu[i]")
R("dt[i]=1.0/(a*b*c);","dt[i]=1.0/(a*b*c)*wp.max(mu[i],wp.min(1.0,cmin/0.42*1.0))/wp.max(mu[i],0.01);")
s=s.replace("\n    ce=wp.max(c*mu[i],wp.min(c,cmin)); fl=c/ce/ wp.max(mu[i],0.01); c=ce; fl=fl*mu[i]","\n    c0=c; c=wp.max(c*mu[i],wp.min(c,cmin)); gain=(c/c0)/mu[i]")
s=s.replace("dt[i]=1.0/(a*b*c)*wp.max(mu[i],wp.min(1.0,cmin/0.42*1.0))/wp.max(mu[i],0.01);","dt[i]=gain/(a*b*c);")
R("k*dt[i]*e*e*e","k*mu[i]*dt[i]*e*e*e");R("rad:wp.array(dtype=float),o:wp.vec3","rad:wp.array(dtype=float),mu:wp.array(dtype=float),o:wp.vec3")
R("SUP,xo,G,dt,rad],device=D)","SUP,xo,G,dt,rad,mu,1.1*vox/SUP],device=D)");R("xo,G,dt,rad,wp.vec3(*o)","xo,G,dt,rad,mu,wp.vec3(*o)")
R("N=len(X)\n","N=len(X);mu=wp.array(z['mu'].astype(np.float32) if 'mu' in z else np.ones(N,np.float32),dtype=float,device=D)\n")
open(p,'w').write(s)
p='work/SPLASH/step.py';s=open(p).read().replace("VZ,FWD,PITCH,Z0,DEPTH,GAP=4.0","VZ,FWD,PITCH,Z0,DEPTH,GAP=3.4");open(p,'w').write(s)
