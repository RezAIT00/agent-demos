"""REFUGE, original score 'Under the visor'. All sound sources are recordings.
Run after fetch_audio.py. No speech, generated oscillators or synthetic music sources.
"""
import os,sys,math,json
os.environ.setdefault('OMP_NUM_THREADS','2')
os.environ.setdefault('OPENBLAS_NUM_THREADS','2')
from pathlib import Path
from functools import lru_cache
import numpy as np
import soundfile as sf
from scipy import signal,ndimage
import pyloudnorm as pyln
here=Path(__file__).resolve().parent
paths=here/'sources'
out=here/'out'
out.mkdir(exist_ok=True)
sr=48000
N=sr*30
music=np.zeros((N,2))
ambient=np.zeros_like(music)
foley=np.zeros_like(music)
cues=[];used=set()
def sec(frame):return (frame-1)/24
def n(t):return round(t*sr)
def db(v):return 10**(v/20.)
def rms(x):return float(np.sqrt(np.mean(x*x)))
def hp(x,f):return signal.sosfilt(signal.butter(2,f,'highpass',fs=sr,output='sos'),x,axis=0)
def lp(x,f):return signal.sosfilt(signal.butter(2,f,'lowpass',fs=sr,output='sos'),x,axis=0)
def shape(x,attack,release):
    a=min(n(attack),len(x));b=min(n(release),len(x))
    if a:x[:a]*=(np.sin(np.linspace(0,np.pi/2,a))**2)[:,None]
    if b:x[-b:]*=(np.cos(np.linspace(0,np.pi/2,b))**2)[:,None]
    return x
def speed(x,rate):
    if abs(rate-1)<.0001:return x.copy()
    # Band-limited speed change. Small rational factors keep transposition reproducible.
    from fractions import Fraction
    r=Fraction(1/rate).limit_denominator(300)
    return signal.resample_poly(x,r.numerator,r.denominator,axis=0)
@lru_cache(maxsize=22)
def load(name):
    used.add(name)
    meta=json.loads((paths/(name+'.json')).read_text())
    a,s=sf.read(paths/meta['file'],always_2d=True)
    if a.shape[1]==1:a=np.repeat(a,2,axis=1)
    return signal.resample_poly(a,sr,s,axis=0) if s!=sr else a
def place(bus,x,t,gain,pan=0,move=None):
    i=n(t)
    if i>=N:return
    if i<0:x=x[-i:];i=0
    x=x[:N-i]
    if len(x)==0:return
    if move is not None:
        r=np.linspace(pan,move,len(x))
        lr=np.column_stack((np.sqrt(1-r),np.sqrt(1+r)))
    else:lr=np.array([math.sqrt(1-pan),math.sqrt(1+pan)])
    bus[i:i+len(x)]+=x*lr*db(gain)
def record(name,t,length,gain,pan=0,offset=0,rate=1,hi=65,lo=16000,attack=.003,release=.04,move=None,bus=foley):
    a=load(name)
    y=speed(a[n(offset):n(offset+length*rate+.03)],rate)[:n(length)]
    if len(y)==0:raise ValueError(name)
    y=shape(lp(hp(y,hi),lo),attack,release)
    y/=max(np.max(np.abs(y)),1e-9)
    place(bus,y,t,gain,pan,move)
    cues.append([name,round(t,4),round(t*24+1,2),length,gain])
def bed(name,t,length,offset,gain,pan,hi,lo,env):
    x=lp(hp(load(name)[n(offset):n(offset+length)],hi),lo)
    x/=rms(x)
    x*=np.interp(np.arange(len(x))/sr,*zip(*env))[:,None]
    place(ambient,x,t,gain,pan)
    cues.append([name,t,t*24+1,length,gain])
