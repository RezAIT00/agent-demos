"""Sound engine for mix.py: loading, filters, loudness, binaural placing (SADIE II KU100, measured head), measured room (Motus), house shell. Only processes recordings; it makes no sound of its own."""
import sys,os,glob,json,hashlib
import numpy as np, soundfile as sf
from scipy import signal as S
from scipy.spatial import cKDTree
import scipy.fft as FT
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); RAW=HERE+'/raw/'; WORK=ROOT+'/work/SOUND/'; CACHE=WORK+'cache/'; os.makedirs(CACHE,exist_ok=True)
SR=48000; DUR=60.0; N=int(SR*DUR); HOP=512; WIN=1024; NF=1536; F=np.fft.rfftfreq(NF,1/SR)
HANN=np.hanning(WIN+1)[:-1].astype('f4'); NB=N//HOP+2; TB=np.arange(NB)*HOP/SR            # block b is centred on sample b*HOP
db=lambda x:10.0**(np.asarray(x)/20.0)
def smooth(a,b,x): u=np.clip((x-a)/(b-a),0,1); return u*u*(3-2*u)
# ---------- files ----------
USED={}
def find(p):
    g=glob.glob(RAW+p) if '*' in p else [RAW+p]
    if not g or not os.path.exists(g[0]): raise FileNotFoundError(p)
    return g[0].replace('\\','/')
