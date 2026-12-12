"""Scan the decoded pictures for repeated frames, blackouts and anomalous transitions."""
import numpy as np
import json,sys,subprocess as sp
from pathlib import Path
from PIL import Image
from sheet import sheet
def reader(path,w,h):
 p=sp.Popen(['ffmpeg','-nostdin','-loglevel','error','-xerror','-threads','4','-i',str(path),'-an','-vf',f'scale={w}:{h}:flags=area,format=rgb24','-threads','3','-f','rawvideo','pipe:1'],stdout=sp.PIPE)
 while True:
  img=p.stdout.read(w*h*3)
  if not img:break
  yield np.frombuffer(img,dtype=np.uint8).reshape(h,w,3)
 assert p.wait()==0
def scan(mode):
 vert=mode=='vertical';count=1440 if vert else 11520
 path=Path('world-slices-xxl'+('-vertical' if vert else '')+'.mp4')
 d=Path('qa')/('scan-'+mode);d.mkdir(parents=True,exist_ok=True)
 w,h=(108,192) if vert else (192,108)
 prev=None
 frames=[]
 for i,x in enumerate(reader(path,w,h)):
  delta=0 if prev is None else np.abs(x.astype(np.int16)-prev).mean()
  frames.append((i,float(delta),float(x.mean()),float(x.std())))
  prev=x
 assert len(frames)==count
 a=np.array(frames)
 keep=lambda z,k: [tuple(round(x,3) for x in frames[i]) for i in z[:k]]
 norm=np.array([j for j in range(1,len(a)) if not vert or j%360])
 high=norm[np.argsort(-a[norm,1])]
 summary={'columns':['index','meanAbsDelta','meanRGB','stdRGB'],'decoded':count,'darkest':keep(np.argsort(a[:,2]),5),'brightest':keep(np.argsort(-a[:,2]),5),'lowestContrast':keep(np.argsort(a[:,3]),5),'largestChangesExcludingCuts':keep(high,16),'identicalAtReviewSize':list(map(int,norm[a[norm,1]==0]))}
 if vert:summary['cuts']=keep([360,720,1080],3)
 (d/'results.json').write_text(json.dumps(summary,indent=1))
 np.savetxt(d/'metrics.csv',a,fmt=['%d','%.5f','%.5f','%.5f'],delimiter=',',header=','.join(summary['columns']))
 # Group unusually fast changes for human inspection. Preserve both sides of each.
 chosen=[]
 for i in high:
  if not any(abs(i-j)<24 for j in chosen):chosen.append(int(i))
  if len(chosen)==(6 if vert else 16):break
 selected=sorted(set(j for i in chosen for j in range(i-1,i+1)))
 for j in selected:
  sp.run(['ffmpeg','-nostdin','-y','-loglevel','error','-threads','4','-ss',str(max(0,(j-.16)/60)),'-i',str(path),'-frames:v','1','-vf','scale='+('240:426' if vert else '480:270'),'-q:v','2','-update','1',d/(str(j)+'.jpg')],check=True)
 sheet([d/(str(j)+'.jpg') for j in selected],d/'fast.jpg',4,240 if vert else 420,426 if vert else 236,[f'{j/60:.3f}' for j in selected])
 print(mode,'n',count,'exact thumbnail duplicates',len(summary['identicalAtReviewSize']),'max delta',summary['largestChangesExcludingCuts'][0],'min light',summary['darkest'][0],flush=True)
for mode in sys.argv[1:] or ['vertical','wide']:scan(mode)
