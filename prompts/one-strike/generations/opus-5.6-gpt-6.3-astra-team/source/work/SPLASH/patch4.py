p='work/SPLASH/sph.py';s=open(p).read()
def R(a,b):
    global s
    assert a in s,a; s=s.replace(a,b,1)
R("c:float,alpha:float,mu:wp.array(dtype=float)):","c:float,alpha:float,mu:wp.array(dtype=float),xs:float):")
R("acc=wp.vec3(0.0,0.0,-9.81)","acc=wp.vec3(0.0,0.0,-9.81);sv=wp.vec3(0.0,0.0,0.0);sw=float(1.0)")
R("mj=M*mu[j];","mj=M*mu[j];wx=1.0-l/H;sv-=dv*wx;sw+=wx;")
R("    f[i]=acc","    if xi[2]>0.004: acc+=sv*(xs/sw)\n    f[i]=acc")
R("a.visc,mu],device=D)","a.visc,mu,a.xs],device=D)")
R("A('--nmax'","A('--xs',type=float,default=400.);A('--nmax'")
open(p,'w').write(s)
p='work/SPLASH/mesh.py';s=open(p).read()
R("grid.build(x,R);wp.launch(aniso","""
    grid.build(x,R)
    for _ in range(a.pre): wp.launch(presm,N,[grid.id,x,R,xo],device=D);wp.copy(x,xo);grid.build(x,R)
    wp.launch(aniso""")
R("@wp.kernel\ndef splat","""@wp.kernel
def presm(g:wp.uint64,x:wp.array(dtype=wp.vec3),R:float,xo:wp.array(dtype=wp.vec3)):
    i=wp.hash_grid_point_id(g,wp.tid());p=x[i];W=float(0.0);m=wp.vec3(0.0,0.0,0.0);n=int(0);C=wp.mat33(0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0)
    if p[2]<0.002: 
        xo[i]=p
        return
    for j in wp.hash_grid_query(g,p,R):
        l=wp.length(x[j]-p)
        if l<R: w=1.0-(l/R)*(l/R);W+=w;m+=x[j]*w;n+=1
    m=m/W
    if n<10:
        xo[i]=p
        return
    for j in wp.hash_grid_query(g,p,R):
        d=x[j]-m
        if wp.length(x[j]-p)<R: C+=wp.outer(d,d)
    U=wp.mat33();s=wp.vec3();Vv=wp.mat33();wp.svd3(C,U,s,Vv);nn=wp.vec3(U[0,2],U[1,2],U[2,2]);k=1.0-wp.smoothstep(0.15,0.5,s[2]/wp.max(s[1],1e-12))   # film: move only across the sheet
    xo[i]=p+nn*(wp.dot(m-p,nn)*k*0.9)
@wp.kernel
def splat""")
R("A('--lam'","A('--pre',type=int,default=2);A('--lam'")
open(p,'w').write(s)
