"""United States wedge. python tools/ws.py cpu -- blender -b --python countries/us/build.py [-- --shot cfg ...]
steps cached in countries/us/cache by scripts/terrain.py (system python, 35 s) and scripts/us_path.py."""
import sys,os,math,json,time,random
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path[:0]=[ROOT+'/lib',ROOT+'/shared',ROOT+'/countries/us/scripts']
import bpy,numpy as np
import wscommon as ws,wedge as wd,a2lib as A
from mathutils import Vector,Matrix
T0=time.time();CA=ROOT+'/countries/us/cache/';TX=ROOT+'/countries/us/downloads/polyhaven/tex/';HALF=ws.HALF
def log(*a): print('[us %.0fs]'%(time.time()-T0),*a,flush=True)
cols=ws.fresh('us');import a4night as NIT;NIT.setup('us',cols['MAIN']);sc=bpy.context.scene;rng=np.random.default_rng(7);random.seed(7)
Z=np.load(CA+'height.npy');DR=np.load(CA+'dr.npy');RIV=np.load(CA+'river.npy');WID=np.load(CA+'wid.npy')
def samp(Aa,x,y):
    x,y=np.atleast_1d(np.asarray(x,float)),np.atleast_1d(np.asarray(y,float));i,j=np.clip(y/.5,0,Aa.shape[0]-1.001),np.clip((x+520)/.5,0,Aa.shape[1]-1.001);a,b=i.astype(int),j.astype(int);u,v=i-a,j-b
    return (Aa[a,b]*(1-u)+Aa[a+1,b]*u)*(1-v)+(Aa[a,b+1]*(1-u)+Aa[a+1,b+1]*u)*v
gz=lambda x,y:samp(Z,x,y)
_CP=json.load(open(CA+'cam.json'));_CP=np.array([k['pos'][:2] for k in (_CP['camera'] if isinstance(_CP,dict) else _CP)])
def farcam(x,y): return np.min(np.hypot(_CP[:,None,0]-x,_CP[:,None,1]-y),0)
def seat(x,y,r,tol,far=2.6):
    """ground plane under a wide clump: height, tilt, and whether the ground is flat enough that no part of the clump hangs in the air"""
    x,y=np.asarray(x,float),np.asarray(y,float);z0=gz(x,y);gx=(gz(x+r,y)-gz(x-r,y))/(2*r);gy=(gz(x,y+r)-gz(x,y-r))/(2*r);lo=np.full(len(x),9.)
    for q in(.55,1.,1.25):
        for a in np.linspace(0,2*np.pi,11)[:-1]: dx,dy=q*r*np.cos(a),q*r*np.sin(a);lo=np.minimum(lo,gz(x+dx,y+dy)-(z0+gx*dx+gy*dy))
    return z0,np.c_[np.arctan(gy),-np.arctan(gx),0*x],lo>-np.where(farcam(x,y)>120,far*tol,tol)
exec(open(ROOT+'/countries/us/scripts/us_mats.py').read())
exec(open(ROOT+'/countries/us/scripts/us_land.py').read())
def ground(x,y,z,r=0.,_c={},far=8.):
    """height of the real mesh (terrain and walls) under each point, lowest of nine rays within r, so nothing hangs where the mesh lies under the height map"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    if not _c:
        dg=bpy.context.evaluated_depsgraph_get()
        for n in('us_terrain','us_walls'): _c[n]=BVHTree.FromObject(bpy.data.objects[n],dg)
    if x is None: return _c
    x,y,z=np.atleast_1d(x),np.atleast_1d(y),np.atleast_1d(z);r=np.broadcast_to(np.asarray(r,float),x.shape);out=np.array(z,float);dn=Vector((0,0,-1))
    for i in range(len(x)):
        lo=[]
        for a in [None]+list(np.linspace(0,2*np.pi,9)[:-1]):
            u,v=(x[i],y[i]) if a is None else (x[i]+r[i]*math.cos(a),y[i]+r[i]*math.sin(a));h=[b.ray_cast(Vector((u,v,z[i]+2.)),dn,far)[0] for b in _c.values()];h=[q.z for q in h if q is not None]
            if h: lo.append(max(h))
        if lo: out[i]=min(z[i],min(lo))
    return out
def sections(part):      # DEV=1: every section that starts with '# -----' runs on its own and errors are listed, not fatal
    t=open(ROOT+'/countries/us/scripts/'+part,encoding='utf8').read()
    if not os.environ.get('DEV'): return exec(compile(t,part,'exec'),globals())
    import traceback;L=t.split('\n');cut=[i for i,l in enumerate(L) if l.startswith('# -----')];cut=[0]+[c for c in cut if c]+[len(L)]
    for a,b in zip(cut[:-1],cut[1:]):
        try: exec(compile('\n'*a+'\n'.join(L[a:b]),part,'exec'),globals())
        except Exception as e: print(f'SECTION FAILED {part}:{a+1} {L[a][:60]}\n'+''.join(traceback.format_exc().splitlines(True)[-7:]),flush=True)
for part in ('us_built.py','us_life.py','us_trail.py','us_fill.py','us_fill2.py','us_rim.py','us_finds.py','us_night.py','us_deep.py'):
    if os.path.exists(ROOT+'/countries/us/scripts/'+part) and '--land' not in sys.argv and ('--deep' not in sys.argv or 'deep' in part): sections(part)
if bpy.data.objects.get('us_walls'): o_=bpy.data.objects['us_walls'];cols['NEAR'].objects.link(o_);cols['MAIN'].objects.unlink(o_)
for o_ in [o for o in cols['MAIN'].objects if o.name.startswith(('us_scrub','us_junipers')) and not o.name.startswith('us_scrubtile')]: cols['NEAR'].objects.link(o_);cols['MAIN'].objects.unlink(o_);log('to NEAR',o_.name)
n=sum(len(m.loops)-2*len(m.polygons) for m in bpy.data.meshes if m.users and not m.library);log('unique tris',n)
import a4edge as EG;EG.finish('us',gz,skip=('us_fos','us_tylo'))
bpy.context.view_layer.update();EG.trim('us',('us_deep','us_mid'))
import a4still;_c=json.load(open(ROOT+'/countries/us/cache/cam.json'));a4still.finish('us',[c_['pos'] for c_ in (_c['camera'] if isinstance(_c,dict) else _c)],keep=a4still.KEEP['us'],to_near=a4still.TON['us'],log=log)
bpy.ops.outliner.orphans_purge(do_recursive=True);ws.save(os.environ.get('OUT','countries/us/us.blend'));log('saved')
