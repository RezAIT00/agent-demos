"""Last step of a build: nothing may stick out past the cut faces or the rim. finish(cc, gz, clip) looks at every scattered copy, crowd module
and instance; reach up to `push` metres = moved inside (and back onto the ground), more = removed. clip = own static meshes that are cut off at the faces.
Also turns the raw normal in own tree bark copies into object space (CONTRACT 10)."""
import bpy,bmesh,math,numpy as np
H=math.radians(22.5);N1=np.array([math.cos(H),-math.sin(H)]);N0=np.array([-math.cos(H),-math.sin(H)])
_hull={}
def _pts(o):
    k=o.data.as_pointer()
    if k not in _hull:
        n=len(o.data.vertices);q=np.empty(n*3,'f');o.data.vertices.foreach_get('co',q);q=q.reshape(-1,3)
        if n>400: a=np.linspace(0,2*np.pi,49)[:-1];D=np.concatenate([np.stack([np.cos(a),np.sin(a),0*a+e],1) for e in(-.6,0,.6)]);q=q[np.unique(np.argmax(q@D.T,0))]
        _hull[k]=q
    return _hull[k]
def over(p):
    """how far the points reach out, and the move that brings them back"""
    a,b=(p[:,:2]@N1).max(),(p[:,:2]@N0).max();r=np.hypot(p[:,0],p[:,1]);i=int(r.argmax());c=r[i]-1200.;m=np.zeros(2)
    if a>.2: m-=N1*(a+.15)
    if b>.2: m-=N0*(b+.15)
    if c>.2: m-=p[i,:2]/r[i]*(c+.15)
    return max(a,b,c),m
def _fix_bark():
    for m in bpy.data.materials:
        if m.library or not m.node_tree: continue
        t=m.node_tree
        for l in [l for l in t.links if l.from_node.type=='NEW_GEOMETRY' and l.from_socket.name=='Normal' and l.to_node.type!='VECT_TRANSFORM']:
            v=t.nodes.new('ShaderNodeVectorTransform');v.vector_type='NORMAL';v.convert_from='WORLD';v.convert_to='OBJECT';to=l.to_socket;fr=l.from_socket;t.links.new(fr,v.inputs[0]);t.links.new(v.outputs[0],to);print('bark normal in object space',m.name)
def finish(cc,gz=None,clip=(),push=6.,skip=(),keep=()):
    _fix_bark();_hull.clear();n1=n2=0
    for nm in clip:
        o=bpy.data.objects.get(nm)
        if o is None: print('EDGE no',nm);continue
        bm=bmesh.new();bm.from_mesh(o.data)
        for n in(N0,N1): bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,0),plane_no=(*n,0),clear_outer=True)
        bm.to_mesh(o.data);bm.free()
    own={o.name:o for k in('MAIN','FAR','NEAR','CUT') if bpy.data.collections.get(f'{cc}_{k}') for o in bpy.data.collections[f'{cc}_{k}'].all_objects if not o.name.startswith(tuple(skip) or ('\\0',))}
    for run in range(3):
        bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();W={};O={}
        for i in dg.object_instances:
            o=i.object
            if o.type!='MESH' or not len(o.data.vertices): continue
            root=(i.parent if i.is_instance else o).original;rn=root.name
            if rn not in own: continue
            pt=i.is_instance and root.type=='MESH' and 'a2p' in root.data.attributes
            if not pt and not(rn.startswith('crd_') or root.type=='EMPTY'): continue
            if not pt and (root.animation_data or root.parent): continue
            M=np.array(i.matrix_world);p=_pts(o)@M[:3,:3].T+M[:3,3];d,m=over(p)
            if d<=.2: continue
            if pt:
                j=[q for q in i.persistent_id if q!=2147483647][-1];D=W.setdefault(rn,{});e=D.get(j)
                if e is None or d>e[0]: D[j]=(d,m)
            elif d>O.get(rn,(0,))[0]: O[rn]=(d,m)
        if not W and not O: break
        for rn,D in W.items():
            me=own[rn].data;q=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',q);q=q.reshape(-1,3);kill=[]
            for j,(d,m) in D.items():
                if d>push or run==2: kill.append(j);continue
                a=q[j].copy();q[j,:2]+=m;n1+=1
                if gz is not None: q[j,2]+=float(np.ravel(gz(q[j:j+1,0],q[j:j+1,1]))[0])-float(np.ravel(gz(a[None,0],a[None,1]))[0])
            me.vertices.foreach_set('co',q.ravel());me.attributes['a2p'].data.foreach_set('vector',q.ravel())
            if kill: bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table();bmesh.ops.delete(bm,geom=[bm.verts[j] for j in kill],context='VERTS');bm.to_mesh(me);bm.free();n2+=len(kill)
            me.update();own[rn].update_tag();print('EDGE',rn,'moved',len(D)-len(kill),'removed',len(kill),'reach',round(max(d for d,_ in D.values()),1))
        for rn,(d,m) in O.items():
            o=own[rn]
            if d<=push*2: o.location.x+=float(m[0]);o.location.y+=float(m[1]);n1+=1;print('EDGE object',rn,'moved',round(d,1))
            else: print('EDGE object LEFT',rn,round(d,1))
    print(f'[{cc}] edge: moved {n1}, removed {n2}')
def trim(cc,names,lim=.25):
    """own static meshes of the deep faces: whatever reaches past the slab is pressed back to `lim` metres outside the plane"""
    for k in('MAIN','FAR','NEAR','CUT'):
        c=bpy.data.collections.get(f'{cc}_{k}')
        for o in(c.all_objects if c else ()):
            if o.type!='MESH' or o.library or o.data.library or not o.name.startswith(tuple(names)) or not len(o.data.vertices): continue
            q=np.empty(len(o.data.vertices)*3,'f');o.data.vertices.foreach_get('co',q);M=np.array(o.matrix_world);p=q.reshape(-1,3)@M[:3,:3].T+M[:3,3];big=0.
            for n in(N0,N1): d=p[:,:2]@n-lim;h=d>0;big=max(big,float(d.max())+lim);p[h,:2]-=d[h,None]*n
            r=np.hypot(p[:,0],p[:,1]);d=r-1200.-lim;h=d>0;big=max(big,float(d.max())+lim);p[h,:2]*=((1200.+lim)/r[h])[:,None]
            if big>lim+.05: o.data.vertices.foreach_set('co',((p-M[:3,3])@np.linalg.inv(M[:3,:3]).T).astype('f').ravel());o.data.update();print('EDGE trimmed',o.name,'reach was',round(big,2))
