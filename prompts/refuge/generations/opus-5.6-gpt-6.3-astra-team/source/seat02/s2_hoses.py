import bpy, json, math, numpy as np
import refuge_common as rc
from s2_params import *
from s2_util import *
HERE=r"{{FOLDER}}/seat02"
CL=json.load(open(HERE+"/centerlines.json"))
def arclen(p): return np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
class Path:
    def __init__(s,pts): s.p=np.array(pts,float); s.s=arclen(s.p); s.L=s.s[-1]
    def at(s,q): return np.stack([np.interp(q,s.s,s.p[:,k]) for k in range(3)],1)
def frames(c):
    T=np.gradient(c,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]
    N=np.array([0,0,1.])-T[:,2:3]*T; N/=np.linalg.norm(N,axis=1)[:,None]; return T,N,np.cross(T,N)
def smooth01(x): x=np.clip(x,0,1); return x*x*(3-2*x)
def dip_off(c,L_s):   # hammock window by arc fraction, 1 around nest x in [-.05,.12]
    x=c[:,0]; w=smooth01((x+.27)/.24)*smooth01((.33-x)/.22); w[-1]=0; o=np.zeros_like(c); o[:,2]=-.012*w; return o
def n1(s,f,seed): return np.array([noise.noise(Vector((x*f,seed*7.7,seed*1.3))) for x in s])
def add_keys(ob,co0,keys):
    ob.shape_key_add(name="Basis",from_mix=False)
    for nm,co,prop in keys:
        k=ob.shape_key_add(name=nm,from_mix=False); k.data.foreach_set("co",co.astype(np.float32).ravel()); k.slider_min=-.5; k.slider_max=2.; k.value=0
        rc.drive(k,"value",prop)
def mesh_from_rings(name,rings,mats,col,uvs,seam=True):
    """rings (n,m,3) -> tube mesh; uvs (n,m,2) with v in turns, unwrapped per face"""
    n,m,_=rings.shape; idx=np.arange(n*m).reshape(n,m); a=idx[:-1]; b=idx[1:]
    F=np.stack([a,np.roll(a,-1,1),np.roll(b,-1,1),b],-1).reshape(-1,4)
    me=bpy.data.meshes.new(name); me.from_pydata(rings.reshape(-1,3).tolist(),[],F.tolist())
    uv=uvs.reshape(-1,2)[F]; r=uv[:,:1,1]; d=uv[:,:,1]-r; uv[:,:,1]=r+d-np.round(d)
    l=me.uv_layers.new(name="UVMap"); l.data.foreach_set("uv",uv.reshape(-1).astype(np.float32))
    for x in mats: me.materials.append(x)
    me.shade_smooth(); o=bpy.data.objects.new(name,me); col.objects.link(o); return o,F

