import bpy,glob,os,sys
for f in sorted(glob.glob('publish/SAM_*_*.blend')):
    with bpy.data.libraries.load(os.path.abspath(f),link=True) as (a,b): b.objects=[o for o in a.objects if o.startswith('HAIR')]
    for o in b.objects:
        if o and ('mane' in o.name or 'face' in o.name): print('SAM',os.path.basename(f),o.name,'strands',len(o.data.curves) if hasattr(o.data,'curves') else '-', o.data.library.filepath[-40:] if o.data.library else 'local')
