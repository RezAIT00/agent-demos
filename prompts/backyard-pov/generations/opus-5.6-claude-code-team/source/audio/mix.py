"""BACKYARD POV soundtrack. Everything you hear is a real recording (credits: audio/CREDITS.md).
   run: venv/Scripts/python.exe audio/mix.py [version]     -> audio/mix_<version>.wav (60.000 s, 48 kHz, 24 bit, binaural stereo), audio/stems_<version>/*.wav, audio/placed.json
   Timing comes from core/events.json, door.json, camera.json, wind.py and, when they exist, body_events.json / life_events.json. Change those, run again.
   Levels L are dB at 1 m (roughly real sound pressure levels); K turns them into digital level."""
import sys,time,threading; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from engine import *
from concurrent.futures import ThreadPoolExecutor
VER=sys.argv[1] if len(sys.argv)>1 else 'v3'; ONLY=set(sys.argv[2].split(',')) if len(sys.argv)>2 else None
K=-70.0; amp=lambda L: float(db(L+K)); RNG=np.random.default_rng(1722); T0=time.time(); B=BEAT
STEMS=['breath','cloth','chair','steps','door','leaf','room','trees','bed','birds','insects','distant','own_reverb','garden_in_room']   # last two: the room's answer to what he does, and the garden's sound inside the house
SPECIAL=['mix']; ST={k:np.zeros((N,2),'f4') for k in STEMS}; YARD={}; ROOM={}; LOCK=threading.Lock(); JOBS=[]; LOG=[]
INN=np.sqrt(1-OUT**2)                                                       # how much he is still in the room
INSRC=INN+OUT*db(-14-2.5*np.maximum(0,EYE[:,1]))                            # things in the room, heard from the garden
def job(stem,f): 
    if ONLY is None or stem in ONLY or stem=='garden_in_room': JOBS.append((stem,f))
def add(bus,stem,x,n0,g=1.):
    if ONLY is not None and stem not in ONLY: return
    b=bus.setdefault(stem,np.zeros(N,'f4')); a=max(0,-n0); e=min(len(x),N-n0)
    if e>a: b[n0+a:n0+e]+=x[a:e]*g
def note(stem,what,t,pos,L): LOG.append(dict(stem=stem,what=what,t=round(float(t),3),pos=[round(float(v),2) for v in np.ravel(np.asarray(pos))[:3]],L=round(float(L),1)))
def inside(stem,x,t,pos,L,on=0.,send=1.,what='',leak=False,near=.35):
    """something in the room. x is normalised (loudest 100 ms or steady rms = 1); on = second inside x that must fall on time t"""
    x=x*amp(L); n0=int(round((t-on)*SR)); note(stem,what,t,pos,L); job(stem,lambda: spat(x,n0,pos,INSRC if leak else None,near)); add(ROOM,stem,x,n0,send)
def outside(stem,x,t,pos,L,on=0.,what='',flat=False,wall=False,yard=1.,near=.35,gain=None):
    """something in the garden. flat = far away, pos is then a direction and L the level where he stands. wall = add the reflection off the house"""
    x=x*amp(L); n0=int(round((t-on)*SR)); p=np.asarray(pos,float); note(stem,what,t,p,L); g=OUT if gain is None else OUT*gain
    job(stem,lambda: spat(x,n0,p,g,near,flat=flat))
    d=1. if flat else np.linalg.norm(p.reshape(-1,3).mean(0)-np.array(DOORC)); 
    if yard: add(YARD,stem,x*(1 if gain is None else onsamples(gain)[max(0,n0):max(0,n0)+len(x)][:len(x)] if len(x)==N else 1),n0,yard/max(d,.7))
    if wall and not flat:
        m=p*np.array([1,-1,1]); dl=int(np.linalg.norm(m-np.array([0,2.,1.5]))/343*SR)-int(np.linalg.norm(p-np.array([0,2.,1.5]))/343*SR); y=lp(x,3500,1)*.45; job(stem,lambda: spat(y,n0+max(0,dl),m,OUT,near))
CL=json.load(open(HERE+'/clips/clips.json')); CC=json.load(open(HERE+'/clips/cloth.json'))
def pool(s): return [q for q in CL if q['surface']==s]
def tame(x,cap=13.):                                                        # keep one hard heel click from sticking out: peaks at most cap dB over the loudest 100 ms
    from scipy.ndimage import maximum_filter1d
    x=hit(x); e=maximum_filter1d(np.abs(x),97); g=np.minimum(1,db(cap)/np.maximum(e,1e-9)); w=np.hanning(99)[1:-1]; return x*S.fftconvolve(np.pad(g,60,mode='edge'),w/w.sum(),'same')[60:-60].astype('f4')
def jload(n): 
    p=ROOT+'/core/'+n; return json.load(open(p)) if os.path.exists(p) else {}
FOLEY=sorted(jload('body_events.json').get('foley',[]),key=lambda q:q['t']); LIFE=jload('life_events.json').get('events',[])
if not FOLEY: FOLEY=[dict(t=f['contact_s'],type='foot_contact',foot=f['foot'],p=[f['x'],f['y'],f['z']],surface=f['surface'],strength={'walk':.6,'turn':.3,'stand':.4}.get(f['kind'],.4)) for f in EV['footfalls']]
def when(ty,d,k=0): q=[f['t'] for f in FOLEY if f['type']==ty]; return q[k] if len(q)>k else d
class Deck:                                                                 # deal clips like cards: no clip comes back until most others have been used, never twice in a row
    def __init__(s,items): s.i=list(items); s.last=[]
    def draw(s):
        c=[q for q in s.i if q['file'] not in s.last]; q=c[int(RNG.integers(len(c)))]; s.last=(s.last+[q['file']])[-max(1,int(len(s.i)*.7)):]; USED.setdefault(q['src'],0); USED[q['src']]+=1; return q,sf.read(HERE+'/clips/'+q['file'],dtype='float32')[0]
