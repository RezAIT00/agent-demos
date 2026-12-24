from finalcheck import *
import soundfile as sf
from scipy import signal
import json
shots=json.load(open('core/shots.json'))
audio={k:sf.read(f'sound/one_strike_{k}_v3.wav')[0] for k in ['mix','hits','tone','rain']}
def db(x):return 20*np.log10(np.maximum(x,1e-10))
def rms(x):return np.mean(x*x)**.5
def section(k,s,f,d=1):
 a=round((shots[f'S{s:02}']['start']+f-2)*2000)
 return audio[k][a:a+round(d*2000)]
def score(s,f):
 x=section('mix',s,f)
 hi=signal.sosfilt(signal.butter(4,3500,'hp',fs=48000,output='sos'),x,axis=0)
 return np.round([db(rms(x)),db(np.max(abs(x))),db(rms(hi)),*[db(rms(section(k,s,f))) for k in ('hits','tone','rain')]],1)
def gray(x):return cv.cvtColor(x,cv.COLOR_BGR2GRAY)
def measure_clash():
 results=[]
 for s,seq in [(8,range(1,65)),(9,range(1,8))]:
  prev=None
  for f in seq:
   pic=read(s,f);g=gray(pic)
   # Restrict to the area between faces. White core and widening gold spray
   # have different peaks because the spark expands out of the centre.
   core=g[360:500,865:1015]
   spread=g[130:820,530:1400]
   diff=0 if prev is None else cv.absdiff(g,prev).mean()
   delta=0 if prev is None else cv.absdiff(g[130:820,530:1400],prev[130:820,530:1400]).mean()
   prev=g
   val=[s,f,round(diff,2),round(delta,2),int(core.max()),int((core>=244).sum()),int((core>195).sum()),round(core.mean(),2),int((spread>195).sum()),int((spread>238).sum()),round(spread.mean(),2)]
   results.append(val)
   if f in list(range(7,24))+[24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,44,48,52,56,59,60,61,62,63,64] or s==9:
    print(*val,'|',*score(s,f))
 print('max at',[(i,int(np.argmax(np.array(results[:64])[:,i]))+1) for i in range(2,11)])
def measure_others():
 for s,seq in [(1,range(58,82)),(5,range(2,17)),(10,range(40,77))]:
  prev=None
  for f in seq:
   pic=read(s,f);g=gray(pic)
   diff=0 if prev is None else cv.absdiff(g,prev).mean()
   if s==1:
    # Track specular highlight across the upper-right shoulder of the drop.
    patch=g[:,850:1140]
    qy,qx=np.nonzero(patch>205)
    desc=[min(qy,default=-1),int(np.median(qy)) if len(qy) else -1,len(qx)]
   if s==5:
    # Foot tip vertical displacement and bright crown in front of toe.
    a=g[504:901,1200:1320]
    tip=cv.minMaxLoc(cv.GaussianBlur(a,(9,9),0))[3]
    desc=[tip[1]+504,(g[681:819,1320:1420]>200).sum()]
   if s==10:
    # Copper mask foreground pixels, exact area of splashes near the surface.
    b,gr,r=cv.split(pic[:,1190:])
    y,x=np.nonzero((r>68)&(r.astype(float)>1.85*gr)&(r.astype(float)>1.8*b))
    water=g[920:1020,1170:1910]
    desc=[len(y),int(np.median(y)) if len(y) else 0,round(water.mean(),1),round(cv.absdiff(water,prev[920:1020,1170:1910]).mean(),1) if prev is not None else -1]
   print(s,f,round(diff,2),*[float(i) for i in desc],'|',*score(s,f))
   prev=g
if __name__=='__main__':
 print('S f difference centreDiff maxpx core244 core195 coreAvg area195 area238 areaAvg | mix peak high hits tone rain')
 measure_clash()
 measure_others()

