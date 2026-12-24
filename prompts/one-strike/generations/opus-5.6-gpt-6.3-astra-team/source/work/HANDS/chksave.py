import bpy,os,numpy as np
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('render/scenes/S04.blend')); s=bpy.context.scene
print('CHK frames',s.frame_start,s.frame_end,'cam',s.camera.name,'exposure',round(s.cycles.film_exposure,3),'blur',s.render.use_motion_blur,s.render.motion_blur_shutter,'transmission',s.cycles.transmission_bounces)
print('CHK libs',[l.filepath for l in bpy.data.libraries])
print('CHK missing images',[i.name for i in bpy.data.images if i.source=='FILE' and not i.packed_file and not os.path.exists(bpy.path.abspath(i.filepath))])
for o in bpy.data.objects:
    for m in o.modifiers:
        if m.type=='MESH_CACHE': p=bpy.path.abspath(m.filepath); print('CHK cache',o.name,os.path.exists(p),os.path.relpath(p))
print('CHK gone (want none):',[o.name for o in bpy.data.objects if any(w in o.name for w in ('crown','film','hero','S04_big'))])
for f in (1,9,11,12,14,24,40,56):
    s.frame_set(f); g=bpy.data.objects['HANDS_A_SAYA_L_glove'].data.shape_keys.key_blocks; w=[o for o in bpy.data.objects if o.name.startswith('WET_beads_S04_2')][0].data.shape_keys.key_blocks
    print('CHK f',f,'sword mm',round(-bpy.data.objects['S04_SWORD'].rotation_euler.x*3940,1),{k.name:round(k.value,2) for k in g[1:]},'beads same',all(abs(g[k.name].value-k.value)<1e-5 for k in w[1:]))

h=bpy.data.objects['KATANA_A_HABAKI']; m=h.material_slots[0].material; b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; print('CHK collar',m.name,'metallic',b.inputs['Metallic'].default_value,b.inputs['Metallic'].is_linked,'coat',b.inputs['Coat Weight'].default_value)
print('CHK collar lamps',{o.name:round(o.data.energy,2) for o in bpy.data.objects if o.type=='LIGHT' and o.name.startswith('S04H')},'blade/glove lamps',{o.name:round(o.data.energy,2) for o in bpy.data.objects if o.type=='LIGHT' and (o.name.startswith('S04G') or o.name in('S04_STRIP','LOOK_KEY','LOOK_SILK'))})
