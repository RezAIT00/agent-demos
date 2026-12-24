"""keys.py: hand shape keys, missing libraries, part list of the six SAM files"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai, os
for k in ('A_STANCE','A_CLASH','A_AFTER','B_STANCE','B_CLASH','B_AFTER'):
    reset(); c=samurai.load(*k.split('_')); bad=[(o.name,b.name,round(b.value,2)) for o in c.all_objects if o.get('part')=='HANDS' and getattr(o.data,'shape_keys',None) for b in o.data.shape_keys.key_blocks[1:] if b.value]
    miss=[l.filepath for l in bpy.data.libraries if not os.path.exists(bpy.path.abspath(l.filepath))]; empty=[o.name for o in c.all_objects if o.type=='MESH' and (o.data.is_missing if hasattr(o.data,'is_missing') else False)]
    print('KEYS',k,'open hands',bad,'missing libs',miss,'missing data',empty,'parts',sorted({o.get('part') for o in c.all_objects if o.get('part')}))
