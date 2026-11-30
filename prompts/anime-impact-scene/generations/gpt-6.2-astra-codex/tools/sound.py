"""Score and Foley for Porcelain Thunder, synthesized at 48 kHz without samples."""
from pathlib import Path
import wave
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RATE = 48000
DURATION = 13.4
HIT = 6.10
rng = np.random.default_rng(1746)
mix = np.zeros((round(DURATION * RATE), 2), dtype=np.float64)
TAU = 2 * np.pi

def axis(seconds):
    return np.arange(round(seconds * RATE)) / RATE

def band(seconds, low, high, slope=4):
    t = axis(seconds)
    f = np.fft.rfftfreq(t.size,1/RATE)
    s = np.fft.rfft(rng.standard_normal(t.size))
    hi = 1 / (1 + (f / high) ** (2*slope)) ** .5
    lo = 1 / (1 + (low / np.maximum(f,.5)) ** (2*slope)) ** .5
    x = np.fft.irfft(s*hi*lo,n=t.size)
    return x / max(np.std(x),1e-6)

def add(start, source, gain, pan=0, echoes=()):
    for delay, level, offset in [(0,1,0),*echoes]:
        i = round(RATE*(start+delay))
        n = min(len(source),len(mix)-i)
        if n<=0: continue
        p = np.clip(pan+offset,-1,1)
        stereo = np.array([np.cos((p+1)*np.pi/4),np.sin((p+1)*np.pi/4)])
        mix[i:i+n] += source[:n,None]*gain*level*stereo

def fade(t,attack,end,release):
    return np.minimum(1,t/attack)*np.minimum(1,np.maximum(0,end-t)/release)

def bell(start, freq, gain, pan, long=2.4):
    t=axis(long)
    s=np.zeros_like(t)
    for ratio,weight,decay in [(1,1,1.2),(2.71,.29,.7),(4.16,.17,.43),(6.21,.055,.22)]:
        s+=weight*np.exp(-t/decay)*np.sin(TAU*freq*ratio*t+.09*np.sin(TAU*3.9*t))
    s*=fade(t,.003,long,.16)
    add(start,s,gain,pan,[(.099,.18,-.30),(.188,.11,.27),(.371,.06,-.13)])

def string(start, freq, amp, pan, duration=1.8):
    t=axis(duration)
    s=np.zeros_like(t)
    for h in range(1,12):
        g=(.67+np.cos(h*.86)*.3)/h**1.18
        s+=g*np.exp(-t*(2.6+h*.53))*np.sin(TAU*freq*h*t+.105*h*(1-np.exp(-t*18)))
    s+=.07*band(duration,680,4800)*np.exp(-t*138)
    s*=fade(t,.002,duration,.12)
    add(start,s,amp,pan,[(.12,.16,-.3),(.247,.08,.22)])

# Evening atmosphere, with the middle frequencies clearing away before contact.
t=axis(DURATION)
pre_hush=np.interp(t,[0,2.5,4.9,5.8,5.94,6.12,6.8,9.8,13.4],[.65,.8,.51,.33,.04,.12,.7,.59,.25])
envelope=fade(t,.33,DURATION,.80)
for side in [-.69,.69]:
    wind=band(DURATION,110,1250)*(.65+.2*np.sin(t*.82+side)+.10*np.sin(t*2.3))
    wind+=.18*band(DURATION,1800,5900)
    add(0,wind*envelope*pre_hush,.065,side)
for i,(freq,level) in enumerate([(73.416,.052),(110,.026),(146.83,.013),(220,.008)]):
    drone=np.sin(TAU*freq*t+.10*np.sin(.83*t+i))+.21*np.sin(TAU*freq*1.003*t)
    add(0,drone*envelope*pre_hush,level,(-1)**i*.22)

for start,frequency,gain,pan in [(.31,293.665,.15,-.22),(.89,440,.061,.26),(1.85,329.63,.095,-.12),(2.62,293.665,.089,.1),(3.48,220,.105,-.22),(4.47,146.83,.13,.18),(10.66,220,.102,-.12),(11.42,293.665,.095,.23),(12.15,440,.069,-.15)]:
    string(start,frequency,gain,pan)
