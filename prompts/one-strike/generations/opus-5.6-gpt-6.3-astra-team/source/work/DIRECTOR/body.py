import sys; sys.path.insert(0,'core')
from common import *
import numpy as np
reset()
f=P("assets/human/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend")
with bpy.data.libraries.load(f) as (a,b): b.objects=['GEO-body_male_realistic','GEO-body_male_realistic.eye.L','GEO-body_male_realistic.eye.R']
C=coll("BODY"); 
for o in b.objects: C.objects.link(o)
bpy.context.view_layer.update()
body=b.objects[0]; S=1.0355268; zmin=-0.005547828506678343; X0=body.location.x
for m in body.modifiers:
    if m.type=='MULTIRES': m.levels=1; m.render_levels=1; m.sculpt_levels=1
dg=bpy.context.evaluated_depsgraph_get(); T=Matrix.Scale(S,4)@Matrix.Translation((-X0,0,-zmin))
out=[]
for o in b.objects:
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(T@o.matrix_world)
    n=bpy.data.objects.new({"GEO-body_male_realistic":"BODY_mesh"}.get(o.name,"BODY_eye"+o.name[-2:]),me); C.objects.link(n); out.append(n)
    for p in me.polygons: p.use_smooth=True
for o in b.objects: bpy.data.objects.remove(o)
J=dict(root=[(0,0,0),(0,0,.2)],pelvis=[(0,0,.93),(0,0,1.06)],spine=[(0,0,1.06),(0,-.005,1.22)],chest=[(0,-.005,1.22),(0,.0,1.47)],neck=[(0,.0,1.47),(0,-.03,1.56)],head=[(0,-.03,1.56),(0,-.05,1.75)])
par=dict(pelvis='root',spine='pelvis',chest='spine',neck='chest',head='neck')
L=dict(clav=[(.02,-.01,1.44),(.185,.005,1.41)],upperarm=[(.185,.005,1.41),(.305,.006,1.13)],forearm=[(.305,.006,1.13),(.385,-.055,.92)],hand=[(.385,-.055,.92),(.438,-.125,.785)],
 thigh=[(.095,.0,.92),(.135,.008,.50)],shin=[(.135,.008,.50),(.178,.055,.09)],foot=[(.178,.055,.09),(.205,-.045,.03)],toe=[(.205,-.045,.03),(.222,-.115,.02)])
lp=dict(clav='chest',upperarm='clav',forearm='upperarm',hand='forearm',thigh='pelvis',shin='thigh',foot='shin',toe='foot')
for k,(h,t) in L.items():
    for sd,sg in (('.L',1),('.R',-1)):
        J[k+sd]=[(h[0]*sg,h[1],h[2]),(t[0]*sg,t[1],t[2])]; par[k+sd]=lp[k]+(sd if lp[k] in L else '')
ad=bpy.data.armatures.new("RIG"); rig=bpy.data.objects.new("RIG",ad); C.objects.link(rig)
bpy.context.view_layer.objects.active=rig; bpy.ops.object.mode_set(mode='EDIT')
for k,(h,t) in J.items():
    e=ad.edit_bones.new(k); e.head=h; e.tail=t
for k,p in par.items():
    ad.edit_bones[k].parent=ad.edit_bones[p]
for e in ad.edit_bones: e.use_deform = e.name!='root'
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); out[0].select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active=rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for e in out[1:]:
    e["bone"]="head"; g=e.vertex_groups.new(name="head"); g.add(range(len(e.data.vertices)),1,'REPLACE'); m=e.modifiers.new("Arm",'ARMATURE'); m.object=rig; e.parent=rig
nov=sum(1 for v in out[0].data.vertices if not v.groups); print("verts",len(out[0].data.vertices),"unweighted",nov)
json.dump({k:[list(h),list(t),par.get(k)] for k,(h,t) in J.items()},open(P("core/joints.json"),"w"),indent=0)
publish("BODY")
setup_render(w=700,h=900,spp=24); night_studio((0,0,.9),1.3,neutral=True)
bpy.data.worlds[-1]
rig.show_in_front=True
camera((-1.6,-4.2,1.3),(0,0,.88),lens=60); render("stills/DIRECTOR/body.png")
pb=rig.pose.bones; import math
pb['upperarm.L'].rotation_mode='XYZ'; pb['upperarm.L'].rotation_euler=(math.radians(-70),0,0); pb['forearm.L'].rotation_mode='XYZ'; pb['forearm.L'].rotation_euler=(math.radians(-60),0,0)
pb['thigh.R'].rotation_mode='XYZ'; pb['thigh.R'].rotation_euler=(math.radians(-50),0,0); pb['shin.R'].rotation_mode='XYZ'; pb['shin.R'].rotation_euler=(math.radians(60),0,0)
render("stills/DIRECTOR/body_pose.png")
