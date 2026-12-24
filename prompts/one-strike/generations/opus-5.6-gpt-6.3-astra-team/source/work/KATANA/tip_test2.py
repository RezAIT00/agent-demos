"""-- TAG MODE frames   MODE: s0.3 = scene shutter times .3 ; o = no blur on B's sword only. Never saves."""
import bpy,sys,os,json
R=os.getcwd(); sys.path[:0]=[os.path.join(R,p) for p in ('core','render')]
tag,mode,fr=sys.argv[sys.argv.index('--')+1:][:3]; s=bpy.context.scene; r=s.render
import finalset; o=json.load(open('render/final.json')); finalset.apply(s,{**o['base'],**o['S08']}); print('SHUT',r.use_motion_blur,r.motion_blur_shutter,r.motion_blur_position,s.animation_data and s.animation_data.action)
b=bpy.data.objects['KATANA_B_BLADE']; print('BL',b.cycles.use_motion_blur,b.cycles.motion_steps,b.cycles.use_deform_motion)
if mode[0]=='s': r.motion_blur_shutter*=float(mode[1:])
else:
    for q in bpy.data.objects:
        if q.name.startswith('KATANA_B'): q.cycles.use_motion_blur=False
r.use_border=True; r.use_crop_to_border=False; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=1150/1920,1620/1920,1-560/1080,1.
for f in fr.split(','): s.frame_set(int(f)); r.filepath=os.path.join(R,'tmp',f'TIP_{tag}_{int(f):04d}.exr'); bpy.ops.render.render(write_still=True); print('TIPR',f)
