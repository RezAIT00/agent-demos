"""Headless CPU-only geometry query, no render. Project the rig from birds2 with D camera."""
import bpy,json,sys,ctypes,time,re
from pathlib import Path
import numpy as np
ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(),0x4000)
here=Path(__file__).resolve().parent
out=here/'qa/birds2'
cams=json.loads((here.parent/'seat10/out/birds2/camera.json').read_text())['frames']
s=bpy.context.scene
rig={w:bpy.data.objects['BIRD_'+w+'_rig'] for w in 'AB'}
birds={w:[ob for ob in r.children_recursive if ob.type=='MESH'] for w,r in rig.items()}
details={w:sorted(o.name for o in obs) for w,obs in birds.items()}
print(details,flush=True)
def world(o,n=1):
    ob=o.evaluated_get(dg)
    m=np.asarray(ob.matrix_world,np.float32)
    v=ob.data.vertices
    x=np.empty(3*len(v),np.float32)
    v.foreach_get("co",x)
    return x.reshape(-1,3)[::n]@m[:3,:3].T+m[:3,3]
def project(x):
    y=x@V[:3,:3].T+V[:3,3]
    return y[:,:2]*np.array((K,-K),np.float32)/np.maximum(-y[:,2:3],.03)+np.array((960,540),np.float32)
def loc(p):
    return np.rint(p).clip(-32000,32000).astype(np.int32).tolist()
D={}; masks={}
start=time.time()
for f in range(486,721):
    cam=cams[f-1]; assert cam['f']==f
    s.frame_set(f);dg=bpy.context.evaluated_depsgraph_get()
    V=np.linalg.inv(np.asarray(cam['matrix'],np.float32));K=cam['lens']/36.*1920
    q=D[f]={}; layers={}
    def add(layer,points):
        iz=np.floor(points*.25).astype(np.int32)
        if layer not in layers:layers[layer]=np.zeros((270,480),np.uint8)
        x,y=iz.T
        take=(x>=0)&(x<480)&(y>=0)&(y<270)
        layers[layer][y[take],x[take]]=1
    for w,obs in birds.items():
        if w=='B' and f<556:continue
        H=np.array(rig[w].matrix_world@rig[w].pose.bones['head'].matrix,np.float32)
        Hi=np.linalg.inv(H)
        o=q[w]={'blink':round(float(rig[w].pose.bones['root']['blink']),4)}
        for ob in obs:
            name=re.sub(r'\.\d{3}$','',ob.name[7:])
            if name in ('eyelids','iris','catchlight','orbital_ring','nares'):continue
            x=world(ob, {'body':1,'contours':4,'fuzz':6}.get(name,1))
            uv=project(x)
            if len(uv)==0:continue
            o[name]=loc((uv.max(axis=0)+uv.min(axis=0))*.5)
            if name=='cornea':
                left=(x@Hi[1,:3]+Hi[1,3])>0
                views=[]
                for m in (left,~left):
                    if m.any():
                        e=uv[m]; dist=-(x[m].mean(axis=0)@V[2,:3]+V[2,3])
                        views.append([float(dist),loc((e.min(axis=0)+e.max(axis=0))*.5),loc(np.ptp(e,axis=0))])
                if views:
                    views.sort()
                    o['eye']=views[0][1];o['size']=views[0][2];o['far']=views[-1][1]
            add(w,uv)
            if name in ('crest','fuzz'):add(name,uv)
    nest=project(world(bpy.data.objects['NEST'],5));add('nest',nest)
    q['nest']=loc([nest[:,0].min(),nest[:,1].min(),nest[:,0].max(),nest[:,1].max()])
    for name,a in layers.items():masks[f'{f}_{name}']=np.packbits(a,axis=1)
    if f%40==0:print(f,q,time.time()-start,flush=True)
(out/'pose.json').write_text(json.dumps(D))
np.savez(out/'masks.npz',**masks)
print('Done',time.time()-start)
