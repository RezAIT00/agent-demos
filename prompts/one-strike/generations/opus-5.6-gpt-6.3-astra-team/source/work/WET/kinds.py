import sys; sys.path.insert(0,'core')
from common import *
import wet, glob
nm=args()[0]
with bpy.data.libraries.load(P('publish',nm+'.blend')) as (a,b): b.objects=a.objects
D={}
for o in b.objects:
    if o and o.type=='MESH':
        for m in list(o.data.materials) or [None]: D.setdefault((m.name if m else '-',wet.guess(o,m)),[]).append(o.name)
for k,v in sorted(D.items()): print('K',nm,k,len(v),v[:2])
