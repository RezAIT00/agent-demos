import sys; sys.path[:0]=['core']
from common import *
import numpy as np
a=args(); w,p=a[0],a[1]; views=a[2].split(','); reset(); c=append_collection(f'publish/SAM_{w}_{p}.blend',f'SAM_{w}_{p}'); bpy.context.view_layer.update()
J=json.load(open(P('core',f'pose_{w}_{p}.json'))); M=lambda b:np.array(J[b])
hd=lambda b:M(b)[:3,3]
print('sleeve objects',[o.name for o in c.all_objects if 'SLEEVES' in o.name][:30])
setup_render(w=960,h=720,spp=40)
f=1 if w=='A' else -1                                  # facing +X / -X
for v in views:
    side=v[-1]; T=v[:-1]; s=(-1 if side=='R' else 1)*f   # left arm is at +Y for A
    sh,el,wr=hd('upperarm.'+side),hd('forearm.'+side),hd('hand.'+side)
    tg={'arm':(sh+el+wr)/3,'cam':(sh+el+wr)/3,'top':(sh*2+el)/3,'el':el,'wr':wr}[T]; d={'arm':np.array([.35*f,.95*s,.25]),'cam':np.array([.35*f,-1,.12]),'top':np.array([.5*f,.6*s,.7]),'el':np.array([.1*f,1*s,-.1]),'wr':np.array([.6*f,.8*s,.3])}[T]; d=d/np.linalg.norm(d); r=.40 if T in('arm','cam','top') else .2
    for o in list(bpy.context.scene.collection.objects):
        if o.type in('LIGHT','CAMERA'): bpy.data.objects.remove(o)
    night_studio(tuple(tg),r*1.3,'--neutral' in a); camera(tuple(tg+d*r*3.6),tuple(tg),55); render(f'stills/SLEEVES/SAM_{w}_{p}_{v}.png')
