import sys; sys.path.insert(0,'core')
from common import *
import re
a=args(); mode=a[0]
s=bpy.context.scene; reset(); s=bpy.context.scene
def m(n,c):
    q=bpy.data.materials.new(n); q.diffuse_color=(*c,1); return q
gl=m('gl',(.30,.22,.16)); ir=m('ir',(.2,.2,.24)); st=m('st',(.85,.9,1)); ts=m('ts',(.55,.40,.18)); sy=m('sy',(.10,.10,.13))
obs=[]
for f,cs in (("HANDS",["HANDS_A"]),("KATANA",["KATANA_A","SAYA_A"])):
    for c in cs:
        co=append_collection(f"publish/{f}.blend",c)
        for o in co.all_objects:
            if o.type!='MESH': continue
            n=o.name
            if 'HANDS' in n and '_L_' in n and 'SAYA_L' not in n: o.hide_render=True
            if 'R_' in n and 'HANDS' in n and mode=='noR': o.hide_render=True
            o.data.materials.clear(); o.data.materials.append(gl if 'glove' in n else ir if 'tekko' in n else ts if 'TSUBA' in n else st if 'BLADE' in n else sy)
            if 'SAYA_L' in n and o.data.shape_keys:
                k=o.data.shape_keys.key_blocks.get('push3'); 
                if k: k.value=1
            if n.startswith('KATANA') or ('HANDS' in n and '_R_' in n):   # drawn 6 cm
                R=3.94;y0=3.9555;d=.05; M=Matrix.Translation((0,y0,0))@Matrix.Rotation(d/R,4,'X')@Matrix.Translation((0,-y0,0)); o.matrix_world=M@o.matrix_world
            obs.append(n)
print("OBS",obs)
cd=bpy.data.cameras.new('c'); cm=bpy.data.objects.new('c',cd); s.collection.objects.link(cm); s.camera=cm; cd.lens=80; cd.clip_start=.01
s.render.engine='BLENDER_WORKBENCH'; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='MATERIAL'; sh.show_cavity=True; sh.show_shadows=True; sh.background_type='VIEWPORT'; sh.background_color=(.13,.17,.23)
s.view_settings.view_transform='Standard'; s.render.resolution_x,s.render.resolution_y=640,360; s.render.image_settings.file_format='JPEG'
i=0
# screen right = -Z (grip), left = scabbard. view dir rotates about the blade axis; up of the picture = -Y (edge up)
for tw in (0,30):
    for ro in (-60,-20,20,60,120,160,200,240):
        z=Vector((0,0,1)); d=Vector((math.cos(math.radians(ro)),math.sin(math.radians(ro)),0)); right=Vector((0,0,-1))
        d=(d*math.cos(math.radians(tw))-z*math.sin(math.radians(tw))).normalized()     # camera swings toward the pommel side
        T=Vector((0,0,.01)); cm.location=T+d*.62; f=-d; r=right-f*right.dot(f); r.normalize(); u=r.cross(f)
        cm.matrix_world=Matrix.Translation(cm.location)@Matrix((r,u,-f)).transposed().to_4x4()
        s.render.filepath=P(f"tmp/cam/x/{mode}{i:02d}_ro{ro}_tw{tw}.jpg"); bpy.ops.render.render(write_still=True); i+=1