def vary(x,cents=40):                                                       # a hair faster or slower, like no two steps
    r=2**(RNG.normal(0,cents)/1200); n=int(len(x)/r); return np.interp(np.arange(n)*r,np.arange(len(x)),x).astype('f4'),r
ES='sonniss/'; FS='fsd50k/'; AD='adobe/'
eye=lambda t: np.array([np.interp(t,TB,EYE[:,i]) for i in range(3)])
def fwd(t): b=int(np.clip(t*SR/HOP,0,NB-1)); return HEAD[b,0]
# ================= 1. HIM =================
# ---- breath: nose in, mouth out, placed on the body's breathing curve ----
bc=np.array(EV['breath'],float); tb=np.arange(len(bc))*DUR/len(bc); pk,_=S.find_peaks(bc,distance=8); tr,_=S.find_peaks(-bc,distance=8); ex=np.sort(np.r_[pk,tr]); BR='sonniss/1577/part_0_90.wav'
INH=[(.35,2.75),(8.65,10.85),(17.0,19.45),(26.1,28.45),(42.5,44.85),(52.1,54.45)]; EXH=[(3.9,7.7),(12.0,15.3),(21.0,24.9),(30.0,33.1),(38.0,42.0),(46.4,50.4),(55.7,58.8)]
di,de=0,0
for a,b in zip(ex[:-1],ex[1:]):
    ta,tz=tb[a],tb[b]; D=tz-ta
    if D<.7 or tz>59.4: continue
    inh=bc[b]>bc[a]; seg=(INH[di%len(INH)] if inh else EXH[de%len(EXH)]); di+=inh; de+=not inh
    x=load(BR,*seg); x=lp(hp(x,260 if inh else 320,2),7500,1); w=int(min(D*.92,len(x)/SR)*SR); s=int((len(x)-w)*.35); x=fade(x[s:s+w],.42*w/SR,.5*w/SR)
    L=(27 if inh else 25.5)+2.5*smooth(3.5,5,ta)*(1-smooth(8,11,ta))+RNG.normal(0,.8); y=steady(x)*amp(L); n0=int((ta+D*.05)*SR); note('breath','in' if inh else 'out',ta,[0,0,0],L)
    if ONLY is None or 'breath' in ONLY: e=min(len(y),N-n0); ST['breath'][n0:n0+e]+=y[:e,None]*np.array([1,.96],'f4')
# ---- chair: he leans, palms go on the arms, seat lets go of him ----
CH=np.array([-1.75,-4.15,.5]); seat=when('seat_release',B['seat_leave']); palms=when('palms_press',seat-.6); lean=when('cloth',B['lean_starts'])
x=load(ES+'3010/*.flac',0,None,0); inside('chair',tame(fade(x,.05,.3)),seat+.02,CH+[0,0,.05],47.5,on=steep(x,.72,.08),what='seat lets go of him')
x=load(ES+'3010/*.flac',.10,.62,1); inside('chair',hit(fade(x,.12,.2)),lean+.12,CH+[0,.1,.35],36,on=.2,what='back leaves the cushion')
x=load(ES+'5607/*.flac') if 0 else load(AD+'foley/Foley Wood Creak 03.wav'); o=float(np.argmax(rmsenv(x,.03)))/SR; inside('chair',hit(fade(lp(x,4200,1),.02,.2)),palms+.55,CH+[.32,.1,.0],41,on=o,what='frame creak under his palms')
for t,xo in ((palms,.33),(palms+.03,-.33)): x=load(AD+'foley/Foley Hand Rubbing Pants 02.wav'); x=lp(hp(x,110),3000,1); o=.74; inside('chair',hit(fade(x[int(.62*SR):int(1.0*SR)],.05,.12)),t+.05,CH+[xo,.2,.14],39.5+RNG.normal(0,1),on=.12,what='palm on the arm')
for k in (0,1): t=when('hand_off_chair',seat+.5+.1*k,k); q=(CH+[(.31,-.36)[k],.3,.14]); x=load(AD+'foley/Foley Hand Rubbing Shirt One Time 01.wav'); inside('chair',hit(fade(lp(x,3500,1),.02,.1)),t,q,35.5,on=float(np.argmax(rmsenv(x,.03)))/SR,what='hand leaves the arm')
x=load(ES+'2979/*.flac',2.3,4.2); inside('cloth',hit(fade(x,.2,.6)),seat+.55,eye(seat+.4)-[0,0,.6],40,on=.9,what='sweatshirt as he straightens')
# ---- feet ----
decks={s:Deck(q) for s,q in dict(floor=[q for q in pool('floor') if '412785' not in q['src'] and q['crest']<27],thud=pool('thud'),mat=pool('mat'),patio=[q for q in pool('patio') if q['crest']<25 and q['cent']<760],grass=pool('grass')).items()}
jeans=Deck([q for q in CC if q['surface']=='jeans' and q['crest']<18.5]); cotton=Deck([q for q in CC if q['surface']=='cotton' and q['crest']<14]); STEP=[]
decks['rug']=Deck(pool('mat')); decks['toe']=Deck(pool('grass')); decks['soft']=Deck(pool('mat')); decks['wood2']=Deck(pool('floor')[:17])
gritf=load(FS+'321543/321543.wav'); GRIT=Deck([dict(file=f'grit{i}',src='fsd50k/321543/321543.wav',a=a) for i,a in enumerate((14.68,15.07,15.42,15.82,16.17,16.60,17.00,17.57,18.99,19.55,20.26,20.71,21.29))])   # sandy concrete under a sole, the part after each step's impact
scuff=load(FS+'273113/273113.wav',.97,1.29); COIR=load(ES+'4112/*.flac'); COIRS=Deck([dict(file=f'coir{i}',src=ES+'4112/S23_SFX_Footsteps_Extras_Doormat_Scrapes_01.flac',a=a,b=b) for i,(a,b) in enumerate(((.20,.44),(.80,1.02),(1.02,1.24),(1.50,1.70),(2.05,2.30),(2.52,2.76),(3.05,3.30)))])
def slice_(d):                                                              # deal a piece of texture without repeating the last ones
    c=[q for q in d.i if q['file'] not in d.last]; q=c[int(RNG.integers(len(c)))]; d.last=(d.last+[q['file']])[-int(len(d.i)*.7):]; return q
