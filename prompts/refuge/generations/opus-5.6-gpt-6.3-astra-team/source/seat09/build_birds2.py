import os, sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.realpath(__file__)))
from avian import *

args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
from plumage2 import coat,eyes,crest,R
bpy.ops.wm.open_mainfile(filepath=TEST+'/bird2_base.blend',load_ui=False)
for l in 'AB':
    for name in ('body','contours','iris','cornea','orbital_ring','eyelids','catchlight','crest'):
        o=bpy.data.objects['BIRD_'+l+'_'+name]
        bpy.data.objects.remove(o,do_unlink=True)
bpy.data.orphans_purge(do_recursive=True)
sys.path.insert(0,rc.ROOT+'/seat07')
from feather2 import apply_feather,apply_eyes,group_from_library
prev=bpy.data.node_groups.get('S7_feather')
if prev:
    prev.use_fake_user=False;prev.name='S9_legacy'
g=group_from_library()
assert g['look2']==1
for mat in bpy.data.materials:
    if mat.name.startswith(('S9_Wing |','S9_Tail |')):
        nt=mat.node_tree
        if nt.nodes.get('Jay markings'):nt.nodes.remove(nt.nodes['Jay markings'])
        apply_feather(mat,group=g)
def panel(ob,l,s):
    m=ob.data
    cc=m.color_attributes['pigment'].data
    col=np.empty(len(cc)*4,np.float32);cc.foreach_get('color',col);col=col.reshape((-1,4))
    n=len(m.vertices);delta=np.zeros((n,3),np.float32)
    for j in range(19):
        # Make greater covert tips visible when the wrist is slightly extended.
        off=24*17+j*19*8
        for k in range(19):
            t=1-(1-k/18)**1.16
            d=smooth((t-.51)/.39)
            for idx in list(range(off+k*5,off+k*5+5))+list(range(off+95+k*3,off+95+k*3+3)):
                opacity=smooth((t-.872+.017*sin(j*1.89))/.086)*(.095 if j%5 in (0,3) else 1.)
                delta[idx,1]=s*d*.00118
                if t>.79:col[idx,:3]=np.array((.025,.077,.16) if l=='A' else (.086,.128,.207))*(.65+.33*sin(j*1.27))
                col[idx,:3]=col[idx,:3]*(1-opacity)+np.array((.91,.807,.573) if l=='A' else (.92,.839,.68))*opacity*(.9+.085*sin(j*2.31))
    cc.foreach_set('color',col.ravel())
    for obj,attr in [(m.vertices,'co')]+[(k.data,'co') for k in m.shape_keys.key_blocks if k.name!='Open']:
        coords=np.empty(n*3,np.float32);obj.foreach_get(attr,coords);obj.foreach_set(attr,coords+delta.ravel())
    m.update()
total=0
for l in 'AB':
    col=bpy.data.collections['BIRD_'+l];rig=bpy.data.objects['BIRD_'+l+'_rig']
    R.seed(102701 if l=='A' else 192374)
    coat(col,rig,l);eyes(col,rig,l);crest(col,rig,l)
    for side,s in SIDES.items():panel(bpy.data.objects['BIRD_'+l+'_mantle'+side],l,s)
    bpy.context.view_layer.update()
    subtotal=rc.tris(col);total+=subtotal
    print(l,subtotal,[(o.name,len(o.data.vertices)) for o in col.objects if o.type=='MESH'],flush=True)
print('Total triangles',total,flush=True)
apply_eyes()
for mat in bpy.data.materials:
    if mat.name.startswith('S9_Cornea'):
        nt=mat.node_tree;bs=nt.nodes['S7_wet_eye']
        vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='pigment';vc.location=(-570,295)
        for chan in ['Base Color','Emission Color']:nt.links.new(vc.outputs[0],bs.inputs[chan])
        bs.inputs['Emission Strength'].default_value=.105
        bs.inputs['Roughness'].default_value=.084
    if mat.name.startswith('S9_Lids'):
        nt=mat.node_tree;bs=nt.nodes['Principled BSDF']
        nt.links.new(nt.nodes['Folio'].outputs[0],bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value=.116
print('Embedded feather revision',g.get('revision'),flush=True)
bpy.data.orphans_purge(do_recursive=True)
save('bird2','stage' in args)
