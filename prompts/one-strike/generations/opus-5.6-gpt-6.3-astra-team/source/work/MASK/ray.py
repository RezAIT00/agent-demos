import sys,os,bpy,importlib.util
from mathutils import Vector
sys.path.insert(0,'core'); sys.argv=['x','--','S02']
sp=importlib.util.spec_from_file_location('shot','core/shot.py'); m=importlib.util.module_from_spec(sp); sys.modules['shot']=m; sp.loader.exec_module(m)
S=m.build('S02',{}); s=S.scene
if hasattr(S,'finish'): S.finish()
for f,pts in ((43,[(942,417),(847,491),(918,417)]),(72,[(928,380),(798,480),(890,380)])):
    s.frame_set(f); d=bpy.context.evaluated_depsgraph_get(); c=s.camera; M=c.matrix_world; fr=c.data.view_frame(scene=s)
    x0=min(v.x for v in fr); x1=max(v.x for v in fr); y0=min(v.y for v in fr); y1=max(v.y for v in fr); z=fr[0].z
    for px,py in pts:
        for ox,oy in ((0,0),(4,3),(-4,-3)):
            q=Vector((x0+(x1-x0)*(px+ox)/1920,y1-(y1-y0)*(py+oy)/1080,z)); o=M.translation.copy(); dr=(M.to_3x3()@q).normalized(); t=0
            for _ in range(5):
                h,l,n,i,ob,mm=s.ray_cast(d,o,dr)
                if not h: break
                t=(l-M.translation).length; print('RAY',f,(px,py),round(t,3),ob.name,[round(v,3) for v in l]); o=l+dr*.0005
