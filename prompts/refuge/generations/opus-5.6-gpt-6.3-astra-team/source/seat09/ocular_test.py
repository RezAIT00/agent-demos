import os, sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.realpath(__file__)))
from avian import *

s=rc.reset('Ocular test')
for l in ['A']:rc.append_collection(os.path.join(OUT,'.bird.new.blend' if 'stage' in sys.argv else 'bird.blend'),'BIRD_'+l)
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
F=V((.29,-.957,.018)).normalized();H=V((.957,.29,0)).normalized()
c=V((30.2,-17.82,74.75))*.001+F*.00062
for dx in (0,1,2,2.62,2.95,3.15,3.55,3.8,4.,4.3):
    pos=c+H*.001*dx+F*.009
    layers=[]
    for j in range(7):
        ok,p,no,fi,ob,mat=s.ray_cast(dg,pos,-F,distance=.01)
        if not ok:break
        layers.append((ob.name,round(1000*F.dot(p-c),3)))
        pos=p-.00001*F
    print(dx,layers)
for o in bpy.data.objects:
    if 'iris' in o.name:
        print('ring colours',[(k,[round(x,3) for x in o.data.color_attributes['pigment'].data[80*k].color]) for k in range(8)])
