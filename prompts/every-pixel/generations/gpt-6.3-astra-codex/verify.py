"""Independent measurement of the full PNG frames written by shoot.cjs proof."""
from pathlib import Path
from hashlib import sha256
import json,numpy as np,cv2
src=Path('work/proof')
law=json.loads(Path('work/law.json').read_text())
dest=Path('pixel/parents')
dest.mkdir(exist_ok=True,parents=True)
regions=Path('pixel/zoom-samples')
regions.mkdir(exist_ok=True,parents=True)
recheck=not (src/'f0.png').is_file()
if recheck:
 old=json.loads(Path("pixel/measurements.json").read_text())
 assert old['file']==sha256(Path("every-pixel.html").read_bytes()).hexdigest()
times=[a["refTime"] for a in law["hands"]]
lut=np.arange(256,dtype=np.float64)/255
lut=np.where(lut<=.04045,lut/12.92,((lut+.055)/1.055)**2.4)
def enc(a):
 return np.where(a<=.0031308,12.92*a,1.055*a**(1/2.4)-.055)*255
def read(t):
 p=src/f'f{round(1e6*t)}.png'
 if recheck:p=dest/f'w{times.index(t%40)}.png'
 a=cv2.imread(str(p),cv2.IMREAD_COLOR)
 assert a.shape==(1350,1080,3)
 return a[:,:,::-1]
checks=[]
for i,row in enumerate(law['hands']+law['random']):
 t=row['t']
 x,y=row['pixel']
 a=read(row['refTime'])
 if i<6 and not recheck:
  (dest/f'w{i}.png').write_bytes((src/f'f{round(1e6*row["refTime"])}.png').read_bytes())
  assert np.array_equal(a,cv2.imread(str(dest/f'w{i}.png'))[:,:,::-1])
 parent=a[y,x].astype(float)
 r=round(row['scale']*1350)
 # Integer pitch, centred on the optical axis. The last fifth of the zoom uses the width of the film gate.
 assert r%2==0 and abs(r-row['scale']*1350)<1e-6
 box=[max(0,(1080-r)//2),(1350-r)//2,min(1080,(1080+r)//2),(1350+r)//2]
 left,top,right,bottom=box
 if i<6:
  win=read(t)
 else:
  crop=regions/f'z{i-6}.png'
  if recheck:
   win=cv2.imread(str(crop),cv2.IMREAD_COLOR)[:,:,::-1]
  else:
   win=read(t)[top:bottom,left:right]
   assert cv2.imwrite(str(crop),win[:,:,::-1])
   assert np.array_equal(win,cv2.imread(str(crop))[:,:,::-1])
 assert win.shape==(bottom-top,right-left,3)
 mean=np.array([np.bincount(win[:,:,j].reshape(-1),minlength=256).dot(lut)/(win.shape[0]*win.shape[1]) for j in range(3)])
 error=abs(enc(mean)-parent)
 assert np.all(parent==row['parent'])
 assert np.max(abs(enc(mean)-row['child']))<.00001
 assert max(error)<=1
 checks.append(dict(kind='handoff' if i<6 else 'interior',world=row['i'],time=t,refTime=row['refTime'],xy=[x,y],boxXYXY=box,parent=parent.tolist(),linear=mean.tolist(),child=enc(mean).tolist(),error=error.tolist(),maximum=float(max(error))))
print('Handoff, interiors',max(a['maximum'] for a in checks[:6]),max(a['maximum'] for a in checks[6:]))
if not recheck:assert np.array_equal(read(40),read(0))
assert law['last']==law['loop']==law['repeat']==0
assert len(law['satellites'])==480 and max(row['error'] for row in law['satellites'])<=1
if recheck:assert old['comparison']==checks
else:Path('pixel/measurements.json').write_text(json.dumps({'file':sha256(Path('every-pixel.html').read_bytes()).hexdigest(),'comparison':checks,'neighbours':law['satellites']},indent=1),encoding='utf8')

