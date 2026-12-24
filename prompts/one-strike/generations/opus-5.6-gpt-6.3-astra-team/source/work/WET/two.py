"""both fighters + a shot's real camera, nothing else: time, RAM"""
import sys; sys.path.insert(0,'core')
import shot,time,cProfile,pstats,wet
from common import *
a=args(); reset(); S=shot.Shot(a[0]); f=[S.samurai(w,a[1]) for w in 'AB']; S.camera(); shot.settings(S,32,.5); r0=shot.Stats.ram(); pr=cProfile.Profile(); pr.enable(); t=time.time(); wet.wet(S,S.objs(f)); S.finish(); pr.disable()
print('FINISH',a[0],round(time.time()-t,1),'RAM before/peak',round(r0,1),round(shot.Stats.ram(),1)); pstats.Stats(pr).sort_stats('tottime').print_stats(10)
