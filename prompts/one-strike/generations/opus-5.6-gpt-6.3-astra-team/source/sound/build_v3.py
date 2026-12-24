"""ONE STRIKE | deterministic field-recording edit, spatial mix and printmaster.
From project root: venv/Scripts/python.exe sound/build_v3.py [--draft]
No network. Uses the CC0 audio previews and receipts in assets/SOUND.
"""
import os, sys, json, hashlib, re, subprocess
from pathlib import Path
os.environ['OPENBLAS_NUM_THREADS']='1'
from functools import lru_cache
import numpy as np
from scipy import signal, ndimage
import soundfile as sf
OUT=Path(__file__).resolve().parent
ROOT=OUT.parent
sys.path.insert(0,str(ROOT/'core'))
import cam
SRC=ROOT/'assets/SOUND'
WORK=ROOT/'work/SOUND/v3'
WORK.mkdir(exist_ok=True)
STILLS=ROOT/'stills/SOUND'
DRAFT='--draft' in sys.argv
DEST=WORK  # Stage each build until every check has passed.
from timing_v3 import spark_cues,R,FPS,F,shots,start,cursor,end,N,n,ev
def amp(db):return 10**(db/20)
def db(a):return 20*np.log10(np.maximum(a,1e-10))
def peak(x):return np.max(np.abs(x))
def rms(x):return np.sqrt(np.mean(x*x))
def filt(x,lo=0,hi=0,order=3):
    for hz,typ in [(lo,'highpass'),(hi,'lowpass')]:
        if hz: x=signal.sosfilt(signal.butter(order,hz,typ,fs=R,output='sos'),x,axis=0)
    return x
def env(L,points):
    t,g=zip(*points)
    return np.interp(np.arange(L),np.array(t)*R,g)
def fade(x,a,b):
    for y,d in [(x,a),(x[::-1],b)]:
        m=min(n(d),len(y))
        if m: y[:m]*=np.sin(np.linspace(0,np.pi/2,m)).reshape((-1,)+(1,)*(x.ndim-1))**2
    return x
used={}
@lru_cache(None)
def receipt(k):
    meta=json.loads((SRC/(k+'.json')).read_text())
    assert meta['license']=='CC0 1.0'
    assert hashlib.sha256((SRC/(k+'.mp3')).read_bytes()).hexdigest()==meta['sha256']
    used[k]=meta
def cut(k,a,b,speed=1,st=False):
    receipt(k)
    with sf.SoundFile(SRC/(k+'.mp3')) as f:
        fs=f.samplerate
        f.seek(round(a*fs))
        x=f.read(round((b-a)*fs),always_2d=True)
    if not st:x=x.mean(1)
    if speed<0: x=x[::-1]
    rate=round(fs*abs(speed))
    return signal.resample_poly(x,R,rate,axis=0) if R!=rate else x
