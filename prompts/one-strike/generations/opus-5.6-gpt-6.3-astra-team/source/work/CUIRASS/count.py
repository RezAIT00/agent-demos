import sys; sys.path[:0]=['core','work/CUIRASS']; from common import *; import armour_kit as K, collections, traceback
D=collections.Counter(); C=collections.Counter(); o=K.MB.add
def add(s,v,f,*a,**k):
    st=[x.name+':'+str(x.lineno) for x in traceback.extract_stack(limit=7)[:-1] if x.name not in('add','grid')]; n=' > '.join(st[-3:]); D[n]+=len(np.asarray(f).reshape(-1,4)); C[n]+=1; return o(s,v,f,*a,**k)
import numpy as np; K.MB.add=add; import build; build.build('B')
for n,c in D.most_common(16): print(c,C[n],n)