def load(p,a=0.,b=None,ch=0):
    """mono float32 at 48 kHz. ch = index or 'mid'."""
    f=find(p); key=CACHE+hashlib.md5(f'{f}|{a}|{b}|{ch}|{os.path.getsize(f)}'.encode()).hexdigest()[:16]+'.npy'; USED.setdefault(f[len(RAW):],0); USED[f[len(RAW):]]+=1
    if os.path.exists(key): return np.load(key)
    i=sf.info(f); s=int(a*i.samplerate); x,sr=sf.read(f,start=s,frames=(int((b-a)*i.samplerate) if b else -1),dtype='float32',always_2d=True)
    x=x.mean(1) if ch=='mid' else x[:,ch]
    if sr!=SR: g=np.gcd(sr,SR); x=S.resample_poly(x,SR//g,sr//g)
    x=(x-x.mean()).astype('f4'); np.save(key,x); return x
# ---------- filters ----------
def flt(x,kind,f,o=2): return S.sosfiltfilt(S.butter(o,np.asarray(f)/(SR/2),kind,output='sos'),x,axis=0).astype('f4') if len(x)>40 else x
hp=lambda x,f,o=2: flt(x,'highpass',f,o); lp=lambda x,f,o=2: flt(x,'lowpass',f,o)
def shelf(x,f,g):                                                          # high shelf, g dB above f (zero phase)
    l=lp(x,f,1); return l+(x-l)*db(g)
def curve(x,pts):                                                          # zero-phase EQ from {Hz: dB}
    k=np.array(sorted(pts)); v=np.array([pts[q] for q in k]); q=np.fft.rfftfreq(2048,1/SR); H=db(np.interp(np.log(q.clip(20)),np.log(k),v)); h=np.fft.irfft(H); h=(np.roll(h,1024)*np.hanning(2048)).astype('f4'); return S.oaconvolve(x,h,'same').astype('f4')
_k=[(np.array([1.53512485958697,-2.69169618940638,1.19839281085285]),np.array([1.,-1.69065929318241,.73248077421585])),(np.array([1.,-2.,1.]),np.array([1.,-1.99004745483398,.99007225036621]))]
def kw(x):
    for b,a in _k: x=S.lfilter(b,a,x,axis=0)
    return x
def rmsenv(x,sec):
    n=max(3,int(sec*SR))|1; w=np.hanning(n+2)[1:-1]; return np.sqrt(np.maximum(S.oaconvolve(x.astype('f8')**2,w/w.sum(),'same'),1e-16)).astype('f4')
def steady(x): return x/np.sqrt((kw(x)**2).mean()+1e-16)                   # K-weighted rms = 1
def hit(x,sec=.1): return x/(rmsenv(kw(np.pad(x,SR//10)),sec).max()+1e-12)       # loudest 100 ms = 1
def fade(x,i=.005,o=.02):
    x=x.copy(); a=min(int(i*SR),len(x)); b=min(int(o*SR),len(x)); 
    if a: x[:a]*=.5-.5*np.cos(np.pi*np.arange(a)/a)
    if b: x[-b:]*=.5+.5*np.cos(np.pi*np.arange(b)/b)
    return x
def gate(x,depth=20,thr=9,pct=20,nper=1024):                               # gentle spectral gate for noisy single bird calls
    key=CACHE+'g'+hashlib.md5(x.tobytes()+repr((depth,thr,pct,nper)).encode()).hexdigest()[:16]+'.npy'
    if os.path.exists(key): return np.load(key)
    f,t,Z=S.stft(x,SR,nperseg=nper,noverlap=nper*3//4); P=np.abs(Z); n=np.percentile(P,pct,axis=1,keepdims=True); r=20*np.log10(P/(n+1e-12)+1e-12); m=smooth(thr-4,thr+5,r)
    m=S.fftconvolve(m,np.outer(np.hanning(5)[1:-1],np.hanning(7)[1:-1])/(np.hanning(5).sum()*np.hanning(7).sum()),'same').clip(0,1); g=db(-depth)**(1-m); _,y=S.istft(Z*g,SR,nperseg=nper,noverlap=nper*3//4); y=y[:len(x)].astype('f4'); np.save(key,y); return y
def loop(x,off,dur=DUR,xf=2.5):                                            # equal-power crossfaded loop, starting at off seconds
    n=int(dur*SR); m=int(xf*SR); L=len(x)-m; y=x[:L].copy(); w=np.linspace(0,np.pi/2,m,dtype='f4'); y[:m]=x[:m]*np.sin(w)+x[L:L+m]*np.cos(w); return np.resize(np.roll(y,-int(off*SR)%L),n)
def onset(x,around,span=.05,rel=.18):                                      # exact attack near a given second
    a=max(0,int((around-span)*SR)); b=int((around+span)*SR); e=rmsenv(x[a:b],.003); i=int(np.argmax(e)); u=np.where(e[:i+1]<rel*e[i])[0]; return (a+(u[-1] if len(u) else 0))/SR
def steep(x,around,span=.05):                                              # the second where the level jumps most, near a given second
    a=max(0,int((around-span)*SR)); v=20*np.log10(rmsenv(hp(x,300),.002)[a:int((around+span)*SR)]+1e-7); return (a+int(np.argmax(v[240:]-v[:-240]))+120)/SR
def notch(x,f,w,g):                                                         # take a steady whine down by g dB, w Hz wide
    n=8192; q=np.fft.rfftfreq(n,1/SR); H=np.ones(len(q))
    for c in np.atleast_1d(f): H*=db(g*np.exp(-((q-c)/w)**4))
    h=np.fft.irfft(H); h=(np.roll(h,n//2)*np.hanning(n)).astype('f4'); return S.oaconvolve(x,h,'same').astype('f4')
# ---------- head ----------
def _build():
    z=np.load(WORK+'hrir.npz'); ir,pos=z['ir'].astype('f8'),z['pos']; L=ir.shape[-1]
    H=np.fft.rfft(ir,NF,axis=-1); M=np.abs(H)+1e-6
    el=np.radians(pos[:,1]); wgt=np.cos(el).clip(.02); wgt/=wgt.sum()      # diffuse-field equalise, common for both ears
    df=np.sqrt((wgt[:,None,None]*M**2).sum(0).mean(0)); M/=df
    lf=np.log(M)                                                           # third-octave-ish smoothing, softened to 80 %, flat under 150 Hz
    lo=np.maximum(1,np.round(np.arange(len(F))/2**.08).astype(int)); hi=np.minimum(len(F)-1,np.round(np.arange(len(F))*2**.08).astype(int)); lo=np.minimum(lo,hi); C=np.cumsum(np.pad(lf,((0,0),(0,0),(1,0))),-1); lf=(C[...,hi+1]-C[...,lo])/(hi+1-lo)
    lf*=.8; lf*=smooth(60,220,F); lf=np.clip(lf,-5,2.2)
    full=np.concatenate([lf,lf[...,-2:0:-1]],-1); c=np.fft.ifft(full,axis=-1).real; w=np.zeros(NF); w[0]=w[NF//2]=1; w[1:NF//2]=2; mp=np.exp(np.fft.fft(c*w,axis=-1))[...,:NF//2+1]
    up=8; sosl=S.butter(3,2500/(SR/2),output='sos'); a=S.sosfilt(sosl,ir,axis=-1); A=np.fft.rfft(a,NF,axis=-1); mh=np.fft.irfft(np.exp(1j*np.angle(mp))*np.abs(A)); B=np.fft.rfft(mh,NF,axis=-1); X=np.zeros(A.shape[:-1]+(NF*up//2+1,),complex); X[...,:len(F)]=A*np.conj(B)
    xc=np.fft.irfft(X,NF*up,axis=-1)[...,:200*up]; tau=np.argmax(xc,-1)/up; tau-=tau.min()-2
    v=np.stack([np.cos(el)*np.cos(np.radians(pos[:,0])),np.cos(el)*np.sin(np.radians(pos[:,0])),np.sin(el)],1)     # x front, y left, z up
    np.savez(WORK+'hrtf48b.npz',mp=mp.astype('c8'),tau=tau.astype('f4'),v=v.astype('f4'))
if not os.path.exists(WORK+'hrtf48b.npz'): _build()
_z=np.load(WORK+'hrtf48b.npz'); MP,TAU,_V=_z['mp'],_z['tau'],_z['v']; TREE=cKDTree(_V); W1=(-2j*np.pi*F/SR).astype('c8')
CAM=json.load(open(ROOT+'/core/camera.json')); _c=np.array(CAM['data'],float); _tc=np.arange(len(_c))/30.; _r=np.array(CAM['rig'],float) if 'rig' in CAM else None
EYE=np.stack([np.interp(TB,_tc,_c[:,i]) for i in range(3)],1)
if _r is not None: YAW,PIT,ROL=(np.radians(np.interp(TB,_tc,_r[:,i])) for i in (4,5,6))
else: YAW,PIT,ROL=(np.radians(np.interp(TB,_tc,np.array(CAM['angles'],float)[:,i])) for i in (0,1,2))
def headmat():
    cy,sy,cp,sp,cr,sr=np.cos(YAW),np.sin(YAW),np.cos(PIT),np.sin(PIT),np.cos(ROL),np.sin(ROL); z=0*cy
    f=np.stack([-sy*cp,cy*cp,sp],1); l0=np.stack([-cy,-sy,z],1); u0=np.cross(f,l0); l=l0*cr[:,None]-u0*sr[:,None]; u=u0*cr[:,None]+l0*sr[:,None]; return np.stack([f,l,u],1)
HEAD=headmat()                                                             # rows: front, left, up in world axes
def spat(x,n0,pos,gain=None,near=.35,flat=False):
    """x mono placed at sample n0. pos: (3,) or (NB,3) world metres, or a direction if flat (no distance loss). gain: per-block (NB,). -> (first sample, stereo piece)"""
    pos=np.asarray(pos,'f8'); P=np.broadcast_to(pos,(NB,3)); d=P if flat else P-EYE; r=np.linalg.norm(d,axis=1)
    g=np.ones(NB) if flat else 1/np.maximum(r,near)
    if gain is not None: g=g*gain
    b0=max(0,(n0-WIN//2)//HOP); b1=min(NB,(n0+len(x)+WIN//2)//HOP+1); X=np.zeros((b1-b0+1)*HOP+WIN,'f4'); s=n0-(b0*HOP-WIN//2); e=min(len(x),len(X)-s); a=max(0,-s); X[s+a:s+e]=x[a:e]
    B=np.arange(b0,b1); 
    if not len(B): return 0,np.zeros((0,2),'f4')
    O=np.zeros((len(B)+4,HOP,2),'f4'); fr=np.lib.stride_tricks.sliding_window_view(X,WIN)[::HOP][:len(B)]; act=(np.abs(fr).max(1)>1e-9)&(np.maximum(g[B],0)>1e-7); B=B[act]; fr=fr[act]
    loc=np.einsum('bij,bj->bi',HEAD,d/np.maximum(r,1e-6)[:,None]); air=None if flat else (.0022*(F/1000)**1.7).astype('f4')
    for c in range(0,len(B),1200):
        b=B[c:c+1200]; q,i=TREE.query(loc[b],k=3); w=1/(q+1e-3); w=(w/w.sum(1,keepdims=True)).astype('f4')
        Y=FT.rfft(fr[c:c+1200]*HANN*g[b,None].astype('f4'),NF,axis=1)
        if air is not None and r[b].max()>8: Y*=np.exp(air*(-.1151293*r[b,None]).astype('f4'))
        for ear in (0,1):
            H=sum(w[:,k,None]*MP[i[:,k],ear] for k in range(3)); ta=(w*TAU[i,ear]).sum(1); y=FT.irfft(Y*H*np.exp(W1*ta[:,None].astype('f4')),NF,axis=1)
            y=y.reshape(len(b),3,HOP)
            for k in range(3): O[b-b0+k,:,ear]+=y[:,k]                          # block b starts at sample (b-1)*HOP
    O=O.reshape(-1,2); st=(b0-1)*HOP; c=max(0,-st); st+=c; return st,O[c:c+max(0,N-st)]
# ---------- room ----------
_g=(1+5**.5)/2; ICO=np.array([[0,a,b*_g] for a in(1,-1) for b in(1,-1)]+[[a,b*_g,0] for a in(1,-1) for b in(1,-1)]+[[b*_g,0,a] for a in(1,-1) for b in(1,-1)],float); ICO/=np.linalg.norm(ICO[0])
def room_ir(k,rt=.5,level=-4.5):
    """measured furnished room -> 12 virtual directions, direct sound removed, scaled so that the source is 1.0 at 1 m, decay shortened to a carpeted living room"""
    x,sr=sf.read(find(f'ir/0769_{k}_sh_rirs.wav'),dtype='float64'); USED.setdefault(f'ir/0769_{k}_sh_rirs.wav',1); w=x[:,0]; on=int(np.argmax(np.abs(w)>.2*np.abs(w).max())); dist=on/sr*343
    ref=np.sqrt((w[on-20:on+100]**2).sum())*dist; y=x[on:on+int(1.3*sr),:9]/ref; t=np.arange(len(y))/sr; y[:96]=0; y[96:144]*=np.linspace(0,1,48)[:,None]
    k1=np.log(1000)*(1/rt-1/.95); y=y*np.exp(-k1*t)[:,None]; hi=y-lp(y,3500,1); y=y-hi*(1-np.exp(-3.5*t))[:,None]; y=hp(y,45,1)
    X,Y,Z=ICO.T; sh=np.stack([np.ones(12),Y,Z,X,3**.5*X*Y,3**.5*Y*Z,.5*(3*Z*Z-1),3**.5*X*Z,3**.5/2*(X*X-Y*Y)],1); wn=np.array([1]+[3*.775]*3+[5*.4]*5); o=y@(sh*wn).T/12
    # level per frequency: what a 112 m3 room with this decay gives (reverberant field about +1 dB over the source at 1 m), softer in the treble
    n=1<<17; f=np.fft.rfftfreq(n,1/SR); O=np.fft.rfft(o,n,axis=0); P=(np.abs(O.sum(1))**2); c=np.cumsum(np.r_[0,P]); lo=np.clip((np.arange(len(f))/2**.5).astype(int),0,len(f)-2); hi=np.clip((np.arange(len(f))*2**.5).astype(int)+1,1,len(f)); sm=(c[hi]-c[lo])/(hi-lo)
    tg=np.interp(np.log(f.clip(20)),np.log([40,100,250,1000,2000,4000,8000,16000]),[-14,-3,0,0,-1,-3.5,-8,-16])+1+level; h=np.fft.irfft(O*np.minimum(db(tg)/np.sqrt(sm+1e-12),8)[:,None],n,axis=0); return h[:len(o)].astype('f4')
# ---------- the house shell, door and listener ----------
import importlib.util
def _mod(n): s=importlib.util.spec_from_file_location(n,ROOT+f'/core/{n}.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
wind=_mod('wind'); EV=json.load(open(ROOT+'/core/events.json')); BEAT=EV['beats_s']; DOOR=json.load(open(ROOT+'/core/door.json'))
def _dt(k): return DOOR['events'][k]['t']
_pairs=[('hand_on_lever','hand_on_lever'),('lever_press','lever_press'),('lever_bottom','lever_down'),('seal_gives','door_give'),('leaf_meets_stop','door_stop')]
_a=sorted((_dt(a),BEAT[b]) for a,b in _pairs); DOOR_WARPED=max(abs(p-q) for p,q in _a[1:])>.12     # door.json not rebuilt for the newest beats: follow the beats
def dwarp(t): return float(t+np.interp(t,[p for p,_ in _a],[q-p for p,q in _a])) if DOOR_WARPED else float(t)
_dd=np.array([r[:2] for r in DOOR['data']],float); _td=np.array([dwarp(i/30.) for i in range(len(_dd))]); LEAF=np.interp(TB,_td,_dd[:,0]); LEVER=np.interp(TB,_td,_dd[:,1])
DEV={k:dwarp(v['t']) for k,v in DOOR['events'].items()}
def leaf_deg(t): return np.interp(t,_td,_dd[:,0])
FREE=np.minimum(.91,2*.91*np.sin(np.radians(LEAF)/2)); FREE=np.where(LEAF<.4,0,FREE); APER=FREE*2.03                 # m2 of open doorway
def port(pos,area):                                                        # how loud the outside field is, heard through an opening of that area
    r=np.linalg.norm(EYE-np.array(pos),axis=1); s=area/(2*np.pi); return np.sqrt(s/(r*r+s)),np.sqrt(s)
OUT=smooth(-.55,.40,EYE[:,1])*smooth(.1,1.3,APER)                        # 0 = in the room, 1 = in the garden (never through a closed door)
DOORC=(0.,-.1,1.15); WINL=(-2.3,-.1,1.35); WINK=(3.05,-.1,1.55)
TL={40:-7,125:-9,250:-11,500:-13,1000:-16,2000:-19,4000:-24,8000:-33,16000:-46}                # old single glazing + leaky frame, a little kinder than a lab value so the garden stays audible
def onsamples(g): return np.interp(np.arange(N),TB*SR,g).astype('f4')
