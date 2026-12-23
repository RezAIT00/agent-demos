"""India wedge. python tools/ws.py cpu -- blender -b --python countries/in/build.py   (layout in scripts/layout.py, path in scripts/in_path.py, inlay textures from scripts/gen_inlay.py)"""
import sys,os,math,json,time,random
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));SD=ROOT+'/countries/in/scripts/'
sys.path[:0]=[ROOT+'/lib',ROOT+'/shared',SD]
import bpy,numpy as np
import wscommon as ws,wedge as wd,a2lib as A,a4stone as ST,layout as Y,mughal as K
from mathutils import Vector,Matrix
T0=time.time();HALF=ws.HALF;CA=ROOT+'/countries/in/cache/'
def log(*a): print('[in %.0fs]'%(time.time()-T0),*a,flush=True)
cols=ws.fresh('in');sc=bpy.context.scene;cM,cN,cC=cols['MAIN'],cols['NEAR'],cols['CUT'];import a4night as NIT;NIT.setup('in',cM);random.seed(3);rng=np.random.default_rng(3)
gz=lambda x,y:Y.height(np.atleast_1d(np.asarray(x,float)),np.atleast_1d(np.asarray(y,float)),wd.fbm)
SKIP=""
CAM=np.array([k['pos'] for k in json.load(open(CA+'cam.json'))])
CAMD=np.concatenate([CAM[:-1]+(CAM[1:]-CAM[:-1])*u_ for u_ in np.linspace(0,1,6)])
def sections(part):      # DEV=1: every section that starts with '# -----' runs on its own and errors are listed, not fatal
    t=open(SD+part,encoding='utf8').read()
    if not os.environ.get('DEV'): return exec(compile(t,part,'exec'),globals())
    import traceback;L=t.split('\n');cut=[i for i,l in enumerate(L) if l.startswith('# ------')];cut=[0]+[c for c in cut if c]+[len(L)]
    for a,b in zip(cut[:-1],cut[1:]):
        try: exec(compile('\n'*a+'\n'.join(L[a:b]),part,'exec'),globals())
        except Exception as e: print(f'SECTION FAILED {part}:{a+1} {L[a][:60]}\n'+''.join(traceback.format_exc().splitlines(True)[-7:]),flush=True)
for part in ('in_mats.py','in_land.py','in_well.py','in_palace.py','in_town.py','in_life.py','in_fill1.py','in_fill2.py','in_water.py','in_terrace.py','in_finds.py','in_night.py','in_deep.py'):
    if os.path.exists(SD+part) and not (part==SKIP) and ('--deep' not in sys.argv or part in('in_mats.py','in_land.py','in_deep.py')): sections(part);log(part,'tris',A.tris())
import a4edge as EG;EG.finish('in',gz,('in_road_hwy','in_canal_lining','in_track'),skip=('in_i_flock',))
bpy.context.view_layer.update();EG.trim('in',('in_deep','in_mid'))
import a4still;_c=json.load(open(ROOT+'/countries/in/cache/cam.json'));a4still.finish('in',[c_['pos'] for c_ in (_c['camera'] if isinstance(_c,dict) else _c)],keep=a4still.KEEP['in'],to_near=a4still.TON['in'],log=log)
bpy.ops.outliner.orphans_purge(do_recursive=True);ws.save(os.environ.get('OUT','countries/in/in.blend'));log('saved')