def build_main(col):
    P=Path(CL["main"]); assert abs(P.L-L)<1e-4,(P.L,L)
    # ring positions: finer in crack zone
    s=[0.]; 
    while s[-1]<P.L:
        k=smooth01((s[-1]-.10)/.05)*smooth01((.42-s[-1])/.05); s.append(s[-1]+.0043*(1-k)+.0024*k)
    s=np.array(s)*P.L/s[-1]; n=len(s); m=56; h=m//2
    c=P.at(s); th0=crack_theta(s)*math.pi/180
    env=smooth01((s-CR0)/.022)*smooth01((CR1-s)/.05); b=smooth01((s-CR0+.03)/.03)*smooth01((CR1+.03-s)/.03)
    wL=(.0031*env*(1+.45*n1(s,260,1)+.35*n1(s,90,2)))*(1+.25*np.exp(-((s-.195)/.02)**2)); wR=(.0031*env*(1+.45*n1(s,240,3)+.35*n1(s,80,4)))*(1+.25*np.exp(-((s-.195)/.02)**2))
    depth=.0085*env**.7*(1+.25*n1(s,70,5)); lift=.0021*env*(1+.5*n1(s,120,6)); liftR=.0017*env*(1+.5*n1(s,110,8))
    off=np.zeros((n,m)); rad=np.zeros((n,m)); crack=np.zeros((n,m)); lipA=np.zeros((n,m)); half=math.pi*R
    even=np.arange(0,h+1)*(half/h)
    for sg,w,lf in ((1,wR,lift),(-1,wL,liftR)):
        for i in range(n):
            wi=max(w[i],0); near=np.array([0,.45*wi+.0002,wi+.0004,wi+.0013,wi+.0029,wi+.0055,wi+.0090]); rest=np.linspace(near[-1],half,h-5)[1:]
            z=np.r_[near,rest]; e=z*b[i]+even*(1-b[i])
            de=depth[i]; l=lf[i]
            r=np.zeros(h+1); r[0]=-de; r[1]=-de*.80; r[2]=l*.55; r[3]=l; r[4]=l*.55; r[5]=l*.12
            cr=np.zeros(h+1); cr[0]=1; cr[1]=.9; cr[2]=.12; lp=np.zeros(h+1); lp[2]=.8; lp[3]=1; lp[4]=.45
            for k in range(h+1):
                j=(sg*k)%m; off[i,j]=sg*e[k]; rad[i,j]=r[k]; crack[i,j]=cr[k]*env[i]; lipA[i,j]=lp[k]*env[i]
    th=th0[:,None]+off/R
    rr=R+rad+.00022*np.array([[noise.noise(Vector((si*45,math.cos(t)*1.4,math.sin(t)*1.4))) for t in tt] for si,tt in zip(s,th)])
    # sleeve bulge at gland
    def surf(cc):
        T,N,C=frames(cc); return cc[:,None,:]+rr[:,:,None]*(np.cos(th)[:,:,None]*N[:,None,:]+np.sin(th)[:,:,None]*C[:,None,:])
    base=surf(c)
    uv=np.stack([np.broadcast_to((s/P.L)[:,None],th.shape),th/(2*math.pi)+.5],-1)
    o,F=mesh_from_rings("HOSE_main",base,[mat_main()],col,uv); me=o.data
    # pull
    q=np.abs(s-S_PULL)/PULL_HALF; w=np.where(q<1,(1-q**2)**2,0); w=.88*w+.12*np.exp(-((s-S_PULL)/.022)**2)*(q<1)
    pc=c+w[:,None]*np.array(PULL_VEC); pull=surf(pc)
    ip=int(np.argmin(np.abs(s-S_PULL))); jp=int(np.argmin(np.abs(np.degrees(th[ip])-TH_PULL)))
    # tiny local tent at the grabbed vertex
    pv=pull[ip,jp].copy(); dd=np.linalg.norm(base-base[ip,jp],axis=2); T,N,C=frames(pc); nr=(pull[ip,jp]-pc[ip]); nr/=np.linalg.norm(nr)
    pull+=(np.exp(-(dd/.009)**2)*.0035)[:,:,None]*nr
    dip=surf(c+dip_off(c,P.L))
    for nm,a in (("crack",crack),("lip",lipA)):
        at=me.attributes.new(nm,"FLOAT","POINT"); at.data.foreach_set("value",a.ravel().astype(np.float32))
    add_keys(o,base,[("pull",pull,"hose_pull"),("dip",dip,"nest_dip")])
    vid=ip*m+jp; g=o.vertex_groups.new(name="PULL_POINT"); g.add([int(vid)],1.,"REPLACE"); o["pull_vertex"]=int(vid)
    g=o.vertex_groups.new(name="CRACK")
    for i in range(n):
        for j in range(m):
            if crack[i,j]>.05 or lipA[i,j]>.3: g.add([i*m+j],float(max(crack[i,j],lipA[i,j])),"REPLACE")
    # sharp crack rim edges
    me.attributes.new("sharp_edge","BOOLEAN","EDGE") if "sharp_edge" not in me.attributes else None
    se=np.zeros(len(me.edges),bool); ev=np.empty(len(me.edges)*2,int); me.edges.foreach_get("vertices",ev); ev=ev.reshape(-1,2)
    cols=ev%m; rows=ev//m; se=((cols[:,0]==cols[:,1])&np.isin(cols[:,0],[2,m-2])&(env[rows[:,0]]>.12)); me.attributes["sharp_edge"].data.foreach_set("value",se)
    print("S2 HOSE_main rings",n,"around",m,"pull vertex",vid,"base",base[ip,jp],"pulled",pull[ip,jp],"impact s",S_IMP,"crack bottom at impact",base[int(np.argmin(np.abs(s-S_IMP))),0])
    return o

