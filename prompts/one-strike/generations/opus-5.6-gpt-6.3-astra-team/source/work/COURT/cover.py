"""what fills the frame, cell by cell, COURT only (. = open to the BACKDROP):  -- S09 1 40 84"""
import sys; sys.path[:0]=['core','work/COURT']
from common import *
a=args(); sid=a[0]; s=reset(); append_collection("publish/COURT.blend","COURT"); s.render.resolution_x,s.render.resolution_y=1920,1080; d=json.load(open(P("core","cams",sid+".json")))["f"]
KEY=[("water","w"),("flags","f"),("gate","G"),("bell","B"),("side","S"),("wall","W"),("toro","t"),("pole","p"),("banner","b"),("burner","u"),("lantern","L"),("LANTERN","L")]
for f in map(int,a[1:]):
    q=d[f]; c=camera(q["loc"],(0,0,0),q["lens"],q["fstop"],q["focus"]); c.rotation_mode='QUATERNION'; c.rotation_quaternion=q["quat"]; s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); m=c.matrix_world.copy(); tr,br,bl,tl=[m@v for v in c.data.view_frame(scene=s)]; o=m.translation; print("FRAME",sid,f,"cam",[round(v,2) for v in o]); other=set()
    for j in range(18):
        L=""
        for i in range(64):
            u,v=(i+.5)/64,1-(j+.5)/18; r=(bl+(br-bl)*u+(tl-bl)*v-o).normalized(); h=s.ray_cast(dg,o,r)
            if not h[0]: L+="."; continue
            n=h[4].name; k=next((x for w,x in KEY if w in n),"?"); L+=k
            if k=="?": other.add(n)
        print("ROW",L)
    print("OTHER",sorted(other)[:12]); bpy.data.objects.remove(c)
