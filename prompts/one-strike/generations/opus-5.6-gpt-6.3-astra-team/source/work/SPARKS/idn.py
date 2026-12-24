import sys; sys.path.insert(0,'core'); from common import *
import numpy as np, sparks, cam, time
reset(); t0=time.time()
for sh in args():
    with bpy.data.libraries.load(P('render','scenes',sh+'.blend')) as (a,b): b.objects=[n for n in a.objects if n.startswith('SPARKS_Fil')]
    o=b.objects[0]; me=o.data; n=len(me.vertices); co=np.zeros(n*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
    fr=np.zeros(n,np.float32); me.attributes['frame'].data.foreach_get('value',fr); ra=np.zeros(n,np.float32); me.attributes['rad'].data.foreach_get('value',ra); gl=np.zeros(n*4,np.float32); me.attributes['glow'].data.foreach_get('color',gl); gl=gl.reshape(-1,4)
    print('FILE',sh,o.name,n//9,'polylines, frames',fr.min(),fr.max(),'matrix ident',o.matrix_world==Matrix.Identity(4),len(me.edges),round(time.time()-t0,1))
    N=cam.shots()[sh]['frames']; T=sparks.clock(sh); frames=list(range(0,N+2)); Ts=[T(f) for f in frames]; O,nn=sparks.contact()
    S=sparks.simulate(O,nn,seed=808,count=3000,beat=.0032,tmax=max(max(max(Ts)+.004,.03),.08),colliders=sparks.body_proxies(),near=cam.loc('S08',40))
    K=[];FR=[];PP=[]
    for f,t in zip(frames,Ts):
        e=cam.data(sh)['f'][f]; w,x,y,z=e['quat']; c=(e['loc'],(-2*(x*z+w*y),-2*(y*z-w*x),-(1-2*(x*x+y*y))),e['lens']/e['fstop']/1000,e['focus'])
        F=sparks.filaments(S,t,.0036,c,36/cam.data(sh)['f'][1]['lens']/1920,1.)
        if F is not None: K.append(F['k']); FR.append(np.full(len(F['k']),f)); PP.append(F['P'])
    K=np.concatenate(K);FR=np.concatenate(FR);PP=np.concatenate(PP)
    print('SIM',len(K),'polylines vs',n//9)
    if len(K)==n//9: print('MATCH max pos err mm',float(np.abs(PP.reshape(-1,3)-co).max()*1000),'frame err',float(np.abs(np.repeat(FR,9)-fr).max()))
    np.savez(P('work','SPARKS',f'idn_{sh}.npz'),co=co,fr=fr,ra=ra,gl=gl,K=K,FR=FR,birth=S['birth'],death=S['death'],d=S['d'],NP=S['NP'],pos=S['pos'],grid=S['grid'],Ts=np.array(Ts)); print('T',round(time.time()-t0,1))
