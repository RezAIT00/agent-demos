import sys; sys.argv=['x']; sys.path.insert(0,'work/SPARKS'); import prev,sparks
T=sparks.clock('S08')
for f in (9,10,11,12,13,14,16,20,24,40,64): t=T(f); print(f,round(t*1e3,2),'contact',round(sparks.flash_curve(t,.0032),2),'face',round(sparks.face_curve(t),2))
print('S09 f1',sparks.clock('S09')(1)*1e3)
