"""macro look at splash life stages + impacts halo"""
import sys; sys.path.insert(0,'core')
from common import *
import shot, rain, subprocess
reset(); S=shot.Shot('S05'); s=S.scene
m,nt=rain._mat("TW"); g=nt.nodes.new("ShaderNodeGroup"); g.node_tree=rain.ripple_group(); b=nt.nodes.new("ShaderNodeBsdfPrincipled"); o=nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(b.outputs[0],o.inputs[0]); nt.links.new(g.outputs["Normal"],b.inputs["Normal"]); b.inputs["Base Color"].default_value=(.01,.012,.014,1); b.inputs["Roughness"].default_value=.03; b.inputs["IOR"].default_value=1.333
c=S._fb_court(); w=bpy.data.objects["FB_ground"]; w.data.materials[0]=m; w["water"]=1; S._fb_backdrop()
cam=camera((0,-.30,.055),(0,0,.010),85,11,.30); S.cam=cam; cam.data.clip_start=.001
S.append("publish/SAM_A_CLASH.blend","SAM_A_CLASH"); a=bpy.data.collections["SAM_A_CLASH"]
c2,n,life,var=rain.splash_protos()
for i,(ms,v) in enumerate(((3,0),(8,1),(14,2),(21,0),(36,1),(54,2),(75,0))):
    q=bpy.data.objects.new("X",c2.objects[v*n+int(ms/110*n)].data); s.collection.objects.link(q); q.location=((i-3)*.024,(i%2)*.012,0)
S.rain(impact=[a],hits=3000,layers=("mid","far"),splash=None)
S.look(c=(0,0,.2)); shot.settings(S,64,.5); s.render.use_motion_blur=True
def go(tag,f=20):
    s.frame_set(f); shot.fmt(s,"exr"); e=P(f"tmp/{tag}.exr"); s.render.filepath=e; bpy.ops.render.render(write_still=True); subprocess.run([shot.PY,P("post","grade.py"),"--shot","S05","--frames","20","--in",e,"--out",P(f"stills/RAIN/{tag}.png")]); print("STILL",tag,flush=True)
go("macro")
an=json.load(open(P("core/anchors.json")))["A_CLASH"]; h=Vector(an["helmet_top"]); 
S.look(at=("A_CLASH","face"),c=tuple(h),r=.6)
cam.location=h+Vector((.5,-1.5,-.15)); cam.rotation_euler=(h+Vector((0,0,-.12))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=70; cam.data.dof.focus_distance=1.55; cam.data.dof.aperture_fstop=2.8
go("halo")
