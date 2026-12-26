import numpy as np, os
from PIL import Image
P='{{FOLDER}}/plates/kaleido/p_%04d.png'
L=lambda p: np.asarray(Image.open(p).convert('RGB')).astype(np.int16)
for f in (1216,1252,1253,1254,1255,1256,1257,1258,1260):
    p='tests/r28f/f_%d.png'%f
    if not os.path.exists(p): print(f,'missing'); continue
    a,b=L(p),L(P%f); d=abs(a-b); far=d.max(2)>60; y,x=np.nonzero(far)
    print(f,'mean diff %.2f'%d.mean(),' px >60: %d'%far.sum(),' pure white plate %d now %d'%((b.min(2)>235).sum(),(a.min(2)>235).sum()),' light %.2f -> %.2f'%(b.mean(),a.mean()),' where x %s y %s'%((x.min(),x.max()),(y.min(),y.max())) if len(x) else '')
for f in list(range(1289,1298))+list(range(1329,1336)):
    a=L(f'tests/r28/f_{f}.png'); b=L(f'tests/Y2/f_{f}.png')
    print(f,'near white old %.2f new %.2f %%'%(100*(b.min(2)>200).mean(),100*(a.min(2)>200).mean()),' light %.1f -> %.1f'%(b.mean(),a.mean()),' diff %.2f'%abs(a-b).mean())
S=Image.new('RGB',(480*4,480))
for i,f in enumerate((1252,1253,1254,1255)): S.paste(Image.open('tests/r28f/f_%d.png'%f).convert('RGB').crop((0,0,480,480)),(480*i,0))
S.save('tests/pl_white_new.jpg',quality=92)
