"""Plain stand-in for land/land.py: the height map as a mesh, grey rock, green, sand."""
import numpy as np, bpy, common as C, seafield as F
S={}
def build(scene,q):
    n=1024; c=2*F.EXT/n; x=-F.EXT+(np.arange(n)+.5)*c; X,Y=np.meshgrid(x,x)
    me=bpy.data.meshes.new('standland'); i=np.arange((n-1)*n).reshape(n-1,n)[:,:-1].ravel()
    f=np.stack([i,i+1,i+n+1,i+n],1); me.vertices.add(n*n); me.loops.add(f.size); me.polygons.add(len(f))
    me.loops.foreach_set('vertex_index',f.ravel()); me.polygons.foreach_set('loop_start',np.arange(0,f.size,4)); me.update()
    S['co']=np.stack([X,Y,X*0],-1).astype(np.float32); S['me']=me; me.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
    o=bpy.data.objects.new('standland',me); C.collection(scene,'Stand').objects.link(o)
    m=bpy.data.materials.new('standland'); me.materials.append(m); nt=m.node_tree; nt.nodes.clear(); g=C.G(nt)
    geo=g.node('ShaderNodeNewGeometry'); z=g.xyz(geo.outputs['Position'])[2]; nz=g.xyz(geo.outputs['Normal'])[2]
    n1=g.noise(geo.outputs['Position'],1/25,5,.6)
    green=g.mix(n1,(.012,.03,.008),(.05,.085,.022)); rock=g.mix(n1,(.03,.026,.022),(.1,.085,.07))
    col=g.mix(g.mul(g.step(.62,.75,g.add(nz,g.mul(n1,.1))),g.value('green',1)),rock,green)
    col=g.mix(g.step(2.4,1.5,g.add(z,g.mul(n1,1))),col,(.68,.62,.5))
    p=g.node('ShaderNodeBsdfPrincipled'); g.put(p.inputs[0],col); g.put(p.inputs['Roughness'],.9)
    o2=g.node('ShaderNodeOutputMaterial'); nt.links.new(p.outputs[0],o2.inputs[0])
def update(scene,t,q):
    api=None if C.OPT.get('standin') else __import__('sys').modules['part_sea'].land_api()
    z=api.grid('height',t) if api else F.standin(t); z=.25*(z[::2,::2]+z[1::2,::2]+z[::2,1::2]+z[1::2,1::2]); S['co'][...,2]=z
    S['me'].vertices.foreach_set('co',S['co'].ravel()); S['me'].update()
    bpy.data.materials['standland'].node_tree.nodes['green'].outputs[0].default_value=float(T_(t))
def T_(t): return C.T.smoothstep(7,11,t)
