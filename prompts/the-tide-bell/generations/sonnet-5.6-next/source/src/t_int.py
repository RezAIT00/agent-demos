from core import *
import interior as I
wall=np.load(os.path.join(PLATES,'int_wall.npy')).astype(np.float32)/255
pool=np.load(os.path.join(PLATES,'int_pool.npy')).astype(np.float32)/255
img=wall.copy()
y0=I.WATER_Y-40
img[y0:y0+pool.shape[0]]=pool
cv2.imwrite('../work/t_int_top.png',cv2.cvtColor(u8(img[0:1152]),cv2.COLOR_RGB2BGR))
cv2.imwrite('../work/t_int_bot.png',cv2.cvtColor(u8(img[748:1900]),cv2.COLOR_RGB2BGR))
