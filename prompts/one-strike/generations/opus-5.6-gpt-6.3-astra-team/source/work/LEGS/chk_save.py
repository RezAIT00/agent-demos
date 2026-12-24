import bpy,os,math
bpy.ops.wm.open_mainfile(filepath='render/scenes/S10.blend'); s=bpy.context.scene
print('CHK frames',s.frame_start,s.frame_end,s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage,'blur',s.render.use_motion_blur,round(s.render.motion_blur_shutter,3),'libs',[l.filepath for l in bpy.data.libraries])
print('CHK rain',{o.name:len(o.data.vertices) for o in s.objects if o.name in('RAIN_near','RAIN_mid','RAIN_far')})
print('CHK lights',{o.name:round(o.data.energy,2) for o in s.objects if o.type=='LIGHT' and any(k in o.name for k in('MASK','TEETH','SPLASH','GOLD'))})
print('CHK volume',[o.name for o in s.objects if o.type=='MESH' and not o.hide_render and any(sl.material and sl.material.node_tree and any('VOLUME' in n.type for n in sl.material.node_tree.nodes) for sl in o.material_slots)])
miss=[i.filepath for i in bpy.data.images if i.source=='FILE' and not i.packed_file and not os.path.exists(bpy.path.abspath(i.filepath))]
mc=[(o.name,m.filepath) for o in s.objects for m in o.modifiers if m.type=='MESH_CACHE' and not os.path.exists(bpy.path.abspath(m.filepath))]; print('CHK missing images',miss[:5],'missing caches',mc[:5])
import numpy as np
for f in (62,72,96):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); c=s.camera.evaluated_get(dg); I=c.matrix_world.inverted(); L=c.data.lens/36; n=0
    for i in dg.object_instances:
        if i.is_instance and i.parent and i.parent.name in('RAIN_near','RAIN_mid','RAIN_far'):
            q=I@i.matrix_world.translation; d=-q.z; n+= .02<d<1.3 and abs(q.x/d*L)<.6 and abs(q.y/d*L)<.45
    def P(o): e=o.evaluated_get(dg); m=e.to_mesh(); a=np.empty(len(m.vertices)*3,'f'); m.vertices.foreach_get('co',a); M=np.array(e.matrix_world); e.to_mesh_clear(); return a.reshape(-1,3)@M[:3,:3].T+M[:3,3]
    w=P(bpy.data.objects['WET_run_S10_0_0']); h=P(bpy.data.objects['MASK_B_half']); print('CHK f',f,'near rain drops',n,'water threads box',w.min(0).round(3),w.max(0).round(3),'mask box',h.min(0).round(3),h.max(0).round(3),'focus',round(c.data.dof.focus_distance,3))

dr=[o for o in s.objects if 'tailA_drip' in o.name]
for f in (1,9,11,12,13,40): s.frame_set(f); print('CHK drip',f,[(o.name,'hidden' if o.hide_render else 'shown') for o in dr])
