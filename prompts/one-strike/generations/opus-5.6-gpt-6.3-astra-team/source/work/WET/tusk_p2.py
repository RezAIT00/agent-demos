"""hero drop on B's gold tusk"""
import sys; sys.path.insert(0,'core')
from common import *
sys.path.insert(0,"work/WET"); import shot, wet_p2 as wet
dry='dry' in args(); S=shot.Shot('S03'); s=S.scene; c=append_collection('publish/MASK.blend','MASK_B'); at=json.load(open(P('work/MASK/attach.json')))
tk=at.get('B_fang_L'); print('TUSK',tk)
def flat(x): return x if isinstance(x[0],(int,float)) else flat(x[0])
base=Vector(tk[0][:3])
cam=camera(base+Vector((.10,-.26,.03)),base+Vector((0,0,-.005)),100,8); S.cam=cam; s.frame_end=S.n; night_studio(base,.25)
wet.wet(S,list(c.all_objects)); wet.hero(S,c,tk,1,34,mm=3.2,drop=60); S.finish()
setup_render(s,960,540,48)
if not dry:
    for f in (12,30,56): s.frame_set(f); render(f'stills/WET/tusk_{f:03d}.png')