def coir(L,t,p): q=slice_(COIRS); x=hp(COIR[int(q['a']*SR):int(q['b']*SR)],180); outside('steps',tame(fade(x,.03,.09),13),t,p,L,on=.05,what='sole on the doormat')
def cleantail(x,on): w=smooth(on+.08,on+.13,np.arange(len(x))/SR).astype('f4'); return x*(1-w)+lp(x,3800,4)*w     # after the knock itself: no recording hiss or codec chirps left in a quiet room
def onmat(p): return abs(p[0])<.42 and -.95<p[1]<-.28
def grit(L,t,p,out=True,top=9000,d=.32):
    a=slice_(GRIT)['a']; d=min(d,.27); g=fade(lp(hp(gritf[int(a*SR):int((a+d)*SR)],600),top,1),.05,.14); (outside if out else inside)('steps',tame(g,14),t,p,L,on=.06,what='grit under the sole')
for f in FOLEY:
    if f['type'] not in('foot_contact','toe_off','scuff'): continue
    t=f['t']; p=np.array(f['p'],float)+[0,0,.02]; s_=f['surface']; k=20*np.log10(max(f.get('strength',.5),.05)/.6)+RNG.normal(0,.8); sd=1 if f['foot']=='L' else -1; ins=p[1]<.0
    if t>59.4: continue
    if s_=='floor' and onmat(p): s_='mat'
    if f['type']=='foot_contact':
        q,x=decks[{'lawn':'grass','doormat':'patio'}.get(s_,s_)].draw(); x,r=vary(x); on=.040/r; STEP.append(dict(t=t,surface=s_,clip=q['file']))
        if s_=='floor': inside('steps',tame(cleantail(shelf(x,2500,-3),on)),t,p,53.5+k,on=on,what='step '+q['file']); _,y=decks['thud'].draw(); inside('steps',hit(lp(y,220,2)),t+.012,p,46+k,on=.040,what='weight')
        elif s_ in('mat','rug'): c=1700 if s_=='rug' else 4200; inside('steps',tame(lp(shelf(x,3000,-4),c,1),11),t,p,(48.5 if s_=='rug' else 51)+k,on=on,what='step '+q['file']); _,y=decks['thud'].draw(); inside('steps',hit(lp(y,180,2)),t+.012,p,47+k,on=.040,what='weight')
        elif s_=='doormat':                                                 # the coir mat outside: trainer on the slab, dulled, plus the fibres; 15 cm down on the way out
            dn=1.5 if abs(t-B['step_down'])<.25 else 0.; outside('steps',tame(lp(shelf(x,2500,-4),3200,1),12),t,p,53+dn+k,on=on,what='step '+q['file'],wall=True); coir(44+dn+k,t+.03,p); _,y=decks['thud'].draw(); outside('steps',hit(lp(y,170,2)),t+.012,p,44+2*dn+k,on=.040,what='weight')
        elif s_=='patio': outside('steps',tame(shelf(x,3500,-2)),t,p,54+k,on=on,what='step '+q['file'],wall=True); grit(42+k+RNG.normal(0,1.5),t+float(RNG.uniform(.05,.10)),p)
        else: outside('steps',tame(curve(x,{60:3,200:2,1000:-1,5000:0,12000:-2})),t,p,54.5+k,on=on,what='step '+q['file'])
        if f.get('strength',.5)>.25:                                        # jeans rub just before the foot lands, sleeve swings with it
            q,x=jeans.draw(); io=inside if ins else outside; tt=max(0,t-.17+RNG.normal(0,.02)); io('cloth',tame(lp(hp(x,250),9000,1),12),tt,eye(tt)-[.05*sd,0,.95],38+k*.5+RNG.normal(0,1.2),on=q['pk'],what='jeans')
            if RNG.random()<.6: q,x=cotton.draw(); io('cloth',hit(lp(x,8000,1)),t+.05+RNG.normal(0,.05),eye(t)+[-.22*sd,0,-.55],32+RNG.normal(0,1.5),on=q['pk'],what='sleeve')
    elif f['type']=='toe_off':                                              # the sole peels off over the toes
        if s_=='lawn': q,x=decks['toe'].draw(); x,r=vary(x,70); outside('steps',hit(lp(x,8000,1)),t-.03,p,54+k,on=.040/r,what='toes leave the grass')
        elif s_=='patio': grit(45+k,t-.05,p,top=6000,d=.22)
        elif s_=='doormat': coir(45+k,t-.06,p)
        elif s_=='floor': _,x=decks['wood2'].draw(); inside('steps',hit(lp(x,1500,1)),t-.03,p,43+k,on=.040,what='heel and toes leave the boards')
    else:
        if s_=='lawn': q,x=decks['toe'].draw(); x,r=vary(x,90); n=len(x); outside('steps',hit(fade(lp(x,7000,1),.07,.12)),t+.06,p,55+k,on=.08,what='sole drags through the grass')
        elif s_ in('floor','mat'): grit(42+k,t+.05,p,out=False,top=3800)
        else: q,x=cotton.draw(); inside('steps',hit(lp(x,2500,1)),t+.05,p,43+k,on=q['pk'],what='sole over the rug')