def build_simple(name,key,r0,m,n,col,mt,prof=None):
    P=Path(CL[key]); s=np.linspace(0,P.L,n); c=P.at(s); th=np.broadcast_to(np.arange(m)*2*math.pi/m,(n,m)); rr=np.full((n,m),r0)
    if prof is not None: rr=prof(s,th,rr)
    def surf(cc): T,N,C=frames(cc); return cc[:,None,:]+rr[:,:,None]*(np.cos(th)[:,:,None]*N[:,None,:]+np.sin(th)[:,:,None]*C[:,None,:])
    uv=np.stack([np.broadcast_to((s/P.L)[:,None],th.shape),th/(2*math.pi)+.5],-1)
    b=surf(c); o,F=mesh_from_rings(name,b,[mt],col,uv); add_keys(o,b,[("dip",surf(c+dip_off(c,P.L)),"nest_dip")]); return o

def build_cable(col):
    P=Path(CL["cable"]); n=250; s=np.linspace(0,P.L,n); c=P.at(s); ns=4; m=14; rs=.0050; ro=.0060; pitch=.072
    def surf(cc):
        T,N,C=frames(cc); out=[]
        for k in range(ns):
            a=2*math.pi*(s/pitch+k/ns)+.25*np.sin(s*31+k); d=np.cos(a)[:,None]*N+np.sin(a)[:,None]*C; e=np.cross(T,d)
            pc=cc+d*(ro*(1+.05*np.sin(s*57+k*2)))[:,None]; t=np.gradient(pc,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]
            u=d-(d*t).sum(1)[:,None]*t; u/=np.linalg.norm(u,axis=1)[:,None]; w=np.cross(t,u)
            ph=np.arange(m)*2*math.pi/m; out.append(pc[:,None,:]+rs*(np.cos(ph)[None,:,None]*u[:,None,:]+np.sin(ph)[None,:,None]*w[:,None,:]))
        return np.stack(out)
    A=surf(c); D=surf(c+dip_off(c,P.L)); V_=[];F_=[];UV=[];DV=[];M_=[]
    for k in range(ns):
        idx=np.arange(n*m).reshape(n,m)+k*n*m; a=idx[:-1]; b=idx[1:]; f=np.stack([a,np.roll(a,-1,1),np.roll(b,-1,1),b],-1).reshape(-1,4); F_.append(f); V_.append(A[k].reshape(-1,3)); DV.append(D[k].reshape(-1,3))
        uu=np.stack([np.broadcast_to((s/P.L)[:,None],(n,m)),np.broadcast_to(np.arange(m)/m,(n,m))],-1).reshape(-1,2); UV.append(uu); M_+=[1 if k==1 else 0]*len(f)
    F_=np.concatenate(F_); UV=np.concatenate(UV); me=bpy.data.meshes.new("CABLE_black"); me.from_pydata(np.concatenate(V_).tolist(),[],F_.tolist())
    uv=UV[F_]; r=uv[:,:1,1]; d=uv[:,:,1]-r; uv[:,:,1]=r+d-np.round(d); l=me.uv_layers.new(name="UVMap"); l.data.foreach_set("uv",uv.reshape(-1).astype(np.float32))
    me.materials.append(mat_cable("S2_cable_black",(.013,.013,.014),.42)); me.materials.append(mat_cable("S2_cable_grey",(.030,.031,.034),.55)); me.polygons.foreach_set("material_index",M_)
    me.shade_smooth(); o=bpy.data.objects.new("CABLE_black",me); col.objects.link(o); add_keys(o,None,[("dip",np.concatenate(DV),"nest_dip")]); return o

# ------------------------------------------------------------ materials
def hose_coords(t,Lm,r):
    uv=t.n("ShaderNodeUVMap",uv_map="UVMap"); sp=t.n("ShaderNodeSeparateXYZ"); t.t.links.new(uv.outputs[0],sp.inputs[0])
    s=t.mul(sp.outputs[0],Lm*1000); a=t.mul(sp.outputs[1],2*math.pi*r*1000); return sp,s,a,t.xyz(s,a,0.)
