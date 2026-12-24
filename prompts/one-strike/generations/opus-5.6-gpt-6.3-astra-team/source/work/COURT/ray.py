import sys; sys.path[:0]=['core']
from common import *
append_collection("publish/COURT.blend","COURT"); append_collection("publish/BACKDROP.blend","BACKDROP")
q=json.load(open(P("core","cams","S01.json")))["f"][100]; print("RAY cam",q["loc"],q["lens"])
c=Vector(q["loc"]); R=Quaternion(q["quat"]).to_matrix(); vl=bpy.context.view_layer; vl.update(); dg=bpy.context.evaluated_depsgraph_get(); s=bpy.context.scene
for py in (5,30,60,90,115,140):
    for px in (100,480,850):
        d=(R@Vector(((px-480)/960*36,(270-py)/960*36,-q["lens"]))).normalized(); h=s.ray_cast(dg,c+d*.02,d); print("RAY",px,py,h[4].name if h[0] else None,[round(x,2) for x in h[1]] if h[0] else "")
for n in (90,104,108):
    q=json.load(open(P("core","cams","S01.json")))["f"][n]; c=Vector(q["loc"]); d=(Quaternion(q["quat"]).to_matrix()@Vector((0,0,-1))); h=s.ray_cast(dg,c,d); print("RAY S01",n,[round(x,2) for x in c],h[4].name if h[0] else None,round((h[1]-c).length,2))
