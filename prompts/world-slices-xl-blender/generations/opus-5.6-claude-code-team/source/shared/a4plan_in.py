import sys,time,types
for m_ in ("bpy","mathutils","bmesh"): sys.modules[m_]=types.ModuleType(m_)
for n_ in("Vector","Matrix","noise"): setattr(sys.modules["mathutils"],n_,None)
sys.path[:0]=['countries/in/scripts','lib'];import numpy as np,layout as Y,wedge as wd,in_plan as PL
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
t=time.time();x=np.arange(-500,501,1.5);y=np.arange(40,1202,1.5);X,Q=np.meshgrid(x,y);Z=Y.height(X,Q,wd.fbm);print('height %.0fs'%(time.time()-t),Z.min(),Z.max());ed=Y.edge(X,Q);bad=(ed<3)&(ed>.5)&(np.hypot(X,Q)<1200)&((Z>10)|(Z<-7));print('edge breaks',bad.sum())
Z[(ed<=0)|(np.hypot(X,Q)>1200)]=np.nan;gy,gx=np.gradient(Z,1.5);sh=np.clip(.75-(gx*.8+gy*.5),0,1);fig=plt.figure(figsize=(17,19));plt.imshow(sh,cmap='gray',origin='lower',extent=(-500,500,40,1202));plt.imshow(Z,cmap='terrain',alpha=.5,origin='lower',extent=(-500,500,40,1202),vmin=-8,vmax=14)
for k,(L,w) in PL.ROADS.items(): L=PL.sline(L);plt.plot(*L.T[:2],'k-',lw=2);plt.text(*L[len(L)//2],k)
plt.plot(*np.array(PL.RAIL).T,'r-');plt.plot(*np.array(PL.CANAL).T,'b-')
for n in('VA','VB','VC','VD','VE'): a=getattr(PL,n);plt.gca().add_patch(plt.Circle(a[:2],a[2],fill=False,color='m'));plt.text(a[0],a[1],n)
for g in PL.GROVES: plt.gca().add_patch(plt.Circle(g[:2],g[2],fill=False,color='g'))
for n in('CRICKET','FAIR','KILN1','KILN2','BANYAN','DYERS','STN','FORT','CHHAT'): plt.text(*getattr(PL,n)[:2],n,color='b',weight='bold')
c=np.array([Y.xy(*q) for q in((-46,-168),(300,-168),(300,168),(-46,168),(-46,-168))]);plt.plot(*c.T,'y-',lw=2)
import json;cam=np.array([k['pos'] for k in json.load(open('countries/in/cache/cam.json'))]);plt.plot(cam[:,0],cam[:,1],'c-');plt.xlim(-500,500);plt.ylim(40,1202);plt.gca().set_aspect('equal');plt.tight_layout();plt.savefig('countries/in/cache/plan.png',dpi=62)
