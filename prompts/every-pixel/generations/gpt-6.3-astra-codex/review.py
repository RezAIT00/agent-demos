from pathlib import Path
import sys,json,cv2
from probe import metrics
import numpy as np
cv2.setNumThreads(1)
name=sys.argv[1];folder=Path('work')/name
target=Path('work')/'hand';target.mkdir(exist_ok=True)
rows=[]
for t in range(40):
 frame=cv2.imread(str(folder/(str(t)+'.png')))
 if frame is None: break
 assert frame.shape==(1350,1080,3)
 small=cv2.resize(frame,(432,540),interpolation=cv2.INTER_AREA)
 cv2.imwrite(str(target/(str(t)+'.png')),small)
 cv2.imwrite(str(target/(str(t)+'.jpg')),np.hstack([frame,cv2.copyMakeBorder(small,0,810,0,0,cv2.BORDER_CONSTANT)]),[cv2.IMWRITE_JPEG_QUALITY,95])
 def scan(img):
  n,v,b=metrics(img);Y=cv2.cvtColor(img,cv2.COLOR_BGR2GRAY);return dict(hues=int(n),v=v,shape=list(img.shape),detail=float(cv2.Laplacian(Y,cv2.CV_32F).var()),contrast=float(Y.std()),shadow=float((Y<7).mean()),hot=float((Y>249).mean()))
 rows.append(dict(t=t,native=scan(frame),phone=scan(small)))
json.dump(rows,open('work/'+name+'-review.json','w'),indent=1)
print(name,len(rows),[r['t'] for r in rows if r['native']['hues']<(4 if r['t']<5 else 3)])
