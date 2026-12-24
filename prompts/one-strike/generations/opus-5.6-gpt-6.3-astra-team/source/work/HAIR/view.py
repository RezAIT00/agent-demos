"""gpu: view.py POSE tag view[,view..] [t]"""
import sys,time; sys.path[:0]=['core','work/HAIR']
from common import *; import numpy as np, hairlib as H
pose,tag,views=args()[:3]; t=float(args()[3]) if len(args())>3 else 0
reset(); s=setup_render(None,880,660,28); s.cycles.max_bounces=12; s.cycles.glossy_bounces=8; s.cycles.transmission_bounces=8
o,w,F=H.mane(pose); M=Matrix(F.tolist())
for q in (o,w): q.matrix_world=M; H.set_time(q,t)
d=np.load(P('work/HAIR',f'col_{pose}.npz'),allow_pickle=True)
me=bpy.data.meshes.new('col'); me.from_pydata(d['V'].tolist(),[],(d['T'][~d['kf']] if 'kf' in d else d['T']).tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); c=bpy.data.objects.new('col',me); s.collection.objects.link(c)
m=bpy.data.materials.new('c'); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(.05,.012,.01,1); b.inputs['Roughness'].default_value=.25; me.materials.append(m)
for bl in ('KABUTO','MASK'):
    if 'kf' in d:
        cc=append_collection(f'publish/{bl}.blend',f'{bl}_B')
        for ob in cc.all_objects: ob.matrix_world=M@ob.matrix_world
r=__import__('face').build('B')
if r:
    q=H.curves('brow',r[0],r[1],H.hair_mat('HAIR_yak_wet'),r[2],r[3]); q.matrix_world=M
hc=M@Vector((0,-.02,1.62)); R3=M.to_3x3(); night_studio(hc,.9)
V={'g':((-1.7,.1,.1),32,(-.05,.2,0)),'k':((-.35,-.75,-.12),85,(-.1,0,-.14)),'h':((.55,-1.05,.0),70,(.03,0,-.03)),'q':((.75,-1.35,.12),50,(0,0,-.06)),'f':((0,-1.5,.05),50,(0,0,-.08)),'b':((.5,1.5,.35),50,(0,0,-.12)),'s':((1.55,0,.05),50,(0,0,-.1)),'m':((.42,-.62,.02),85,(.11,0,-.12)),'w':((-1.0,-1.9,.3),50,(0,0,-.1)),'o':((-1.5,-.3,.2),50,(0,0,-.08))}
for v in views.split(','):
    l,f,tg=V[v]; camera(hc+R3@Vector(l),hc+R3@Vector(tg),f); s.camera.data.clip_start=.01; t0=time.time(); render(f'stills/HAIR/{tag}_{v}.png'); print('TIME',v,round(time.time()-t0,1))