rng=np.random.default_rng(241108)
def suspend(x,dur,window=8192):
    """Spectral time dilation, retaining the observed partials of the source."""
    M=window
    h=M//8
    y=np.zeros(n(dur)+2*M)
    src=np.pad(x,M//2,'reflect')
    w=np.hanning(M)
    for p in range(0,n(dur)+M,h):
        a=int(np.clip((p-M/2)/n(dur),0,1)*(len(x)-1))
        spec=np.fft.rfft(src[a:a+M]*w)
        phase=rng.uniform(0,2*np.pi,len(spec))
        y[p:p+M]+=np.fft.irfft(np.abs(spec)*np.exp(1j*phase))*w
    return y[M:M+n(dur)]
def bend(x,rates):
    track=np.interp(np.linspace(0,1,len(x)),np.linspace(0,1,len(rates)),rates)
    pos=np.cumsum(track)
    return np.interp(pos[pos<len(x)-1],np.arange(len(x)),x)
buses={k:np.zeros((N,2)) for k in ['rain','hits','tone']}
sends={k:np.zeros(N) for k in buses}
def put(bus,at,x,gain,pan=0,lo=35,hi=0,attack=.0004,tail=.03,room=.12,
        level='peak',curve=None,width=1,drive=0):
    x=filt(x,lo,hi)
    fade(x,attack,tail)
    if drive:x=np.tanh(drive*x/peak(x))
    if level=="rms" and bus=="rain":
        # Some close raindrops are 38 dB over the bed. Preserve the patter without
        # letting those few samples drive the limiter on the whole courtyard.
        x=np.tanh(x/(4.5*rms(x)))
    ref=rms(x) if level=='rms' else peak(x)
    assert ref>1e-10
    x*=amp(gain)/ref
    if curve is not None:
        x*=env(len(x),curve).reshape((-1,)+(1,)*(x.ndim-1))
    if x.ndim==1:
        p=np.linspace(*pan,len(x)) if isinstance(pan,tuple) else pan
        y=np.column_stack((x*np.sqrt(1-p),x*np.sqrt(1+p)))
        mono=x
    else:
        mono=x.mean(1)
        y=mono[:,None]+(x-mono[:,None])*width
    a=n(at)
    u,v=max(0,-a),min(len(y),N-a)
    if u>=v:return
    buses[bus][a+u:a+v]+=y[u:v]
    if room:sends[bus][a+u:a+v]+=mono[u:v]*room
def fx(k,at,a,b,speed,gain,pan=0,bus='hits',**kw):
    put(bus,at,cut(k,a,b,speed),gain,pan,**kw)
def bed(k,t,u,a,speed,gain,curve,lo=35,hi=0,width=1,bus='rain',attack=.02,tail=.04):
    x=cut(k,a,a+(u-t)*speed+.01,speed,True)[:n(u-t)]
    assert abs(len(x)-n(u-t))<4,(k,t,u,len(x))
    put(bus,t,x,gain,lo=lo,hi=hi,width=width,room=0,level='rms',curve=[(p-t,g) for p,g in curve],attack=attack,tail=tail)
def haze(k,t,d,a,b,speed,gain,pan=0,lo=120,hi=0,attack=.15,tail=.3,room=.26,rates=None,window=8192,curve=None):
    x=suspend(cut(k,a,b,speed),d,window)
    if rates is not None:x=bend(x,rates)
    put('tone',t,x,gain,pan,lo,hi,attack,tail,room,'rms',curve)
def bead(t,g,p,s=1,kind=0,room=.21):
    k,a,b=[('drip',.058,.154),('spray',.739,.99),('bead',.061,.165),('drip',.19,.244)][kind]
    fx(k,t,a,b,s,g,p,room=room,lo=430,tail=.02)
def reflections():
    # Return from the stone boundary and gate, then diffuse roof and forest.
    for j in range(2):
        t=np.arange(n(1.68))/R
        ir=rng.normal(size=len(t))*np.exp(-t*4.7)*np.minimum(1,np.maximum(t-.044,0)*18)
        ir=ir/np.linalg.norm(ir)*.74
        for offset,v in zip([[.014,.049,.104,.155],[.023,.071,.088,.177]][j],[.32,-.47,.44,.23]):
            ir[n(offset)]+=v
        ir=filt(ir,115,7300)
        for k in sends:
            buses[k][:,j]+=signal.oaconvolve(sends[k],ir)[:N]

# Storm heard through the drop. The focal pull opens high frequencies and stereo.
rack,wide,exit_drop=ev(1,'rack'),ev(1,'rack_done'),ev(1,'drop_leaves')
black,red,draw,step,split,steel,clash,orbit,after=start[2:11]
breath=ev(2,'breath')
flash,tusk=ev(3,'lightning'),ev(3,'tusk_drop')
click,out,glint=ev(4,'tsuba_click'),ev(4,'blade_out'),ev(4,'light_runs')
foot=ev(5,'foot_hit')
touch,free=ev(6,'blade_touches_drop'),ev(6,'halves_free')
face=ev(7,'mask_in_steel')
hit=ev(8,'contact')
profile=ev(9,'profile')
resume,crack,splash=ev(10,'time_resumes'),ev(10,'mask_crack'),ev(10,'mask_splash')
slip,fall=ev(10,'mask_slip'),ev(10,'mask_falls')
bounce,settle=ev(10,'mask_bounce'),ev(10,'mask_settle')
burst=ev(8,'bloom_peak')
through,tear=ev(6,'drop_cut_through'),ev(6,'sheets_tear')
point=ev(8,'white_point')
stop=point-5/FPS
# Keep a dry lightning layer for measuring the attacks through dense rain.
buses['light']=np.zeros((N,2))
sends['light']=np.zeros(N)
buses['glint']=np.zeros((N,2))
sends['glint']=np.zeros(N)
def thunder(at,source,a,b,v,g,p,upper,decay,chip):
    # First, the sharp wavefront. Follow with a rolling field recording and
    # a quieter, later reflection off the stone on the opposite side.
    fx('snap',at,chip,chip+.054,v*.57,g-1,p,bus='light',lo=140,hi=upper*1.4,room=.32,tail=.085,drive=1.5)
    fx('wood',at,12.255,12.323,v*.55,g-4,p*.7,bus='light',lo=360,hi=upper*1.92,room=.37,tail=.1)
    fx('storm',at+.005,7.207,7.494,v*.92,g-6,p,bus='rain',lo=121,hi=upper*.93,room=.25,tail=.25,attack=.012)
    fx(source,at,a,b,v,g-2.5,p,bus='rain',lo=33,hi=upper,room=.36,attack=.001,tail=decay,drive=1.6)
    fx(source,at+.064,a+.025,b,v*.89,g-9,-p,bus='rain',lo=48,hi=upper*.52,room=.28,attack=.021,tail=decay)

bed('rain',0,black+.8,15.61,.33,-20,[(0,.54),(1.7,1),(rack,.81),(wide,.52),(black+.8,0)],26,460,.55,attack=.04)
bed('pour',0,wide+.4,8.9,.1875,-28,[(0,.74),(rack,1),(wide+.4,.1)],90,1400,.85)
haze('ring',0,exit_drop+.09,.13,.59,1.17,-38,(-.18,.13),630,3900,.23,.32,rates=[1,.996,.99,.98,.97,.91])
haze('bead',.05,exit_drop+.02,.058,.108,.56,-37,(-.05,.12),200,2100,.06,.32,rates=[1.035,1,.98,.95,.78],window=4096)
bead(.03,-25,.02,.47,1,.52)
fx('cloth',exit_drop-.28,1.44,1.95,.75,-19,(-.42,.44),lo=110,hi=2800,attack=.18,tail=.16)
bed('patter',rack-.44,split+.12,3,1,-22,[(rack-.44,.005),(rack,.19),(rack+.20,.89),(wide,1.14),(black,1.08),(black+.23,.25),(red,.28),(tusk,.21),(draw,.24),(click-.07,.11),(glint,.27),(foot,.2),(split,0)],110,15200,1.13)
bed('court',rack-.18,split,11,.68,-24,[(rack-.18,0),(rack,.3),(rack+.24,.86),(wide,1),(black,.85),(black+.36,.33),(red,.31),(draw,.36),(click,.06),(out,.21),(step,.45),(split,0)],100,10200,1.05)
bed('storm',rack,split+.22,2.1,.78,-21,[(rack,.07),(wide,.67),(breath,.38),(flash,.43),(flash+.57,.83),(draw,.57),(click,.18),(out,.25),(step,.58),(foot+.6,.56),(split+.21,0)],27,330,.58)
# Humid exhale and inhale reflected inside opposite sides of the masks.
def mask(t,k,a,b,v,g,p):
    x=cut(k,a,b,v)
    y=x.copy()
    for d,w in [(1.48,.49),(3.21,.34),(6.16,.21),(11.53,.14)]:
        m=n(d*.001)
        y[m:]+=x[:-m]*w
    put('hits',t,y,g,p,99,5800,.05,.12,.075,drive=1.65)
    put('hits',t+.009,x,g-6,p*.8,440,1550,.09,.11,.08)
mask(breath-.050,'breath2',15.371,16.61,.75,-12,-.12)
mask(red+.14,'breath',4.41,5.31,.62,-12,.19)
fx('hide',black+.08,4.57,5.23,.78,-22,-.47,lo=110)
fx('cloth',breath+1.27,2.04,2.95,.79,-20,-.35,lo=220,attack=.09,tail=.12)
fx('hide',red+.83,6.14,6.76,.69,-21,.56,lo=100)
for t,g,p,s,kind in [(black+.13,-17,.23,.82,0),(breath+.52,-25,-.56,.77,2),(breath+.94,-22,.61,.94,3),(ev(2,'eye_glint'),-18,.23,.79,1),(red-.34,-23,.17,.73,0),(red+.77,-23,-.34,.62,2),(tusk,-18,-.25,.87,1)]:
    bead(t,g,p,s,kind)
fx('bead',tusk,.066,.27,.78,-19,-.29,lo=340,hi=4800,tail=.14,room=.07)
# The side flashes travel across the mask. The second strike comes from
# in front and is closer, drier and brighter. Leave the fang detail exposed.
thunder(flash,'storm',1.013,2.055,.81,-13,-.36,1470,.78,6.141)
thunder(ev(3,'reflash'),'rain',16.075,16.45,1.11,-18,-.27,1280,.25,6.607)
thunder(ev(3,'reflash2'),'storm',2.108,2.51,.98,-20,-.22,960,.27,5.837)
thunder(ev(3,'lightning2'),'rain',16.879,17.868,.9,-11,.06,3400,.93,8.413)
fx('rain',ev(3,'lightning2')+.002,16.87,17.126,1.13,-17,.08,bus='rain',lo=345,hi=2670,attack=.004,tail=.18,room=.4)
thunder(ev(3,'front_echo'),'storm',1.102,1.66,1.07,-18,.19,1480,.49,5.837)
fx('storm',flash+.116,6.71,8.92,1.01,-19,.04,bus='rain',lo=32,hi=196,attack=.133,tail=.93)
bead(ev(3,'fang_bead'),-20,-.09,.9,1,.09)
fx('bead',ev(3,'fang_bead')+.002,.067,.163,1.02,-25,-.12,lo=540,hi=6600,tail=.08,room=.11)

# A gloved thumb releases wood and steel. The first attack stays very dry.
fx('hide',min(draw-.12,click-.37),7.52,7.93,.79,-17,-.24,lo=105,tail=.12)
fx('snap',click,.375,.486,.78,-10,.05,lo=93,room=.042,drive=1.3)
fx('blade2',click+.002,.023,.123,.62,-10,.06,lo=185,room=.042)
fx('wood',click,12.255,12.348,.77,-9,.04,hi=6700,room=.044)
fx('blade',click+.001,0,.072,.42,-16,.09,lo=360,hi=3900,tail=.144,room=.05)
fx('drip',out,.061,.127,.43,-19,.04,lo=710,hi=4800,room=.065)
fx('sheath',out,.285,1.35,.55,-12,(-.18,.49),lo=130,hi=10800,room=.23)
fx('knife',out-.012,2,2.69,.44,-17,(-.26,.26),lo=120,hi=5200,attack=.08)
fx('saber',glint-.23,.316,1.62,.59,-15,(-.09,.48),room=.31,hi=7300)
haze('saber',out+.09,foot-out+.1,.454,.76,.5,-30,(-.25,.51),460,5900,.31,.48,rates=[.98,1,1.007,1.012])
bead(glint+.05,-20,-.61,.9,3)
bead(glint+.24,-22,.54,.95,0)
fx('cloth',foot-.61,1.49,1.98,.7,-16,(-.61,.26),lo=75,hi=4200,attack=.15)
# Heel driving through the surface. Slow the displacement and retain fast mist.
fx('step',foot,.195,1.056,.46,-7,lo=34,room=.33,drive=1.75)
fx('step',foot+.009,15.218,16.11,.83,-11,.17,lo=164,room=.22,drive=1.8)
fx('feet',foot,1.402,1.786,.69,-11,-.13,lo=110,hi=10500)
fx('pond',foot+.02,.041,.78,.53,-11,(-.16,.68),lo=260,room=.26,drive=2.5)
fx('iron',foot,.001,.66,.44,-8,lo=31,hi=160,tail=.89,room=.16)
fx('rain',foot,16.84,17.81,.79,-13,bus='rain',lo=32,hi=560,attack=.012,tail=.73)
for i in range(27):
    d=.13+1.69*(i/27)**1.36+rng.uniform(-.02,.02)
    bead(foot+d,rng.uniform(-26,-16)-d*3,(-1)**i*rng.uniform(.21,.97),rng.uniform(.47,1.32),int(rng.integers(4)),.35)
# A hairline sound in a pocket of nearly still air.
bed('court',split-.2,steel+.62,6,.33,-48,[(split-.2,1),(touch,.46),(free,.87),(steel+.62,1.5)],160,2100,.87)
entry=ev(6,'blade_enters')
haze('sheath',entry,touch-entry+.61,.29,.43,.93,-44,(-.59,.46),1900,8800,.45,.51,rates=[1.07,1,.9])
# One continuous wisp. Water movement and small metallic tails mark the necks.
fx('bead',touch,.068,.31,.56,-28,.02,lo=540,hi=4100,room=.33,tail=.22)
haze('ring',touch,free-touch+.67,.13,.58,1.23,-42,(-.11,.38),790,4300,.071,1.34,rates=[1.005,1,.994,.986,.96])
haze('pond',touch+.01,tear-touch+.39,.098,.214,.57,-44,(.08,-.26),340,2080,.06,.81,window=4096)
fx('drip',through,.061,.145,.5,-35,.03,lo=640,hi=6200,room=.32)
# A little of the actual wet attack is left in front of the steel afterimage.
for at,g,p,v in [(tear,-32,-.33,.84),(tear+(free-tear)*.52,-34,.19,1.12),
                 (free-.164,-36,-.09,1.36),(free,-29,.31,.92)]:
    fx('spray',at,.741,.888,v,g,p,lo=670,hi=6800,tail=.084,room=.49)
    fx('ring',at,.082,.566,v,g-6,p,bus='tone',lo=780,hi=4200,attack=.012,tail=.24,room=.53)
# Reflection. The pulse is a field recording of a resting heart.
bed('storm',steel-.24,stop,6,.68,-21,[(steel-.24,0),(steel,.055),(face,.32),(stop-.21,1.04),(stop,1)],28,320,.65)
haze('iron',steel-.34,stop-steel+.56,.3,1.37,.78,-31,(-.41,.25),114,1280,.88,.07,rates=[.93,.956,.975,1.03,1.1],curve=[(0,.1),(face-steel+.55,.44),(stop-steel+.41,1.2)])
haze('blade',steel-.13,stop-steel+.37,.015,.18,.41,-35,(.51,-.29),590,3400,.53,.07,rates=[.97,.98,1,1.04,1.06],curve=[(0,.18),(face-steel+.13,.42),(stop-steel,1.21)])
fx('heart',face-.140,3.918,6.14,.82,-11,bus='tone',lo=32,hi=390,attack=.07,tail=.09,drive=1.74)
fx('heart',face-.140,3.918,6.14,.82,-16,bus='tone',lo=143,hi=690,attack=.08,tail=.1,drive=1.9)
# Contact-mic weight follows the recorded pulse, including its irregular spacing.
for j,pulse in enumerate([4.05,4.78,5.54]):
    a=face+(pulse-4.05)/.82
    fx('step',a,.195,.367,.9,-15+j,bus='tone',lo=71,hi=520,tail=.157,drive=2)
    fx('step',a+.28,5.655,5.813,.77,-23+j,bus='tone',lo=92,hi=410,tail=.16)
mask(face+.44,'breath',.33,1.49,.71,-21,.31)
ember=ev(7,'ember')
fx('weld',ember,.196,.36,.92,-20,.4,bus='glint',lo=3400,hi=11600,tail=.118,room=.07)
fx('breath',ember,.51,1.02,-1.24,-16,(.29,-.14),lo=940,hi=7900,attack=.136,tail=.065,room=.18)
fx('knife',ember,.325,.618,-.72,-19,(.5,-.18),lo=2100,hi=8800,attack=.13,tail=.05,room=.13)
fx('sparks',ember,4.2,4.63,1.01,-23,.29,lo=2650,room=.09)
fx('cloth',stop-.69,1.31,1.95,.82,-16,(.71,-.28),lo=81,attack=.23)
fx('sheath',stop-.409,.34,.635,-.58,-18,(-.5,.26),lo=530,attack=.304)
# First glint is just a quiet nick. The full crack is on the bright frame.
fx('blade',point,0,.086,1.04,-21,.04,lo=2300,hi=12700,room=.06,tail=.078,attack=.0001)
# Locked blades. The orbit is the decay of this same impact, with a slowly
# drifting playback head and an offset second reflection to beat against it.
fx('blade',hit+.0005,0,.26,.39,-7,.08,lo=550,hi=4800,room=.34,drive=1.7)
fx('blade',hit,0,.71,.89,-5,-.09,lo=410,room=.42,drive=1.5,attack=.00012,curve=[(0,1),(.04,1),(.088,.53),(.27,.31)])
fx('blade3',hit+.006,0,.089,.52,-8,.13,lo=490,room=.4)
fx('blade2',hit+.001,.024,.89,.66,-7,.17,lo=120,hi=8700,room=.35,drive=2.3)
fx('wood',hit,12.255,12.37,.48,-7,lo=170,hi=8000,room=.24)
fx('ring',hit+.002,.053,1.39,.68,-10,.13,lo=251,room=.38,drive=2)
fx('iron',hit,0,3.85,.89,-14,-.03,lo=45,hi=4600,room=.35,tail=1.89,curve=[(0,1),(.21,.76),(1.3,.32),(4,.12)])
fx('step',hit,.195,.56,.48,-6,lo=35,hi=385,tail=.37,drive=2)
fx('storm',hit,7.36,9.64,.83,-10,bus='tone',lo=31,hi=156,attack=.013,tail=1.73)
# The first spark sprays out of the upper edge of the impact.
fx('wood',burst,12.255,12.314,1.08,-12,.29,bus='glint',lo=5900,hi=13600,room=.12)
# Print the slipping edges separately for onset checks under the direct ring.
buses['slips']=np.zeros_like(buses['hits'])
sends['slips']=np.zeros(N)
for j,at in enumerate(spark_cues.values()):
    p=[.03,-.18,.29,-.44,.58,-.68,.76][j]
    speed=[1.02,.87,.81,.69,.61,.5,.41][j]
    gain=[-23,-19,-17,-16,-17,-19,-22][j]
    # Select distinct pieces of the weld. A short chip precedes the grind.
    a=[.196,.52,.723,1.058,1.401,1.768,2.232][j]
    fx('weld',at,a,a+.114,speed,gain-3,p,bus='slips',lo=2650,hi=13200,attack=.001,tail=.103/speed,room=.16)
    fx('blade3',at,0,.067,speed*.65,gain,p*.58,bus='slips',lo=850,hi=6900,tail=.087/speed,room=.21)
    fx('draw',at+.004,.026,.183,speed,gain-5,-p*.55,lo=620,hi=7100,attack=.01,tail=.14/speed,room=.13)
slips=buses.pop('slips')
buses['hits']+=slips
sends['hits']+=sends.pop('slips')
fx('weld',burst,.196,1.57,.67,-17,(-.21,.79),lo=2800,hi=12900,tail=.92)
fx('sparks',burst+.025,4.2,6.55,.84,-11.8,(.38,-.83),lo=1630,attack=.05,tail=.99,drive=1.4,
    curve=[(0,.28),(.38,.68),(.59,1),(.98,1.13),(1.43,.89),(2.45,.26)])
fx('weld',burst+.265,1.41,2.53,.56,-17,(.71,-.68),lo=2200,hi=9800,attack=.021,tail=.71)
for i in range(13):
    bead(hit+.076+rng.uniform(0,1.59),rng.uniform(-29,-21),rng.uniform(-.94,.94),rng.uniform(.8,1.58),i%4,.26)
# Spectral freeze. The moving, decaying overtones come from the metal takes.
span=resume-hit
bendpath=[1.005,1,.996,.989,.978,.966,.953,.946,.95,.965,1.016]
x=bend(suspend(cut('ring',.092,.5,.68),span,16384),bendpath)
# Project the actual camera angle into two opposing directions. The direct
# sound travels with the view and the second reflection crosses it in profile.
def sweep(length,at,scale):
    a,b=shots['S09']['used']
    loc=np.array([cam.loc('S09',f) for f in range(a,b+1)])
    angle=np.unwrap(np.arctan2(loc[:,0],-loc[:,1]))
    return scale*np.interp(np.arange(length),n(orbit-at)+F*np.arange(len(loc)),np.sin(angle))
put('tone',hit+.021,x,-29,sweep(len(x),hit+.021,.84),370,3200,.155,.36,.34,'rms',[(0,.78),(1.6,.74),(profile-hit,1.18),(span,.71)])
y=bend(x,[1.003,1.001,1.003,1.001,.999,1.002])
put('tone',hit+.053,y,-32,sweep(len(y),hit+.053,-.86),365,2920,.49,.5,.41,'rms')
haze('iron',hit+.14,span,.29,2.41,.89,-26,(-.47,.36),54,770,.46,.19,.37,[1,.995,.982,.958,.931,.96,1.07],16384,[(0,.28),(orbit-hit,.73),(profile-hit,1.06),(span,.55)])
haze('blade',hit+.025,span,.01,.19,.89,-39,(.47,-.43),1080,4900,.1,.47,.34,[1,.98,.969,.943,.97])
# A second, low and hollow reflection opens up as the camera recedes.
shell=bend(suspend(cut('iron',.24,1.62,.65),resume-orbit+.54,16384),[1.03,1,.988,.979,1.002])
put('tone',orbit-.38,shell,-31,sweep(len(shell),orbit-.38,-.62),85,790,.48,.69,.48,'rms',
    [(0,.32),(profile-orbit+.38,1.32),(resume-orbit+.38,.47)])
bed('rain',hit+.13,resume,16.21,.39,-24,[(hit+.13,1.12),(orbit,.58),(profile,.47),(resume-.4,.77),(resume,.1)],28,870,.89,attack=.07)
bed('court',orbit-1,resume,8.5,.28,-38,[(orbit-1,.57),(profile,1.2),(resume,.82)],135,3200,1.1)
for i,(t,p,s) in enumerate([(.16,.77,.88),(.52,-.38,1.09),(1.21,-.85,.67),(2.35,.08,1.23),(2.55,.42,.9),(3.54,-.67,.65),(4.31,.61,.87),(5.49,-.25,1.2)]):
    at=orbit+t*(resume-orbit)/6.5
    bead(at,-24-i%3*2,p,s,1 if i%2==0 else 2,.44)
    fx('ring',at,.093,.63,s,-35,p*.83,bus='tone',lo=600,attack=.02,tail=.29,room=.44)
suck=ev(9,'time_ramps') if 'time_ramps' in shots['S09']['events'] else resume-10/FPS
ramp=(10/FPS)/(resume-suck)
fx('pond',suck,.04,.54,-1.2*ramp,-16,(.53,.01),lo=120,attack=.14,room=0)
fx('cloth',suck,1.6,1.94,.82*ramp,-14,(-.47,.02),lo=170,attack=.21,room=0)
fx('blade2',suck,.036,.35,-.77*ramp,-15,lo=640,attack=.16,room=0)
reflections()
# Hard editorial apertures are applied after the shared acoustic return.
for k,b in buses.items():
    fade(b[:n(stop)],0,.029)
    b[n(stop):n(point)]=0
    fade(b[:n(resume)],0,.043 if k=='hits' else .35)
    b[n(resume):]=0
    sends[k].fill(0)
# Real time. Leave space in the rain for the tiny crack and landing.
temple=ev(10,'temple_flash')
bed('patter',resume,end+.89,16.5,1,-20.5,[(resume,1.23),(temple-.074,1.03),(temple,.66),(temple+.22,.84),(temple+.51,1.02),(crack-.18,.94),(crack,.22),(fall,.38),(splash,.27),(bounce,.24),(settle,.41),(settle+.27,.83),(end,.89),(end+.32,.24)],64,17300,.97,attack=.001,tail=.62)
bed('court',resume,end+.947,3.49,1,-24.5,[(resume,1.13),(temple,.68),(temple+.315,.95),(crack-.13,.88),(crack,.28),(splash,.28),(bounce,.225),(settle,.42),(settle+.29,.83),(end,.89),(end+.51,.21)],84,14700,1.04,attack=.001,tail=.67)
bed('rain',resume,end+.81,16.67,1,-21,[(resume,1.08),(resume+.73,.62),(crack,.31),(splash,.37),(end,.46)],31,360,.7,attack=.002,tail=.76)
fx('cloth',resume,1.835,2.32,1.1,-13,(-.65,.56),lo=95,tail=.21)
fx('feet',resume,5.265,5.72,1.05,-15,.25,lo=86,tail=.22)
thunder(temple,'storm',1.013,2.33,1.08,-10,-.13,3070,.83,6.235)
fx('rain',temple+.003,16.869,17.34,1.31,-12,-.09,bus='rain',lo=292,hi=2350,attack=.003,tail=.249,room=.41,drive=1.76)
fx('wood',temple,12.255,12.373,.42,-10,.03,bus='light',lo=165,hi=4350,room=.49,tail=.18)
fx('rain',ev(10,'temple_flash')+.08,16.069,17.29,.89,-14,.15,bus='rain',lo=37,hi=293,attack=.073,tail=.87)
fx('wood',crack+.001,12.255,12.321,.51,-12,.18,lo=125,hi=4900,room=.09)
fx('wood',crack,12.255,12.346,.92,-10,.21,lo=180,room=.09)
fx('snap',crack+.003,.376,.46,1.09,-13,.21,room=.07)
fx('drip',slip,.061,.13,.88,-21,.24,lo=440,room=.09)
fx('wood',fall,12.255,12.34,1.23,-16,.26,lo=770,hi=6600,room=.08)
fx('snap',fall,.376,.467,.95,-17,.25,lo=270,room=.08)
fx('cloth',fall+.016,1.83,1.98,1,-21,(.25,.48),lo=285,attack=.02,tail=.065)
# Mask rim on wet stone. Excite the short hollow shell response with the
# real panel impact. Each subsequent contact is higher and more damped.
def lacquer(at,src,speed,g,p,scale):
    x=cut('snap',src,src+.064,speed)
    x=fade(x,.00018,.038)
    put('hits',at,x,g,p,131,7200,.00015,.027,.17,drive=1.35)
    x=np.pad(x,(0,n(.115)))
    y=np.zeros_like(x)
    for hz,q,weight in [(345,16,.87),(617,21,1),(1109,25,.65),(1736,26,.42),(2920,20,.17)]:
        z=signal.lfilter(*signal.iirpeak(hz*scale,q/scale,fs=R),x)
        y+=weight*z/peak(z)
    put('hits',at+.001,y,g+.5,p*.83,114,5400,.00032,.115,.24,drive=1.42)
lacquer(splash,6.141,.59,-10,.34,1)
fx('wood',splash,12.255,12.34,.67,-13,.31,lo=390,hi=7600,room=.17)
fx('step',splash+.002,5.655,6.107,.93,-10,.12,room=.16,drive=1.6,tail=.316)
fx('rock',splash+.009,.048,.35,1.04,-13,.31,lo=185,room=.19,drive=1.7,tail=.19)
fx('pond',splash+.018,.041,.403,.87,-10.5,(.21,.63),lo=170,drive=1.75,tail=.24)
fx('step',splash+.004,.195,.41,.64,-12,.16,lo=53,hi=326,tail=.27)
bead(splash+.115,-24,.67,.86,2,.13)
bead(splash+.199,-28,.05,1.31,0,.12)
lacquer(bounce,8.413,.7,-19,.43,1.105)
fx('rock',bounce+.006,.047,.221,1.19,-18.5,.28,lo=202,hi=8700,tail=.12,room=.14)
fx('step',bounce+.001,.196,.383,1.08,-18.5,.28,lo=85,hi=3630,tail=.16,room=.13)
lacquer(settle,5.837,.87,-25,.45,1.34)
fx('bead',settle+.002,.068,.225,1.3,-23,.39,lo=420,hi=4600,tail=.11,room=.08)
reflections()
glint=buses.pop('glint')
buses['hits']+=glint
light=buses.pop('light')
buses['rain']+=light
# The mask is still by frame 72. Nothing except rain after this point.
for k in ('tone','hits'):
    rest=n(ev(10,'rest'))
    fade(buses[k][:rest],0,.084)
    buses[k][rest:]=0
for b in buses.values():
    fade(b[:-n(.04)],.002,.14)
    b[-n(.04):]=0

def meter(x):
    report=subprocess.run(['ffmpeg','-nostats','-hide_banner','-f','f32le','-ar',str(R),'-ac',str(1 if x.ndim==1 else x.shape[1]),'-i','pipe:0','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],input=x.astype('<f4').tobytes(),stderr=subprocess.PIPE,check=True).stderr.decode(errors='replace').split('Summary:')[-1]
    return [float(re.search(key+r':\s*([-\d.]+)',report)[1]) for key in ('I','LRA','Peak')]
mix=sum(buses.values())
print('premaster',meter(mix),flush=True)
for i in range(1,11):
    a,b=n(start[i]),n(start[i+1])
    print('S%02d'%i,'RMS/peak',np.round([db(rms(mix[a:b])),db(peak(mix[a:b]))],1),'stems',np.round([db(rms(y[a:b])) for y in buses.values()],1),flush=True)



# Short stereo-linked peak envelope. Linear gain is shared across stems.
def limiter(x):
    mx=np.zeros(len(x))
    for source in [x,*buses.values()]:
        for j in range(2):
            mx=np.maximum(mx,np.max(np.abs(signal.resample_poly(source[:,j],4,1)).reshape((-1,4)),axis=1))
    # Reserve a little more of the peak budget for the actual strike.
    ceiling=np.full(len(x),amp(-2.38))
    ceiling[n(hit):n(hit+.13)]=amp(-1.72)
    def run(g):
        v=mx*amp(g)/ceiling
        gain=1/np.maximum(1,v)
        for y in buses.values():
            gain=np.minimum(gain,.994/np.maximum(.01,np.max(np.abs(y),axis=1)*amp(g)))
        # 3 ms lookahead, hold nearby peaks, dual-stage exponential release.
        base=ndimage.minimum_filter1d(gain,n(.007)+1)
        release=signal.lfilter([1-np.exp(-1/(R*.046))],[1,-np.exp(-1/(R*.046))],1-base)
        linked=1-np.maximum(1-base,release)
        for _ in range(2):linked=ndimage.uniform_filter1d(linked,n(.0027)+1)
        return amp(g)*linked
    return run
limit=limiter(mix)
gain=-14-meter(mix)[0]
for _ in range(4):
    factor=limit(gain)
    result=mix*factor[:,None]
    lu,lra,tp=meter(result)
    if abs(lu+14)<=.06:break
    gain+=-14-lu
print('post',lu,lra,tp,'gain',gain,'reduction percentiles',np.round(np.percentile(gain-db(factor),[50,95,99,100]),2),flush=True)
assert tp<=-1.5 and abs(lu+14)<.35
outputs={}
for k,y in buses.items():
    z=y*factor[:,None]
    assert peak(z)<1
    outputs[k]=np.rint(z*8388608)/8388608
result=sum(outputs.values())
outputs['mix']=result
phone=filt(result.mean(1),330,4600,4)
outputs['phone']=phone
sf.write(WORK/'glint.wav',glint*factor[:,None],R,subtype='PCM_24')
sf.write(WORK/'light.wav',light*factor[:,None],R,subtype='PCM_24')
sf.write(WORK/'slips.wav',slips*factor[:,None],R,subtype='PCM_24')
for k,y in outputs.items():
    path=WORK/('tmp_'+k+'.wav')
    sf.write(path,y,R,subtype='PCM_24')
    assert sf.info(path).frames==N
print('checked',meter(result),'phone',meter(phone),'phone peak',db(peak(phone)),flush=True)
assert peak(phone)<1
for k in outputs:
    path=(WORK if k=='phone' else DEST)/('one_strike_'+k+'_v3.wav')
    (WORK/('tmp_'+k+'.wav')).replace(path)

# Source register includes any alternates held for recuts, flagged separately.
credits=['# ONE STRIKE / sound sources','',
'All audio is edited from public [Freesound](https://freesound.org/) recordings released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The files in assets/SOUND are the site’s public high-quality MP3 previews. Each adjacent JSON receipt records the source URL and SHA-256 digest. No score or generated voices.','',
'| Local file | Recording | Contributor | Licence | Use |','|---|---|---|---|---|']
for path in sorted(SRC.glob('*.json')):
    m=json.loads(path.read_text())
    state='Mix' if path.stem in used else 'Audition only'
    title=m['title'].rsplit(' by ',1)[0].replace('|','/')
    credits.append(f"| [{path.stem}.mp3]({m['source']}) | [{title}]({m['url']}) | {m['author']} | CC0 1.0 | {state} |")
(DEST/'CREDITS_v3.md').write_text('\n'.join(credits)+'\n',encoding='utf-8')
notes=['# ONE STRIKE / sound v3','',
f'Start one_strike_mix_v3.wav at picture frame 1. Picture runs {cursor} frames ({end:.3f} s) at 24 fps. Keep the last second over black for the fading rain. Total {end+1:.3f} s, stereo 48 kHz PCM24, {lu:.1f} LUFS and {tp:.1f} dBTP.','',
'The rain, hits and tone WAVs sum to the master at unity. Rain holds the weather. Hits holds breath, movement, water and contact. Tone holds the slowed metal, pressure and recorded heartbeat. All three include their own reflections.','',
'| Shot | Start (s) | Cues and local frames |','|---|---:|---|']
for i,(name,detail) in enumerate([
    ('Drop','Submerged storm. Rain widens on the rack'),
    ('Black','Close exhale inside iron and drops on lacquer'),
    ('Red','Two lightning sequences, close breath and a bead on the fang'),
    ('Draw','Dry guard click, scabbard slide and steel shimmer'),
    ('Step','Heel impact and scattered water'),
    ('Split','A wet filament divides and tiny beads separate'),
    ('Steel','A recorded pulse and a metallic breath on the warm glint'),
    ('Clash','Five silent frames, a steel nick, bright contact and swelling sparks'),
    ('Orbit','The clash stretches, bends, then reverses into the cut'),
    ('After','Temple flash, mask crack, two wet wooden knocks, then rain alone')],1):
    sid=f'S{i:02}'
    markers=', '.join(f'{k.replace("_"," ")} {v}' for k,v in sorted(shots[sid]['events'].items(),key=lambda kv:kv[1]))
    notes.append(f'| {sid} {name} {shots[sid]["used"][0]}-{shots[sid]["used"][1]} | {start[i]:.3f} | {detail}. {markers} |')
notes+=['','From the project root run `venv/Scripts/python.exe tools/q.py run -- venv/Scripts/python.exe sound/build_v3.py`. It reads the CAM cut, checks the camera files and cached recordings, then prints and verifies the WAVs. Add `--draft` for a working copy. Run `venv/Scripts/python.exe sound/qc_v3.py` to check an existing print. FFmpeg must be on PATH. See [QC](QC_v3.md) and [credits](CREDITS_v3.md).']
(DEST/'README_v3.md').write_text('\n'.join(notes)+'\n',encoding='utf8')
subprocess.run([sys.executable,str(OUT/'qc_v3.py'),'--draft'],check=True)
if not DRAFT:
    import shutil
    for name in ['CREDITS_v3.md','README_v3.md','QC_v3.md','one_strike_rain_v3.wav','one_strike_hits_v3.wav','one_strike_tone_v3.wav','one_strike_mix_v3.wav']:
        staged=WORK/('publish_'+name)
        shutil.copyfile(WORK/name,staged)
        staged.replace(OUT/name)


