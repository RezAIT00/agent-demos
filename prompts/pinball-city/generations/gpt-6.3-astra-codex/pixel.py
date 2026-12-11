import cv2,numpy as np, json
from pathlib import Path
a=[]
for t in [14,22,24,30,32,34,36,'14r']:
 x=cv2.imread(f'work/p0_{str(t).rstrip("r")}.png')
 y=cv2.imread(f'work/p1_{t}.png')
 d=cv2.absdiff(x,y)
 yy,xx=np.nonzero(d.max(axis=2))
 region=[int(xx.min()),int(yy.min()),int(xx.max()),int(yy.max())] if len(xx) else None
 a.append(dict(t=t,differing=len(xx),mean=float(d.mean()),peak=int(d.max()),bounds=region))
 print(a[-1])
Path('work/pixel-check.json').write_text(json.dumps(a,indent=2))
