"""40 m rule: blender -b X.blend --python shared/a4rule40.py -- cc out.png   Marks every 40 x 40 m patch of the disc with nothing built, living or growing on it (terrain, water and faces do not count)."""
import sys,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path[:0]=[R+'/lib']
import bpy,numpy as np,wscommon as ws
a=sys.argv[sys.argv.index('--')+1:];cc,out=a[:2];ws.low_priority();H=ws.HALF;SKIP=('terrain','face_','_rim','under','tip','walls','river','yamuna','keel','NIGHT','sky','smoke','steam')
dg=bpy.context.evaluated_depsgraph_get();N=np.zeros((1300,1100),np.int32);seen={};n=0;nob=0
def add(x,y):
    i,j=(y).astype(int),(x+550).astype(int);k=(i>=0)&(i<1300)&(j>=0)&(j<1100);np.add.at(N,(i[k],j[k]),1)
for it in dg.object_instances:
    o=it.object
    if o.type!='MESH': continue
    n+=1
    if any(s in o.name for s in SKIP): continue
    M=np.array(it.matrix_world);m=o.data;key=m.as_pointer()
    if key not in seen:
        k=len(m.vertices);c=np.empty(k*3,np.float32);m.vertices.foreach_get('co',c);c=c.reshape(-1,3);seen[key]=c[::max(1,k//4000)] if k else c
    c=seen[key]
    if not len(c): continue
    nob+=1
    if len(c)>400 and np.ptp(c[:,0])*np.ptp(c[:,1])<900: c=c[::9]
    p=c@M[:3,:3].T+M[:3,3];add(p[:,0],p[:,1])
C=np.pad(N>0,((1,0),(1,0))).cumsum(0).cumsum(1);w=40;Y,X=np.meshgrid(np.arange(0,1260,5),np.arange(0,1060,5),indexing='ij');S=C[Y+w,X+w]-C[Y,X+w]-C[Y+w,X]+C[Y,X];cx,cy=X+w/2-550.,Y+w/2.
ed=lambda x,y:np.hypot(x,y)*np.sin(np.clip(H-np.abs(np.arctan2(x,y)),0,1.5));inside=(np.hypot(cx,cy)<1180)&(np.hypot(cx,cy)>85)&(ed(cx,cy)>14);bad=inside&(S==0);print('RULE40',cc,'instances',n,'patches',inside.sum(),'empty',bad.sum(),'%.1f %%'%(100*bad.sum()/inside.sum()))
b=np.argwhere(bad);L=[]
for i,j in b:
    p=np.array([cx[i,j],cy[i,j]])
    if all(np.hypot(*(p-q))>45 for q in L): L.append(p)
print('EMPTY AT',[tuple(int(v) for v in p) for p in L][:40]);im=np.zeros((1300,1100,4),np.float32);im[...,3]=1;im[...,1]=np.minimum(N/3.,1)*.8
gy,gx=np.mgrid[0:1300,0:1100];im[...,2]=(ed(gx-550.,gy*1.)>0)*(np.hypot(gx-550.,gy)<1200)*.25
for i,j in b: im[int(cy[i,j])-2:int(cy[i,j])+2,int(cx[i,j])+548:int(cx[i,j])+552,0]=1
I=bpy.data.images.new('r40',1100,1300);I.pixels.foreach_set(im.ravel());I.filepath_raw=os.path.abspath(out);I.file_format='PNG';I.save()
