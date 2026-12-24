"""S03 blade beads by wet version, whole shot built, blade only counted"""
import sys; sys.path[:0]=['core','work/WET']
import shot, importlib, numpy as np; from common import *
wet=importlib.import_module('wet_'+args()[0]); sys.modules['wet']=wet; lp=shot.load_py; shot.load_py=lambda p,n: wet if n=='wet' else lp(p,n)
S=shot.build('S03',{}); shot.settings(S,24,.4); S.finish(); s=S.scene; s.frame_set(1); dg=bpy.context.evaluated_depsgraph_get(); from mathutils import Vector
B=[o for o in s.objects if o.type=='MESH' and 'KATANA' in o.name.upper() and 'BLADE' in o.name.upper()]; print('S3 blades',[(o.name,[m.name for m in o.data.materials if m]) for o in B])
for b in B:
    e=b.evaluated_get(dg); inv=e.matrix_world.inverted(); n=0; sz=[]
    for o in s.objects:
        if o.type!='MESH' or not o.name.startswith('WET_beads'): continue
        me=o.evaluated_get(dg).data; v=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); M=np.array(inv@o.evaluated_get(dg).matrix_world); v=v@M[:3,:3].T+M[:3,3]
        ed=np.empty(len(me.edges)*2,'i4'); me.edges.foreach_get('vertices',ed); ed=ed.reshape(-1,2); l=np.arange(len(v))
        while True:
            m=l.copy(); np.minimum.at(m,ed[:,0],l[ed[:,1]]); np.minimum.at(m,ed[:,1],l[ed[:,0]]); m=m[m]
            if (m==l).all(): break
            l=m
        bb=np.array([c[:] for c in e.bound_box]); u,l=np.unique(l,return_inverse=True); c=np.stack([np.bincount(l,v[:,i])/np.bincount(l) for i in range(3)],1); r=np.zeros(len(u)); np.maximum.at(r,l,np.linalg.norm(v-c[l],axis=1))
        for j in np.nonzero(((c>bb.min(0)-.004)&(c<bb.max(0)+.004)).all(1))[0]:
            ok,p,_,_=e.closest_point_on_mesh(Vector(c[j]))
            if ok and (p-Vector(c[j])).length<.003: n+=1; sz.append(r[j]*2000)
    print('S3',args()[0],b.name,'beads',n,'diameter mm 10/50/90 %',np.percentile(sz,[10,50,90]).round(2).tolist() if sz else '-')
