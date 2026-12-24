"""ONE STRIKE | deterministic field-recording edit, spatial mix and printmaster.
From project root: venv/Scripts/python.exe sound/build.py [--draft]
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
WORK=ROOT/'work/SOUND'
STILLS=ROOT/'stills/SOUND'
DRAFT='--draft' in sys.argv
DEST=WORK if DRAFT else OUT
R=48000
FPS=24
F=R//FPS
shots=cam.shots()
start=[0.]
cursor=0
for i in range(1,11):
    sid=f'S{i:02}'
    s=shots[sid]
    assert s.get('start',cursor+1)==cursor+1, (sid,'noncontiguous cut')
    start.append(cursor/FPS)
    cursor+=s['frames']
    if (ROOT/'core/cams'/f'{sid}.json').exists():
        c=cam.data(sid)
        assert c['fps']==FPS and c['frames']==s['frames'], (sid,'timing mismatch')
end=cursor/FPS
N=(cursor+FPS)*F
start.append(end)
def ev(i,name):
    k=cam.event(f'S{i:02}',name)
    assert 1<=k<=shots[f'S{i:02}']['frames']
    return start[i]+(k-1)/FPS
def n(t):return int(round(t*R))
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
resume,crack,splash=ev(10,'time_resumes'),ev(10,'mask_falls'),ev(10,'mask_splash')
stop=hit-5/FPS
bed('rain',0,black+.8,15.61,.33,-20,[(0,.54),(1.7,1),(rack,.81),(wide,.52),(black+.8,0)],26,460,.55,attack=.04)
bed('court',0,wide+.4,3.6,.1875,-30,[(0,.74),(rack,1),(wide+.4,.1)],90,1400,.85)
haze('ring',0,exit_drop+.09,.13,.59,1.17,-38,(-.18,.13),630,3900,.23,.32,rates=[1,.996,.99,.98,.97,.91])
haze('bead',.05,exit_drop+.02,.058,.108,.56,-33,(-.05,.12),200,2100,.06,.32,rates=[1.035,1,.98,.95,.78],window=4096)
bead(.03,-23,.02,.47,1,.52)
fx('cloth',exit_drop-.28,1.44,1.95,.75,-19,(-.42,.44),lo=110,hi=2800,attack=.18,tail=.16)
bed('patter',rack-.44,split+.12,3,1,-22,[(rack-.44,.005),(rack,.11),(wide,1.2),(black,1.08),(black+.23,.31),(red,.41),(tusk,.24),(draw,.24),(click-.07,.11),(glint,.27),(foot,.2),(split,0)],110,15200,1.13)
bed('court',rack-.18,split,11,.68,-24,[(rack-.18,0),(wide,1),(black,.85),(black+.36,.58),(red,.43),(draw,.36),(click,.06),(out,.21),(step,.45),(split,0)],100,10200,1.05)
bed('storm',rack,split+.22,2.1,.78,-21,[(rack,.07),(wide,.67),(breath,.38),(flash,.43),(flash+.57,1.16),(draw,.57),(click,.18),(out,.25),(step,.58),(foot+.6,.56),(split+.21,0)],27,330,.58)
# Humid exhale and inhale reflected inside opposite sides of the masks.
def mask(t,k,a,b,v,g,p):
    x=cut(k,a,b,v)
    y=x.copy()
    for d,w in [(1.48,.49),(3.21,.34),(6.16,.21),(11.53,.14)]:
        m=n(d*.001)
        y[m:]+=x[:-m]*w
    put('hits',t,y,g,p,99,5800,.05,.12,.075,drive=1.65)
    put('hits',t+.009,x,g-6,p*.8,440,1550,.09,.11,.08)
mask(breath-.105,'breath2',.065,.85,.56,-12,-.12)
mask(red+.14,'breath',4.41,5.31,.56,-15,.19)
fx('hide',black+.08,4.57,5.23,.78,-22,-.47,lo=110)
fx('cloth',breath+1.27,2.04,2.95,.79,-20,-.35,lo=220,attack=.09,tail=.12)
fx('hide',red+.83,6.14,6.76,.69,-21,.56,lo=100)
for t,g,p,s,kind in [(black+.13,-17,.23,.82,0),(breath+.52,-25,-.56,.77,2),(breath+.94,-22,.61,.94,3),(ev(2,'eye_glint'),-20,-.29,.58,1),(red-.34,-23,.17,.73,0),(red+.39,-19,.63,1.14,0),(red+.8,-22,-.34,.62,2),(tusk,-16,.28,.77,1),(tusk+.3,-26,.19,.84,3)]:
    bead(t,g,p,s,kind)
fx('storm',flash+.19,.64,3.63,.87,-12,.04,bus='rain',lo=32,hi=245,attack=.17,tail=.6)

# A gloved thumb releases wood and steel. The first attack stays very dry.
fx('hide',min(draw-.12,click-.37),7.52,7.93,.79,-17,-.24,lo=105,tail=.12)
fx('snap',click,.375,.55,.74,-8,-.08,lo=93,room=.065,drive=1.3)
fx('blade2',click+.005,.023,.136,.58,-12,.08,lo=185,room=.08)
fx('wood',click,12.255,12.36,.69,-13,-.04,hi=6100,room=.09)
fx('sheath',out,.26,1.35,.55,-12,(-.18,.49),lo=130,hi=10800,room=.23)
fx('knife',out-.012,2,2.69,.44,-17,(-.26,.26),lo=120,hi=5200,attack=.08)
fx('saber',glint-.23,.316,1.62,.59,-15,(-.09,.48),room=.31,hi=7300)
haze('saber',out+.09,foot-out+.1,.454,.76,.5,-30,(-.25,.51),460,5900,.31,.48,rates=[.98,1,1.007,1.012])
bead(glint+.05,-20,-.61,.9,3)
bead(glint+.24,-22,.54,.95,0)
fx('cloth',foot-.61,1.49,1.98,.7,-14,(-.61,.26),lo=75,hi=4200,attack=.15)
# Heel driving through the surface. Slow the displacement and retain fast mist.
fx('step',foot,.195,1.056,.46,-5,lo=34,room=.33,drive=1.75)
fx('step',foot+.009,15.218,16.11,.83,-11,.17,lo=164,room=.22,drive=1.8)
fx('feet',foot,1.402,1.786,.69,-11,-.13,lo=110,hi=10500)
fx('pond',foot+.02,.041,.78,.53,-12,(-.16,.68),lo=260,room=.26,drive=2.5)
fx('iron',foot,.001,.66,.44,-8,lo=31,hi=160,tail=.89,room=.16)
fx('rain',foot,16.84,17.81,.79,-13,bus='rain',lo=32,hi=560,attack=.012,tail=.73)
for i in range(27):
    d=.13+1.69*(i/27)**1.36+rng.uniform(-.02,.02)
    bead(foot+d,rng.uniform(-26,-16)-d*3,(-1)**i*rng.uniform(.21,.97),rng.uniform(.47,1.32),int(rng.integers(4)),.35)
# A hairline sound in a pocket of nearly still air.
bed('court',split-.2,steel+.62,6,.33,-48,[(split-.2,1),(touch,.46),(free,.87),(steel+.62,1.5)],160,2100,.87)
entry=ev(6,'blade_enters')
haze('sheath',entry,touch-entry+.61,.29,.43,.93,-44,(-.59,.46),1900,8800,.45,.51,rates=[1.07,1,.9])
fx('bead',touch,.061,.38,.43,-24,.02,lo=310,hi=4600,room=.34)
fx('draw',touch,.02,.37,.41,-27,(-.28,.69),lo=1200,hi=7600,attack=.025,room=.38)
haze('ring',touch,free-touch+1.27,.13,.58,1.32,-39,(-.11,.5),780,4100,.038,1.5,rates=[1.015,1,.993,.98,.946])
haze('pond',touch+.04,free-touch+.29,.098,.214,.47,-42,(.08,-.26),210,1770,.06,.81,window=4096)
bead(free,-32,.38,.61,3,.48)
# Reflection. The pulse is a field recording of a resting heart.
bed('storm',steel-.9,stop,6,.68,-20,[(steel-.9,0),(steel,.09),(face,.32),(stop-.21,1.04),(stop,1)],28,320,.65)
haze('iron',steel-.55,stop-steel+.73,.3,1.37,.78,-26,(-.41,.25),114,1280,.88,.07,rates=[.93,.956,.975,1.03,1.1],curve=[(0,.1),(face-steel+.55,.44),(stop-steel+.41,1.2)])
haze('blade',steel-.13,stop-steel+.37,.015,.18,.41,-34,(.51,-.29),590,3400,.79,.07,rates=[.97,.98,1,1.04,1.06])
fx('heart',face-.125,3.918,6.14,.82,-10,bus='tone',lo=32,hi=390,attack=.07,tail=.09,drive=1.74)
fx('heart',face-.12,3.918,6.14,.82,-18,bus='tone',lo=143,hi=690,attack=.08,tail=.1,drive=1.9)
mask(face+.44,'breath',.33,1.49,.71,-21,.31)
fx('cloth',stop-.69,1.31,1.95,.82,-12,(.71,-.28),lo=81,attack=.23)
fx('sheath',stop-.49,.34,.635,-.53,-15,(-.5,.26),lo=530,attack=.17)
# Locked blades. The orbit is the decay of this same impact, with a slowly
# drifting playback head and an offset second reflection to beat against it.
fx('blade',hit,0,.71,.76,-6,-.09,lo=410,room=.42,drive=1.5,attack=.00012)
fx('blade2',hit+.001,.024,.89,.57,-9,.17,lo=120,room=.35,drive=2.3)
fx('wood',hit,12.255,12.37,.48,-8,lo=170,hi=8000,room=.24)
fx('ring',hit+.002,.053,1.39,.68,-8,.13,lo=251,room=.38,drive=2)
fx('iron',hit,0,3.85,.89,-10,-.03,lo=45,hi=4600,room=.35,tail=1.89,curve=[(0,1),(.21,.76),(1.3,.32),(4,.12)])
fx('step',hit,.195,.56,.48,-7,lo=35,hi=385,tail=.37,drive=2)
fx('storm',hit,7.36,9.64,.83,-10,bus='tone',lo=31,hi=156,attack=.013,tail=1.73)
fx('weld',hit+.047,.19,1.57,.67,-17,(-.21,.79),lo=2800,hi=12900,tail=.92)
fx('sparks',hit+.09,4.2,6.55,.84,-16,(.38,-.83),lo=1630,attack=.05,tail=.99,drive=1.4)
for i in range(13):
    bead(hit+.076+rng.uniform(0,1.59),rng.uniform(-29,-21),rng.uniform(-.94,.94),rng.uniform(.8,1.58),i%4,.26)
# Spectral freeze. The moving, decaying overtones come from the metal takes.
span=resume-hit
bendpath=[1.005,1,.996,.989,.978,.966,.953,.946,.95,.965,1.016]
x=bend(suspend(cut('ring',.092,.5,.68),span,16384),bendpath)
put('tone',hit+.021,x,-27,(-.17,.41),370,3200,.155,.36,.34,'rms',[(0,.78),(1.6,.74),(profile-hit,1.18),(span,.71)])
y=bend(x,[1.003,1.001,1.003,1.001,.999,1.002])
put('tone',hit+.053,y,-31,(.56,-.64),365,2920,.49,.5,.41,'rms')
haze('iron',hit+.14,span,.29,2.41,.89,-22,(-.25,.18),54,770,.46,.19,.37,[1,.995,.982,.958,.931,.96,1.07],16384,[(0,.46),(orbit-hit,.87),(profile-hit,1.13),(span,.81)])
haze('blade',hit+.025,span,.01,.19,.76,-36,(.47,-.43),1080,4900,.1,.47,.34,[1,.98,.969,.943,.97])
bed('rain',hit+.13,resume,16.21,.39,-24,[(hit+.13,1.12),(orbit,.58),(profile,.47),(resume-.4,.77),(resume,.1)],28,870,.89,attack=.07)
bed('court',orbit-1,resume,8.5,.28,-35,[(orbit-1,.57),(profile,1.2),(resume,.82)],135,3200,1.1)
for i,(t,p,s) in enumerate([(.16,.77,.88),(.52,-.38,1.09),(1.21,-.85,.67),(2.35,.08,1.23),(2.55,.42,.9),(3.54,-.67,.65),(4.31,.61,.87),(5.49,-.25,1.2)]):
    at=orbit+t*(resume-orbit)/6.5
    bead(at,-24-i%3*2,p,s,1 if i%2==0 else 2,.44)
    fx('ring',at,.093,.63,s,-35,p*.83,bus='tone',lo=600,attack=.02,tail=.29,room=.44)
suck=resume-10/FPS
fx('pond',suck,.04,.54,-1.2,-16,(.53,.01),lo=120,attack=.14,room=0)
fx('cloth',suck,1.6,1.94,.82,-14,(-.47,.02),lo=170,attack=.21,room=0)
fx('blade2',suck,.036,.35,-.77,-15,lo=640,attack=.16,room=0)
reflections()
# Hard editorial apertures are applied after the shared acoustic return.
for k,b in buses.items():
    fade(b[:n(stop)],0,.029)
    b[n(stop):n(hit)]=0
    fade(b[:n(resume)],0,.043 if k=='hits' else .35)
    b[n(resume):]=0
    sends[k].fill(0)
# Real time. Leave space in the rain for the tiny crack and landing.
bed('patter',resume,end+.095,16.5,1,-19,[(resume,1.29),(resume+.34,1.07),(crack-.22,.89),(crack,.44),(splash,.52),(splash+.61,.92),(end,.93)],64,17300,.97,attack=.001,tail=.11)
bed('court',resume,end+.18,3.49,1,-22,[(resume,1.13),(crack-.13,.88),(crack,.46),(splash,.54),(end,1)],84,14700,1.04,attack=.001,tail=.2)
bed('rain',resume,end+.21,16.67,1,-19,[(resume,1.08),(resume+.73,.62),(crack,.29),(splash,.44),(end,.48)],31,360,.7,attack=.002,tail=.29)
fx('cloth',resume,1.835,2.32,1.1,-11,(-.65,.56),lo=95,tail=.21)
fx('feet',resume,5.265,5.72,1.05,-13,.25,lo=86,tail=.22)
fx('wood',crack,12.255,12.408,.89,-8,-.13,lo=180,room=.11)
fx('snap',crack+.008,.376,.52,1.09,-12,-.17,room=.09)
fx('blade2',splash+.014,.022,.23,.42,-13,.17,lo=150,hi=3500)
fx('step',splash,5.655,6.75,.89,-7,.02,room=.23,drive=1.66)
fx('rock',splash,.047,.82,.91,-9,-.18,lo=154,room=.17,drive=2.1)
fx('pond',splash+.013,.041,.86,.85,-10,(.24,.75),lo=161,drive=1.66)
fx('iron',splash,0,.52,.64,-14,lo=59,hi=320,tail=.64)
bead(splash+.37,-14,-.63,1.15,0)
bead(splash+.62,-17,.41,.85,2)
bead(end+.175,-20,.03,.48,1,.45)
fx('bead',end+.177,.06,.31,.36,-23,-.03,lo=125,hi=1220,tail=.44,room=.32)
reflections()
for b in buses.values(): fade(b,.002,.11)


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
    for j in range(2):
        mx=np.maximum(mx,np.max(np.abs(signal.resample_poly(x[:,j],4,1)).reshape((-1,4)),axis=1))
    ceiling=amp(-1.55)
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
assert tp<=-1.1 and abs(lu+14)<.35
outputs={}
for k,y in buses.items():
    z=y*factor[:,None]
    assert peak(z)<1
    outputs[k]=np.rint(z*8388608)/8388608
result=sum(outputs.values())
outputs['mix']=result
phone=filt(result.mean(1),330,4600,4)
outputs['phone']=phone
for k,y in outputs.items():
    path=WORK/('tmp_'+k+'.wav')
    sf.write(path,y,R,subtype='PCM_24')
    assert len(sf.SoundFile(path))==N
print('checked',meter(result),'phone',meter(phone),'phone peak',db(peak(phone)),flush=True)
assert peak(phone)<1
for k in outputs:
    path=(WORK if k=='phone' else DEST)/('one_strike_'+k+'.wav')
    (WORK/('tmp_'+k+'.wav')).replace(path)