def upness(t):
    g=t.n("ShaderNodeNewGeometry"); sp=t.n("ShaderNodeSeparateXYZ"); t.t.links.new(g.outputs["Normal"],sp.inputs[0]); return sp.outputs[2]
def braid(t,s,a,circ,plen,ncount):
    """over-under textile braid pressed into the rubber. returns (height 0..1, yarn lines)"""
    x=t.mul(a,ncount/circ); y=t.mul(s,1/plen); p=t.add(x,y); q=t.sub(x,y); fp,fq=t.math("FRACT",p),t.math("FRACT",q)
    par=t.math("FLOORED_MODULO",t.add(t.math("FLOOR",p),t.math("FLOOR",q)),2.)
    sp=t.math("SINE",t.mul(fp,math.pi)); sq=t.math("SINE",t.mul(fq,math.pi))
    A=t.mul(t.math("POWER",sp,.55),t.add(.35,t.mul(sq,.65))); B=t.mul(t.math("POWER",sq,.55),t.add(.35,t.mul(sp,.65)))
    ya=t.math("SINE",t.mul(fp,2*math.pi*5)); yb=t.math("SINE",t.mul(fq,2*math.pi*5))
    return t.fmix(par,A,B),t.fmix(par,ya,yb)
def mat_main():
    m=bpy.data.materials.new("S2_hose_main"); t=NT(m); circ=2*math.pi*R*1000
    sp,s,a,P=hose_coords(t,L,R)
    img=bpy.data.images.load(HERE+"/tex/S2_hose_data.png"); img.colorspace_settings.name="Non-Color"; img.name="S2_hose_data"; img.pack()
    mu=t.mul(t.sub(sp.outputs[0],S0/L),L/(S1-S0)); vv=t.math("FRACT",sp.outputs[1])
    nW=t.noise(P,.55,2.); wob=t.mul(t.sub(nW,.5),.0035)
    tx=t.n("ShaderNodeTexImage",image=img,extension="EXTEND",interpolation="Cubic"); t.put(tx.inputs[0],t.xyz(mu,vv,0.))
    sc=t.n("ShaderNodeSeparateColor"); t.t.links.new(tx.outputs[0],sc.inputs[0]); inwin=t.mul(t.math("GREATER_THAN",mu,.002),t.math("LESS_THAN",mu,.998))
    text_sd=t.mul(t.sub(sc.outputs[0],.5),6.); arr=t.fmix(inwin,1.,sc.outputs[1]); tear=t.mul(sc.outputs[2],inwin)
    crack=t.attr("crack"); lip=t.attr("lip")
    # noises (mm space)
    nL=t.noise(P,.018,4.,.6); nM=t.noise(P,.11,4.,.6); nF=t.noise(P,.9,3.,.6); Pst=t.xyz(t.mul(s,.12),a,3.); nS=t.noise(Pst,.55,4.,.65)
    # ozone crazing: fine cracks across the hose, more near main crack
    Pz=t.xyz(s,t.mul(a,.28),0.); wz=t.xyz(t.add(s,t.mul(nM,7.)),t.add(t.mul(a,.30),t.mul(nM,3.)),0.); ve=t.voro_edge(wz,.17); vz=t.ss(ve,.0,.035,1.,0.)
    zmask=t.ss(t.add(nL,t.mul(tear,.35)),.50,.68); craz=t.mul(vz,zmask)
    tearm=t.ss(t.add(tear,t.mul(t.sub(nF,.5),.10)),.875,.955)
    # paint masks
    dst=t.math("ABSOLUTE",t.sub(a,(STRIPE_TH/360+.5)*circ)); wst=STRIPE_W*500
    ragged=t.add(t.mul(t.sub(nF,.5),.9),t.mul(t.sub(nM,.5),.7))
    stripe=t.ss(t.add(t.sub(wst,dst),t.mul(ragged,.55)),-.10,.16)
    wearp=t.ss(t.add(t.mul(nS,.62),t.mul(nM,.45)),.60,.72)           # 1 = paint worn off
    stripe=t.mul(stripe,t.sub(1.,t.mul(wearp,.72)))
    text=t.ss(t.add(text_sd,t.mul(ragged,.28)),-.08,.10); text=t.mul(text,t.sub(1.,t.mul(t.ss(t.add(t.mul(nM,.6),t.mul(nF,.42)),.585,.68),.50)))
    br,yarn=braid(t,s,a,circ,5.2,38)
    # colour
    up=t.ss(upness(t),.05,.95); dust=t.mul(up,t.ss(t.add(t.mul(nL,.55),t.mul(nM,.5)),.42,.66))
    base=t.mix(t.ss(nL,.35,.68),(.0165,.0178,.0190),(.036,.0375,.0385))
    base=t.mix(t.mul(t.ss(br,.45,1.0),t.ss(nM,.35,.65,.12,.50)),base,(.062,.064,.065)); base=t.mix(t.ss(br,.40,.10,0.,.55),base,(.008,.0085,.009))                  # rubbed high points of the braid
    base=t.mix(t.mul(dust,.42),base,(.125,.120,.110))
    base=t.mix(stripe,base,t.mix(t.ss(nM,.35,.7),(.50,.118,.012),(.62,.185,.022)))
    base=t.mix(t.mul(text,.93),base,t.mix(nM,(.62,.60,.52),(.84,.81,.72)))
    lipm=t.mul(t.ss(t.add(lip,t.mul(t.sub(nF,.5),.8)),.45,1.0),.55); base=t.mix(lipm,base,(.085,.083,.080))
    base=t.mix(t.mul(craz,.85),base,(.004,.004,.004)); base=t.mix(t.mul(tearm,.95),base,(.0025,.0025,.0025))
    # inside of crack: dark rubber with exposed fabric ply on the walls
    ply=t.mul(t.ss(t.math("SINE",t.add(t.mul(s,2*math.pi/.95),t.mul(nF,3.))),.0,.8),t.mul(t.ss(crack,.22,.40),t.ss(crack,.80,.55)))
    inner=t.mix(t.mul(ply,.75),(.0028,.0026,.0025),(.034,.025,.017)); base=t.mix(t.ss(crack,.10,.24),base,inner)
    # wetness
    wet=t.value("S2_wet"); rc.drive(wet.outputs[0],"default_value","wet")
    fr=t.value("S2_wet_spread")
    fc=fr.outputs[0].driver_add("default_value"); fc.driver.type="SCRIPTED"; fc.driver.expression="min(1.0,max(0.0,(frame-31.5)/58.0))**0.55*0.92+0.10"
    front=t.add(t.add(t.mul(arr,1.5),t.mul(t.sub(nM,.5),.10)),t.mul(t.sub(br,.5),.085)); wm=t.mul(t.ss(t.sub(fr.outputs[0],front),-.03,.17),t.math("POWER",wet.outputs[0],.6))
    dry=t.value('S2_gloss'); fd=dry.outputs[0].driver_add('default_value'); fd.driver.type='SCRIPTED'; fd.driver.expression='max(0.35,min(1.0,1.0-(frame-60.0)/38.0))'
    gl=t.mul(t.mul(wm,t.ss(crack,.12,.35,1.,.12)),t.mul(t.mx(dry.outputs[0],t.ss(text,.9,.1,.0,.45)),t.sub(1.,t.mul(t.mul(text,.85),t.sub(1.,dry.outputs[0]))))); damp=t.mul(t.ss(t.sub(fr.outputs[0],front),-.24,.06),t.ss(wet.outputs[0],.0,.5))           # soft darker halo
    wetc=t.mix(1.,base,(.36,.37,.39),"MULTIPLY"); base=t.mix(t.mx(wm,t.mul(damp,.60)),base,wetc)
    rough=t.add(.50,t.mul(nM,.28)); rough=t.fmix(t.mul(dust,.5),rough,.9); rough=t.fmix(t.mul(text,.7),rough,.62); rough=t.fmix(t.ss(crack,.1,.3),rough,.85); rough=t.fmix(gl,rough,t.add(.055,t.mul(nM,.10)))
    # bump
    h=t.add(t.mul(br,t.fmix(t.ss(nL,.4,.65),.34,.20)),t.mul(yarn,.022)); h=t.add(h,t.mul(nF,.10)); h=t.add(h,t.mul(nM,.35)); h=t.sub(h,t.mul(craz,.55)); h=t.sub(h,t.mul(tearm,1.3)); h=t.add(h,t.mul(t.mx(stripe,text),.10)); h=t.add(h,t.mul(ply,.4))
    keep=t.sub(1.,t.mul(wm,.45)); film=t.mul(wm,.10)
    nb=t.bump(t.add(t.mul(h,keep),film),1.,.001)
    t.out(base,rough,nb,spec=.5,coat=t.mul(gl,.85),coat_r=.035,coat_n=t.bump(t.add(t.mul(h,.22),film),1.,.001))
    return m
