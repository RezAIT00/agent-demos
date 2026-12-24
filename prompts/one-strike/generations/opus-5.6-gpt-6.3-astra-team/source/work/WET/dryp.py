"""wet pass of a shot alone (no set, rain, lights): time, RAM, profile"""
import sys; sys.path.insert(0,'core')
import shot,time,cProfile,pstats
from common import args
A_=args(); [setattr(shot.Shot,k,lambda S,*a,**kw: []) for k in ('env','rain','look')]
a=args(); S=shot.build(a[0],{'wet':1}); shot.settings(S,32,.5); r0=shot.Stats.ram(); pr=cProfile.Profile(); pr.enable(); t=time.time(); S.finish(); pr.disable(); print('FINISH',a[0],round(time.time()-t,1),'RAM',round(r0,1),round(shot.Stats.ram(),1)); pstats.Stats(pr).sort_stats('tottime').print_stats(12)
