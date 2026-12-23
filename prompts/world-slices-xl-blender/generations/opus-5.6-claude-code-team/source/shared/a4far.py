"""what the film sees from far away: NEAR and CUT off, FAR on. blender -b X.blend --python shared/a4far.py --python shared/gen/shots.py -- outdir ..."""
import bpy
for c in bpy.data.collections:
    if c.name.endswith(('_NEAR','_CUT')): c.hide_render=True
    if c.name.endswith('_FAR'): c.hide_render=False