def mat_orange():
    m=bpy.data.materials.new("S2_hose_orange"); t=NT(m); r=rc.HOSE_ORANGE_R; circ=2*math.pi*r*1000; sp,s,a,P=hose_coords(t,.8368,r)
    nL=t.noise(P,.02,4.,.6); nM=t.noise(P,.13,4.,.62); nF=t.noise(P,1.,3.,.6); nS=t.noise(t.xyz(t.mul(s,.34),t.mul(a,.8),1.),.38,4.,.6); nT=t.noise(t.xyz(t.mul(s,.22),a,9.),.42,4.,.7)
    up=upness(t); base=t.mix(t.ss(nL,.35,.65),(.47,.108,.013),(.56,.145,.020)); base=t.mix(t.mul(t.ss(nM,.48,.72),.30),base,(.27,.062,.014))
    scuff=t.mul(t.ss(nS,.56,.66),t.ss(nL,.40,.60)); base=t.mix(t.mul(scuff,.45),base,(.60,.30,.15))
    deep=t.mul(t.ss(t.add(t.mul(nT,.7),t.mul(nL,.40)),.675,.72),1.); base=t.mix(t.mul(deep,.88),base,(.035,.026,.022))
    dust=t.mul(t.ss(up,.1,.95),t.ss(nM,.38,.62)); base=t.mix(t.mul(dust,.40),base,(.20,.17,.135)); grime=t.ss(up,.1,-.7); base=t.mix(t.mul(grime,.55),base,(.05,.022,.010))
    rib,yy=braid(t,s,a,circ,4.2,20); base=t.mix(t.ss(rib,.55,.12,0.,.40),base,(.075,.024,.009)); h=t.add(t.mul(rib,.19),t.add(t.mul(nM,.3),t.mul(nF,.08))); h=t.sub(h,t.mul(deep,.5)); h=t.add(h,t.mul(nS,.10))
    t.out(base,t.add(.40,t.mul(nM,.4)),t.bump(h,1.,.001),spec=.45); return m
def mat_cable(name,c,ro):
    m=bpy.data.materials.new(name); t=NT(m); sp,s,a,P=hose_coords(t,.787,.005); nM=t.noise(P,.16,4.,.6); nS=t.noise(t.xyz(t.mul(s,.08),a,1.),.8,3.,.65)
    up=t.ss(upness(t),.2,1.); base=t.mix(t.mul(t.ss(nS,.55,.7),.5),c,tuple(x*3.2+.02 for x in c)); base=t.mix(t.mul(t.mul(up,t.ss(nM,.4,.65)),.40),base,(.12,.11,.10))
    t.out(base,t.add(ro-.1,t.mul(nM,.35)),t.bump(t.add(t.mul(nM,.4),t.mul(nS,.3)),1.,.0006),spec=.5); return m

def build(col):
    a=build_main(col)
    rib=lambda s,th,rr: rr*(1+.012*np.array([[noise.noise(Vector((si*30,math.cos(t),math.sin(t)+4))) for t in tt] for si,tt in zip(s,th)]))
    b=build_simple("HOSE_orange","orange",rc.HOSE_ORANGE_R,28,210,col,mat_orange(),rib)
    c=build_cable(col); return a,b,c
