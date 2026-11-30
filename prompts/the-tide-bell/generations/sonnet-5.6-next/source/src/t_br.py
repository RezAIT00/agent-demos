from core import *
import bellroom as B
from bell import draw_bell
img=np.load(os.path.join(PLATES,'bellroom.npy')).astype(np.float32)/255
cv=Cv(W,H); cv.set_rgb(img)
pal=dict(hi=C('#b8ecd6'),mid=C('#4f9d88'),lo=C('#1f5256'),deep=C('#0e2830'),lip=C('#8a6a38'),rim=C('#d8f3e4'))
top=np.array([B.BELL_X,B.BELL_TOP,0.0])
draw_bell(cv.ctx,B.CAM,top,B.BELL_H,0.0,0.0,light=(0.35,0.35,0.9),pal=pal,seed=5,amb=0.32)
out=finish(cv.rgb(),3)
cv2.imwrite('../work/t_br.png',cv2.cvtColor(u8(out),cv2.COLOR_RGB2BGR))
