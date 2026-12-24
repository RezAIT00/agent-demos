"""Splash life stages as SDF -> marching cubes. Units mm. run with venv python. -> work/RAIN/protos.npz"""
import numpy as np, sys
from skimage.measure import marching_cubes
from skimage.filters import gaussian
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
N=int(sys.argv[1]) if len(sys.argv)>1 else 48; LIFE=110.0
out={}
def build(var,st):
    rs=np.random.RandomState(100+var); ms=(st+.5)/N*LIFE; res=.36 if ms<30 else .30
    crown=ms<30; X=17 if crown else 7; Z=17 if crown else 30
    x=np.arange(-X,X+res,res); z=np.arange(-1.5,Z,res); x3,y3,z3=np.meshgrid(x,x,z,indexing='ij')
    r=np.hypot(x3,y3); th=np.arctan2(y3,x3); ground=z3.copy(); d=ground
    if crown:
        n=rs.randint(9,14); ph=rs.uniform(0,6.28); lob=.5+.5*np.cos(n*th+ph+.6*np.sin(2*th+ph)+.4*np.sin(3*th))
        low=1+.16*np.sin(th+ph)+.10*np.sin(2*th+1.7*ph)+.08*np.sin(3*th+ph*.3)
        R=2.2+7.0*(1-np.exp(-ms/11.)); H=(7.2*np.sin(np.pi*np.clip(ms/27.,0,1)**.62))*(.8+.35*rs.rand())*low
        hh=np.maximum(H*(.78+.3*lob*ss(3,12,ms)),.05); flare=.30+.10*rs.rand()
        zz=np.clip(z3,0,None); Rw=R+flare*zz*(1+.03*zz)-1.1*np.exp(-zz/1.3)*0+1.4*np.exp(-zz/.9)*ss(2,10,ms)
        Rw*=1+.035*np.cos(n*th+ph)*ss(0,6,z3)
        thick=(.42+.25*np.exp(-zz/1.))*(1-.35*ss(16,28,ms))+.02
        wall=np.abs(r-Rw)*.93-thick*.5
        wall=np.maximum(wall,(z3-hh)*.9); rim=np.hypot(r-Rw,z3-hh)-(.34+.25*lob*ss(3,14,ms)); c=smin(wall,rim,.5)
        for k in range(n):                                              # fingers and thrown beads
            a=(2*np.pi*k-ph)/n+rs.normal(0,.09); a_h=np.interp(a%(2*np.pi),np.linspace(0,2*np.pi,96),[0]*96) if 0 else 0
            lw=1+.16*np.sin(a+ph)+.10*np.sin(2*a+1.7*ph)+.08*np.sin(3*a+ph*.3); h0=float(7.2*np.sin(np.pi*min(ms/27.,1)**.62))*lw*1.02
            L=rs.uniform(.5,3.2)*ss(3,13,ms); r0=R+flare*h0; dr=.62; ca,sa=np.cos(a),np.sin(a)
            p0=np.array([r0*ca,r0*sa,h0]); p1=p0+L*np.array([dr*ca,dr*sa,.8]); ab=p1-p0
            t=np.clip(((x3-p0[0])*ab[0]+(y3-p0[1])*ab[1]+(z3-p0[2])*ab[2])/(ab@ab+1e-6),0,1)
            dd=np.sqrt((x3-p0[0]-t*ab[0])**2+(y3-p0[1]-t*ab[1])**2+(z3-p0[2]-t*ab[2])**2)
            c=smin(c,dd-(.46-.16*t+.30*ss(.7,1,t)*ss(4,12,ms))*(1-.5*ss(20,29,ms)),.45)
            t0=rs.uniform(5,15)
            if rs.rand()<.75 and ms>t0:
                q=(ms-t0)*1e-3; v=rs.uniform(.25,.62); vz=rs.uniform(.25,.75); pr=r0*.92+1.5+v*q*1000; pz=h0*0+6.5*lw+2+(vz*q-4.9*q*q)*1000; rad=rs.uniform(.25,.62)
                if pz>rad: c=np.minimum(c,np.sqrt((x3-pr*ca)**2+(y3-pr*sa)**2+(z3-pz)**2)-rad)
        d=smin(ground,c,1.3*(1-ss(23,30,ms))+.25)
        if ms>20: d=smin(d,np.sqrt(r**2+(z3-1.2*ss(20,30,ms)+3.2)**2)-3.2,1.5)
    else:
        u=(ms-27)/83.; hj=(17+6*rs.rand())*np.sin(np.pi*np.clip((ms-27)/52.,0,1))**.9 if ms<79 else 0
        lean=rs.uniform(-.06,.06,2); xx=x3-lean[0]*z3; yy=y3-lean[1]*z3; rr=np.hypot(xx,yy)
        if hj>.2:
            zz=np.clip(z3/hj,0,1.0); prof=(2.6*np.exp(-zz*4.5)+.95-.42*zz)*(.55+.45*ss(27,38,ms)) ; prof*=1-.45*np.exp(-((zz-.80)/.09)**2)*ss(38,50,ms)
            col=np.maximum((rr-prof)*.9,(z3-hj)); tip=np.sqrt(xx**2+yy**2+(z3-hj)**2)-(1.05+.35*ss(34,48,ms)); c=smin(col,tip,.9); d=smin(ground,c,2.2)
        if ms>50:
            q=(ms-50)*1e-3; pz=22.0+3+(.17*q-4.9*q*q)*1000-(1.5 if var%2 else 0); wob=1+.16*np.sin(q*2*np.pi*70)*np.exp(-q*22); rad=1.45+.3*rs.rand()
            if pz>rad*.3: d=np.minimum(d,np.sqrt((xx/wob**-.5)**2+(yy/wob**-.5)**2+((z3-pz)/wob)**2)-rad) if pz>rad+.5 else smin(d,np.sqrt(xx**2+yy**2+(z3-pz)**2)-rad,1.5)
        if hj<=.2: d=smin(d,np.sqrt(r**2+(z3+4.6-.9*(1-ss(79,105,ms)))**2)-4.6,1.2)
    d=gaussian(d,.55)
    v,f,_,_=marching_cubes(d,0.0); v=v*res+np.array([-X,-X,-1.5]); f=f[:,::-1]
    zf=v[f][:,:,2].max(1); rf=np.hypot(v[f][:,:,0],v[f][:,:,1]).min(1); keep=(zf>.07)&(np.abs(v[f][:,:,0]).max(1)<X-.6)&(np.abs(v[f][:,:,1]).max(1)<X-.6); f=f[keep]
    if len(f)==0: f=np.array([[0,1,2]])
    u,inv=np.unique(f,return_inverse=True); return v[u].astype('f4'),inv.reshape(-1,3).astype('i4')
tot=0
for var in range(3):
    for st in range(N):
        v,f=build(var,st); out[f"v{var}_{st}"]=v; out[f"f{var}_{st}"]=f; tot+=len(f)
np.savez_compressed("work/RAIN/protos.npz",N=N,LIFE=LIFE,**out); print("faces",tot)
