"""blur (px at 1920) of both birds' eyes and the wall behind, for the camera in the master"""
import bpy, numpy as np
from mathutils import Vector
s=bpy.context.scene; cam=bpy.data.objects["CAM_main"]
for f in (505,530,552,575,590,610,622,640,660,680,690,705,720):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); M=cam.matrix_world; inv=M.inverted(); P={}
    for b in "AB":
        o=bpy.data.objects.get("BIRD_%s_eyes"%b) or next((x for x in bpy.data.objects if x.name.startswith("BIRD_%s"%b) and "eye" in x.name.lower() and x.type=="MESH"),None)
        e=o.evaluated_get(dg); v=[e.matrix_world@x.co for x in e.data.vertices]; q=[-(inv@x).z for x in v]; P[b]=(min(q), sum(v,Vector())/len(v))
    P["wall"]=(-(inv@Vector((0,.27,.78))).z,None); P["lamp"]=(-(inv@Vector((.02,.2,.75))).z,None)
    fd=cam.data.dof.focus_distance; N=cam.data.dof.aperture_fstop
    blur=lambda d:2.5/N*abs(d-fd)/(d*(fd-.05))/36*1920*1.0
    a,b=P["A"][0],P["B"][0]; ideal=2*a*b/(a+b)
    print("H f%d N %.1f focus %.3f ideal %.3f | A %.3f %.1fpx  B %.3f %.1fpx  lamp %.1fpx wall %.1fpx | eyes A (%.3f %.3f %.3f) B (%.3f %.3f %.3f)"%(f,N,fd,ideal,a,blur(a),b,blur(b),blur(P["lamp"][0]),blur(P["wall"][0]),*P["A"][1],*P["B"][1]))
