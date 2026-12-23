"""texture memory of a blend: blender -b X.blend --python shared/a4tex.py"""
import bpy
R=[];T=0;seen=set()
for i in bpy.data.images:
    if not i.users or i.source not in('FILE','GENERATED','TILED'): continue
    w,h=i.size
    if not w: continue
    b=w*h*(16 if i.is_float else 4)*4/3;R.append((b/2**20,i.name,w,h,i.library.name if i.library else ''));T+=b/2**20
R.sort(reverse=True);print('TEX total MB %.0f'%T,len(R))
from collections import Counter
c=Counter()
for r in R: c[r[4]]+=r[0]
for k,v in c.most_common(): print('TEX lib %-28s %6.0f'%(k or '(local)',v))
for r in R[:26]: print('TEX %6.1f %s %dx%d %s'%r)
