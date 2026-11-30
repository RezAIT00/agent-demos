import time
from core import *
import extframe as E
t0=time.time()
f=96
img=E.render_ext(f,f/24,rings=[(14,0.8,0.12),(22,0.5,0.1)])
print(time.time()-t0)
out=finish(img,f)
cv2.imwrite('../work/t_ef.png',cv2.cvtColor(u8(out),cv2.COLOR_RGB2BGR))
cv2.imwrite('../work/t_ef_crop.png',cv2.cvtColor(u8(out[250:950,1000:1700]),cv2.COLOR_RGB2BGR))
print(time.time()-t0)
