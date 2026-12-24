import sys; sys.path.insert(0,'core'); from common import *
reset()
for w in "AB":
    c=append_collection(f"publish/SAM_{w}_CLASH.blend",f"SAM_{w}_CLASH"); print(w,list(c.keys()),{k:str(c[k])[:80] for k in c.keys()})
    for o in c.all_objects: print("  ",o.name,o.type,len(o.data.vertices) if o.type=='MESH' else '',[m.type+':'+m.name for m in o.modifiers],o.data.shape_keys.eval_time if o.type=='MESH' and o.data.shape_keys else '',(o.parent.name,o.parent_type) if o.parent else '')
