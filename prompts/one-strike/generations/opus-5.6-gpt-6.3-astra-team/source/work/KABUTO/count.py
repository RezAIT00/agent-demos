import sys; sys.path.insert(0,'core'); from common import *
reset()
for v in 'AB':
    c=append_collection('publish/KABUTO.blend','KABUTO_'+v); print(v,{o.name[9:]:len(o.data.polygons)//1000 for o in c.objects})
