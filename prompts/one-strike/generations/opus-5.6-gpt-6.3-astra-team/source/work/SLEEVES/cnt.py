import sys; sys.path[:0]=['core']
from common import *
for s in 'AB':
    reset(); c=append_collection(f'work/SLEEVES/build_{s}.blend','SLEEVES_'+s); t=0
    for o in c.objects:
        n=sum(len(p.vertices)-2 for p in o.data.polygons); t+=n
        if o.name.endswith('.L'): print('T',o.name,n//1000,'k')
    print('T total',s,t//1000,'k')
