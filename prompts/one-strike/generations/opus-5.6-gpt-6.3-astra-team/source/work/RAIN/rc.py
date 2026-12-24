import sys; sys.path.insert(0,'core'); import shot; from common import *
S=shot.build("S01",{"mode":"plate"}); 
if hasattr(S,"finish"): S.finish()
s=S.scene; s.frame_set(100); dg=bpy.context.evaluated_depsgraph_get(); c=s.camera.evaluated_get(dg); fr=[c.matrix_world@v for v in c.data.view_frame(scene=s)]; o=c.matrix_world.translation
print("VF",[tuple(round(x,3) for x in v) for v in fr],tuple(o))
tr,br,bl,tl=fr
for u,v in ((.7,.12),(.2,.2),(.05,.12),(.9,.07),(.5,.21),(.3,.1)):
    p=tl+(tr-tl)*u+(bl-tl)*v; d=(p-o).normalized(); q=o.copy(); L=[]
    for k in range(9):
        r=s.ray_cast(dg,q,d)
        if not r[0]: break
        L.append((r[4].name,[round(x,2) for x in r[1]])); q=r[1]+d*.002
    print("HIT",u,v,L)
for ob in s.objects:
    if ob.type=='MESH' and not ob.hide_render:
        e=ob.evaluated_get(dg); b=[e.matrix_world@Vector(v) for v in e.bound_box]; x=[max(v[i] for v in b)-min(v[i] for v in b) for i in range(3)]; z=max(v[2] for v in b)
        if max(x[:2])>5 and z>.8: print("BIG",ob.name,[round(t,1) for t in x],round(z,2), ob.users_collection[0].name)
