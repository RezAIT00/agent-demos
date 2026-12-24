p='work/SPLASH/sheet10.py';s=open(p).read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a);s=s.replace(a,b)
r("a=ap.parse_args();SIG,RHO=.072,1000.;TE=.030;HX,HY=.27,.20;","A('--ax',type=float,default=.075);A('--by',type=float,default=.035);A('--t0',type=float,default=.4);A('--dur',type=int,default=230)\na=ap.parse_args();SIG,RHO=.072,1000.;TE=.045;HX,HY=.27,.20;SC=min(1,a.v0/6);")
r("AX,BY=.128,.050","AX,BY=a.ax,a.by")
r("+.25*side,.35,2.0);q=","+.25*side,.35,2.0)*SC;q=");r("tan=.75*Nt(s)","tan=.75*SC*Nt(s)")
r("ns,nt=1200,320;","ns,nt=700,170;");r("P=[];step=1e-4;","P=[];step=2.5e-4;");r("for k in range(0,481):","for k in range(0,a.dur*4+1):");r("if k%5==0:\n            X,V","if k%4==0:\n            X,V");r("if k%10==0: out.append","if k%4==0: out.append");r("print(k//10,'alive","if k%40==0: print(k//4,'alive")
r("t=max(0,(fn-3)*.001);","t=max(0,(fn+a.t0)/24);")
r("ns,nt=3200,900;","ns,nt=2000,600;")
r("k=(ph>0)&(age>0);fp","k=(ph>0)&(age>0)&(X[...,2]>-.02);fp")
r("        f=smin(f,wp.min(x[2]-e,big),0.0055)","        f=wp.max(f,-0.003-x[2])")
open(p,'w').write(s)
