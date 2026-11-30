from core import *
import under as U
import numpy as np
b=U._bells()
print(len(b))
ev=[(26.35, 1.0, lambda b: b['layer']==3 and b['x']>1300 and not b['extra']), (26.9, 1.0, lambda b: b['layer']==1 and b['x']<800 and not b['extra'])]
for k,(f,t) in enumerate([(0,26.5),(0,27.1)]):
    img=U.u_frame(f,t,1152,ev)
    cv2.imwrite(f'../work/t_u{k}.png',cv2.cvtColor(u8(finish(img,5)),cv2.COLOR_RGB2BGR))
