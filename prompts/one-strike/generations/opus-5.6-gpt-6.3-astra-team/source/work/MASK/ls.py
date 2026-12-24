import bpy
for f in ('COURT','BACKDROP','SAM_A_STANCE'):
    with bpy.data.libraries.load(f'publish/{f}.blend') as (a,b): print('LIB',f,a.collections,len(a.objects),[o for o in a.objects if 'MASK' in o or 'KABUTO' in o][:30])
