"""pj.py : compare the new CLASH solve with the published one (head, sword, feet) and write core/pose_*_CLASH.json so CLOTH can simulate before the next SAM build"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai as S
for k in ('A_CLASH','B_CLASH'):
    old=json.load(open(P('core','pose_'+k+'.json'))); reset(); c=append_collection('publish/BODY.blend','BODY'); rig=S.fix_rig(c,'R'); D=S.solve(S.POSES[k]); W=S.place_matrix(S.POSES[k]); new={b.name:[list(r) for r in W@D[b.name]@b.matrix_local] for b in rig.data.bones if b.name in D}
    for b in ('head','sword','foot.R','foot.L','saya','pelvis','chest'): A,B=Matrix(old[b]),Matrix(new[b]); print('PJ',k,b,'moved mm',round((A.translation-B.translation).length*1000,2),'turned deg',round(math.degrees((A.to_quaternion().rotation_difference(B.to_quaternion())).angle),2))
    json.dump(new,open(P('core','pose_'+k+'.json'),'w'))
