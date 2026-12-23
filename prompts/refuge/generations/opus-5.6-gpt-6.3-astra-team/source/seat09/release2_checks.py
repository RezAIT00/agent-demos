import os, sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.realpath(__file__)))
from avian import *

"""Compare the final data to the original animator handoff and exercise every control."""
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def load(n):
    staged=os.path.join(OUT,'.'+n+'.new.blend')
    return staged if 'stage' in args and os.path.exists(staged) else os.path.join(OUT,n+'.blend')
def fingerprint(rig):
    info=[(b.name,b.parent.name if b.parent else None,tuple(round(x,7) for r in b.matrix_local for x in r),round(b.length,8),rig.pose.bones[b.name].rotation_mode) for b in rig.data.bones]
    return info,tuple((k,rig.pose.bones['root'][k]) for k in rig.pose.bones['root'].keys())
s=rc.reset('Compare animator handoff')
for l in 'AB':rc.append_collection(load('bird_rig_v0'),'BIRD_'+l)
before={l:fingerprint(bpy.data.objects['BIRD_'+l+'_rig']) for l in 'AB'}
s=rc.reset('Release checks');cols=[]
for l in 'AB':cols.append(rc.append_collection(load('bird2'),'BIRD_'+l))
for name in ('NEST','TUFT'):cols.append(rc.append_collection(load('nest'),name))
s.frame_set(600);bpy.context.view_layer.update()
print('Libraries',[(m.name,m.users) for m in bpy.data.libraries],'images',[(m.name,m.source,m.users) for m in bpy.data.images])
for items in (bpy.data.meshes,bpy.data.objects,bpy.data.materials,bpy.data.armatures,bpy.data.node_groups,bpy.data.collections):
    assert not any(m.library for m in items)
assert not any(m.source=='FILE' for m in bpy.data.images)
assert all(m.name.startswith('S9_') for m in bpy.data.materials if m.users)
assert all(m.name.startswith('S9_') for m in bpy.data.meshes if m.users)
assert all(m.name.startswith(('S9_','S7_feather')) for m in bpy.data.node_groups if m.users)
assert all(o.type!='MESH' or o.parent for o in bpy.data.objects if o.name!='TUFT')
tris=list(map(rc.tris,cols))
print('triangles',tris,flush=True)
assert sum(tris[:2])<=1057052 and sum(tris[2:])<=200000
for l,col in zip('AB',cols):
    r=bpy.data.objects['BIRD_'+l+'_rig']
    assert fingerprint(r)==before[l]
    assert len(r.pose.bones['root'].keys())==12
    for o in col.objects:
        if o.type=='MESH':
            assert o.parent==r and len(o.modifiers)==1 and o.modifiers[0].object==r
            assert all(v.groups for v in o.data.vertices)
            if o.data.shape_keys:
                assert all(f.driver.is_valid for f in o.data.shape_keys.animation_data.drivers)
                assert all(f.driver.variables[0].targets[0].id==r for f in o.data.shape_keys.animation_data.drivers)
    print(l,'matrices, lengths, parents, rotation modes, slider defaults match proxy',len(r.pose.bones))
    root=r.pose.bones['root']
    for f in range(11):
        t=f/10
        for side in SIDES:
            root['flap'+side]=t*86;root['fold'+side]=1-t
            r.pose.bones['ik_foot'+side].location.x=t*.004
        root['wing_sweep']=t*20
        for key in ('tail_fan','crest','blink','beak','breathe','fluff'):root[key]=t
        root['tail_pitch']=t*18
        r.pose.bones['body'].location.z=-.008*t
        r.update_tag();s.frame_set(602+f)
        p=r.pose.bones
        for side,sgn in SIDES.items():
            assert (p['ik_foot'+side].head-p['foot'+side].head).length<1e-5
            assert abs(p['wing_1'+side].rotation_euler.x-radians(sgn*t*86))<1e-5
            assert abs(p['wing_1'+side].rotation_euler.z-radians(sgn*t*20))<1e-5
        assert abs(p['tail'].rotation_euler.y-radians(t*18))<1e-5
        assert abs(p['beak_lower'].rotation_euler.y-radians(t*23))<1e-5
        assert abs(p['crest_1'].rotation_euler.y-radians(t*44))<1e-5
        for o in col.objects:
            if o.type!='MESH' or not o.data.shape_keys:continue
            for k in o.data.shape_keys.key_blocks[1:]:
                expected=4*t*(1-t) if k.name in ('Round','Reach') else min(1,max(0,(t-.16)*5)) if k.name=='Occlude' else t
                assert abs(k.value-expected)<.0001,(o.name,k.name,k.value,expected)
print('all sliders respond on both rigs')
tuft=bpy.data.objects['TUFT']
assert [k.name for k in tuft.data.shape_keys.key_blocks]==['Basis','squash','sway','spread']
assert all(k.value==0 for k in tuft.data.shape_keys.key_blocks[1:])
assert tuft.location.length<.00001
timings=[];prev=0
for f in range(286,320):
    start=time.perf_counter();s.frame_set(f);bpy.context.view_layer.update()
    n=rc.tris(cols[2]);timings.append(time.perf_counter()-start)
    if f<=289:assert n==0
    if f>=316:assert n==tris[2]
    assert n>=prev;prev=n
print('continuous monotone build through f316, max update including triangle check',max(timings))
for f in [1,507,508,514,573,610]:
    s.frame_set(f);bpy.context.view_layer.update()
    assert abs(bpy.data.objects['NEST_ctrl'].location.z-rc.NEST_BASE.z+.012*bpy.data.objects['CTRL']['nest_dip'])<1e-6
assert bpy.data.node_groups['S7_feather'].get('revision')==2
for l in 'AB':
    prefix='BIRD_'+l+'_'
    for side in ('.L','.R'):
        me=bpy.data.objects[prefix+'mantle'+side].data
        print(l,side,'pale tips',sum(v.color[0]>.4 for v in me.color_attributes['pigment'].data))
    print('Fuzz',l,len(bpy.data.objects[prefix+'fuzz'].data.polygons))
    assert len(bpy.data.objects[prefix+'catchlight'].data.vertices)==84
pairs=['bill','nares','claws','tarsi','tail','wing.L','wing.R']
def identity():
    return {o.name:(tuple(v.co[:] for v in o.data.vertices),tuple(tuple(v.vertices) for v in o.data.polygons)) for o in bpy.data.objects if o.type=='MESH' and o.name[7:] in pairs}
fresh=identity()
rc.reset('Verify film geometry')
for l in 'AB':rc.append_collection(load('bird'),'BIRD_'+l)
assert len(fresh)==14 and identity()==fresh
print('Bills, nares, claws, tarsi, tail, remiges match the locked birds vertex for vertex')
print('All checks passed')
