from measure import *
def mask():
 # match the small bright gold tusk after suppression of white rain streaks
 def feature(f):
  b,g,r=map(np.float32,cv.split(read(10,f)[134:289,235:382]))
  return np.maximum(0,r-b)
 def locate(q,patch):
  a=cv.matchTemplate(q,patch,cv.TM_CCOEFF_NORMED);_,v,_,pt=cv.minMaxLoc(a)
  return (*pt,round(v,2))
 q=feature(43)
 for f in range(40,57):
  q1=feature(f)
  print(f,locate(q1,q[47:99,41:83]),locate(q1,q[14:48,77:119]),np.round(q1.mean(),2),int((q1>16).sum()))
def lights():
 for f in range(7,26):
  g=gray(read(8,f))
  # Left side face and right side face excluding the bright horns.
  left=g[474:770,26:267]
  right=g[360:692,1635:1820]
  centre=g[388:478,902:990]
  print(f,*[round(x.mean(),1) for x in [left,right,centre]],(centre>=242).sum(),(centre>175).sum())
def changes():
 print('S01 velocities and wind level')
 for f in range(63,77):
  ss=section('hits',1,f);j=round((f-1)*2000)
  print(f, round(db(rms(ss)),1), round(db(np.max(abs(ss))),1))
 print('S08>9 joining')
 k=section('mix',8,64,2)
 print('seam',max(abs(k[2000]-k[1999])), '99pct',np.quantile(abs(np.diff(k,axis=0)),.99))
 print('last non-rain frame',1+np.argwhere(np.any((audio['mix']-audio['rain'])!=0,axis=1))[-1,0]/2000-758)
 print('last nonzero',len(audio['mix'])-1-np.argwhere(np.any(audio['mix']!=0,axis=1))[-1,0])
 for s,f in [(5,7),(8,10),(8,12),(8,13),(10,45),(10,49),(10,54),(10,57.6),(10,65.4),(10,68.5)]:
  p=section('hits',s,f-.25,.5)
  m=np.max(np.abs(p),axis=1)
  print(s,f,'hit observed at',round(f-.25+np.argmax(m>.5*m.max())/2000,4),'peak',round(f-.25+np.argmax(m)/2000,4))
mask()
lights()
changes()