def creak(t,src,a,b,p,L,what='board'):
    x=load(src,a,b); x=lp(hp(x,90),5000,5); o=float(np.argmax(rmsenv(x,.04)))/SR; inside('steps',hit(fade(x,.06,.15)),t,p,L,on=o,what=what)
walkf=[dict(contact_s=f['t'],x=f['p'][0],y=f['p'][1]) for f in FOLEY if f['type']=='foot_contact' and f['surface']=='floor' and f.get('strength',.6)>.5]; fin=[f for f in walkf if f['contact_s']<10]; fre=[f for f in walkf if f['contact_s']>50]
f=fin[1]; creak(f['contact_s']+.13,ES+'347/*.flac',4.5,6.4,[f['x'],f['y'],0],46.5); f=fin[-1]; creak(f['contact_s']+.16,ES+'75/*.flac',.3,1.6,[f['x'],f['y'],0],38,'small board'); f=fre[2]; creak(f['contact_s']+.12,ES+'347/*.flac',10.8,12.4,[f['x'],f['y'],0],42); f=fre[4]; creak(f['contact_s']+.15,ES+'75/*.flac',17.9,19.2,[f['x'],f['y'],0],37,'small board')
# the metal threshold under his sole, both ways
for t,p in ((B['threshold_out']-.36,(-.05,-.08,.02)),(B['threshold_in']-.02,(.02,-.10,.02))):
    x=scuff; o=float(np.argmax(rmsenv(x,.02)))/SR; inside('steps',hit(fade(lp(hp(x,350),6500,1),.06,.09)),t,p,37,on=o,what='sole brushes the threshold',send=.5)
# ---- arms ----
def sleeve(t,L,p,inn=True,d=cotton): q,x=d.draw(); (inside if inn else outside)('cloth',tame(x,12),t,p,L-6,on=q['pk'],what='sleeve')
hand=np.array([-.385,-.25,.98])
tl_=when('hand_on_lever',B['hand_on_lever']); toff=when('hand_off_lever',DEV['hand_off_lever'])
for t,L in ((when('sleeve',tl_-.5)+.12,36),(tl_-.12,34)): sleeve(t,L,eye(10.4)*.4+hand*.6)
for t,L in ((DEV['seal_gives']+.08,36),(DEV['peak_speed']-.1,37),(toff+.22,37),(toff+.6,33)): sleeve(t,L,eye(t)*.6+hand*.4)
LFP=np.array(EV['leaf']['held'],float); RE=np.array(EV['leaf']['rest'],float)
for t,L in ((B['reach_for_leaf']+.35,34),(B['leaf_release']+.12,33)): sleeve(t,L,eye(t)-[0,0,.45],False)      # only a hint of cloth as he leans in and back out
for a,b,n in ((B['turn_start'],B['turn_end'],7),(24.3,31.8,4),(52.6,58.6,5)):
    for t in np.sort(RNG.uniform(a,b,n)): sleeve(float(t),29+RNG.normal(0,1.5),eye(t)-[0,0,.5],eye(t)[1]<0)
for t in (.9,2.1): sleeve(t,30,eye(t)-[0,-.2,.5])
# ---- the leaves he looks at: no touch, just the faintest stir of real leaves in the lull ----
for ch,dx,a,t,d,L in ((0,-.25,21.0,B['reach_for_leaf']+.5,1.9,35),(1,.22,36.5,B['leaf_touch']+.75,1.7,33.5)):
    x=hp(load(ES+'2238/*.flac',a,a+d,ch),250); x=x/(rmsenv(x,.3)+1e-6); outside('leaf',hit(fade(x,.75,.85)),t,RE+[dx,.1,.05],L,what='leaves near him stir')
