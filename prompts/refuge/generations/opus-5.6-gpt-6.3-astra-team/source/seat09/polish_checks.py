"""Guard the approved art, beak-tip contact and wing clearance in the last pass."""
import os, sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.realpath(__file__)))
from avian import *

def read_coords(verts):
    v=np.empty(len(verts)*3,dtype=np.float32)
    verts.foreach_get('co',v)
    return v.reshape((-1,3))
def get_all(path):
    rc.reset('Proof')
    for l in 'AB':rc.append_collection(path,'BIRD_'+l)
    info={}
    for ob in bpy.data.objects:
        if ob.type!='MESH':continue
        me=ob.data
        blocks=me.shape_keys.key_blocks if me.shape_keys else ()
        coords={'base':read_coords(me.vertices)}
        for k in blocks:coords[k.name]=read_coords(k.data)
        c=me.color_attributes.get('pigment')
        if c:
            colors=np.empty(len(c.data)*4,dtype=np.float32)
            c.data.foreach_get('color',colors)
            coords['pigment']=colors.reshape((-1,4))
        info[ob.name]=coords
    return info

staged='stage' in sys.argv
before=get_all(os.path.join(OUT,'bird.blend') if staged else os.path.join(TEST,'bird_v23.blend'))
after=get_all(os.path.join(OUT,'.bird.new.blend' if staged else 'bird.blend'))
assert before.keys()==after.keys()
for name,vert in before.items():
    for key,v in vert.items():
        w=after[name][key]
        assert w.shape==v.shape
        changed=np.any(v!=w,axis=1)
        if not np.any(changed):continue
        if name.endswith('contours'):
            if key!='pigment':
                delta=np.linalg.norm(v-w,axis=1)*1000
                print(name,key,'max lift mm',delta.max())
                assert delta.max()<.18
        elif name.endswith(('bill','nares')):
            if key!='pigment':
                assert max(v[changed,0])<.0521
                print(name,'max X of changed geometry mm',1000*max(v[changed,0]))
        elif '_wing.' in name or name.endswith('tail'):
            assert key=='pigment'
        else:raise AssertionError((name,key,changed.sum()))
for name in after:
    if not ('_wing.' in name or name.endswith('tail')):continue
    ob=bpy.data.objects[name]
    nt=ob.active_material.node_tree
    out=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL')
    assert out.inputs[0].links[0].from_node==nt.nodes['Jay markings']
    assert nt.nodes['Jay markings'].inputs[1].links[0].from_node==nt.nodes['S7_feather']
    att=ob.data.attributes['S9_bar']
    a=np.empty(len(att.data)*3,dtype=np.float32)
    att.data.foreach_get('vector',a)
    aa=a.reshape((-1,3))
    assert np.all(np.isfinite(aa)) and max(aa[:,1])>.9
print('All protected geometry, mesh counts, crest, eyes and beak tips agree with master23.')
