from PIL import Image, ImageChops
import numpy as np
g=lambda s,f:Image.open(f'render/graded/{s}/{f:04d}.png').convert('RGB'); q=lambda s,f:Image.open(f'render/safe/graded_{s}/{f:04d}.png').convert('RGB')
for s,fs in (('S08',(4,7,44,50,64)),('S09',(1,10,24))):
    for f in fs:
        try: d=np.asarray(ImageChops.difference(g(s,f),q(s,f))).max(2); y,x=np.nonzero(d>24); print(s,f,'pixels changed %.3f%%'%(100*(d>24).mean()),'box',(x.min(),y.min(),x.max(),y.max()) if len(x) else None)
        except Exception as e: print(s,f,e)
W=Image.new('RGB',(1800,1520)); 
for k,(s,f) in enumerate((('S08',6),('S08',7),('S08',8),('S08',43),('S08',44),('S08',50),('S08',58),('S08',64),('S09',1),('S09',12),('S09',24),('S09',25))): W.paste(g(s,f).resize((600,338),3),(k%3*600,k//3*380))
W.save('stills/SPARKS/joins.png')
