"""Take the clock out of scatters and crowds that stand too far from the camera to be seen moving.
A geometry node tree with Scene Time is worked out again, and all its instances are sent to the renderer again, in every frame (agent 1, 22 Dec).
At the end of a build:   import a4still; a4still.finish('us', cam_positions, keep=('us_trf','us_mules'))
Objects of <cc>_MAIN whose tree reads the time get a copy of the tree with a fixed time ('<tree>_STILL'). Those closer to the camera than `near` metres move on
in <cc>_NEAR and leave a still twin in <cc>_FAR. What starts with a name in `keep` (traffic, trains, boats: visible from 200 m) stays as it is, `to_near` goes to NEAR only (birds).
22 Dec 05:00: people inside crowds and scatters (people.blend) have a clock of their own; sources like that are now swapped for still copies ('st_<name>') as well.
Note: nothing is spared by default, falling water neither (its points are random numbers, not places, so the distance to the camera means nothing: put W.fall names in `keep`). Whatever has to go on moving in MAIN must be in `keep` (traffic, trains, boats, distant walkers, mules, elephants). Check with shared/a4alive.py.
Test: blender -b X.blend --python shared/a4still.py -- us"""
import bpy,numpy as np,json,os,sys
def _clock(t,seen=()): return t is not None and t not in seen and any(n.bl_idname=='GeometryNodeInputSceneTime' or n.bl_idname=='GeometryNodeGroup' and _clock(n.node_tree,(*seen,t)) for n in t.nodes)
def _refs(md):
    """objects and collections a geometry node modifier takes its instances from: its inputs and what is set inside the tree"""
    out=[]
    for i in md.node_group.interface.items_tree:
        if i.item_type=='SOCKET' and i.in_out=='INPUT' and i.socket_type in('NodeSocketCollection','NodeSocketObject'):
            v=getattr(getattr(md.properties.inputs,i.identifier,None),'value',None)
            if v is not None: out.append(v)
    def walk(t,seen):
        for n in t.nodes:
            for k in n.inputs:
                v=getattr(k,'default_value',None)
                if isinstance(v,(bpy.types.Object,bpy.types.Collection)) and not k.is_linked: out.append(v)
            if n.bl_idname=='GeometryNodeGroup' and n.node_tree and n.node_tree not in seen: seen.add(n.node_tree);walk(n.node_tree,seen)
    walk(md.node_group,{md.node_group});return out
def _alive(v,_c={}):
    """does this source object or collection move by itself (people from people.blend play their walk with a clock of their own)?"""
    k=(v.bl_rna.identifier,v.name_full)
    if k not in _c:
        _c[k]=False;_c[k]=any(_alive(o) for o in v.all_objects) if isinstance(v,bpy.types.Collection) else any(m.type=='NODES' and m.node_group and (_clock(m.node_group) or any(_alive(q) for q in _refs(m) if q is not v)) for m in v.modifiers)
    return _c[k]
def _stillsrc(v,frame,done,log):
    """the same source without a clock. All names get the same prefix, so 'pick instance' counts them in the same order"""
    if v is None or not _alive(v): return v
    k=('src',v.bl_rna.identifier,v.name_full)
    if k in done: return done[k]
    if isinstance(v,bpy.types.Collection):
        c=done[k]=bpy.data.collections.new('st_'+v.name)
        for o in v.objects: c.objects.link(_stillobj(o,frame,done,log))
        for q in v.children: c.children.link(_stillsrc(q,frame,done,log) if _alive(q) else q)
        c.use_fake_user=False;return c
    done[k]=_stillobj(v,frame,done,log);return done[k]
def _stillobj(o,frame,done,log):
    k=('obj',o.name_full)
    if k not in done:
        t=done[k]=o.copy();t.name='st_'+o.name
        for m in t.modifiers:
            if m.type=='NODES' and m.node_group and (_clock(m.node_group) or any(_alive(q) for q in _refs(m))): _swap(t,m,m.node_group,frame,done,log)
    return done[k]
def _still(t,frame,done):
    if t.name in done: return done[t.name]
    c=t.copy();c.name=t.name+'_STILL';done[t.name]=c
    for n in c.nodes:
        for k in n.inputs:
            v=getattr(k,'default_value',None)
            if isinstance(v,(bpy.types.Object,bpy.types.Collection)) and _alive(v): k.default_value=_stillsrc(v,frame,done,print)
    for n in list(c.nodes):
        if n.bl_idname=='GeometryNodeGroup' and n.node_tree and (_clock(n.node_tree) or _inner(n.node_tree)): n.node_tree=_still(n.node_tree,frame,done)
        elif n.bl_idname=='GeometryNodeInputSceneTime':
            for o,v in((n.outputs['Seconds'],frame/30.),(n.outputs['Frame'],float(frame))):
                to=[l.to_socket for l in o.links]
                if to:
                    k=c.nodes.new('ShaderNodeValue');k.outputs[0].default_value=v
                    for s in to: c.links.new(k.outputs[0],s)
            c.nodes.remove(n)
    return c
