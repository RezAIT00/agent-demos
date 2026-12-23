"""every data block whose name holds one of the words, with its library: blender -b X.blend --python shared/a4names.py -- eagle asim"""
import bpy,sys
w=[q.lower() for q in sys.argv[sys.argv.index('--')+1:]];n=0
for t in('objects','meshes','materials','images','actions','armatures','collections'):
    for d in getattr(bpy.data,t):
        s=d.name.lower()+' '+(getattr(d,'filepath','') or '').lower()
        if any(q in s for q in w): n+=1;print('NAME',t,d.name,'|',d.library.filepath if d.library else 'own','| users',d.users)
print('NAMES found',n);print('BIRDS',sorted({m.name for m in bpy.data.meshes if m.library and 'birds' in m.library.filepath})[:40])
