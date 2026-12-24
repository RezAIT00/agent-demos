"""-- S08 CLASH old|new : beads on the blades of both fighters with the shot's camera, by place (rim = within 4 mm of back or edge)"""
import sys; sys.path[:0]=['core','work/WET']
import shot, time, importlib; from common import *
a=args(); wet=importlib.import_module('wet_v6' if a[2]=='old' else 'wet_p2'); import numpy as np
reset(); S=shot.Shot(a[0]); f=[S.samurai(w,a[1]) for w in 'AB']; S.camera(); shot.settings(S,32,.5)
B=[o for o in S.objs(f) if o.type=='MESH' and 'BLADE' in o.name.upper()]; print('STEEL blades',[(o.name,[m.name for m in o.data.materials if m]) for o in B],flush=True)
t=time.time(); src=open(wet.__file__,encoding='utf-8').read(); ks=list(wet.KINDS); C=[]
old=wet.Soup.many
def many(self,V,Fc,X,Y,Q,P,r,sz): C.append((np.array(P),np.array(r))); return old(self,V,Fc,X,Y,Q,P,r,sz)
wet.Soup.many=many
wet.wet(S,B); S.finish(); n=sum(len(p) for p,_ in C); R=np.concatenate([r for _,r in C]) if C else np.zeros(0)
print('STEEL',a[2],'beads',n,'diameter mm 10/50/90 %',(np.percentile(R,[10,50,90])*2000).round(2).tolist() if n else '-',f'{time.time()-t:.1f}s',flush=True)
