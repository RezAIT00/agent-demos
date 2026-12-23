"""Keeps the rock of the finds loaded at every distance. split(cc,mats) cuts every <cc>_find_* mesh in two: faces with the named
materials (walls, floors, water, lamps) go to <cc>_shell_* in MAIN, everything else stays in CUT. The rock in the shells gets a soft bounce
light that fades with the distance from the cut face, so an opening reads as a cave and not as a black hole when CUT is not loaded."""
import bpy,bmesh,math,numpy as np
import a4night as NIT
def _group(cc,k):
    n='a4_bounce_'+cc
    if n in bpy.data.node_groups: return bpy.data.node_groups[n]
    t=bpy.data.node_groups.new(n,'ShaderNodeTree');t.interface.new_socket('Color',in_out='INPUT',socket_type='NodeSocketColor');t.interface.new_socket('Shader',in_out='OUTPUT',socket_type='NodeSocketShader')
    N=t.nodes;L=t.links;i=N.new('NodeGroupInput');o=N.new('NodeGroupOutput');co=N.new('ShaderNodeTexCoord');s=N.new('ShaderNodeSeparateXYZ');L.new(co.outputs['Object'],s.inputs[0])
    def m(op,a,b=None,c=None):
        q=N.new('ShaderNodeMath');q.operation=op
        for j,v in enumerate((a,b,c)):
            if v is None: continue
            if isinstance(v,(int,float)): q.inputs[j].default_value=v
            else: L.new(v,q.inputs[j])
        return q.outputs[0]
    x,y=s.outputs[0],s.outputs[1];d1=m('SUBTRACT',m('MULTIPLY',y,.38268),m('MULTIPLY',m('ABSOLUTE',x),.92388));d2=m('SUBTRACT',1200.,m('SQRT',m('ADD',m('MULTIPLY',x,x),m('MULTIPLY',y,y))));d=m('MAXIMUM',m('MINIMUM',d1,d2),0.)
    f=m('MULTIPLY',m('MINIMUM',m('DIVIDE',d,2.2),1.),m('ADD',m('MULTIPLY',m('EXPONENT',m('MULTIPLY',d,-1/11.)),.75),.25))
    v=N.new('ShaderNodeValue');v.name='NIGHT';NIT._drive(v.outputs[0],'default_value',cc);st=m('MULTIPLY',m('MULTIPLY',f,k),m('SUBTRACT',1.,m('MULTIPLY',v.outputs[0],.94)))
    mx=N.new('ShaderNodeVectorMath');mx.operation='MULTIPLY';L.new(i.outputs[0],mx.inputs[0]);mx.inputs[1].default_value=(1.22,1.,.80);e=N.new('ShaderNodeEmission');L.new(mx.outputs[0],e.inputs['Color']);L.new(st,e.inputs['Strength']);L.new(e.outputs[0],o.inputs[0]);return t
def _lit(cc,m,k):
    n=m.name+'_shell'
    if n in bpy.data.materials: return bpy.data.materials[n]
    c=m.copy();c.name=n;t=c.node_tree;o=next(q for q in t.nodes if q.type=='OUTPUT_MATERIAL' and q.is_active_output);b=next((q for q in t.nodes if q.type=='BSDF_PRINCIPLED'),None)
    if b is None or not o.inputs['Surface'].links: return c
    g=t.nodes.new('ShaderNodeGroup');g.node_tree=_group(cc,k);i=b.inputs['Base Color']
    if i.links: t.links.new(i.links[0].from_socket,g.inputs[0])
    else: g.inputs[0].default_value=i.default_value
    a=t.nodes.new('ShaderNodeAddShader');s=o.inputs['Surface'].links[0].from_socket;t.links.new(s,a.inputs[0]);t.links.new(g.outputs[0],a.inputs[1]);t.links.new(a.outputs[0],o.inputs['Surface']);return c
def split(cc,mats,k=.42):
    M=bpy.data.collections[cc+'_MAIN'];C=bpy.data.collections[cc+'_CUT'];n=nt=0
    for o in [q for q in C.objects if q.type=='MESH' and q.name.startswith(cc+'_find_')]:
        me=o.data;idx={i for i,m in enumerate(me.materials) if m and m.name in mats}
        mi=np.zeros(len(me.polygons),'i');me.polygons.foreach_get('material_index',mi);w=np.isin(mi,list(idx))
        if not w.any(): continue
        a=me.copy()
        for q,cut in((a,~w),(me,w)):
            if not cut.any(): continue
            bm=bmesh.new();bm.from_mesh(q);bm.faces.ensure_lookup_table();bmesh.ops.delete(bm,geom=[bm.faces[i] for i in np.nonzero(cut)[0]],context='FACES');bm.to_mesh(q);bm.free()
        for i in idx: a.materials[i]=_lit(cc,a.materials[i],k)
        a.name=o.name.replace('_find_','_shell_');s=bpy.data.objects.new(a.name,a);s.matrix_world=o.matrix_world.copy();M.objects.link(s);n+=1;nt+=sum(len(p.vertices)-2 for p in a.polygons)
        if not len(me.polygons): bpy.data.objects.remove(o)
    print(f'[{cc}] shells in MAIN',n,'tris',nt);return n
