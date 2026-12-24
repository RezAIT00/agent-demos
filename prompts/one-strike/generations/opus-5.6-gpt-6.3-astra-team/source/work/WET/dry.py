"""build a shot without rendering, time the wet pass"""
import sys; sys.path.insert(0,'core'); sys.argv=sys.argv[:sys.argv.index('--')+1]+sys.argv[sys.argv.index('--')+1:]
import shot,time
from common import args
a=args(); S=shot.build(a[0],{'wet':1}); shot.settings(S,32,.5); t=time.time(); S.finish(); print('FINISH',a[0],round(time.time()-t,1)); st=shot.Stats.ram(); print('RAM',round(st,1))
