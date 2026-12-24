"""hit.py -- KEY.. : which published pieces cut into each other in the finished SAM files (triangles overlapping, BVH)"""
import sys,time; sys.path.insert(0,'core')
from common import *
import samurai, numpy as np, re
from mathutils.bvhtree import BVHTree
def bvh(o,dg):
    e=o.evaluated_get(dg); m=e.data; n=len(m.vertices); M=np.array(o.matrix_world); a=np.empty(n*3,np.float32); m.vertices.foreach_get('co',a); a=a.reshape(-1,3)@M[:3,:3].T+M[:3,3]
    m.calc_loop_triangles(); t=np.empty(len(m.loop_triangles)*3,np.int32); m.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3)
    return BVHTree.FromPolygons(a.tolist(),t.tolist()) if len(t) else None, len(t), a
A=('BLADE','TSUBA','SAYA_._BODY','horn_','lame5','bowl','crest$','sode\\.','kusazuri','fist|HANDS','fukigaeshi','splints')
B=('CUI_._do$','kusazuri','haidate','sode\\.','lame5','horn','bowl','visor$','MASK_._shell|MASK_[AB]$','splints','upperplates','suneate','straps','SAYA_._BODY','crest$')
def grp(o):
    return re.sub(r'\.\d+$','',o.name)
pair=args()[0]=='PAIR'; keys=args()[1:] if pair else args()
for key in ([keys] if pair else [[k] for k in keys]):
    reset(); obs=[]
    for k in key: obs+=list(samurai.load(*k.split('_')).all_objects)
    if pair:
        dg=bpy.context.evaluated_depsgraph_get(); q=[bvh(o,dg)[0] for o in obs if 'BLADE' in o.name]; ov=q[0].overlap(q[1]); print('HIT blades overlapping tris',len(ov)); continue
    ms=[o for o in obs if o.type=='MESH' and not o.hide_render and o.get('part') not in ('CLOTH',None)]; tr={}; dg=bpy.context.evaluated_depsgraph_get()
    sel=[o for o in ms if any(re.search(p,grp(o)) for p in A+B)]
    for o in sel:
        if len(o.data.polygons)<400000: tr[o]=bvh(o,dg)
    out=[]
    for i,a in enumerate(sel):
        for b in sel[i+1:]:
            na,nb=grp(a),grp(b)
            if a not in tr or b not in tr or not tr[a][0] or not tr[b][0] or a.get('part')==b.get('part') and not('kusa' in na and 'kusa' in nb): continue
            if not((any(re.search(p,na) for p in A) and any(re.search(p,nb) for p in B)) or (any(re.search(p,nb) for p in A) and any(re.search(p,na) for p in B))): continue
            n=len(tr[a][0].overlap(tr[b][0]))
            if n>20: out.append((n,na,nb))
    print('HIT',key[0],len(sel),'pieces:'); [print('HIT   ',*x) for x in sorted(out,reverse=True)[:16]]