# ================= 2. THE DOOR =================
DR=ES+'2999/*.flac'; LV=np.array([-.385,-.17,.96]); PIN=np.array([.4575,-.1665,1.])
def dhit(src,a,b,tt,at,L,p,what,f=lambda x:x,fi=.004,fo=.08,ch=0,span=.04,hpf=95,cap=13.,**k): x=hp(f(load(src,a,b,ch)),hpf); inside('door',tame(fade(x,fi,fo),cap),tt,p,L,on=onset(x,at-a,span),what=what,**k)
dhit(DR,64.98,65.36,tl_,65.10,45,LV,'hand takes the lever')
dhit(ES+'6436/*.flac',.05,.34,DEV['lever_press'],.137,48,LV,'lever starts down',lambda x:shelf(x,5000,-3))
dhit(ES+'6436/*.flac',.30,.50,DEV['latch_clears'],.375,51.5,LV,'latch clears the strike',lambda x:shelf(x,5000,-3),cap=10)
dhit(DR,65.36,65.62,DEV['lever_bottom'],65.42,48,LV,'lever on its stop')
dhit(DR,57.66,59.14,DEV['seal_gives'],57.755,53,LV+[.1,0,.1],'door comes free of the frame',cap=8.5,hpf=60,fi=.01,fo=.35)
dhit(ES+'3206/*.flac',.03,.62,DEV['seal_gives']-.012,.09,51.5,LV+[.1,.05,.3],'seal lets go',lambda x:lp(hp(x,70),5200,1),fi=.03,fo=.2,span=.06)
# air and sweep along the leaf's edge, driven by the leaf's real speed
om=np.abs(np.gradient(LEAF,HOP/SR)); om=om/max(om.max(),1); x=loop(hp(load(DR,58.18,59.08),140),0,xf=.3); x=steady(x/rmsenv(x,.25)); a=np.radians(LEAF); edge=np.stack([PIN[0]-.85*np.cos(a),PIN[1]-.85*np.sin(a),0*a+.9],1); foot=edge*[1,1,0]+[0,0,.04]
dg=om**1.5*(TB<DEV['leaf_meets_stop']+1.2); xs=x*onsamples(dg)*amp(42); note('door','air moving with the leaf',DEV['peak_speed'],edge[0],42); job('door',lambda: spat(xs,0,edge)); add(ROOM,'door',xs,0)
x=steady(hp(load(AD+'footsteps/Foley Footstep Soft Sole Work Boots Scrape On Cement 01.wav'),500)); sw=loop(x/rmsenv(x,.12),0,xf=.2); sg=smooth(.3,2.5,LEAF)*(1-smooth(9,17,LEAF))*(TB<13); xw=sw/3*onsamples(sg)*amp(43); note('door','rubber sweep leaves the threshold',DEV['seal_gives'],foot[0],43); job('door',lambda: spat(xw,0,foot)); add(ROOM,'door',xw,0)
# hinge: a short dry creak while the leaf goes through 10-40 degrees
t10,t45=DEV['leaf_10deg'],DEV['leaf_45deg']; x=load(ES+'563/*.flac',.12,1.15); inside('door',hit(fade(lp(x,6500,1),.12,.4)),t10-.05,PIN,49,on=.10,what='hinge creak')
x=load(AD+'foley/Foley Wood Squeak Low 01.wav'); inside('door',hit(fade(x,.02,.1)),t45-.12,PIN-[0,0,.7],41.5,on=float(np.argmax(rmsenv(x,.02)))/SR,what='lower hinge')
dhit(ES+'6436/*.flac',.45,.86,DEV['lever_springs_home'],.53,49.5,np.array([.35,-.75,.96]),'lever springs home',lambda x:shelf(x,5000,-3),fo=.2)
x=load(ES+'425/*.flac',7.4,8.3); inside('door',hit(fade(lp(x,520,2),.004,.4)),DEV['leaf_meets_stop'],[.5,-.75,.5],53,on=onset(x,.17,.12),what='rubber stop takes the leaf')
dhit(DR,59.12,59.62,DEV['leaf_meets_stop']+.02,59.23,42,np.array([.4,-1.0,.96]),'latch rattles as it stops',fo=.2)
# ================= 3. THE ROOM =================
FR=np.array([4.03,-4.0,.5]); x=load(ES+'684/part_20_100.wav',5,68,0); x=curve(x,{40:-10,70:0,2000:0,6000:-8}); inside('room',steady(x)[:N+SR],0,FR,27.5,what='fridge',leak=True)
for ch,az in ((0,2.4),(1,-2.4)):                                             # the quiet air of the house, from the hallway side and the kitchen side
    x=steady(curve(load(ES+'684/part_20_100.wav',30,95,ch),{40:-14,120:-4,500:0,3000:0,8000:-5}))[:N]*amp(21.5); job('room',lambda x=x,az=az: spat(x,0,(np.sin(az)*3,np.cos(az)*3,.2),INSRC,flat=True))
note('room','room tone',0,[0,0,0],24.5)
CK=ES+'5992/*.flac'; c=hp(load(CK),250); tk,_=S.find_peaks(rmsenv(c,.006),height=rmsenv(c,.006).max()*.3,distance=int(.7*SR)); last=-1; E_=rmsenv(c,.002); tk=tk[1:]
for s in range(0,60):
    if 15<s<49: continue
    j=int(RNG.integers(len(tk))); j=(j+1)%len(tk) if j==last else j; last=j; i0=max(0,tk[j]-int(.055*SR)); e_=E_[i0:tk[j]+960]; o=(i0+int(np.argmax(e_>.1*e_.max())))/SR; a=int(max(0,o-.02)*SR); x=c[a:a+int(.4*SR)]; inside('room',hit(fade(x,.004,.15),.05),s+(0. if s else .001),[-1.32,-5.55,2.14],41+RNG.normal(0,.4),on=o-a/SR,what='clock',leak=True)
# ================= 4. THE GARDEN =================
def foliage(src,ch,off,x,y,z,L,tilt=0.,lo=1.35,hi=2.0,tau=.2,a=0,b=None,what='leaves',flat=None,yard=1.):
    """real leaves with their own gusts taken out and core/wind.py's gusts put in"""
    s=hp(load(src,a,b,ch),110); s=loop(s,off); s=s/(rmsenv(s,.45)+1e-9); s=np.clip(s,-9,9); w=wind.heavy(TB,x,y,tau); A=(.13+np.clip(w,0,1.1))/.93
    l=lp(s,1100,1); h=s-l; n=steady(s); k=n[1000]/s[1000] if abs(s[1000])>1e-6 else 1.; y_=(l*onsamples(A**lo)+h*onsamples(A**hi))*k
    if tilt: y_=shelf(y_,3500,tilt)
    outside('trees',y_.astype('f4'),0,(x,y,z) if flat is None else flat,L+2.5,what=what,flat=flat is not None,yard=yard)
