"""objects, unique triangles and biggest things per collection: blender -b X.blend --python shared/a4cols.py"""
import bpy,os
cc=next(c.name[6:8] for c in bpy.data.collections if c.name.startswith('WEDGE_') and not c.library);dg=bpy.context.evaluated_depsgraph_get();own={}
for n in('MAIN','FAR','NEAR','CUT'):
    c=bpy.data.collections.get(f'{cc}_{n}')
    if c:
        for o in c.all_objects: own[o.name]=n
C={};T={};S={}
for i in dg.object_instances:
    o=i.object
    if o.type!='MESH': continue
    p=(i.parent.original if i.is_instance else o.original).name;n=own.get(p,'?');C[n]=C.get(n,0)+1;d=o.data;k=(d.name,d.library.name if d.library else '');T.setdefault(n,{})[k]=len(d.loops)-2*len(d.polygons);S[n,p]=S.get((n,p),0)+1
for n in C: print('COLS',n,'objects',C[n],'unique tris',sum(T[n].values()));[print('COLS    ',v,k[1]) for k,v in sorted(S.items(),key=lambda x:-x[1])[:9] if k[0]==n and v>20];[print('COLS       tris',v,k[0]) for k,v in sorted(T[n].items(),key=lambda x:-x[1])[:5]]