def _inner(t): return any(isinstance(getattr(k,'default_value',None),(bpy.types.Object,bpy.types.Collection)) and _alive(k.default_value) or n.bl_idname=='GeometryNodeGroup' and n.node_tree and _inner(n.node_tree) for n in t.nodes for k in n.inputs)
def _dist(o,P):
    n=len(o.data.vertices) if o.type=='MESH' else 0
    if not n: q=np.array([o.matrix_world.translation[:]])
    else: v=np.empty(n*3,np.float32);o.data.vertices.foreach_get('co',v);M=np.array(o.matrix_world);q=v.reshape(-1,3)[::max(1,n//3000)]@M[:3,:3].T+M[:3,3]
    return float(min(np.sqrt(((q[:,None]-p[None])**2).sum(-1)).min() for p in np.array_split(P,max(1,len(P)//60))))
def _swap(o,md,g,frame,done,log):
    ids=[i.identifier for i in g.interface.items_tree if i.item_type=='SOCKET' and i.in_out=='INPUT' and i.socket_type!='NodeSocketGeometry'];I=md.properties.inputs;val={}
    for i in ids:
        try: x=getattr(I,i);val[i]=(x.value,getattr(x,'type',None),getattr(x,'attribute_name',None))
        except AttributeError: pass
    md.node_group=_still(g,frame,done);I=md.properties.inputs
    for i,(v,t,a) in val.items():
        x=getattr(I,i)
        try:
            if t is not None: x.type=t
            if a: x.attribute_name=a
            x.value=_stillsrc(v,frame,done,log) if isinstance(v,(bpy.types.Object,bpy.types.Collection)) else v
        except (AttributeError,TypeError) as e: log('a4still: input not kept',o.name,i,e)
def _sway(md,g):
    for i in g.interface.items_tree:
        if i.name=='Sway': return float(getattr(md.properties.inputs,i.identifier).value)
    return 1.
def finish(cc,P,near=(('A2_SCATTER',45.),('WS_FALL',250.),('',90.)),keep=(),to_near=(),frame=None,log=print):
    """far from the camera: clock out, in place. Near it: the moving one goes to <cc>_NEAR and a still twin (same meshes) to <cc>_FAR, which the film shows whenever NEAR is off."""
    P=np.asarray(P,float);bpy.context.view_layer.update();done={};k=m=0;frame=bpy.context.scene.frame_current if frame is None else frame
    W=bpy.data.collections[f'WEDGE_{cc}'];FAR=bpy.data.collections.get(f'{cc}_FAR');NEAR=bpy.data.collections[f'{cc}_NEAR']
    if FAR is None: FAR=bpy.data.collections.new(f'{cc}_FAR');W.children.link(FAR)
    def move(o):
        for u in list(o.users_collection): u.objects.unlink(o)
        NEAR.objects.link(o)
    for o in list(bpy.data.collections[f'{cc}_MAIN'].all_objects):
        if o.library or o.name.startswith(tuple(keep) or ('\n',)): continue
        if o.name.startswith(tuple(to_near) or ('\n',)): move(o);m+=1;continue
        md=next((q for q in o.modifiers if q.type=='NODES' and q.node_group and (_clock(q.node_group) or any(_alive(v) for v in _refs(q)))),None)
        if md is None: continue
        g=md.node_group;src=any(_alive(v) for v in _refs(md));d=_dist(o,P);lim=next(v for a,v in near if g.name.startswith(a));lim=max(lim,90.) if src else lim
        if d<lim and (src or _sway(md,g)>0):
            t=o.copy();t.name=o.name+'_still';FAR.objects.link(t);move(o);_swap(t,next(q for q in t.modifiers if q.name==md.name),g,frame,done,log);m+=1
        else: _swap(o,md,g,frame,done,log);k+=1
    left=[o.name for o in(*bpy.data.collections[f'{cc}_MAIN'].all_objects,*FAR.all_objects) if any(q.type=='NODES' and _clock(q.node_group) for q in o.modifiers)]
    log('a4still: clock taken out of',k,'objects,',m,'near ones moved to NEAR with a still twin in FAR; still on the clock in MAIN:',left);return left
KEEP=dict(us=('us_trf','us_trd','us_train','us_buckets','us_rafts','us_mules','us_spring','us_creek','us_lipspray'),**{'in':('in_trf','in_boats','in_wakes','in_train')});TON=dict(us=('us_birds',),**{'in':('in_i_flock',)})
if __name__=='__main__':
    R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));cc=sys.argv[sys.argv.index('--')+1];C=json.load(open(f'{R}/countries/{cc}/cache/cam.json'));C=C['camera'] if isinstance(C,dict) else C
    def cnt():
        dg=bpy.context.evaluated_depsgraph_get();dg.update();H={};
        for i in dg.object_instances:
            if i.is_instance: p=i.parent.original.name;q=i.matrix_world.translation;a=H.setdefault(p,[0,0.,0.]);a[0]+=1;a[1]+=q.x;a[2]+=q.z
        return H
    a=cnt();finish(cc,[c['pos'] for c in C],keep=KEEP[cc],to_near=TON[cc]);b=cnt();bad=[(k,a[k][0],b.get(k,[0])[0]) for k in a if a[k][0]!=b.get(k,[0])[0]];mv=[(k,round(abs(a[k][1]-b[k][1])/a[k][0],3)) for k in a if k in b and abs(a[k][1]-b[k][1])/a[k][0]>.05]
    print('STILL instances',sum(v[0] for v in a.values()),sum(v[0] for q,v in b.items() if not q.endswith('_still')),'different count',bad[:9],'moved',mv[:9])
