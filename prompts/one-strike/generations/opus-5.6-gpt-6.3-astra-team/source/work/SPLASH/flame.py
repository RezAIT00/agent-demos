"""f49 from the SAVED file, crop on the flame, final light settings: as saved, and with the whole key back on the normal copy (= rev 1/2)"""
import bpy,os,json,time
s=bpy.context.scene;s.frame_set(49);r=s.render;c=s.cycles;R=os.path.abspath(os.path.join(os.path.dirname(bpy.data.filepath),'..','..'));J=json.load(open(R+'/render/final.json'));J={**J['base'],**J['S05']}
for k,v in J.items():
    if hasattr(c,k) and k!='samples': setattr(c,k,v)
c.samples=16;c.use_denoising=False;c.use_adaptive_sampling=False;r.resolution_percentage=25;r.use_border=True;r.use_crop_to_border=True;r.border_min_x=.46;r.border_max_x=.56;r.border_min_y=.50;r.border_max_y=.84;r.image_settings.media_type='MULTI_LAYER_IMAGE';r.image_settings.file_format='OPEN_EXR_MULTILAYER';r.use_persistent_data=True;r.use_compositing=False;r.use_sequencer=False
P=[(bpy.data.objects[n],bpy.data.objects[n+'_NT']) for n in("LOOK_KEY","LOOK_KEY_WATER")]
for l,t in P: print('FL',l.name,'E %.1f + %.1f'%(l.data.energy,t.data.energy),'transmission',l.visible_transmission,t.visible_transmission,'camera',l.visible_camera,t.visible_camera,'glossy',l.visible_glossy,t.visible_glossy,'dist %.6f'%(l.matrix_world.translation-t.matrix_world.translation).length)
def go(tag):
    t=time.time();r.filepath=f'{R}/tmp/splash/flame_{tag}.exr';bpy.ops.render.render(write_still=True);print('FL',tag,'%.1fs'%(time.time()-t),flush=True)
go('rev3')
for l,t in P:
    E=l.data.energy+t.data.energy;[x.animation_data_clear() for x in(l.data,t.data)];l.data.energy=E;t.data.energy=0
go('old')
