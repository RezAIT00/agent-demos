import os, sys
if sys.platform == 'win32':
    import ctypes
    k = ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode = True
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / 'common')]
import bpy
import refuge_common as rc

import numpy as np, json
from pathlib import Path
def coverage(im,key):
    pixels=np.empty(im.size[0]*im.size[1]*4,dtype=np.float32)
    im.pixels.foreach_get(pixels)
    rgb=pixels.reshape(im.size[1],im.size[0],4)
    r,g,b,a=np.moveaxis(rgb,2,0)
    print('S7 sample',key,'BG',rgb[0,0], 'FG',rgb[im.size[1]//2,im.size[0]//2], 'min',rgb.min((0,1)),'max',rgb.max((0,1)))
    # The mask is an emitter with zero blue and constant green 1. Exclude
    # environment pixels, silhouette antialiasing and non-opaque pixels.
    keep=(b<.001)&(np.abs(g-1.)<.001)&(a>.999)
    assert np.count_nonzero(keep)>1000
    assert float(np.max(r[keep]))<1.01
    out={'pixels':int(np.count_nonzero(keep)),'weighted_fraction':round(float(np.mean(r[keep])),5),'solid_fraction':round(float(np.mean(r[keep]>.75)),5)}
    if key=='lettering':
        inside=np.flatnonzero(keep.any(axis=0))
        groups=np.array_split(np.arange(inside.min(),inside.max()+1),6)
        out['per_letter']=[round(float(np.mean(r[:,i][keep[:,i]])),4) for i in groups]
    return out
if __name__=='__main__':
    label=sys.argv[-1]
    result={}
    for k in ['lettering','enamel']:
        im=bpy.data.images.load(str(HERE/'tests'/f'{label}_{k}.exr'))
        result[k]=coverage(im,k)
        print(k,result[k])
    assert all(.75<r['solid_fraction']<=1 for r in result.values())
    (HERE/'tests'/f'{label}_coverage.json').write_text(json.dumps(result,indent=2))