BU=ES+'2238/*.flac'; TW=ES+'4302/part_0_120.wav'; TR=HERO=(-4.2,10.5)
C=[(BU,0,3,-2.6,8.9,3.6,60,0),(BU,1,17,-5.4,8.6,4.4,60,0),(TW,0,62,-3.0,11.4,5.6,61,0),(TW,1,88,-6.0,11.2,5.2,60,-1),(BU,0,31,-4.0,10.2,7.4,60,-1),(BU,1,44,-1.9,8.4,2.3,52,1)]
for s,ch,off,x,y,z,L,tl in C: foliage(s,ch,off,x,y,z,L,tl,b=None if s==BU else 53,what='hero tree') if s==BU else foliage(s,ch,off-60,x,y,z,L,tl,a=60,b=120,what='hero tree')
for s,ch,off,x,y,z,L,tl in ((TW,1,5,2.6,14.7,3.4,59,-1),(BU,0,48,2.0,14.2,2.4,54,0),(BU,1,8,-7.3,7.0,1.2,54,0),(BU,0,22,-7.4,12.5,1.3,54,0),(TW,0,20,8.6,10.0,2.4,58,-3),(TW,1,34,9.5,3.0,3.0,57,-3)): foliage(s,ch,off,x,y,z,L,tl,a=0 if s==BU else 60,b=None if s==BU else 120,what='tree and hedges')
AW=AD+'ambience/Ambience Wind Blowing Through Trees 01.wav'
for ch,off,d in ((0,2,(-.7,.7,.12)),(1,30,(.75,.6,.12)),(0,50,(-.8,-.5,.15)),(1,64,(.8,-.6,.15))): foliage(AW,ch,off,d[0]*25,8+d[1]*25,6,37,-2,lo=1.2,hi=1.5,tau=.6,a=2,b=86,what='far trees',flat=d)
# grass and patio bed close to the ground
foliage(ES+'1699/*.flac',0,12,-.5,6.0,-.1,44,0,a=44,b=80,what='grass')
# dry leaves by the door, the reason he looks back at it (56.4 s)
tl=56.38; x=hp(load(ES+'1163/*.flac',0,None,0),400); e=rmsenv(x,.25); i=int(np.argmax(e[SR:-3*SR]))+SR; x=x[i-int(.5*SR):i+int(1.6*SR)]; outside('leaf',hit(fade(lp(x,7500,1),.35,.9)),tl+.25,(.25,.55,-.12),54,on=.5,what='dry leaves scrape at the door')
DRY=load(ES+'1163/*.flac',0,None,1)
for n,f in enumerate([q for q in LIFE if q['type']=='leaf_scrapes_patio']):
    d=max(.5,min(f['dur'],1.4)); a=(5.6,8.0,14.1,18.0,24.0)[n%5]; x=hp(DRY[int(a*SR):int((a+d)*SR)],900); outside('leaf',tame(fade(x,.12,.3),12),f['t'],np.array(f['p0'])+[0,0,.03],46,on=.05,what='a dry leaf scrapes over the patio')
for n,f in enumerate([q for q in LIFE if q['type']=='leaf_lands' and abs(q['p0'][0])<4]):
    x=load(ES+'2240/*.flac',57.0+n*.2,57.16+n*.2); outside('leaf',hit(fade(hp(x,500),.005,.08)),f['t'],f['p0'],33,on=.03,what='leaf lands')
# ---- air of the neighbourhood: a real suburban backyard, all around ----
BD=ES+'3074/*.flac'
for ch,off,d,L in ((0,0,(-.75,.66,.03),36.5),(1,0,(.75,.66,.03),36.5),(1,31,(-.8,-.6,.03),33.5),(0,31,(.8,-.6,.03),33.5)):
    x=loop(curve(notch(load(BD,.6,60.0,ch),[8590,8860,9800],280,-13),{40:-50,80:-36,125:-25,180:-15,300:-6,600:-1,1000:0,3000:1.5,9000:1}),off); outside('bed',steady(x),0,d,L,what='backyard air',flat=True)
SPW=ES+'5519/part_0_90.wav'
for ch,off,p,L in ((0,4,(11.5,-3.5,3.4),57),(1,38,(-13.5,-2.,4.),53)): outside('birds',loop(steady(gate(hp(load(SPW,1,88,ch),2300,5),12,8,35)),off),0,p,L,what='sparrows under the eaves')
# ---- birds, one by one ----
def bird(src,a,b,t,p,L,f=1500,ch=0,g=True,what='',fi=.03,fo=.08,flat=False,top=None,dep=18):
    x=hp(load(src,a,b,ch),f,3); x=gate(x,dep,10 if dep<25 else 13,15 if dep<25 else 35) if g else x; x=lp(x,top,1) if top else x; outside('birds',hit(fade(x,fi,fo)),t,p,L-3,what=what,flat=flat)
