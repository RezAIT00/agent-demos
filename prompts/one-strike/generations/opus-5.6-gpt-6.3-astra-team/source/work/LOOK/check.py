import sys; sys.path.insert(0,'core')
from common import *; import look
for shot in ('S03','S09'):
    reset(); s=bpy.context.scene; s.render.engine='CYCLES'; s.frame_start=1; s.frame_end=156 if shot=='S09' else 66
    cam=camera((0,-4,1.3),(0,0,1.2),35,4,4)
    if shot=='S09':
        for f in range(1,157):
            a=math.radians(-165+136*(f-1)/155); cam.location=(4*math.cos(a),4*math.sin(a),1.3); cam.rotation_euler=(-cam.location+Vector((0,0,1.3))).to_track_quat('-Z','Y').to_euler(); cam.rotation_euler=(-Vector((cam.location.x,cam.location.y,0))).to_track_quat('-Z','Y').to_euler(); cam.keyframe_insert('location',frame=f); cam.keyframe_insert('rotation_euler',frame=f)
    look.apply(s,shot); L={o.name:o for o in s.objects if o.type=='LIGHT'}
    for f in (1,78,156) if shot=='S09' else (1,17,30):
        s.frame_set(f); s.view_layers[0].update(); v=cam.matrix_world.to_3x3()@Vector((0,0,-1)); print('CHK',shot,f,'view',round(math.degrees(math.atan2(v.x,v.y))),{k:(round(L[k].data.energy),[round(x,1) for x in L[k].matrix_world.translation]) for k in L if k in('LOOK_KEY','LOOK_KICK_L','LOOK_LIGHTNING')})
    print('CHK',shot,'exposure',s.cycles.film_exposure,'mist',s.view_layers[0].use_pass_mist,'ratio',cam.data.dof.aperture_ratio, 'nlights',len(L))
