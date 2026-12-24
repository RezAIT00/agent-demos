import sys; sys.path.insert(0,'core')
from common import *
import shot, rain, importlib
A=args(); slow=float(A[0]); tag=A[1]
reset(); S=shot.Shot('S02' if slow>4 else 'S10'); s=S.scene; S.n=100
m,nt=rain._mat("TW"); g=nt.nodes.new("ShaderNodeGroup"); g.node_tree=rain.ripple_group(); b=nt.nodes.new("ShaderNodeBsdfPrincipled"); o=nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(b.outputs[0],o.inputs[0]); nt.links.new(g.outputs["Normal"],b.inputs["Normal"]); b.inputs["Base Color"].default_value=(.01,.012,.014,1); b.inputs["Roughness"].default_value=.03; b.inputs["IOR"].default_value=1.333
c=S._fb_court(); bpy.data.objects["FB_ground"].data.materials[0]=m; bpy.data.objects["FB_ground"]["water"]=1; S._fb_backdrop()
sa=[S._fb_samurai(w,"STANCE","X"+w) for w in "AB"]
cam=camera((0,-4.6,1.3),(0,0,1.0),32,2.8,4.6); S.cam=cam
S.look(); shot.settings(S,48,.5)
S.rain(impact=sa,size=1.5); s.frame_set(20); V=A[2]
if 'w' in V: render(f"stills/RAIN/{tag}_wide.png")
cam.location=(.2,-1.6,.22); cam.rotation_euler=(Vector((0,-.6,.02))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=60; cam.data.dof.focus_distance=.95; cam.data.dof.aperture_fstop=8
if 'a' in V: render(f"stills/RAIN/{tag}_water.png")
cam.location=(-1.5,-1.0,1.7); cam.rotation_euler=(Vector((-1.9,0,1.55))-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=60; cam.data.dof.focus_distance=1.0
if 's' in V: render(f"stills/RAIN/{tag}_shoulder.png")
shot.scene_cost(s); print(shot.WARNINGS)
