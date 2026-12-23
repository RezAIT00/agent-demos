import os, sys; os.makedirs('work', exist_ok=True); sys.path.insert(0,'src'); sys.path.insert(0,'src/shots')
from engine import *; import s15_earth, exrio, cv2
exrio.frame_=exrio.frame; exrio.frame=lambda n,f: None
e=Eng(1280,536); s=s15_earth.Shot(e); im=e.post(s.linear(966),**{**s.post(966),'fade':1.}); cv2.imwrite('work/earth_plate.png',cv2.cvtColor(im,cv2.COLOR_RGB2BGR))
