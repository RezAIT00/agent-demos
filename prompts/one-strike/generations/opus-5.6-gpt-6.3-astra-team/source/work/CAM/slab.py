import sys; sys.path.insert(0,'core')
import shot, bpy
S=shot.build('S01',{'mode':'plate'}); s=S.scene; shot.settings(S,6,.25,False,False,False)
if hasattr(S,'finish'): S.finish()
s.frame_set(104)
ren=[o for o in s.objects if not o.hide_render and o.type in('MESH','CURVES','CURVE','VOLUME')]
for o in ren:
    why=[]
    if o.hide_viewport or not o.visible_get(): why.append('hidden-in-viewport')
    for m in o.modifiers:
        if m.show_render!=m.show_viewport or (m.type=='SUBSURF' and m.levels!=m.render_levels): why.append(m.type)
    for sl in o.material_slots:
        if sl.material and sl.material.displacement_method!='BUMP' and any(n.type=='OUTPUT_MATERIAL' and n.inputs['Displacement'].is_linked for n in (sl.material.node_tree.nodes if sl.material.node_tree else [])): why.append('disp:'+sl.material.name)
    if why and not o.name.startswith(('KABUTO','MASK','CUIR','SLEE','LEGS','HAND','KATANA','BODY','HAIR','CLOTH')): print('CAND',o.name,why[:4],[round(v,1) for v in o.dimensions],[round(v,1) for v in o.matrix_world.translation])
shot.gpu_slot()
def go(tag,pre):
    h=[o for o in ren if o.name.startswith(pre)] if pre else []
    for o in h: o.hide_render=True
    s.render.image_settings.file_format='PNG'; s.render.filepath=bpy.path.abspath('//')+'' if 0 else shot.P('tmp','cam','slab_'+tag+'.png'); bpy.ops.render.render(write_still=True); print('DONE',tag,len(h),flush=True)
    for o in h: o.hide_render=False
go('all',None); go('nogate','COURT_gate'); go('nohaze','LOOK_Haze'); go('noback',('BACKDROP','BD_')); go('nofloor',('COURT_floor','COURT_ground','COURT_water','COURT_paving','WET','COURT_court')); go('norain',('RAIN',))
