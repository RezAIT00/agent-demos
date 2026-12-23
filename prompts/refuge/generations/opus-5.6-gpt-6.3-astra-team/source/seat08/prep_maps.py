import os, sys
if sys.platform == "win32":
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else: os.nice(10)
import bpy, shutil
from pathlib import Path
base = Path(__file__).resolve().parent
ph = base.parents[1]/'_shared'/'ph'/'textures'
for arg in sys.argv[sys.argv.index('--')+1:]:
    asset, kind=arg.split(':')
    src=next((ph/asset/'textures').glob(asset+'_'+kind+'_2k.*'))
    dst=base/'maps'/(asset+'_'+kind+'.png')
    if not dst.exists():
        tmp=dst.with_suffix('.source'+src.suffix)
        shutil.copy2(src,tmp)
        im=bpy.data.images.load(str(tmp))
        if kind!='diff': im.colorspace_settings.name='Non-Color'
        im.scale(1024,1024)
        # Force 8 bit for height textures. Direct save uses the precision of the source.
        if kind!='diff':
            import numpy as np
            a=np.empty(1024*1024*4,'f')
            im.pixels.foreach_get(a)
            im=bpy.data.images.new(dst.stem,width=1024,height=1024,float_buffer=False,alpha=False)
            im.colorspace_settings.name='Non-Color'
            im.pixels.foreach_set(a)
        im.file_format='PNG'
        im.filepath_raw=str(dst)
        im.save()
        tmp.unlink()
    print(dst, dst.stat().st_size)