MA=FS+'427893/427893.wav'; WR=FS+'96195/96195.wav'; JY=FS+'57906/57906.wav'; WC=FS+'213341/213341.wav'; MB=FS+'116220/116220.wav'
for a,b,t,L in ((.75,2.8,6.6,78),(6.55,8.5,13.35,78),(16.95,18.85,47.75,77)): bird(MA,a,b,t,(-15.,17.,6.5),L,1500,g=False,what='Carolina wren, left')
for a,b,t,L in ((6.35,8.15,17.0,78),(13.4,15.1,29.35,75),(21.75,23.5,45.0,78),(6.35,8.15,53.9,79)): bird(WR,a,b,t,(24.,15.,5.),L,1500,what='Carolina wren answers, far right',top=7000)
for a,b,t,q,L in ((.10,.62,1.35,(-24.,30.,10.),81),(4.88,5.40,2.15,(-24.,30.,10.),80),(7.93,8.45,36.75,(19.,13.,7.),79),(10.68,11.2,37.4,(19.,13.,7.),80),(12.6,13.15,38.35,(21.,12.,8.),78),(.10,.62,57.3,(-24.,30.,10.),82)): bird(JY,a,b,t,q,L,900,what='blue jay',fi=.02,fo=.12)
for a,b,t,L in ((5.05,5.55,21.3,62),(5.78,6.25,22.15,61),(6.68,7.3,23.25,60)): bird(WC,a,b,t,(-7.4,12.4,1.1),L,2000,what='wren scolds in the hedge')
bird(MB,9.5,12.35,40.35,(-26.,-9.,9.),77,2100,what='mockingbird, behind the house',top=7000,fi=.1,fo=.3,dep=26)
GF=AD+'animals/Animal Bird American Goldfinch Chirp 01.wav'; GF2=AD+'animals/Animal Bird American Goldfinch Chirp 02.wav'
for x_,t,q,L in ((GF2,18.95,(3.2,17.,1.8),63),(GF,25.55,(3.,12.,9.),70),(GF2,26.35,(8.,14.,10.),69),(GF,50.95,(6.,20.,7.),70)): bird(x_,0,None,t,q,L,1500,g=False,what='goldfinch')
# crows, high up, two or three calls, from where LIFE has them flying
def track(f): k=np.array([q[0] for q in f['path']]); return np.stack([np.interp(TB,k,[q[i] for q in f['path']]) for i in (1,2,3)],1)
CR=FS+'418262/418262.wav'; CR2=FS+'182090/182090.wav'; cw=[track(f) for f in LIFE if f['what'].startswith('crow') and 'path' in f] or [np.array([5.,47.,55.])]*3
for src,a,b,t,c,L in ((CR,.40,.85,25.15,0,88),(CR,.93,1.42,25.85,0,87),(CR2,1.55,1.95,30.6,1,87)): bird(src,a,b,t,cw[c%len(cw)],L,350,g=False,what='crow, high',top=3800,fo=.12)
# wings
WG=FS+'65880/65880.wav'; WS=[(6.55,7.2),(4.45,5.0),(6.62,7.05)]
for n,f in enumerate([q for q in LIFE if q['type']=='bird_takeoff' and 'path' in q]):
    a,b=WS[n%3]; x=gate(hp(load(WG,a,b),320,3),14,6,20); e_=rmsenv(x,.004); x=x[max(0,int(np.argmax(e_>.35*e_.max()))-int(.02*SR)):]; outside('birds',tame(fade(x,.015,.2),12),f['t'],track(f),53,on=.02,what='wings '+f['what'])
# ---- insects ----
fl=[f for f in LIFE if f['type']=='insect_pass' and 'path' in f]
if fl: f=fl[0]; P=track(f); r=np.linalg.norm(P-EYE,axis=1); m=(TB>=f['t'])&(TB<=f['t']+f['dur']); tc=float(TB[m][np.argmin(r[m])]); x=hp(load(ES+'734/*.flac',7.75,9.15),110); o=float(np.argmax(rmsenv(x,.06)))/SR; outside('insects',tame(fade(x,.3,.45),12),tc,P,45,on=o,what='house fly past his face',near=.25)
bz=gate(hp(load(FS+'117145/117145.wav',1.55,3.3),130),14,5,15); BEES=[track(f) for f in LIFE if f['type']=='insect_hover' and f['what']=='bee' and 'path' in f and f['p0'][1]<3]; BEEL=[track(f) for f in LIFE if f['type']=='insect_hover' and f['what']=='bee' and 'path' in f and f['p0'][1]>=3]
for t,P,L,a,d in ([(17.6,BEEL[0],45,.2,1.2),(20.7,BEEL[-1],45,.5,1.0)] if BEEL else [])+([(43.9,BEES[0],44,.0,1.1),(45.25,BEES[min(1,len(BEES)-1)],45,.35,.9),(46.5,BEES[0],45,.6,1.1),(48.1,BEES[0],43,.1,.8)] if BEES else []): x=bz[int(a*SR):int((a+d)*SR)]; outside('insects',hit(fade(x,.25,.35),.2),t,P,L,what='bee on the flowers')
CK_=gate(hp(load(FS+'134772/134772.wav',.7,21.9),3000,4),20,8,30); outside('insects',steady(loop(CK_,3,xf=.12)),0,(-6.9,13.8,.1),43,what='field cricket in the left bed')
CS=FS+'78372/78372.wav'
for a,b,off,d,L in ((.2,12.7,0,(-.85,.5,-.03),24.5),(6.3,12.7,3,(.8,.6,-.03),24)): outside('insects',steady(loop(lp(hp(load(CS,a,b),3600,4),9500,2),off,xf=2.)),0,d,L,what='crickets, steady, recorded on 27 August',flat=True)
# the dog-day cicada: one long song from the far trees while he looks up, a second one from the other side as he walks back
x=load('commons/dogday/decoded.wav'); c_=np.arange(len(x))/SR; j=int(6.32*SR); w=int(.10*SR); q_=np.sin(np.linspace(0,np.pi/2,int(.03*SR))).astype('f4'); h_=len(q_); x=np.r_[x[:j-h_],x[j-h_:j]*q_[::-1]+x[j+w-h_:j+w]*q_,x[j+w:]]   # a handling click cut out
x=lp(hp(x,4300,6),10500,3); x=gate(x,8,6,8); e_=rmsenv(x,.6); x=x/np.maximum(e_,e_.max()*.05)
u=np.arange(len(x))/len(x); up=np.interp(u,[0,.12,.45,.72,.86,1],[.0,.18,.7,1.,.75,.0]).astype('f4')**1.15
for t,d,L in ((24.6,(.62,.72,.28),36.5),(43.4,(-.8,.45,.25),34.5)): outside('insects',steady(x*up),t,d,L,what='dog-day cicada, far trees',flat=True)
# ---- the neighbourhood ----
MW=AD+'ambience/Ambience Subdivision Distant Lawnmower 01.wav'
for ch,d in ((0,(-.93,.30,.0)),(1,(-.80,.58,.0))): outside('distant',steady(curve(load(MW,6,84,ch),{50:-40,90:-26,150:-13,250:-6,500:0,1500:-1,3000:-8,7000:-22}))[:N],0,d,27.5,what='mower, some streets away',flat=True,gain=1-smooth(30.3,31.7,TB))
tb_=B['noise_next_door']; x=load(ES+'72/*.flac',5.1,7.2); outside('distant',tame(fade(lp(x,4200,1),.004,.9)),tb_,(13.5,6.2,.8),80,on=onset(x,.30,.2),what='something bangs next door',wall=True)
x=load(ES+'3365/*.flac'); o=steep(x,.10,.09)
for t,L in ((37.75,76),(39.35,74.5)): outside('distant',hit(lp(x,3000,1)),t,(27.,-3.,.5),L,on=o,what='dog two gardens away')
# ================= 5. RENDER =================
GY={k:v for k,v in YARD.items()}; Y=sum(GY.values()) if GY else None; GR='garden_in_room'
if Y is not None:
    """the garden as it comes into the room: through the open doorway (full band) and through closed glass (dull)"""
    q=curve(Y,TL); gd,sd=port(DOORC,np.maximum(APER,1e-9)); dg=np.where(APER>1e-6,gd,0)*INN; job(GR,lambda: spat(Y,0,np.array(DOORC)-EYE,dg,flat=True)); qs=[q]
    for w,area in ((WINL,2.43),(WINK,1.16)): g=port(w,area)[0]; job(GR,lambda w=w,g=g: spat(q,0,np.array(w)-EYE,g*INN*1.6,flat=True))
    gs=port(DOORC,1.85)[0]; ql=lp(q,900,1); job(GR,lambda: spat(ql,0,np.array(DOORC)-EYE,gs*INN*(1-APER/1.85),flat=True))
    ROOM[GR]=Y*onsamples(np.sqrt(APER/(2*np.pi))*INN)*.7+q*onsamples(INN)*.9
