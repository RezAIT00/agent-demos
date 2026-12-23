"""green body, yellow canvas hood for the rickshaw prop. ws.py cpu -- blender -b countries/in/assets/props/tuktuk.blend --python countries/in/scripts/tuktuk_fix.py"""
import bpy,numpy as np,math,os
o=bpy.data.objects['tuktuk'];col=o.users_collection[0]
for m in o.data.materials:
    nt=m.node_tree;b=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0];l=b.inputs['Base Color'].links
    if l and l[0].from_node.type!='HUE_SAT':
        h=nt.nodes.new('ShaderNodeHueSaturation');h.inputs['Hue'].default_value=.86;h.inputs['Saturation'].default_value=.85;s=l[0].from_socket;nt.links.new(s,h.inputs['Color']);nt.links.new(h.outputs[0],b.inputs['Base Color'])
for q in [q for q in bpy.data.objects if q.name.startswith('in_tt_hood')]: bpy.data.objects.remove(q)
def mat(n,c,r):
    m=bpy.data.materials.get(n) or bpy.data.materials.new(n);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=r
    t=nt.nodes.new('ShaderNodeTexCoord');z=nt.nodes.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=4;z.inputs['Detail'].default_value=7;z.inputs['Roughness'].default_value=.68;x=nt.nodes.new('ShaderNodeValToRGB');x.color_ramp.elements[0].position=.36;x.color_ramp.elements[1].position=.62;x.color_ramp.elements[0].color=(*[v*.5 for v in c],1);x.color_ramp.elements[1].color=(*c,1)
    nt.links.new(t.outputs['Object'],z.inputs['Vector']);nt.links.new(z.outputs[0],x.inputs[0]);nt.links.new(x.outputs[0],b.inputs['Base Color']);bp=nt.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.25;bp.inputs['Distance'].default_value=.02;nt.links.new(z.outputs[0],bp.inputs['Height']);nt.links.new(bp.outputs[0],b.inputs['Normal']);return m
Y,K=mat('in_tt_canvas',(.70,.42,.02),.6),mat('in_tt_black',(.03,.03,.032),.55)
# outline of the hood along the vehicle (front is -Y): eyebrow, roof, rounded back, down to the engine cover
pr=np.array([(-.80,1.70),(-.72,1.80),(-.45,1.90),(0,1.945),(.5,1.94),(.95,1.90),(1.20,1.80),(1.33,1.62),(1.38,1.35),(1.385,1.02)]);t=np.r_[0,np.cumsum(np.hypot(*np.diff(pr,axis=0).T))];n=44;s=np.linspace(0,t[-1],n);ker=np.hanning(7);ker/=ker.sum();P=np.stack([np.convolve(np.pad(np.interp(s,t,pr[:,i]),3,mode='edge'),ker,'valid') for i in(0,1)],1);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);N=np.stack([-T[:,1],T[:,0]],1)
m=25;u=np.linspace(-1,1,m);w=.70;V=[]
rib=.012*np.cos(s/t[-1]*2*np.pi*5)
for i in range(n):
    side=np.clip((np.abs(u)-.72)/.28,0,1);dn=.30*side**1.6*(1 if P[i,0]<1.0 else max(0,1-(P[i,0]-1.0)/.2)) ;cr=-.05*u**2+rib[i]*(1-side)
    V.append(np.stack([w*np.sin(np.clip(u,-1,1)*math.pi/2*.92)/math.sin(math.pi/2*.92),P[i,0]+N[i,0]*(cr-dn*(N[i,1]<.2)*0),P[i,1]+N[i,1]*cr-dn],-1))
V=np.array(V).reshape(-1,3);ix=np.arange(n*m).reshape(n,m);F=np.stack([ix[:-1,:-1],ix[:-1,1:],ix[1:,1:],ix[1:,:-1]],-1).reshape(-1,4);me=bpy.data.meshes.new('in_tt_hood');me.from_pydata(V.tolist(),[],F.tolist());me.materials.append(Y);me.materials.append(K)
c=V[F].mean(1);
for p,q in zip(me.polygons,c): p.use_smooth=True;p.material_index=1 if (q[1]>1.25 and abs(q[0])<.38 and 1.25<q[2]<1.6) or q[1]<-.74 else 0
h=bpy.data.objects.new('in_tt_hood',me);col.objects.link(h);sm=h.modifiers.new('s','SOLIDIFY');sm.thickness=.018
dg=bpy.context.evaluated_depsgraph_get();h.data=bpy.data.meshes.new_from_object(h.evaluated_get(dg));h.modifiers.clear();h.data.name='in_tt_hood'
print('TT cols',[c.name for c in bpy.data.collections],len(h.data.polygons));bpy.ops.wm.save_mainfile(compress=True)
