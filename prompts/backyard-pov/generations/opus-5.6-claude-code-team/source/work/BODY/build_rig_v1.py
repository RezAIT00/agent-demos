import bpy, sys, os, json; R="{{FOLDER}}/"; sys.path.insert(0,R+"work/BODY")
import numpy as np; from mathutils import Matrix, Vector; import body, rigdef, poses
b=body.Body(1); bl=rigdef.bones(b); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.fps=30; sc.frame_end=1800
col=bpy.data.collections.new("BODY"); sc.collection.children.link(col)
arm=bpy.data.armatures.new("BODY_rig"); rig=bpy.data.objects.new("BODY_rig",arm); col.objects.link(rig); bpy.context.view_layer.objects.active=rig; bpy.ops.object.mode_set(mode="EDIT")
for q in bl:
    e=arm.edit_bones.new(q["name"]); e.head=q["head"]; e.tail=q["tail"]; e.align_roll(Vector(q["B"][:,2])); e.parent=arm.edit_bones.get(q["parent"]) if q["parent"] else None; e.use_deform=q["name"]!="root"
bpy.ops.object.mode_set(mode="OBJECT")
err=max(np.abs(np.array(arm.bones[q["name"]].matrix_local)[:3,:3]-q["B"]).max() for q in bl); print("axis error",err)
for pb in rig.pose.bones: pb.rotation_mode="QUATERNION"
me=bpy.data.meshes.new("BODY_v1_mesh"); me.from_pydata((b.v+[0,0,rigdef.SOLE]).tolist(),[],b.f.tolist()); me.shade_smooth(); ob=bpy.data.objects.new("BODY_v1_mesh",me); col.objects.link(ob); ob.parent=rig
M=rigdef.simple_weights(b); acc={}
for k in range(8):
    for vi,(j,w) in enumerate(zip(b.m.si[:,k],b.m.sw[:,k])):
        if w>1e-4:
            for n,f in M[int(j)]:
                if f>0: acc.setdefault(n,{}); acc[n][vi]=acc[n].get(vi,0)+float(w)*f
for n,d in acc.items():
    g=ob.vertex_groups.new(name=n)
    for vi,w in d.items(): g.add([vi],w,"REPLACE")
md=ob.modifiers.new("arm","ARMATURE"); md.object=rig
m=bpy.data.materials.new("BODY_v1_skin"); m.use_nodes=True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value=(.5,.33,.25,1); me.materials.append(m)
# hand poses -> actions + json
out={}
for name,fn in poses.POSES.items():
    d={}
    for s in "rl":
        for n,Bm in rigdef.basis_from_pose(b,bl,fn(s)).items(): d[n]=[round(x,5) for x in Matrix(Bm.tolist()).to_quaternion()]
    out[name]=d; act=bpy.data.actions.new("BODY_pose_"+name); act.use_fake_user=True; rig.animation_data_create().action=act
    for n,q in d.items(): rig.pose.bones[n].rotation_quaternion=q; rig.pose.bones[n].keyframe_insert("rotation_quaternion",frame=1)
    for pb in rig.pose.bones: pb.rotation_quaternion=(1,0,0,0)
rig.animation_data.action=None
# finger half thicknesses: mid-phalanx, dorsal-palmar and side
n=b; T={}; hand=b.mask(("r_wrist","r_thumb_null"))
for q in bl:
    if q["name"][:-2] in [x[0] for x in rigdef.LIMB if x[0][-2:] in("01","02","03")] :
        h,t=q["head"],q["tail"]; mid=(h+t)/2-[0,0,rigdef.SOLE]; y=q["B"][:,1]; dom=b.m.si[np.arange(len(b.v)),b.m.sw.argmax(1)]; js={b.J[q["joint"]]}|({b.J[q["joint"][:-1]+"_null"]} if q["name"][-3]=="3" else set()); k=np.isin(dom,list(js)); d=b.v[k]-mid; k2=np.abs(d@y)<.005; d=d[k2]
        if len(d): T[q["name"]]=dict(palmar=round(float((d@q["B"][:,2]).max()),4),dorsal=round(float(-(d@q["B"][:,2]).min()),4),side=round(float(np.abs(d@q["B"][:,0]).max()),4))
j=dict(units="m, armature space: +Y forward, +X his right, Z up, ground under shoe soles = 0",sole=rigdef.SOLE,eye=[0,round(float(b.t0[b.J["r_eye"]][1])+.012,4),round(float(b.t0[b.J["r_eye"]][2])+rigdef.SOLE,4)],
 bones={q["name"]:dict(parent=q["parent"],head=q["head"].round(5).tolist(),tail=q["tail"].round(5).tolist(),length=round(float(np.linalg.norm(q["tail"]-q["head"])),5),x_axis=q["B"][:,0].round(5).tolist(),y_axis=q["B"][:,1].round(5).tolist(),z_axis=q["B"][:,2].round(5).tolist()) for q in bl},half_thickness=T,poses=out)
pv=b.v[hand]; w=b.t0[b.J["r_wrist"]]; q=[x for x in bl if x["name"]=="hand.R"][0]; mc=(q["head"]+q["tail"])/2-[0,0,rigdef.SOLE]; d=pv-mc; k=np.abs(d@q["B"][:,1])<.006; j["palm"]=dict(palmar=round(float((d[k]@q["B"][:,2]).max()),4),dorsal=round(float(-(d[k]@q["B"][:,2]).min()),4))
sh=b.v[:,1][b.mask(("r_foot","r_ball"))]; a=b.t0[b.J["r_foot"]]; j["foot"]=dict(heel_behind_ankle=round(float(a[1]-sh.min()),4),toe_ahead_of_ankle=round(float(sh.max()-a[1]),4),shoe_extra=dict(heel=.012,toe=.022,side=.007))
json.dump(j,open(R+"work/BODY/rig.json","w"),indent=1); print("palm",j["palm"],"foot",j["foot"],"eye",j["eye"],{k:v for k,v in T.items() if k.endswith("R")})
bpy.ops.wm.save_as_mainfile(filepath=R+"work/BODY/rig_v1.tmp.blend",compress=True); os.replace(R+"work/BODY/rig_v1.tmp.blend",R+"work/BODY/rig_v1.blend"); print("SAVED")
# self-check: Blender's evaluated grip against the numpy pose
E=b.E({**poses.grip("r")}); 
for n,qq in out["grip"].items():
    if n.endswith(".R"): rig.pose.bones[n].rotation_quaternion=qq
bpy.context.view_layer.update(); RR,tt=b.fk(E); print("tip check mm",[(n,round(float(np.linalg.norm(np.array(rig.pose.bones[n].tail)-[0,0,rigdef.SOLE]-tt[b.J[j]]))*1000,3)) for n,j in(("index_03.R","r_index_null"),("thumb_03.R","r_thumb_null"),("pinky_03.R","r_pinky_null"))])
