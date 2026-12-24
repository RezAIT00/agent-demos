import sys; sys.path[:0]=['core','work/HAIR']
from common import *; import hairlib as H, face
who=args()[0]; reset(); s=setup_render(None,800,800,40); s.cycles.max_bounces=12; s.cycles.glossy_bounces=8
append_collection('publish/MASK.blend',f'MASK_{who}'); r=face.build(who); H.curves('f',r[0],r[1],H.hair_mat('HAIR_horse_wet',wet=(.20,.165,.11),dry=(.34,.30,.23)),r[2],r[3])
night_studio((0,-.12,1.58),.35)
camera((-.28,-.62,1.60),(0,-.13,1.56),85); s.camera.data.lens=75; render(f'stills/HAIR/face_{who}_q.png')
camera((.05,-.7,1.57),(0,-.13,1.55),120); render(f'stills/HAIR/face_{who}_f.png')