# Low gusts at a distance, then high leaves and birds panning into the clearing.
bed('wind',0,20.9,2.0,-40,-.28,70,2100,[(0,0),(.32,.11),(1.2,.15),(2.6,.42),(6,.68),(9,1),(11,.79),(14,.48),(18,.29),(20.9,0)])
bed('wind',.23,19.8,5.7,-44,.48,110,2600,[(0,0),(3,.42),(8,.76),(12,.55),(16,1),(19.8,0)])
bed('leaves',9.5,18.7,.3,-37,.07,170,11600,[(0,0),(2,.2),(4,.7),(6.8,1),(8.8,.8),(10.6,.2),(11,.07),(14,.21),(17,.22),(18.7,0)])
bed('grove',11.1,18.9,10.91,-39,-.16,320,10100,[(0,0),(1.8,.23),(3.6,.76),(5.6,1),(8.5,.4),(9.4,.08),(12,.07),(15,.18),(17,.1),(18.8,0)])
# The note names below are MIDI pitches. Use a nearby recorded note, pitched by <= 1 semitone.
sam={12*(octave+1)+step:name+str(octave) for octave in (2,3,4,5) for name,step in [('C',0),('Ds',3),('Fs',6),('A',9)] if octave<5 or step<=6}
def note(t,midi,gain,dur,pan=0,soft=.55,bednote=False):
    nearest=min(sam,key=lambda j:abs(j-midi))
    name=sam[nearest]
    a=load(name)
    y=speed(a[:n(dur*1.30+.8)],2**((midi-nearest)/12))[:n(dur)]
    y=hp(y,34)
    cutoff=900 if bednote else (2300+3500*(1-soft))
    y=lp(y,cutoff)
    attack=min(dur*.3,.24) if bednote else .006+soft*.022
    shape(y,attack,min(dur*.68,2.4 if bednote else 1.44))
    y/=max(rms(y[:min(len(y),n(.34))]),1e-8)
    place(music,y,t,gain,pan)
    cues.append([name,round(t,4),round(t*24+1,2),dur,gain,midi])
# A repeating three-note question (D, A, E). It opens out into Gmaj9 over a low G,
# then resolves very quietly when the work light comes back.
for r in [
(1.40,38,-30,6.1,-.1),(1.63,45,-34,4.75,.15),(5.55,35+1,-33,5.2,-.18),(6.08,43,-34,4.3,.09),
(9.43,38,-31,5.8,.13),(9.82,45,-34,5.15,-.24),(11.73,40,-33,4.20,-.12),
(13.48,43,-31,5.9,.10),(13.71,50,-34,5.75,-.36),(14.77,38,-29,4.7,.06),
(15.08,47,-29.5,4.4,-.31),(15.33,54,-32,4.3,.31),(17.07,45,-32,3.26,-.18),
(21.88,43,-36,4.94,.10),(24.94,38,-35,4.95,-.06),(26.25,45,-36,3.4,.13)]:
    note(*r,bednote=True)
for r in [
(1.82,62,-26,3.85,-.21),(3.25,69,-29,3.9,.23),(4.68,64,-27,3.55,.07),
(6.07,59,-27,4.55,-.16),(7.44,62,-26.5,3.93,-.12),(8.12,66,-31,3.27,.1),(9.53,69,-27.5,3.84,.19),
(10.76,64,-28,4.28,-.19),(11.46,67,-30,3.93,.04),(12.15,71,-29,3.88,.16),
(13.48,62,-26,4.15,-.25),(14.14,69,-27,3.94,.24),(14.86,71,-28,4.23,-.19),
(15.30,74,-24,4.35,.09),(15.43,59,-30,4.06,-.22),(15.98,78,-31.5,3.85,.33),
(16.63,76,-29,3.37,.05),(17.92,69,-30,2.51,-.23),(18.57,62,-32,1.86,.12),
(21.99,62,-30,3.8,-.2),(22.75,69,-34,3.2,.23),(24.23,64,-30,3.7,.12),
(25.69,59,-31,3.4,-.07),(26.93,66,-33,2.69,.19),(27.62,64,-35,1.91,-.15),
(29.19,62,-28,1.23,.03)]:
    note(*r)
# Short recorded reflections and a soft, decorrelated stereo tail. All taps derive from the piano.
wet=np.zeros_like(music)
ref=lp(hp(music,180),4300)
for j,dt in enumerate([.034,.049,.078,.112,.154,.208,.247,.306,.374,.458,.552,.679,.822,1.04,1.24,1.5,1.81,2.09]):
    k=n(dt)
    ch=ref[:-k,::-1] if j%2 else ref[:-k]
    wet[k:]+=ch*np.array([1.,.47] if j%2 else [.51,1.])*db(-16.8-dt*11)
