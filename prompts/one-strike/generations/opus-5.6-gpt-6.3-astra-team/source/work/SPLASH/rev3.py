import bpy,sys,os
R=os.path.abspath(os.path.join(os.path.dirname(bpy.data.filepath),'..','..'));sys.path.insert(0,R+'/work/SPLASH');import keyfade
s=bpy.context.scene;fr=s.frame_current;E0={}
for nm in("LOOK_KEY","LOOK_KEY_WATER"):                      # take the old Light Path dimming out again
    l=bpy.data.objects[nm];nt=l.data.node_tree;nt.animation_data_clear();E0[nm]=l.data.energy
    e=next(n for n in nt.nodes if n.type=='EMISSION');b=e.inputs["Strength"].links[0].from_node;a=b.inputs[0].links[0].from_node;assert a.operation=='MULTIPLY_ADD' and a.inputs[0].links[0].from_node.type=='LIGHT_PATH'
    src=b.inputs[1].links[0].from_socket;lp=a.inputs[0].links[0].from_node;nt.links.new(src,e.inputs["Strength"]);[nt.nodes.remove(n) for n in(a,b,lp)];assert not any(n.type=='LIGHT_PATH' for n in nt.nodes)
keyfade.split()
V=[p for p in dir(bpy.types.Object) if p.startswith('visible_') and p not in('visible_get','visible_in_viewport_get')]
for nm in E0:
    l,t=bpy.data.objects[nm],bpy.data.objects[nm+'_NT'];print('R3',nm,'link same',l.light_linking.receiver_collection==t.light_linking.receiver_collection,'matrix same',(l.matrix_world-t.matrix_world).median_scale<1e-6 if hasattr(l.matrix_world,'median_scale') else None,{p:(getattr(l,p),getattr(t,p)) for p in V if getattr(l,p)!=getattr(t,p)})
for f in(1,32,33,35,36,37,38,39,40,41,49,54):
    s.frame_set(f);dg=bpy.context.evaluated_depsgraph_get();o=[]
    for nm in E0:
        x=bpy.data.objects[nm].evaluated_get(dg).data.energy;y=bpy.data.objects[nm+'_NT'].evaluated_get(dg).data.energy;assert abs(x+y-E0[nm])<E0[nm]*1e-4,(f,x,y);o.append(round(x/E0[nm],3))
    print('R3',f,'share seen through water',o)
s.frame_set(fr);bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True);print('R3 SAVED')
