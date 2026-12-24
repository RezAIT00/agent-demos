f='work/SPARKS/fix_hands.py'; t=open(f).read()
t=t.replace("bpy.ops.wm.open_mainfile(filepath=P('work','SPARKS',{'S08':'S08_rev1.blend','S09':'S09_rev2.blend'}[sh])); s=bpy.context.scene",
"""assert sh=='S08', 'S09 is done'
bpy.ops.wm.open_mainfile(filepath=P('render','scenes',sh+'.blend')); s=bpy.context.scene      # in place, so every relative path stays right
def ext():
    d={}
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type=='MESH_CACHE': d[f'mc|{o.name}|{m.name}']=m.filepath
    for n in ('images','volumes','cache_files','libraries','sounds','fonts','movieclips'):
        for x in getattr(bpy.data,n):
            if x.filepath and x.filepath!='<builtin>' and not getattr(x,'packed_file',None) and getattr(x,'source','FILE')!='GENERATED': d[f'{n}|{x.name}']=x.filepath
    return d
E0=ext()""")
t=t.replace("if mode=='test':","""for o in bpy.data.objects:
    for m in o.modifiers:
        if m.type=='MESH_CACHE': m.filepath='//..\\\\cache\\\\'+os.path.basename(m.filepath.replace('\\\\','/'))
def chk(tag):
    e=ext(); miss=[(k,v) for k,v in e.items() if not os.path.exists(bpy.path.abspath(v))]; print('PATHS',tag,'n',len(e),'cache',sum(k[:3]=='mc|' for k in e),'changed',[(k,E0.get(k),v) for k,v in e.items() if E0.get(k)!=v][:4],'missing',len(miss),miss[:4]); return not miss
ok=chk('before save')
if mode=='test':""",1)
t=t.replace("filepath=tmp,compress=True,copy=True)","filepath=tmp,compress=True,copy=True,relative_remap=False)").replace("os.replace(tmp,out); print(","bpy.ops.wm.open_mainfile(filepath=tmp); chk('reopened'); os.replace(tmp,out); print(")
t=t.replace("(4,(.5,.4,1,1))]","(4,(.35,.45,.95,1))]"); open(f,'w').write(t)