music+=wet
# Acoustic effects. All positions below follow the contract's one-based frame numbers.
record('drip',sec(22),.112,-27,.12,.024,.82,600,8800,.001,.036)
record('drip',sec(32),.16,-13,-.08,0,.76,150,13900,.0004,.041)
record('drip',sec(32)+.016,.43,-19,.07,0,.28,84,2800,.002,.21)
record('drip',sec(32)+.008,.96,-17,0,0,.102,27,124,.008,.66)
record('drip',sec(34)+.004,.098,-25,.29,.01,1.1,390,11000,.0006,.031)
for f,rate,level,pan in [(43,1.53,-33,-.17),(56,1.88,-31,-.05),(73,1.26,-34,-.12),(86,.82,-33,-.15),(111,1.18,-36,.17),(204,1.52,-34,.32),(236,1.05,-36,.3),(299,.83,-32,.31)]:
    record('creak',sec(f),.49,level-7,pan,.041,rate,128,3200,.009,.16)
for f,ofs in [(45,2.38),(65,3.14),(96,15.45),(130,18.01),(209,9.83),(248,7.59),(304,12.43)]:
    record('straw',sec(f),.35,-39,.2 if f>=130 else -.2,ofs,1.15,640,9100,.021,.14)
record('wings_b',sec(489),.69,-19,-.83,0,.90,135,11700,.022,.08,-.11)
record('wings',sec(489)+.022,.62,-28,-.66,.47,1.49,110,7300,.008,.12,-.06)
record('flap',sec(557),.566,-17,.85,.03,1.16,285,13900,.009,.082,.08)
record('wings',sec(557),.563,-25,.69,.48,1.66,110,8700,.012,.071,.15)
for f,pan,ofs in [(505,-.17,2.38),(570,.24,12.48)]:
    record('straw',sec(f)-.042,.39,-25,pan,ofs,1.52,300,9900,.007,.19)
    record('switch',sec(f),.071,-32,pan,.002,1.42,1250,9900,.0004,.048)
    record('creak',sec(f)+.02,.24,-33,pan,.037,1.53,138,3200,.004,.1)
for f,ofs,rate,level,pan in [(609,7.56,1.1,-33,.22),(619,3.20,1.4,-29,0),(627,18.,1.13,-30,-.12),(642,12.45,1.38,-25,-.16),(652,9.94,1.11,-25.5,-.11),(664,15.50,1.27,-24,-.03),(667,2.45,1.27,-30,-.04),(677,7.63,.93,-32,-.18)]:
    record('straw',sec(f)-.037,.29,level-3,pan,ofs,rate,470,12500,.014,.096)
record('trill',sec(685),.29,-19,-.14,1.564,.58,1100,10600,.012,.061)
record('trill',sec(685)+.084,.28,-38,.25,1.564,.58,950,6400,.012,.071)
record('switch',sec(694),.135,-24,.06,0,.87,510,8700,.0004,.049)
record('switch',sec(699),.082,-34,.05,0,1.08,330,6100,.0002,.027)
# Quiet work-light buzz from a narrow, sustained excerpt of the recorded low piano string.
record('A2',sec(694),1.16,-36,.04,.56,1.085,94,270,.083,.09)
mix=lp(hp(music+ambient+foley,28),17700)
shape(mix,.12,.121)
meter=pyln.Meter(sr)
target=-16.05
mix*=db(target-meter.integrated_loudness(mix))
# Stereo-linked programme limiter with 4 ms of look-ahead.
for _ in range(3):
    limit=db(-2.35)
    env=ndimage.maximum_filter1d(np.max(np.abs(mix),axis=1),size=480)
    gain=np.minimum(1.,limit/(1e-9+env))
    fall=np.exp(-1/(sr*.071))
    # Smooth onsets and retain the minimum gain through short runs of peaks.
    smooth=ndimage.uniform_filter1d(ndimage.minimum_filter1d(gain,850),320)
    mix*=smooth[:,None]
    mix*=db(target-meter.integrated_loudness(mix))
true=float(np.max(np.abs(signal.resample_poly(mix,4,1,axis=0))))
if true>db(-2.0):mix*=db(-2.0)/true
print('mix',mix.shape,'LUFS',meter.integrated_loudness(mix),'TP',20*np.log10(min(true,db(-2))),flush=True)
temp=out/'mix.new.wav'
sf.write(temp,mix,sr,subtype='PCM_24')
os.replace(temp,out/'mix.wav')
(out/'cues.json').write_text(json.dumps(sorted(cues,key=lambda c:c[1]),indent=1))
(out/'recordings.json').write_text(json.dumps({k:json.loads((paths/(k+'.json')).read_text()) for k in sorted(used)},indent=1))
