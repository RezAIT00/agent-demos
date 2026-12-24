import sys; sys.argv=['x']; sys.path.insert(0,'work/SPARKS')
import prev, numpy as np, sparks, cam
o,n=sparks.contact(); S=sparks.simulate(o,n,near=cam.loc('S08',40)); a=sparks.clock('S08')(64); b=sparks.clock('S09')(1); print('T',a*1e3,b*1e3)
k=np.nonzero((S['birth']<a)&(S['death']>b))[0]; m=np.linalg.norm(sparks._at(S,k,np.full((len(k),1),b))-sparks._at(S,k,np.full((len(k),1),a)),axis=2)[:,0]
print('move cm median/90/99', np.percentile(m*100,[50,90,99]).round(1))
A,B=[sparks.filaments(S,t,.0036) for t in(a,b)]; print('lum ratio',B['lum'].sum()/A['lum'].sum(),'contact',sparks.flash_curve(b,.0042)/sparks.flash_curve(a,.0042),'face',sparks.face_curve(b)/sparks.face_curve(a))
