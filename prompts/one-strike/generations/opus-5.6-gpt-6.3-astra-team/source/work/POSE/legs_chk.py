import bpy
for w in "AB":
    for p in ("CLASH","AFTER"):
        bpy.ops.wm.open_mainfile(filepath=bpy.path.abspath(f"//publish/SAM_{w}_{p}.blend") if bpy.data.filepath and 0 else __import__('os').path.abspath(f"publish/SAM_{w}_{p}.blend"))
        L=[o for o in bpy.data.objects if o.type=='MESH' and 'LEGS' in o.name]
        print("LG",w,p,"legs",len(L),"linked mesh",sum(o.data.library is not None for o in L),"mats linked",sorted({(m.name,m.library.name if m.library else 'LOCAL') for o in L for m in o.data.materials if m})[:6],"objs",len(bpy.data.objects))
