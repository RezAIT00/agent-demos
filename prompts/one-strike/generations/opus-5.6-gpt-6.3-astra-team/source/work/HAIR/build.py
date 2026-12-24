"""cpu: publish HAIR.blend from the mane_*.npz + face tufts"""
import sys; sys.path[:0]=['core','work/HAIR']
from common import *; import hairlib as H, face
reset(); mt=H.hair_mat('HAIR_yak_wet'); mh=H.hair_mat('HAIR_horse_wet',wet=(.20,.165,.11),dry=(.34,.30,.23))
for who in 'AB':
    r=face.build(who)
    if r is None: continue
    for pose in ('STANCE','CLASH','AFTER') if who=='B' else ('',):
        c=coll('HAIR_A' if who=='A' else f'HAIR_B_{pose}'); o=H.curves(f'HAIR_{who}_{pose+"_" if pose else ""}face',r[0],r[1],mh,r[2],r[3],c); o['bone']='head'
for pose in ('STANCE','CLASH','AFTER'):
    if os.path.exists(P('work/HAIR',f'mane_{pose}.npz')): H.mane(pose,coll(f'HAIR_B_{pose}'))
for c in bpy.data.collections: c.use_fake_user=True; print(c.name,[o.name for o in c.objects])
bpy.context.scene.cycles_curves.shape='RIBBONS'; bpy.context.scene.cycles_curves.subdivisions=2
publish('HAIR'); print('MB',os.path.getsize(P('publish/HAIR.blend'))/1e6)
