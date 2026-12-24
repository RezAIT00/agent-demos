import sys; sys.path[:0]=['core','work/COURT']
from common import *; import near
PX={("S05",27):[(515,35),(400,63),(110,245),(125,290),(590,232),(620,213),(905,305),(300,182),(660,151),(490,103),(180,89),(588,88),(786,75)],("S10",96):[(90,157),(80,215),(85,192),(537,135),(458,182),(120,60),(130,130),(140,290),(1048,160)]}
for (sid,f),pts in [(k,v) for k,v in PX.items() if k[0] in args()]:
    s=reset(); append_collection("publish/COURT.blend","COURT"); s.render.resolution_x,s.render.resolution_y=1920,1080
    class S: id=sid; scene=s
    near.prepare(S); q=json.load(open(P("core","cams",sid+".json")))["f"][f]; c=camera(q["loc"],(0,0,0),q["lens"],q["fstop"],q["focus"]); c.rotation_mode='QUATERNION'; c.rotation_quaternion=q["quat"]; s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); m=c.matrix_world.copy()
    fr=[m@v for v in c.data.view_frame(scene=s)]; tr,br,bl,tl=fr; o=m.translation; print("FOCUS",sid,q["focus"],q["fstop"],q["lens"],"cam",[round(v,3) for v in o])
    for x,y in pts:
        u=.25+x/1920; v=.30-y/1080; p=bl+(br-bl)*u+(tl-bl)*v; d=(p-o).normalized(); h=s.ray_cast(dg,o,d); n=h[2]
        line=f"HIT {sid} {x},{y} {h[4].name if h[0] else None} d={(h[1]-o).length:.2f} at {[round(k,3) for k in h[1]]}"
        if h[0] and h[4].get("water"):
            r=d-2*d.dot(n)*n; h2=s.ray_cast(dg,h[1]+r*.002,r); line+=f" -> refl {h2[4].name if h2[0] else 'sky'} {[round(k,2) for k in (h2[1] if h2[0] else r)]}"
        print(line)
