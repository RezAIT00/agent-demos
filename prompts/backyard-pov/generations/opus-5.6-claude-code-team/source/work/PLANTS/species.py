"""All plant prototypes -> work/PLANTS/geo/NAME.npz.  python work/PLANTS/species.py [name-prefix ...]"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from gen import *
import concurrent.futures as cf
GEO=os.path.join(HERE,'geo')
def R_(s): return np.random.default_rng(s)
def V_(*a): return np.array(a,float)
def rdir(r,n,tilt): az=r.uniform(0,6.283,n); tilt=np.broadcast_to(tilt,(n,)); return np.stack([np.cos(az)*np.sin(tilt),np.sin(az)*np.sin(tilt),np.cos(tilt)],1)
def colr(r,n,c,l=.15,h=.06): return np.asarray(c)*np.exp(r.normal(0,l,(n,1)))*np.exp(r.normal(0,h,(n,3)))
def mix(a,b,f): f=np.asarray(f)[:,None]; return a*(1-f)+b*f
BROWN=V_(.20,.115,.055); TAN=V_(.36,.26,.14)
# ---------------------------------------------------------------- flowers
def florets(mb,r,p,n,size,c0,c1,k=4,flex=0.,ph=0.,rows=1,m='petal',cup=.15,curl=.1):
    N=len(p); a,b=perp(nrm(n)); th=r.uniform(0,6.28,N)[:,None]+np.arange(k)[None]/k*6.2832; az=a[:,None]*np.cos(th)[...,None]+b[:,None]*np.sin(th)[...,None]; q=lambda x:np.repeat(np.broadcast_to(x,(N,)+np.shape(x)[1:]) if np.ndim(x)>1 or np.ndim(x)==0 else x,k,0)
    s=rep(np.broadcast_to(size,(N,)),k)*r.uniform(.85,1.12,N*k); petals(mb,r,rep(p,k),rep(nrm(n),k),az.reshape(-1,3),s,s*1.05,rep(np.broadcast_to(c0,(N,3)),k),rep(np.broadcast_to(c1,(N,3)),k),cup=cup+r.normal(0,.12,N*k),curl=curl,m=m,rows=rows,flex=rep(np.broadcast_to(flex,(N,)),k),ph=rep(np.broadcast_to(ph,(N,)),k))
def mophead(mb,r,c,ax,rad,age,flex,ph,hi=False):
    """hydrangea head at c. age 0 fresh .. 1 brown paper"""
    n=int(95*(rad/.075)**2*(1.2 if hi else .8)); u=r.normal(size=(n*2,3)); u=nrm(u); u=u[(u@ax)>-.35][:n]; n=len(u); p=c+u*rad*np.array([1,1,.78])*r.uniform(.86,1.05,n)[:,None]
    A=np.clip(age+r.normal(0,.16,n)+.25*(u@UPV)*(age>.2),0,1); fresh=mix(np.broadcast_to(V_(.46,.30,.55),(n,3)),V_(.62,.36,.48),r.random(n)); old=mix(np.broadcast_to(V_(.33,.38,.20),(n,3)),V_(.42,.24,.22),r.random(n)); dead=colr(r,n,V_(.27,.165,.085),.3)
    C=np.where((A<.45)[:,None],mix(fresh,old,np.clip(A/.45,0,1)),mix(old,dead,np.clip((A-.45)/.35,0,1)))*np.exp(r.normal(0,.12,(n,1))); sz=rad*.165*(1-.3*A)*r.uniform(.8,1.2,n)
    florets(mb,r,p,nrm(u+r.normal(0,.25,(n,3))),sz*1.15,C*.85,C,4,flex,ph,2 if hi else 1,cup=.1+.5*age,curl=.1+.7*age); ball(mb,r,p+u*.001,np.full(n,.0014),C*.7,'petal',flex,ph,4,2)
    k=26; q=nrm(r.normal(size=(k,3))+ax*.6); a=np.stack([np.repeat((c-ax*rad*.9)[None],k,0),c+q*rad*.45,c+q*rad*.88],1); tubes(mb,a,np.array([[.0016,.0012,.0008]]),3,np.broadcast_to(V_(.16,.2,.09)*(1-age)+BROWN*age,(k,3)),'stem',flex,ph)
def rosebloom(mb,r,c,ax,rad,col,age,flex,ph,rows=2):
    n=26; k=np.arange(n)/n; th=np.arange(n)*2.39996+r.normal(0,.2,n); a,b=perp(nrm(ax)[None]); az=a*np.cos(th)[:,None]+b*np.sin(th)[:,None]; cup=1.35-1.45*k+r.normal(0,.1,n)-(age*.5); L=rad*(.55+.5*k); base=np.repeat(c[None],n,0)-ax*rad*.25*k[:,None]
    c1=colr(r,n,col,.08,.03)*(1.0-.12*(1-k))[:,None]; e=np.clip(age+r.normal(0,.2,n),0,1)*(k>.25); c1=mix(c1,V_(.28,.16,.08),e**1.5*.9); petals(mb,r,base,np.repeat(ax[None],n,0),az,L,L*1.15,c1*V_(1.05,1.0,.75),c1,cup=cup,curl=-.55*k+.3*age,rows=rows,ruf=.05+.08*age,flex=flex,ph=ph)
    s=5; t2=np.arange(s)/s*6.283; sd=a*np.cos(t2)[:,None]+b*np.sin(t2)[:,None]; petals(mb,r,np.repeat((c-ax*rad*.3)[None],s,0),np.repeat(ax[None],s,0),sd,rad*.6,rad*.22,V_(.09,.14,.04),V_(.10,.13,.05),cup=-.3,curl=-.5,rows=1,flex=flex,ph=ph); ball(mb,r,(c-ax*rad*.38)[None],np.array([rad*.17]),V_(.10,.15,.05),'stem',flex,ph,6,4)
def pinnate(mb,r,key,p,d,L,npair,size,target,up=.8,droop=.3,lod='lo',flex=0.,ph=0.,col={},W=1.,irregular=0.,pcol=(.13,.17,.07),fold=.25,curl=.3,light=None):
    """compound leaves: rachis from p along d with npair pairs + end leaflet"""
    N=len(p); 
    if N==0: return
    L=np.broadcast_to(L,(N,)); K=6; P=grow(r,p,d,L,K,droop,.05); flex=np.broadcast_to(flex,(N,)); ph=np.broadcast_to(ph,(N,)); tubes(mb,P,np.linspace(1.2,.5,K)[None]*(L[:,None]/.09*.0009).clip(.0006,.003),3,np.broadcast_to(pcol,(N,3)),'stem',flex,ph)
    I=[];U=[];S=[];Z=[]
    for j in range(npair):
        for s in(-1,1): I.append(np.arange(N)); U.append(np.full(N,.38+.52*j/max(1,npair-.5))+r.normal(0,.02+.05*irregular,N)); S.append(np.full(N,float(s))); Z.append(r.uniform(1-.55*irregular,1.05,N)*(.8+.2*min(1,j+1)))
    I.append(np.arange(N)); U.append(np.full(N,.985)); S.append(np.zeros(N)); Z.append(r.uniform(1,1.2,N)); I,U,S,Z=map(np.concatenate,(I,U,S,Z)); q,t=at(P,I,np.clip(U,0,.99)); side=nrm(cr(t,UPV+r.normal(0,.08,t.shape))); n=nrm(cr(side,t)); n=nrm(n*.8+UPV*.3*up+SUN*.35+r.normal(0,.22,t.shape))
    dd=nrm(t*(.55+.6*(S==0))[:,None]+side*S[:,None]*.95-UPV*(droop*.6+r.normal(0,.15,len(S)))[:,None]); sz=size*Z*np.exp(r.normal(0,.12,len(S)))*(L/L.mean())[I]**.7; c=leafcol(r,N,key,target,light=light,**col)[I]*np.exp(r.normal(0,.08,(len(I),1)))
    leaves(mb,r,key,q+dd*sz[:,None]*.06,dd,n,sz,c,lod=lod,W=W,fold=fold,curl=curl,flex=flex[I],ph=ph[I],petiole=.05,pcol=pcol)
# ---------------------------------------------------------------- species
def lilac(s):
    r=R_(s); mb,t=shrub(r,'lilac',(.062,.118,.030),H=2.05+.3*r.random(),R=.95,stems=9,base=.24,spread=.46,size=.078,per_m=27,lv=(7.5,11),ln=(.34,.2),bare=.34,leggy=.12,rad=.017,wood=V_(.17,.14,.11),droop=.55,flex=.35,col=dict(yellow=.03,brown=.015),leafk=dict(petiole=.3,fold=.3,curl=.35),shoots=3,shootL=(.35,.7))
    k=r.choice(len(t['P']),5,replace=False,p=(t['P'][:,-1,2]**5)/(t['P'][:,-1,2]**5).sum())   # dry seed heads
    for j in k:
        c=t['P'][j,-1]; n=60; u=r.random(n); p=c+np.stack([r.normal(0,.018*(1.1-u)),r.normal(0,.018*(1.1-u)),u*.11],1); ball(mb,r,p,np.full(n,.0032),colr(r,n,BROWN,.3),'stem',t['fx'](c[None])[0],t['ph'][j],4,2,sq=(.6,.6,1.6)); tubes(mb,np.array([[c,c+UPV*.05,c+UPV*.11]]),np.array([[.0015,.001,.0006]]),3,BROWN[None],'stem',t['fx'](c[None])[0],t['ph'][j])
    return mb
def laurel(s):
    r=R_(s); return shrub(r,'laur',(.055,.100,.028),H=1.35+.4*r.random(),R=.75,stems=11,base=.2,spread=.72,size=.086,per_m=40,lv=(9.5,12),ln=(.36,.17),bare=.05,opp=False,rad=.016,wood=V_(.12,.10,.075),droop=.2,flex=.22,shoots=4,shootL=(.25,.5),shootcol=(.13,.21,.045),col=dict(yellow=.03,brown=.01,lum=.15,hue=.06),leafk=dict(fold=.3,curl=.2,petiole=.12))[0]
def vibur(s):
    r=R_(s); mb,t=shrub(r,'vibu',(.075,.125,.040),H=1.45+.25*r.random(),R=.85,stems=12,base=.2,spread=.7,size=.064,per_m=30,lv=(7.5,10.5),ln=(.36,.2),bare=.05,rad=.012,droop=.4,flex=.35,shoots=9,shootL=(.5,.95),shootcol=(.12,.19,.05),col=dict(yellow=.02,brown=.012))
    k=r.choice(len(t['P']),14,replace=False,p=(t['P'][:,-1,2]**3)/(t['P'][:,-1,2]**3).sum())  # berry clusters
    for j in k: c=t['P'][j,-1]; n=16; p=c+np.stack([r.normal(0,.016,n),r.normal(0,.016,n),r.uniform(.004,.02,n)],1); f=t['fx'](c[None])[0]; tubes(mb,np.stack([np.repeat(c[None],n,0),p],1),np.array([[.0008,.0006]]),3,V_(.25,.12,.06),'stem',f,t['ph'][j]); ball(mb,r,p,r.uniform(.0032,.0045,n),colr(r,n,V_(.32,.035,.02),.3),'berry',f,t['ph'][j],5,3)
    return mb
def purple(s):
    r=R_(s); return shrub(r,'purp',(.070,.026,.028),H=1.5+.25*r.random(),R=.75,stems=13,base=.18,spread=.56,size=.060,per_m=38,lv=(7.5,11),ln=(.34,.2),bare=.06,opp=False,rad=.012,wood=V_(.14,.10,.08),droop=.4,flex=.45,shoots=6,shootL=(.35,.7),shootcol=(.16,.052,.034),col=dict(yellow=0,brown=.02,lum=.25))[0]
def budd(s):
    r=R_(s); mb=MB(); H=1.9; n=13; q=np.sqrt((np.arange(n)+.5)/n); d=rdir(r,n,.12+.62*q); L=r.uniform(1.5,2.2,n); P=grow(r,d*[.15,.15,0]+V_(0,0,-.04),d,L,14,.62,.035,floor=.02); ph=r.uniform(0,6.28,n); f=np.linspace(0,1,14)[None]**1.7*L[:,None]*.8
    tubes(mb,P,.011*np.linspace(1,.22,14)[None]*np.ones((n,1)),6,colr(r,n,V_(.19,.14,.09)),'bark',f,ph); T=(.105,.135,.075); twigleaves(mb,r,'budd',P,L,9,T,.15,u0=.3,ang=.85,droop=.5,fl=f,ph=ph,taper=.6,W=1.05,fold=.35,curl=.6,col=dict(hue=.08,yellow=.04,brown=.03))
    i,u,p1,d1,_=children(r,P,L,7,.32,.95,.75); L1=r.uniform(.18,.55,len(i))*(1.3-u); P1=grow(r,p1,d1,L1,7,.25,.05,.08); f1=(u**1.7*L[i]*.8)[:,None]+np.linspace(0,1,7)[None]**1.5*L1[:,None]*.6; tubes(mb,P1,np.array([[1]])*np.linspace(.0032,.0013,7)[None],4,colr(r,len(i),V_(.16,.17,.09)),'bark',f1,ph[i]); twigleaves(mb,r,'budd',P1,L1,17,T,.105,u0=.1,ang=.9,droop=.45,fl=f1,ph=ph[i],W=1.05,fold=.35,curl=.5,col=dict(hue=.08))
    E=np.concatenate([P[:,-2:],P1[:,-2:]]); F=np.concatenate([f[:,-1],f1[:,-1]]); H_=np.concatenate([ph,ph[i]]); big=np.concatenate([np.ones(n),r.uniform(.35,.75,len(i))]); keep=r.random(len(big))<np.where(big==1,1,.6)
    for (a,b),fx,h,g in zip(E[keep],F[keep],H_[keep],big[keep]):
        ax=nrm(b-a); ln=.19*g*r.uniform(.8,1.2); m=int(170*g*g+25); u=r.random(m)**.9; br=np.clip(r.choice([0,0,.35,1.3],p=[.35,.2,.3,.15])+r.normal(0,.08),0,1.4); dr=grow(r,b[None],ax[None],np.array([ln]),6,.22,.02); c,t=at(dr,np.zeros(m,int),u*.999); x,y=perp(t); th=r.uniform(0,6.28,m)[:,None]; rad=nrm(x*np.cos(th)+y*np.sin(th)); w=.017*g**.5*(1.05-.8*u)[:,None]
        dead=(u<br); C=np.where(dead[:,None],colr(r,m,V_(.16,.09,.05),.3),colr(r,m,mix(np.broadcast_to(V_(.25,.13,.40),(m,3)),V_(.36,.20,.50),r.random(m)),.15)); florets(mb,r,c+rad*w*r.uniform(.75,1.1,(m,1)),nrm(rad+t*.3+r.normal(0,.3,(m,3))),np.where(dead,.0042,.0062)*r.uniform(.8,1.2,m),C*.7,C,3,fx,h,1); tubes(mb,dr,np.linspace(.006,.002,6)[None]*g**.5,4,(V_(.13,.10,.08)*.8)[None],'stem',fx,h)
    return mb
def box(s,h=.7,w=.42,ragged=.05):
    """box bush, clipped last year, shaggy now: sprigs on a lumpy shell, dark twiggy inside"""
    r=R_(s); mb=MB(); n=int(3200*(w/.42)**1.6*(h/.7)); u=np.stack([r.normal(size=n),r.normal(size=n),np.zeros(n)],1); u=nrm(u); uz=1-1.72*r.random(n)**1.05; u=np.concatenate([u[:,:2]*np.sqrt(np.clip(1-uz**2,0,1))[:,None],uz[:,None]],1); k=r.normal(size=(9,3))*2.1; am=r.uniform(.02,.065,9); kp=r.uniform(0,6.28,9); lump=1+(np.sin(u@k.T+kp)*am).sum(1)
    dep=1-np.abs(r.normal(0,.15,n))-.02; tall=np.where(r.random(n)<.12,r.uniform(.02,.18,n)*ragged/.05*np.clip(u[:,2]+.3,0,1),0); sup=(np.abs(u)**3).sum(1)**(-1/3.); q=u*sup[:,None]**.55*lump[:,None]; P=q*[w,w,h*.56]*dep[:,None]+[0,0,h*.44]+u*tall[:,None]; P[:,2]=np.where(P[:,2]<.05,.03+.07*r.random(n),P[:,2]); e=np.nonzero(tall>.05)[0]; e=np.repeat(e,2); P=np.concatenate([P,P[e]-u[e]*(tall[e]*r.uniform(.25,.75,len(e)))[:,None]]); u=np.concatenate([u,nrm(u[e]+r.normal(0,.5,(len(e),3)))]); dep=np.concatenate([dep,dep[e]]); tall=np.concatenate([tall,np.full(len(e),.012)]); m=P[:,2]>.03; P,u,dep,tall=P[m],u[m],dep[m],tall[m]; n=len(P)
    d=nrm(u*[.8,.8,.5]+UPV*.62+r.normal(0,.35,(n,3))); nn=facing(r,u,None,d,.35,.3,.5); lt=np.clip((dep-.55)/.4,0,1); new=np.clip(tall*8,0,1)*r.uniform(.5,1,n); thin=r.random(n)>.12*(P[:,2]<h*.3); C=leafcol(r,n,'box',(.058,.100,.026),light=lt*(.6+.4*np.clip(u[:,2]+.6,0,1)),new=np.maximum(new,(r.random(n)<.18)*.55),newcol=(1.9,1.75,1.1),yellow=.015,brown=.02); fx=.10*(P[:,2]/h)**2; ph=np.arctan2(u[:,1],u[:,0])
    L=r.uniform(.045,.07,n); leaves(mb,r,'box',P[thin]-d[thin]*L[thin,None]*.5,d[thin],nn[thin],L[thin],C[thin],lod='lo',fold=.45,curl=.2,wav=.15,flex=fx[thin],ph=ph[thin],twist=.8,flut=.5)
    j=np.nonzero(tall>.015)[0]; a=P[j]-d[j]*L[j,None]*.45; b0=P[j]-u[j]*(tall[j]+.05)[:,None]; tubes(mb,np.stack([b0,(a+b0)/2+r.normal(0,.004,a.shape),a,P[j]+d[j]*L[j,None]*.2],1),np.array([[.0016,.0014,.0011,.0008]]),3,colr(r,len(j),V_(.15,.17,.07)),'bark',fx[j],ph[j])
    j=r.choice(n,n//9,replace=False); a=P[j]-d[j]*.03; tubes(mb,np.stack([a*[.12,.12,0]+[0,0,-.07],a*[.6,.6,.72],a],1),np.array([[.005,.0028,.001]]),4,colr(r,len(j),V_(.13,.11,.075)),'bark',0.,0.)
    return mb
def hydr(s,H=1.0,heads=15,hi=False,brown=.4):
    r=R_(s); mb=MB(); lod='hi' if hi else 'lo'; n=int(heads*1.35); q=np.sqrt((np.arange(n)+.5)/n); az=np.arange(n)*2.39996+r.normal(0,.3,n); sp=.08+.62*q*r.uniform(.7,1.2,n); d=np.stack([np.cos(az)*np.sin(sp),np.sin(az)*np.sin(sp),np.cos(sp)],1); L=H*r.uniform(.72,1.05,n)/np.cos(sp*.7); P=grow(r,d*[.22,.22,0]*q[:,None]+V_(0,0,-.04),d,L,9,-.05,.05,.03); ph=r.uniform(0,6.28,n); f=np.linspace(0,1,9)[None]**1.6*L[:,None]*.4
    tubes(mb,P,.0062*np.linspace(1,.5,9)[None]*r.uniform(.8,1.2,(n,1)),6,colr(r,n,V_(.20,.15,.09)),'bark',f,ph); T=(.080,.140,.036)
    twigleaves(mb,r,'hydr',P,L,11,T,.125,u0=.28,ang=1.05,droop=.55,fl=f,ph=ph,taper=.15,lod=lod,tipnew=.25,petiole=.16,fold=.3,curl=.45,wav=.1,W=1.1,col=dict(yellow=.03,brown=.015,lum=.14))
    i,u,p1,d1,_=children(r,P,L,6.5,.08,.8,.7); L1=r.uniform(.12,.3,len(i)); P1=grow(r,p1,d1,L1,6,-.1,.05,.06); f1=(u**1.6*L[i]*.4)[:,None]+np.linspace(0,.08,6)[None]; tubes(mb,P1,np.linspace(.0035,.0022,6)[None]*np.ones((len(i),1)),5,colr(r,len(i),V_(.13,.17,.07)),'stem',f1,ph[i]); twigleaves(mb,r,'hydr',P1,L1,17,T,.11,u0=.25,ang=1.0,droop=.55,fl=f1,ph=ph[i],taper=.2,lod=lod,petiole=.16,fold=.3,curl=.45,wav=.1,W=1.1,col=dict(yellow=.03,brown=.02,lum=.14))
    for j in range(heads):
        ax=nrm(P[j,-1]-P[j,-2]); ag=r.uniform(.0,.35) if r.random()>brown else r.uniform(.5,1.); rad=r.uniform(.05,.085); mophead(mb,r,P[j,-1]+ax*rad*.6-UPV*.01,nrm(ax+r.normal(0,.2,3)),rad,ag,f[j,-1],ph[j],hi)
    return mb
def rose(s,climb=False,col=(.62,.09,.13),hi=False,w=1.,trel=0.):
    r=R_(s); mb=MB(); T=(.055,.095,.030)
    if climb:   # local frame: fence plane x=0 (plant in front, +x to the viewer), y along the fence, z up
        n=9 if w==1 else 7; sp=(np.linspace(-1.15,1.15,n)+r.normal(0,.12,n))*w; d=np.stack([np.full(n,.02),np.sin(sp),np.cos(sp)],1); L=r.uniform(1.7,2.7,n); P=grow(r,np.stack([np.full(n,.06),r.normal(0,.06,n),np.full(n,-.04)],1),d,L,15,.12,.05,floor=.05); P[...,0]=.05+np.abs(P[...,0]-.05)*.35; top=np.clip(P[...,2]-1.72,0,None); P[...,0]+=top*.55; P[...,2]-=top*.35
        if w<1: y=P[...,1]; P[...,1]=np.where(y<0,-.72*np.tanh(-y/.72),.50*np.tanh(y/.50))   # tied in: leans a little towards the window
        if trel:   # weathered fan trellis screwed to the wall
            for k in range(5): y=(k-2)*.055; tubes(mb,np.array([[V_(.022,y,-.12),V_(.022,y*1.9,trel*.5),V_(.022,y*2.9,trel*(1-.03*abs(k-2)))]]),np.array([[.0085]]),4,colr(r,1,V_(.30,.27,.23),.12),'cane')
            for z in(.35,.62,.88): h2=.055*2*(1+1.9*z)+.03; tubes(mb,np.array([[V_(.034,-h2,z*trel+r.normal(0,.006)),V_(.034,h2,z*trel+r.normal(0,.006))]]),np.array([[.0085]]),4,colr(r,1,V_(.28,.25,.21),.12),'cane',cap=True)
    else: n=8; q=np.sqrt((np.arange(n)+.5)/n); d=rdir(r,n,.1+.55*q); L=r.uniform(.8,1.5,n); P=grow(r,d*[.1,.1,0]+V_(0,0,-.04),d,L,15,.18,.05)
    ph=r.uniform(0,6.28,n); f=np.linspace(0,1,15)[None]**1.7*L[:,None]*(.12 if climb else .45); tubes(mb,P,.0065*np.linspace(1,.35,15)[None]*np.ones((n,1)),6,colr(r,n,V_(.15,.15,.07)),'bark',f,ph)
    i,u,p1,d1,_=children(r,P,L,8.5,.22 if climb else .3,.98,.85); L1=r.uniform(.12,.42,len(i)); 
    if climb: d1[:,0]=np.abs(d1[:,0])*1.2+.15; d1=nrm(d1)
    P1=grow(r,p1,d1,L1,7,.05,.06,.05); f1=(u**1.7*L[i]*(.15 if climb else .45))[:,None]+np.linspace(0,1,7)[None]**1.5*L1[:,None]*.35; tubes(mb,P1,np.linspace(.0027,.0014,7)[None]*np.ones((len(i),1)),4,colr(r,len(i),V_(.12,.15,.06)),'bark',f1,ph[i])
    for Q,LQ,fq,hq,pm,u0 in((P,L,f,ph,11,.3),(P1,L1,f1,ph[i],26,.1)):
        ii,uu,pp,dd,_=children(r,Q,LQ,pm*(.8 if climb else 1),u0,.98,1.0); dd=nrm(dd+UPV*.25)
        if climb: dd[:,0]=np.abs(dd[:,0]); dd=nrm(dd)
        k=r.random(len(ii))>.1; ii,uu,pp,dd=ii[k],uu[k],pp[k],dd[k]; pinnate(mb,r,'rose',pp,dd,r.uniform(.07,.12,len(ii)),2,.040,T,droop=.45,flex=fq[ii,np.minimum((uu*(fq.shape[1]-1)).astype(int),fq.shape[1]-1)],ph=hq[ii],col=dict(yellow=.05,brown=.02,lum=.2),lod='hi' if hi else 'lo',light=np.clip(.3+pp[:,2]/1.5,0,1))
    m=min(len(i),17 if climb else 12); k=r.choice(len(i),m,replace=False,p=(P1[:,-1,2].clip(.01)**2.5)/(P1[:,-1,2].clip(.01)**2.5).sum())
    for j in k:
        ax=nrm(P1[j,-1]-P1[j,-2]+(V_(.7,0,.2) if climb else UPV*.3)); t=r.random(); c=P1[j,-1]+ax*.012
        if t<.55: rosebloom(mb,r,c,ax,r.uniform(.028,.042),V_(*col)*np.exp(r.normal(0,.1)),r.choice([0,.15,.5]),f1[j,-1],ph[i][j])
        elif t<.75: rosebloom(mb,r,c,nrm(ax-UPV*.9),r.uniform(.026,.034),V_(*col)*.7,1.,f1[j,-1],ph[i][j])
        else: ball(mb,r,c[None],np.array([.008]),V_(.30,.10,.03)[None] if t<.88 else V_(.12,.16,.05)[None],'berry',f1[j,-1],ph[i][j],7,5,sq=(1,1,1.3),axis=ax[None])
    return mb
def lavender(s,n=95,hi=True,H=.52):
    r=R_(s); mb=MB(); nb=int(n*1.5); q=np.sqrt(r.random(nb)); d=rdir(r,nb,1.05*q); L=r.uniform(.16,.28,nb); P=grow(r,nrm(d*[1,1,0]+1e-6)*q[:,None]*.05+V_(0,0,-.02),d,L,7,-.12,.07,.05); ph=r.uniform(0,6.28,nb); tubes(mb,P,np.linspace(.0032,.0012,7)[None]*np.ones((nb,1)),4,colr(r,nb,V_(.15,.12,.085)),'bark',0.,ph)
    G=V_(.165,.195,.125); i,u,p,dd,t=children(r,P,L,190,.35,1.,.62); dd=nrm(dd+UPV*.3); lw=r.uniform(.022,.042,len(i)); c=colr(r,len(i),G,.18)*(.55+.5*u)[:,None]; blades(mb,r,p,dd,lw,np.full(len(i),.0036),c*.9,c,grav=.15,K=3,wob=.05,m='blade',flexk=.1,fold=.6,ph=ph[i],tipdead=.0)
    k=np.arange(n); k0=r.choice(nb,n); sd=nrm(nrm(P[k0,-1]-P[k0,-2])*.75+UPV*.55+r.normal(0,.10,(n,3))); SL=r.uniform(.6,1.15,n)*(H-.22); S=grow(r,P[k0,-1],sd,SL,9,.10,.022); fs=np.linspace(0,1,9)[None]**1.6*SL[:,None]*1.0; hs=ph[k0]+r.normal(0,.6,n); tubes(mb,S,np.linspace(.0013,.0009,9)[None]*np.ones((n,1)),4,colr(r,n,V_(.17,.20,.10)),'stem',fs,hs)
    I=[];O=[];Rr=[];T=[];LL=[]
    sl=r.uniform(.03,.055,n); age=np.clip(r.normal(.5,.3,n),0,1); e=S[:,-1]; ax=nrm(S[:,-1]-S[:,-2]); a,b=perp(ax); whorl=7; per=7
    for w in range(whorl):
        z=(w/(whorl-1))**1.15; z=np.full(n,z); z=np.where(w==0,-.55,z)
        for j in range(per):
            th=(j/per*6.283+w*.45+r.uniform(-.2,.2,n))[:,None]; rad=a*np.cos(th)+b*np.sin(th); I.append(k); O.append(e+ax*(z*sl)[:,None]+rad*.0022); Rr.append(nrm(rad*.75+ax*.75)); LL.append(.0062*(1-.35*max(0,w-3)/3)*r.uniform(.8,1.2,n))
    I=np.concatenate(I);O=np.concatenate(O);Rr=np.concatenate(Rr);LL=np.concatenate(LL); keep=r.random(len(I))>.08; I,O,Rr,LL=I[keep],O[keep],Rr[keep],LL[keep]; cal=mix(colr(r,len(I),V_(.20,.13,.30),.2),colr(r,len(I),V_(.27,.23,.24),.2),age[I]); ball(mb,r,O+Rr*LL[:,None]*.45,LL*.32,cal,'petal',fs[I,-1],hs[I],4,3,sq=(1,1,1.9),axis=Rr)
    op=r.random(len(I))<.30*(1-age[I]); florets(mb,r,(O+Rr*LL[:,None]*1.0)[op],Rr[op],np.full(op.sum(),.0042),V_(.26,.14,.50),colr(r,op.sum(),V_(.38,.22,.66),.15),4 if hi else 3,fs[I[op],-1],hs[I[op]],1,cup=.2)
    return mb,dict(flowers=np.concatenate([e+ax*sl[:,None]*.6,ax],1)[np.argsort(-e[:,2])[:12]])
def hosta(s,n=17,size=.2,target=(.095,.165,.055),var=None):
    r=R_(s); mb=MB(); q=(np.arange(n)+.5)/n; az=np.arange(n)*2.39996+r.normal(0,.25,n); sp=.12+1.0*q; d=np.stack([np.cos(az)*np.sin(sp),np.sin(az)*np.sin(sp),np.cos(sp)],1); L=size*r.uniform(.8,1.25,n)*(1.1-.15*q); P=grow(r,d*[.06,.06,0]+V_(0,0,-.02),d,L,8,.20,.03,floor=.03); ph=r.uniform(0,6.28,n); f=np.linspace(0,1,8)[None]**1.8*.10*np.ones((n,1)); tubes(mb,P,np.linspace(.0045,.0026,8)[None]*np.ones((n,1)),5,colr(r,n,V_(.17,.24,.09)),'stem',f,ph)
    t=nrm(P[:,-1]-P[:,-2]); hd=nrm(t*[1,1,0]+1e-6); dd=nrm(hd*.9-UPV*r.uniform(-.1,.55,n)[:,None]); c=leafcol(r,n,'hosta',target,lum=.12,yellow=.035,brown=.0); leaves(mb,r,'hosta',P[:,-1]-dd*.005,dd,nrm(UPV+hd*.25+SUN*.25+r.normal(0,.16,(n,3))),size*r.uniform(.75,1.2,n)*(1.05-.35*(1-q)*r.random(n)),c,lod='hi',W=.92,fold=.28,curl=.55,wav=.10,flex=f[:,-1],ph=ph,flut=.35,twist=.15)
    m=2; d=rdir(r,m,.18); S=grow(r,np.zeros((m,3)),d,np.array([size*3,size*2.6]),9,.1,.02); tubes(mb,S,np.linspace(.0032,.0016,9)[None]*np.ones((m,1)),5,V_(.20,.20,.10),'stem',np.linspace(0,.25,9)[None]*np.ones((m,1)),0.)
    for j in range(m): 
        k=14; u=np.linspace(.62,.99,k); p,t=at(S,np.full(k,j),u); a,b=perp(t); th=(np.arange(k)*2.4)[:,None]; o=nrm(a*np.cos(th)+b*np.sin(th)-UPV*.6); dr=r.random(k)<.55; ball(mb,r,p+o*.018,np.where(dr,.0035,.006),np.where(dr[:,None],BROWN,V_(.45,.36,.55)),'petal',.2,0.,6,4,sq=(.7,.7,2.4),axis=o); tubes(mb,np.stack([p,p+o*.012],1),np.array([[.0008,.0006]]),3,V_(.18,.2,.1),'stem',.2,0.)
    return mb
def grassy(s,n=330,H=1.05,W=.0068,plumes=24,base=.10,c0=(.10,.155,.045),c1=(.23,.25,.085),spread=.55,grav=.55):
    r=R_(s); mb=MB(); q=np.sqrt(r.random(n)); az=r.uniform(0,6.283,n); p=np.stack([np.cos(az)*q*base,np.sin(az)*q*base,np.full(n,-.03)],1); sp=(.05+spread*q)*r.uniform(.6,1.4,n); a2=az+r.normal(0,.5,n); d=np.stack([np.cos(a2)*np.sin(sp),np.sin(a2)*np.sin(sp),np.cos(sp)],1); L=H*r.uniform(.45,1.1,n); dead=r.random(n)<.13; C0=np.where(dead[:,None],colr(r,n,V_(.30,.22,.12),.2),colr(r,n,c0,.2)); C1=np.where(dead[:,None],colr(r,n,V_(.38,.29,.16),.2),colr(r,n,c1,.2)); blades(mb,r,p,d,L,W*r.uniform(.6,1.2,n),C0,C1,grav=grav*r.uniform(.5,1.6,n),K=12,wob=.02,flexk=.75,tipdead=.16,floor=.006)
    if plumes:
        q=np.sqrt(r.random(plumes)); az=r.uniform(0,6.283,plumes); sp=.03+.20*q; d=np.stack([np.cos(az)*np.sin(sp),np.sin(az)*np.sin(sp),np.cos(sp)],1); L=H*r.uniform(1.05,1.45,plumes); P=grow(r,d*[.4,.4,0]*q[:,None],d,L,10,.06,.015); ph=r.uniform(0,6.28,plumes); f=np.linspace(0,1,10)[None]**1.8*L[:,None]*.75; tubes(mb,P,np.linspace(.0018,.0009,10)[None]*np.ones((plumes,1)),4,colr(r,plumes,V_(.33,.27,.14)),'stem',f,ph); t=nrm(P[:,-1]-P[:,-2]); c=np.exp(r.normal(.15,.15,(plumes,1)))*[1.15,1.05,.95]
        for k in range(2): leaves(mb,r,'plume',P[:,-1]-t*.18*r.uniform(.9,1.1,(plumes,1)),t+r.normal(0,.03,t.shape),r.normal(size=(plumes,3)),r.uniform(.30,.42,plumes),c,lod='hi',fold=.5,curl=.18,wav=.3,flex=f[:,-1],ph=ph,flut=.4,twist=2.)
    return mb
def tuft(s,n=70,H=.24,c0=(.085,.14,.035),c1=(.17,.21,.06),W=.0042): return grassy(s,n,H,W,0,.045,c0,c1,.6,.5)
def gerani(s,n=120,hi=False):
    r=R_(s); mb=MB(); q=np.sqrt(r.random(n)); sp=.12+1.0*q; d=rdir(r,n,sp); L=r.uniform(.12,.26,n); P=grow(r,d*[.12,.12,0]+V_(0,0,-.02),d,L,6,-.1,.08,.05); ph=r.uniform(0,6.28,n); f=np.linspace(0,1,6)[None]**1.6*L[:,None]*.35; tubes(mb,P,np.array([[.0015,.0014,.0013,.0012,.0011,.001]]),3,colr(r,n,V_(.18,.19,.09)),'stem',f,ph); hd=nrm(d*[1,1,0]+r.normal(0,.2,(n,3))*[1,1,0]); sz=r.uniform(.05,.085,n); nn=nrm(UPV+SUN*.4+hd*.3+r.normal(0,.22,(n,3))); dd=nrm(hd-nn*(hd*nn).sum(1,keepdims=True)); leaves(mb,r,'gera',P[:,-1]-dd*sz[:,None]*.38,dd,nn,sz,leafcol(r,n,'gera',(.075,.135,.032),light=q,yellow=.04,brown=.01),lod='hi' if hi else 'lo',fold=.12,curl=.3,wav=.12,flex=f[:,-1],ph=ph)
    m=16; i=r.choice(n,m); S=grow(r,P[i,2],rdir(r,m,.5),r.uniform(.12,.2,m),6,.05,.08,.05); tubes(mb,S,np.array([[.0009]]),3,V_(.2,.17,.1),'stem',.09,ph[i]); fr=r.random(m)<.7; florets(mb,r,S[fr,-1],nrm(rdir(r,fr.sum(),.7)+SUN*.6),np.full(fr.sum(),.016),V_(.55,.35,.50),colr(r,fr.sum(),V_(.48,.16,.42),.12),5,.09,ph[i][fr],3,cup=.35); ball(mb,r,S[~fr,-1],np.full((~fr).sum(),.004),V_(.2,.13,.09),'stem',.09,ph[i][~fr],5,4,sq=(.7,.7,2.2))
    return mb
def ivy(s,w=1.7,h=1.75,n=1500,trail=6,key='ivy',top=.0,target=(.045,.082,.030),lod='lo'):
    """wall ivy: plane x=0, viewer at +x, y along the wall, z up"""
    r=R_(s); mb=MB(); m=int(20*w/1.7); y0=np.sort(r.uniform(-w*.55,w*.5,m)); r.shuffle(y0); yc=r.uniform(-.25,.2)*w; env=.35+.8*np.exp(-((y0-yc)/(w*.38))**2); P=[];K=22
    for j in range(m*3):
        a=j%m; L=r.uniform(.6,1.12)*h*1.12*env[a]; d=V_(0,r.normal(0,.55),1.); d=nrm(d); p=np.array([V_(.012,y0[a]+r.normal(0,.04),0.)]) if j<m else P[a][:, r.integers(3,14)]; q=grow(r,p,d[None],np.array([L if j<m else L*.6]),K,.02,.16,.05); q[...,0]=.012+.02*r.random()+np.clip(q[...,2]-(h-.03),0,None)*.25; P.append(q)
    for j in range(9):   # runners: long, thin, sideways, nearly bare
        a=r.integers(m); sg=1. if j%2 else -1.; q=grow(r,P[a][:,r.integers(2,16)],nrm(V_(0,sg,r.uniform(-.05,.75)))[None],np.array([r.uniform(.5,1.1)*w*.6]),K,.01,.12,.0,floor=.03); q[...,0]=.010+.012*r.random(); P.append(q)
    P=np.concatenate(P); P[...,2]=np.where(P[...,2]>h+.12,h+.12-(P[...,2]-h-.12)*.5,P[...,2]); ph=r.uniform(0,6.28,len(P)); tubes(mb,P,np.linspace(.006,.0015,K)[None]*r.uniform(.5,1.1,(len(P),1)),4,colr(r,len(P),V_(.13,.10,.07)),'bark',0.,ph)
    LP=np.linalg.norm(np.diff(P,axis=1),axis=-1).sum(1); LP[-9:]*=.55; i=r.choice(len(P),n,p=LP/LP.sum()); u=r.random(n)**.8; p,t=at(P,i,u*.999); p=p+np.stack([r.gamma(2.,.015,n)*(1.2-.4*u)*np.where(i>=len(P)-9,.5,1.),r.normal(0,.05,n),r.normal(0,.04,n)],1); k=p[:,2]>.02; p,i,u,t=p[k],i[k],u[k],t[k]; n=len(p); sz=np.clip(r.normal(.062,.015,n),.025,.1)*(1-.35*(u>.85)); d=nrm(np.stack([r.uniform(.1,.6,n),r.normal(0,.55,n),-r.uniform(.4,1.,n)],1)); nn=nrm(np.stack([np.full(n,.8),r.normal(0,.3,n),r.uniform(.25,.9,n)],1)); out=np.clip(p[:,0]/.07,0,1); young=(u>.86)|(r.random(n)<.07); c=leafcol(r,n,key,target,light=out,yellow=.015,brown=.01,lum=.22); base=p*[0.35,1,1]-d*sz[:,None]*.1
    tubes(mb,np.stack([base,p],1),np.array([[.0009,.0008]]),3,V_(.15,.13,.07),'stem',.015,ph[i]); leaves(mb,r,key,p[~young],d[~young],nn[~young],sz[~young],c[~young],lod=lod,fold=.18,curl=.25,wav=.05,flex=.015,ph=ph[i][~young]); leaves(mb,r,'ivyy',p[young],d[young],nn[young],sz[young]*.72,leafcol(r,young.sum(),'ivyy',(.10,.17,.035)),lod=lod,fold=.15,curl=.2,flex=.02,ph=ph[i][young])
    S=grow(r,np.stack([np.full(trail,.05),r.uniform(-w*.45,w*.45,trail),r.uniform(.5,1,trail)*h],1),np.stack([np.full(trail,1.2),r.normal(0,.4,trail),r.uniform(-.2,.8,trail)],1),r.uniform(.25,.6,trail),9,1.1,.08); hs=r.uniform(0,6.28,trail); fs=np.linspace(0,.22,9)[None]*np.ones((trail,1)); tubes(mb,S,np.linspace(.0022,.001,9)[None]*np.ones((trail,1)),4,V_(.15,.14,.07),'bark',fs,hs); twigleaves(mb,r,'ivyy',S,np.full(trail,.45),24,(.085,.15,.035),.045,u0=.05,opposite=False,droop=.7,fl=fs,ph=hs)
    return mb
def tomato(s,H=1.5):
    r=R_(s); mb=MB(); cane=np.array([[V_(.045,.02,-.2),V_(.03+r.normal(0,.02),.01,.8),V_(.02+r.normal(0,.05),r.normal(0,.05),H+.22)]]); 
    for j,cn in enumerate((cane,)): tubes(mb,cn,np.array([[.0075,.007,.006]]),7,V_(.36,.27,.13)[None],'cane')
    K=16; P=grow(r,V_(0,0,-.03)[None],V_(0,0,1.)[None],np.array([H*1.08]),K,0.,.10,.12); P[...,:2]=P[...,:2]*.45+np.linspace(0,.02,K)[None,:,None]; f=np.linspace(0,1,K)[None]**1.8*.16; tubes(mb,P,np.linspace(.0095,.0035,K)[None],7,V_(.15,.21,.075)[None],'stem',f,0.); T=(.075,.125,.036)
    n=22; u=np.linspace(.10,.985,n)+r.normal(0,.01,n); p,t=at(P,np.zeros(n,int),np.clip(u,0,.99)); a,b=perp(t); th=(np.arange(n)*2.6+r.normal(0,.4,n))[:,None]; d=nrm(a*np.cos(th)+b*np.sin(th)+t*(.35+.5*u[:,None])); L=.34*np.where(u>.8,1-(u-.8)*3.2,1)*r.uniform(.8,1.15,n)*np.where(u<.3,.8,1); old=u<.36
    for q,kw in((~old,dict(yellow=.03,brown=.0,lum=.15)),(old,dict(yellow=.16,brown=.12,lum=.2))): pinnate(mb,r,'hydr',p[q],d[q],L[q],4,.105,T,droop=.85,irregular=.9,flex=f[0,(u[q]*(K-1)).astype(int)]+.05,ph=r.uniform(0,6.28,q.sum()),W=.72,col=kw,fold=.5,curl=.75,pcol=(.14,.19,.075))
    i,u2,p2,d2,_=children(r,P,np.array([H]),8,.25,.92,.6); pinnate(mb,r,'hydr',p2,nrm(d2+UPV*.3),r.uniform(.14,.24,len(i)),3,.07,V_(*T)*1.15,droop=.6,irregular=.9,W=.7,fold=.4,curl=.6,flex=.1,ph=1.)
    for z in(.42,.62,.80):
        if r.random()<.12: continue
        q,_=at(P,np.zeros(1,int),np.array([z*.93])); az=r.uniform(-1.2,1.2)+3.14; o=V_(np.cos(az),np.sin(az),.1); S=grow(r,q,o[None],np.array([.17]),7,.9,.03); tubes(mb,S,np.linspace(.0028,.0017,7)[None],4,V_(.15,.2,.08),'stem',.05,2.); m=r.integers(4,7); uu=np.linspace(.4,1,m); c,_=at(S,np.zeros(m,int),uu*.99); rad=r.uniform(.016,.030,m)*(1.1-.35*uu); sd=np.where(np.arange(m)%2,1,-1)[:,None]*nrm(cr(o,UPV)); fr=c+sd*rad[:,None]*.9-UPV*rad[:,None]*.85; ripe=np.clip(r.normal(1.25-z*1.45,.25,m)+.3*(1-uu),0,1); col=np.where((ripe<.5)[:,None],mix(np.broadcast_to(V_(.17,.24,.06),(m,3)),V_(.42,.24,.05),ripe*2),mix(np.broadcast_to(V_(.45,.20,.04),(m,3)),V_(.42,.035,.014),ripe*2-1)); ball(mb,r,fr,rad,col,'fruit',.05,2.,14,9,sq=(1,1,.9)); florets(mb,r,fr+UPV*rad[:,None]*.86,np.repeat(UPV[None],m,0),rad*.8,V_(.1,.15,.05),V_(.1,.15,.05),5,.05,2.,1,'stem',cup=-.25); tubes(mb,np.stack([c,fr+UPV*rad[:,None]*.85],1),np.array([[.0013]]),3,V_(.14,.19,.07),'stem',.05,2.)
    k=8; e=P[0,-3]; florets(mb,r,e+r.normal(0,.03,(k,3))+V_(.04,0,0),rdir(r,k,1.6),np.full(k,.009),V_(.55,.40,.03),V_(.60,.45,.04),5,.16,0.,1,cup=-.3)
    for z in(.3,.62,.92):   # garden twine
        q,_=at(P,np.zeros(1,int),np.array([z*.92])); c=np.array([.034+.0,.012,q[0,2]]); th=np.linspace(0,6.5,14); mid=(q[0]+c)/2; ex=np.linalg.norm((q[0]-c)[:2])/2+.011; dirx=nrm((q[0]-c)*[1,1,0]); diry=V_(-dirx[1],dirx[0],0); tubes(mb,(mid+np.cos(th)[:,None]*dirx*ex+np.sin(th)[:,None]*diry*.011+UPV*(th[:,None]*.0008))[None],np.array([[.0013]]),4,V_(.30,.22,.10)[None],'twine')
    return mb
def pelarg(s,n=27,hi=True):
    """ivy-leaved pelargonium spilling out of a pot (origin = soil surface)"""
    r=R_(s); mb=MB(); d=rdir(r,n,r.uniform(.2,1.35,n)); L=r.uniform(.16,.38,n); P=grow(r,d*[.05,.05,0]+V_(0,0,-.01),d,L,9,.55*np.clip(L/.3,.3,1.4),.06,.03); ph=r.uniform(0,6.28,n); f=np.linspace(0,1,9)[None]**1.6*L[:,None]*.35; tubes(mb,P,np.linspace(.0036,.0019,9)[None]*np.ones((n,1)),5,colr(r,n,V_(.17,.17,.08)),'stem',f,ph); twigleaves(mb,r,'ivyy',P,L,42,(.085,.150,.040),.050,u0=.12,opposite=False,ang=1.15,droop=.25,fl=f,ph=ph,lod='hi',taper=.35,petiole=.5,fold=.12,curl=.2,wav=.1,col=dict(yellow=.07,brown=.03,lum=.16))
    m=10; i=r.choice(n,m,replace=False); S=grow(r,P[i,6],nrm(rdir(r,m,.45)+nrm(d[i]*[1,1,0])*.35),r.uniform(.10,.17,m),7,.05,.03); tubes(mb,S,np.linspace(.0016,.0012,7)[None]*np.ones((m,1)),4,V_(.17,.18,.08),'stem',.12,ph[i])
    for j in range(m):
        k=r.integers(7,15); u=nrm(r.normal(size=(k,3))+UPV*.7); c=S[j,-1]; p=c+u*.028*r.uniform(.8,1.15,(k,1)); tubes(mb,np.stack([np.repeat(c[None],k,0),p],1),np.array([[.0006]]),3,V_(.2,.16,.09),'stem',.12,ph[i][j]); old=r.random()<.3; a=(r.random(k)<(.85 if old else .15)); florets(mb,r,p[~a],u[~a],np.full((~a).sum(),.015),V_(.42,.02,.05),colr(r,(~a).sum(),V_(.60,.045,.075),.1),5,.12,ph[i][j],2,cup=.25,curl=-.1); florets(mb,r,p[a],nrm(u[a]-UPV*.5),np.full(a.sum(),.009),V_(.16,.06,.04),V_(.2,.1,.06),4,.12,ph[i][j],1,cup=1.,curl=.6)
    return mb
def needleherb(s,H=.32,n=34,c=(.06,.085,.040),size=(.014,.026)):
    """rosemary"""
    r=R_(s); mb=MB(); d=rdir(r,n,.85*np.sqrt(r.random(n))); L=r.uniform(.5,1.1,n)*H; P=grow(r,d*[.04,.04,0]+V_(0,0,-.01),d,L,8,-.12,.08,.06); ph=r.uniform(0,6.28,n); f=np.linspace(0,1,8)[None]**1.7*L[:,None]*.25; tubes(mb,P,np.linspace(.0028,.0012,8)[None]*np.ones((n,1)),4,colr(r,n,V_(.17,.13,.09)),'bark',f,ph); i,u,p,dd,_=children(r,P,L,420,.12,1.,.85); lw=r.uniform(*size,len(i)); cc=colr(r,len(i),c,.18)*(.7+.5*u)[:,None]; blades(mb,r,p,dd,lw,np.full(len(i),.0024),cc,cc*1.15,grav=.1,K=3,wob=.03,flexk=.05,fold=.7,ph=ph[i]); return mb
def basil(s,n=26,key='hydr',size=.05,T=(.085,.155,.035),H=.24):
    r=R_(s); mb=MB(); d=rdir(r,n,.6*np.sqrt(r.random(n))); L=r.uniform(.6,1.1,n)*H; P=grow(r,d*[.09,.09,0]+V_(0,0,-.01),d,L,7,.05,.06,.05); ph=r.uniform(0,6.28,n); f=np.linspace(0,1,7)[None]**1.6*L[:,None]*.4; tubes(mb,P,np.linspace(.0024,.0014,7)[None]*np.ones((n,1)),4,colr(r,n,V_(.17,.2,.09)),'stem',f,ph); twigleaves(mb,r,key,P,L,34,T,size,u0=.2,ang=1.05,droop=.35,fl=f,ph=ph,lod='lo',fold=.35,curl=.4,taper=.5,col=dict(yellow=.05,brown=.03)); return mb
def strap(s,n=34,H=.55,W=.021,c0=(.12,.17,.06),c1=(.09,.145,.04)):
    r=R_(s); mb=MB(); q=np.sqrt(r.random(n)); d=rdir(r,n,.12+.75*q); c=colr(r,n,c1,.15); dd=r.random(n)<.14; c[dd]=colr(r,dd.sum(),TAN,.2); blades(mb,r,d*[.06,.06,0]+V_(0,0,-.02),d,H*r.uniform(.6,1.1,n),W*r.uniform(.7,1.15,n),colr(r,n,c0,.1),c,grav=.95*r.uniform(.5,1.4,n),K=18,wob=.012,flexk=.35,fold=.25,tipdead=.10)
    m=3; S=grow(r,np.zeros((m,3)),rdir(r,m,.25),H*r.uniform(1.1,1.4,m),8,.08,.02); tubes(mb,S,np.linspace(.0042,.0032,8)[None]*np.ones((m,1)),6,V_(.17,.20,.09),'stem',np.linspace(0,1,8)[None]**1.7*.3,1.)
    for j in range(m): k=26; u=nrm(r.normal(size=(k,3))+UPV*.6); c=S[j,-1]; p=c+u*.045; tubes(mb,np.stack([np.repeat(c[None],k,0),p],1),np.array([[.0009]]),3,V_(.2,.2,.1),'stem',.3,1.); dr=(j==0); ball(mb,r,p,np.full(k,.0045),(TAN if dr else V_(.14,.18,.07)),'stem',.3,1.,6,4,sq=(.8,.8,1.5),axis=u)
    return mb
def deadpot(s):
    r=R_(s); mb=MB(); n=14; d=rdir(r,n,.7*np.sqrt(r.random(n))); L=r.uniform(.14,.3,n); P=grow(r,d*[.03,.03,0],d,L,7,.15,.12); tubes(mb,P,np.linspace(.0022,.001,7)[None]*np.ones((n,1)),4,colr(r,n,V_(.24,.17,.10),.25),'bark',.03,0.); twigleaves(mb,r,'dead',P,L,13,(.17,.095,.045),.032,u0=.3,droop=1.2,opposite=False,fold=.8,curl=1.6,wav=.4,col=dict(yellow=0,brown=0,lum=.3)); return mb
def chips(s,area=.5,n=240):
    """a patch of bark mulch: flat broken bark chips lying on z=0"""
    r=R_(s); mb=MB(); p=np.stack([r.uniform(-area/2,area/2,n)*1.25,r.uniform(-area/2,area/2,n)*1.25,np.abs(r.normal(0,.006,n))],1); L=np.clip(r.lognormal(np.log(.026),.5,n),.008,.075); W=L*r.uniform(.28,.7,n); H=np.clip(W*r.uniform(.12,.35,n),.002,.009); az=r.uniform(0,6.28,n); ti=r.normal(0,.28,n); a=np.stack([np.cos(az)*np.cos(ti),np.sin(az)*np.cos(ti),np.sin(ti)],1); up=nrm(UPV+r.normal(0,.25,(n,3))); b=nrm(cr(up,a)); c=cr(a,b); k=7; th=np.arange(k)/k*6.283; rr=r.uniform(.65,1.1,(n,k)); X=np.cos(th)*rr;Y=np.sin(th)*rr
    X=np.sign(X)*np.abs(X)**.75; bot=p[:,None]+a[:,None]*(X*L[:,None]*.5)[...,None]+b[:,None]*(Y*W[:,None]*.5)[...,None]; bend=(X**2*L[:,None]*r.uniform(-.12,.2,(n,1)))[...,None]*c[:,None]; top=bot+c[:,None]*H[:,None,None]*r.uniform(.6,1.3,(n,k,1))+bend; bot=bot+bend; V=np.concatenate([top,bot,top.mean(1,keepdims=True)+c[:,None]*(H*r.uniform(0,.5,n))[:,None,None]],1); i=np.arange(k); j=(i+1)%k; T=np.concatenate([np.stack([np.full(k,2*k),i,j],1),np.stack([i,i+k,j+k],1),np.stack([i,j+k,j],1)]); m=2*k+1
    g=r.random(n); C=np.where((g<.25)[:,None],V_(.24,.17,.11),np.where((g<.6)[:,None],V_(.12,.068,.04),V_(.065,.042,.028)))*np.exp(r.normal(0,.3,(n,1))); uv=np.stack([(X*L[:,None]*.5+rep(r.random((n,1)),1)),(Y*W[:,None]*.5+r.random((n,1)))],-1); uv=np.concatenate([uv,uv+.004,uv.mean(1,keepdims=True)],1)*6
    mb.add(V.reshape(-1,3),(T[None]+(np.arange(n)*m)[:,None,None]).reshape(-1,3),rep(C,m),'chip',uv.reshape(-1,2),False); q=26; t=np.stack([r.uniform(-area*.6,area*.6,q),r.uniform(-area*.6,area*.6,q),r.uniform(.002,.012,q)],1); d=np.stack([r.normal(size=q),r.normal(size=q),r.normal(0,.12,q)],1); tubes(mb,grow(r,t,d,r.uniform(.03,.12,q),4,0.,.12),np.array([[.0014,.0013,.001,.0007]]),4,colr(r,q,V_(.17,.12,.08),.3),'bark')
    return mb
def litter(s,n=9,area=.45,key=('dead','yell')):
    r=R_(s); mb=MB(); 
    for k in key: m=n if k=='dead' else max(1,n//4); p=np.stack([r.uniform(-area,area,m)/2,r.uniform(-area,area,m)/2,r.uniform(.006,.022,m)],1); add_leaf_litter(mb,r,p,np.repeat(UPV[None],m,0),k,.055,'hi',flat=.35)
    return mb
SP={}
for i in range(2): SP[f'lilac{i}']=(lilac,(11+i,),{})
for i in range(3): SP[f'laurel{i}']=(laurel,(21+i,),{})
for i in range(3): SP[f'vibur{i}']=(vibur,(31+i,),{})
for i in range(2): SP[f'purple{i}']=(purple,(41+i,),{})
for i in range(2): SP[f'budd{i}']=(budd,(51+i,),{})
SP.update(box0=(box,(61,),{}),box1=(box,(62,.52,.33,.08),{}),box2=(box,(63,.85,.36,.07),{}),hydr0=(hydr,(71,1.05,17),{}),hydr1=(hydr,(72,.9,13),dict(brown=.65)),hydr2=(hydr,(73,1.15,19),dict(brown=.3)),hydrH=(hydr,(74,.72,9,True,.45),{}))
SP.update(rose0=(rose,(81,),dict(col=(.62,.30,.27))),rose1=(rose,(82,),dict(col=(.70,.62,.42))),climb0=(rose,(83,True),dict(col=(.60,.10,.16))),climb1=(rose,(84,True),dict(col=(.62,.13,.19))))
for i in range(4): SP[f'lav{i}']=(lavender,(91+i,int(70+20*(i%3))),dict(H=.47+.05*(i%3)))
for i in range(4): SP[f'hosta{i}']=(hosta,(101+i,24+5*i,.15+.018*i),dict(target=[(.095,.165,.055),(.075,.125,.065),(.12,.19,.05),(.09,.155,.05)][i]))
SP.update(climbH=(rose,(85,True),dict(col=(.74,.50,.36),w=.52,trel=1.75)),miscH=(grassy,(114,240,.80),dict(plumes=13)))
for i in range(3): SP[f'misc{i}']=(grassy,(111+i,[640,520,430][i],[1.15,1.0,.85][i]),dict(plumes=[30,22,16][i]))
for i in range(2): SP[f'sedge{i}']=(grassy,(121+i,230,.42),dict(W=.0045,plumes=0,base=.06,c0=(.11,.13,.05),c1=(.27,.22,.09),spread=.8,grav=.9))
for i in range(6): SP[f'tuft{i}']=(tuft,(131+i,[40,70,95,55,80,30][i],[.16,.24,.32,.2,.28,.36][i]),{})
for i in range(3): SP[f'gera{i}']=(gerani,(141+i,[110,140,80][i]),{})
SP.update(geraH=(gerani,(145,110,True),{}),ivy0=(ivy,(151,1.7,1.75,2300),{}),ivy1=(ivy,(152,1.4,1.5,1500),{}),ivy2=(ivy,(156,1.5,.95,950,3),{}))
for i in range(4): SP[f'tom{i}']=(tomato,(161+i,[1.5,1.32,1.6,1.1][i]),{})
SP.update(pel0=(pelarg,(171,),{}),pel1=(pelarg,(172,20),{}),rosm0=(needleherb,(173,),{}),basil0=(basil,(174,),{}),basil1=(basil,(175,20),dict(key='rose',size=.028,T=(.07,.12,.045),H=.16)),strap0=(strap,(176,),{}),strap1=(strap,(177,40,.45,.016),{}),deadpot0=(deadpot,(178,),{}))
for i in range(6): SP[f'chips{i}']=(chips,(181+i,.5,[240,210,260,150,90,60][i]),{})
for i in range(5): SP[f'litter{i}']=(litter,(191+i,[9,6,12,4,7][i]),{})
SP['lav4']=SP['lav2']   # same plant, light version for the far bed
NEAR=('lav1','lav2','lav3','hydrH','climbH','geraH','miscH','pel','rosm','basil','strap','deadpot','chips','litter','tuft','box1')
def run(k):
    import gen; gen.FAR[0]=not k.startswith(NEAR)
    f,a,kw=SP[k]; o=f(*a,**kw); mb,meta=o if isinstance(o,tuple) else (o,{}); g=mb.done(); g['mats']=np.array(g['mats']); np.savez(os.path.join(GEO,k+'.npz'),**{q:(v.astype(np.float32) if v.dtype==np.float64 else v) for q,v in g.items()},**{'meta_'+q:v for q,v in meta.items()}); lo,hi=g['V'].min(0),g['V'].max(0); return k,len(g['T']),lo,hi
if __name__=='__main__':
    os.makedirs(GEO,exist_ok=True); w=sys.argv[1:]; ks=[k for k in SP if not w or any(k.startswith(x) for x in w)]; tot=0
    with cf.ProcessPoolExecutor(8) as ex:
        for k,n,lo,hi in ex.map(run,ks): tot+=n; print(f'{k:9s} {n/1000:7.1f}k  x {lo[0]:.2f}..{hi[0]:.2f}  y {lo[1]:.2f}..{hi[1]:.2f}  z {lo[2]:.2f}..{hi[2]:.2f}')
    print('total M tris',tot/1e6)
