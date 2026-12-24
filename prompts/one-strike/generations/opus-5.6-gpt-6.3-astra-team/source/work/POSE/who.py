import sys; sys.path.insert(0,'core')
from common import *
import samurai
reset(); c=samurai.load('A','CLASH')
for o in sorted(c.all_objects,key=lambda o:o.name):
    if o.type=='MESH' and (o.get('part') in ('SLEEVES','CLOTH') or not o.get('part')): print('W',o.name,o.get('part'),len(o.data.vertices),o.data.library.filepath[-24:] if o.data.library else 'local','hide',o.hide_render,o.hide_viewport,'mods',[(m.type,m.show_viewport,m.show_render) for m in o.modifiers], 'bone',o.parent_bone, [k.name for k in o.data.shape_keys.key_blocks][:4] if o.data.shape_keys else '')
