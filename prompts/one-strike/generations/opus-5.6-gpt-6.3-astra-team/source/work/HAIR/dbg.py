import bpy,os
for p in ('COURT','BACKDROP'):
    with bpy.data.libraries.load(os.path.abspath(f'publish/{p}.blend')) as (a,b): print('LIB',p,a.collections)
