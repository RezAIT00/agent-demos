"""proxy bench: lacquered lames with lacing, a blade, an iron wrinkled plate, a gold tusk"""
import sys; sys.path.insert(0,'core')
from common import *
import importlib.util as _u, time; _s=_u.spec_from_file_location('wet','work/WET/wet_p2.py'); wet=_u.module_from_spec(_s); sys.modules['wet']=wet; _s.loader.exec_module(wet)
a=args(); views=a[0].split(',') if a else ['lacq']; tag=a[1] if len(a)>1 else 'v1'; frames=[int(x) for x in a[2].split(',')] if len(a)>2 else [30]
import numpy as np
def mat(n,c,r,m=0,bump=0,coat=0):
    x=bpy.data.materials.new(n); x.use_nodes=True; t=x.node_tree; b=next(q for q in t.nodes if q.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m; b.inputs['Coat Weight'].default_value=coat
    if bump:
        no=t.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=300; bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=bump; t.links.new(no.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],b.inputs['Normal'])
    return x
def grid(name,f,nu,nv,m):
    u,v=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing='ij'); V=np.stack(f(u,v),-1).reshape(-1,3); F=[(i*nv+j,(i+1)*nv+j,(i+1)*nv+j+1,i*nv+j+1) for i in range(nu-1) for j in range(nv-1)]
    me=bpy.data.meshes.new(name); me.from_pydata(V.tolist(),[],F); me.materials.append(m); me.polygons.foreach_set('use_smooth',[True]*len(F)); me.update(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o
for vw in views:
    s=reset(); O=[]
    if vw in('lacq','red'):
        L=mat('lacquer_blk',(.006,.006,.007) if vw=='lacq' else (.12,.008,.005),.22,0,.00006); K=mat('lacing',(.012,.015,.05),.7,0,.0003)
        for i in range(5):
            z=1+.045*(2-i)
            O.append(grid(f'lame{i}',lambda u,v,z=z,i=i:((u-.5)*.30,-.02*np.cos((u-.5)*3)-.006*np.cos(v*3)-.004*i*0+.004*np.sin(v*np.pi)*-1+(1-v)*0,z+(v-.5)*.056+.0012*np.sin(u*70)),160,24,L))
            sm=O[-1].modifiers.new('s','SOLIDIFY'); sm.thickness=.0025; bv=O[-1].modifiers.new('b','BEVEL'); bv.width=.0009; bv.segments=2
            O[-1].location.y=-.0035*i
            for j in range(9):
                x=(j-4)*.034; O.append(grid('lace',lambda u,v,x=x,z=z,i=i:(x+(u-.5)*.007,-.034-.0035*i-.0022*np.sin(u*np.pi)-.001*np.sin(v*60)+.02*(1-np.cos((x)*3)),z-.012+(v-.5)*.034),8,30,K))
        night_studio((0,0,1),.25); cam=camera((.10,-.42,1.06),(.0,-.03,1.0),85,8,None); slow=8
    if vw=='blade':
        S_=mat('steel_blade',(.62,.64,.67),.13,1)
        O.append(grid('blade',lambda u,v:((u-.5)*.7,-.016+.032*v,1.5+.0035*np.minimum(1,(v)*3)*(1-np.maximum(0,(v-.7)*.8))+.0*u),200,30,S_)); sm=O[-1].modifiers.new('s','SOLIDIFY'); sm.thickness=.004; O[-1].rotation_euler=(0,0,0)
        me=O[-1].data
        for v_ in me.vertices: y,z=v_.co.y,v_.co.z-1.5; v_.co.y,v_.co.z=-z-0,1.5+y
        night_studio((0,0,1.5),.2); cam=camera((.05,-.26,1.56),(.0,0,1.5),100,5.6); slow=20
    if vw=='iron':
        I=mat('iron_mask',(.03,.028,.027),.42,1,.0002)
        O.append(grid('mask',lambda u,v:((u-.5)*.16,-.05*np.sqrt(np.maximum(0,1-((u-.5)*1.7)**2))-.007*np.sin(v*28+5*np.cos((u-.5)*5))*np.exp(-((v-.55)*2.6)**2)-.03*np.exp(-((u-.5)*9)**2-((v-.4)*4)**2),1.55+(v-.5)*.2),300,300,I))
        G_=mat('gold_tusk',(.75,.5,.18),.25,1)
        O.append(grid('tusk',lambda u,v:(.035+.006*np.cos(u*6.2832)*(1-v**2)+.006*v*v,-.055-.02*v+.006*np.sin(u*6.2832)*(1-v**2),1.50-.035*v),40,40,G_))
        night_studio((0,0,1.55),.3); cam=camera((.13,-.62,1.57),(0,-.06,1.55),85,9); slow=8
    s.frame_end=72; t=time.time(); setup_render(s,960,540,48); s.render.use_motion_blur=True
    wet.apply(O,camera=cam,slow=slow,frames=72,tag='px_'+vw); print('APPLY',time.time()-t)
    for f in (frames if tag!='dry' else []):
        s.frame_set(f); t=time.time(); render(f'stills/WET/{tag}_{vw}_{f:03d}.png'); print('RENDER',time.time()-t)
