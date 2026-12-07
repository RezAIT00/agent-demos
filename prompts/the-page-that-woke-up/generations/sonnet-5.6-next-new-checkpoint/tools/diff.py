import sys, numpy as np
from PIL import Image
a=np.asarray(Image.open(sys.argv[1]).convert('RGB'),float); b=np.asarray(Image.open(sys.argv[2]).convert('RGB'),float)
d=np.abs(a-b).max(axis=2)
print('mean abs %.4f  >8: %.4f%%  >16: %.4f%%  >32: %.4f%%' % (np.abs(a-b).mean(), (d>8).mean()*100, (d>16).mean()*100, (d>32).mean()*100))
if len(sys.argv)>3:
    heat=np.clip(d*8,0,255)
    base=a*0.25+255*0.75
    out=base.copy()
    m=d>8
    out[m]=np.stack([np.full(m.sum(),255.0), np.clip(255-d[m]*6,0,255), np.clip(255-d[m]*6,0,255)],axis=1)
    Image.fromarray(out.astype(np.uint8)).save(sys.argv[3])
