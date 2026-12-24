import bpy,os,sys,collections
f=sys.argv[sys.argv.index('--')+1]; bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f)); c=collections.Counter(); ex={}
for o in bpy.data.objects:
    for m in o.modifiers:
        p=getattr(m,'filepath','')
        if m.type=='MESH_CACHE': a=os.path.exists(bpy.path.abspath(p)); k=(o.name.rsplit('_',1)[0],a,not o.hide_render); c[k]+=1; ex[k]=p
for k,n in sorted(c.items()): print('PATHS',os.path.basename(f),k[0],'exists' if k[1] else 'MISSING','rendered' if k[2] else 'hidden',n,ex[k])
for l in bpy.data.cache_files: print('PATHS cachefile',l.filepath,os.path.exists(bpy.path.abspath(l.filepath)))