own=[ROOM.pop(k) for k in list(ROOM) if k not in(GR,'room')]
if own: ROOM['own_reverb']=sum(own)
IRN={'own_reverb':1,'room':3,GR:2}; LF=FT.next_fast_len(N+int(1.31*SR),True)
def roomjobs(stem,x):
    ir=room_ir(IRN[stem]); X=FT.rfft(x,LF)
    for j in range(12): JOBS.insert(0,(stem,lambda j=j: spat(FT.irfft(X*FT.rfft(ir[:,j],LF),LF)[:N],0,ICO[j]*3,INN,flat=True)))
for s in list(ROOM): roomjobs(s,ROOM[s])
print('planned',len(JOBS),'renders, warped door' if DOOR_WARPED else 'renders, door in step',round(time.time()-T0,1),'s',flush=True)
JOBS.reverse()
def worker(_):                                                              # each job hands its memory back as soon as it is mixed in
    while True:
        with LOCK:
            if not JOBS: return
            stem,f=JOBS.pop()
        a,y=f(); f=None
        with LOCK: ST[stem][a:a+len(y)]+=y
        y=None
YARD.clear(); ROOM.clear()
with ThreadPoolExecutor(4) as ex_: list(ex_.map(worker,range(4)))
print('rendered',round(time.time()-T0,1),'s')
# ---- master: rumble filter, opening and closing with his eyes, level, peak safety ----
t=np.arange(N)/SR; ends=(smooth(0,.35,t)*(1-smooth(B['last_blink']+.05,59.93,t))).astype('f4')[:,None]
import pyloudnorm
for k in ST: ST[k]=hp(ST[k],28,2)*ends
m=sum(ST.values()); TARGET=-16.5; g=TARGET-pyloudnorm.Meter(SR).integrated_loudness(m); 
def limiter(m,ceil=-1.9,look=.004,rel=.09):
    e=np.abs(S.resample_poly(m,4,1,axis=0)).max(1).reshape(-1,4).max(1); need=np.minimum(1,db(ceil)/np.maximum(e,1e-9)); from scipy.ndimage import minimum_filter1d; n=int(look*SR)*2+1; g=minimum_filter1d(need,n)
    r=np.exp(-1/(rel*SR)); d=S.lfilter([1-r],[1,-r],np.minimum(g,1)-1)+1; out=np.minimum(g,d); w=np.hanning(n+2)[1:-1]; return S.fftconvolve(np.pad(out,n,mode='edge'),w/w.sum(),'same')[n:-n].astype('f4')
for _ in range(3): G=limiter(m*db(g)); l=pyloudnorm.Meter(SR).integrated_loudness(m*db(g)*G[:,None]); g+=TARGET-l
G=limiter(m*db(g)); out=(m*db(g)*G[:,None]).astype('f8')
if ONLY is None:
    sf.write(HERE+f'/mix_{VER}.wav',out,SR,subtype='PCM_24'); d=HERE+f'/stems_{VER}'; os.makedirs(d,exist_ok=True)
    for k in ST: sf.write(f'{d}/{k}.wav',(ST[k]*db(g)*G[:,None]),SR,subtype='PCM_24')
    json.dump(dict(version=VER,gain_db=round(float(g),2),limiter_max_db=round(float(-20*np.log10(G.min())),2),limited_ms=int((G<.989).sum()/48),limited=[(round(i*.05,2),round(float(-20*np.log10(G[i*2400:(i+1)*2400].min())),1)) for i in range(1200) if G[i*2400:(i+1)*2400].min()<.944],door={k:round(v,3) for k,v in DEV.items()},steps=STEP,placed=sorted(LOG,key=lambda q:q['t']),used=USED),open(HERE+'/placed.json','w'),indent=0)
print('gain',round(float(g),2),'LUFS',round(float(l),2),'limiter max',round(float(-20*np.log10(G.min())),2),'dB, active',int((G<.989).sum()/48),'ms; total',round(time.time()-T0,1),'s')