bell(.28,823.3,.038,.66,2.8)
bell(2.49,1318.51,.031,-.38,1.6)
bell(4.90,2093,.069,.44,.84)
def rush(start,duration,gain,pan,low,high,attack=.75):
    t=axis(duration);u=t/duration
    env=np.where(u<attack,np.maximum(u/attack,0)**2,(np.maximum((1-u)/(1-attack),0))**2.3)
    add(start,band(duration,low,high)*env*fade(t,.006,duration,.015),gain,pan)
rush(2.39,.27,.15,-.24,330,2300)
rush(4.46,.20,.13,-.46,520,4400,.35)
rush(5.30,.63,.43,-.40,130,2700,.61)
rush(5.66,.37,.28,.21,810,7500,.84)

# A nearly silent exposure precedes the ceramic split. The upper crack,
# low drum skin, air displacement and far return all have different onsets.
t=axis(2.45)
impact=(np.sin(TAU*(43*t+1.8*(1-np.exp(-t*28))))*.88*np.exp(-3.9*t)
        +np.sin(TAU*(71*t+.83*(1-np.exp(-t*15))))*.36*np.exp(-6.4*t)
        +.38*band(2.45,54,420)*np.exp(-5.6*t)
        +.22*band(2.45,700,7200)*np.exp(-39*t))
impact*=fade(t,.0015,2.45,.19)
add(HIT,impact,1.02,0,[(.124,.19,.34),(.241,.10,-.38)])
t=axis(.28)
snap=(band(.28,1200,10800)*np.exp(-44*t)+.48*np.sin(TAU*1570*t)*np.exp(-89*t))*fade(t,.0004,.28,.02)
add(HIT+.004,snap,.40,.12)
t=axis(2.0)
roll=(band(2,30,139)+.27*np.sin(TAU*48*t))*np.exp(-2.9*t)*fade(t,.045,2,.1)
add(HIT+.15,roll,.35,-.14)
rush(HIT+.06,.64,.36,.49,210,4400,.22)
rush(HIT+.27,.86,.22,-.65,430,7700,.22)
rush(HIT+.40,1.23,.21,.52,250,5800,.26)
bell(HIT+.068,659.26,.105,.3,2.1)
bell(HIT+.19,1137,.039,-.39,1.5)
for i in range(39):
    start=HIT+.1+rng.random()**.68*3.35
    bell(start,rng.uniform(1150,3250),rng.uniform(.01,.045),rng.uniform(-.78,.84),rng.uniform(.12,.47))
for i in range(9):
    start=6.48+rng.uniform(0,2.7)
    rush(start,rng.uniform(.09,.25),rng.uniform(.03,.08),rng.uniform(-.84,.88),690,6900,.12)
# A short low strike bridges the cut into the shattering close-up.
t=axis(1.45)
strike=(np.sin(TAU*(76*t+.63*(1-np.exp(-27*t))))*np.exp(-5*t)+.21*band(1.45,96,1100)*np.exp(-10*t))
add(8,strike*fade(t,.004,1.45,.2),.38,.07)
rush(9.76,.74,.22,.45,180,4600,.15)
t=axis(1.35)
water=(np.sin(TAU*(98*t+1.4*(1-np.exp(-t*18))))+.29*band(1.35,86,770))*np.exp(-6*t)
add(9.94,water*fade(t,.004,1.35,.1),.35,.32)
bell(10.04,554.365,.068,.20,2.7)
bell(12.76,987.77,.032,-.23,.6)
mix*=np.minimum(1,np.maximum(0,(DURATION-np.arange(len(mix))/RATE)/.22))[:,None]
# Gentle saturation catches the impulsive peak while preserving the quiet lead-in.
mix=np.tanh(mix*1.17)
mix*=.90/np.max(np.abs(mix))
with wave.open(str(ROOT/'assets'/'soundtrack.wav'),'wb') as out:
    out.setparams((2,2,RATE,len(mix),'NONE','not compressed'))
    out.writeframes(np.rint(mix*32767).astype('<i2').tobytes())
print('Synthesized %d stereo frames at %d Hz' % (len(mix),RATE))