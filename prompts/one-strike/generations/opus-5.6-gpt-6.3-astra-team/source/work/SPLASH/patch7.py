p='shots/S05.py';s=open(p).read()
s=s.replace("def cut_hole(","""def mist(S, name, npz, mat, off, msf=1.0):
    \"\"\"ballistic satellite drops, position a pure function of the frame. msf = ms per film frame, off = film frame of sim ms 0\"\"\"
    d = np.load(npz); n = len(d['p']); me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', d['p'].ravel())
    for k, t in (('v0', 'FLOAT_VECTOR'), ('b', 'FLOAT'), ('r', 'FLOAT'), ('w', 'FLOAT')):
        a = me.attributes.new(k, t, 'POINT'); a.data.foreach_set('vector' if t == 'FLOAT_VECTOR' else 'value', (d['v'] if k == 'v0' else d[k]).ravel())
    o = bpy.data.objects.new(name, me); S.scene.collection.objects.link(o); g = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    g.interface.new_socket("Geometry", in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket("Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry'); N, L = g.nodes.new, g.links.new
    def M(op, a, b=None):
        q = N("ShaderNodeMath"); q.operation = op
        for i, v in enumerate((a, b)):
            if v is None: continue
            if hasattr(v, "is_output"): L(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[0]
    def A(nm, t='FLOAT'):
        q = N("GeometryNodeInputNamedAttribute"); q.data_type = t; q.inputs["Name"].default_value = nm; return q.outputs[0]
    gi = N("NodeGroupInput"); t = N("GeometryNodeInputSceneTime"); age = M('SUBTRACT', M('MULTIPLY', M('SUBTRACT', t.outputs["Frame"], float(off)), msf), A('b')); sec = M('MULTIPLY', age, .001)
    sc = N("ShaderNodeVectorMath"); sc.operation = 'SCALE'; L(A('v0', 'FLOAT_VECTOR'), sc.inputs[0]); L(sec, sc.inputs["Scale"]); cz = N("ShaderNodeCombineXYZ"); L(M('MULTIPLY', M('MULTIPLY', sec, sec), -4.905), cz.inputs[2])
    ad = N("ShaderNodeVectorMath"); L(sc.outputs[0], ad.inputs[0]); L(cz.outputs[0], ad.inputs[1]); sp = N("GeometryNodeSetPosition"); L(gi.outputs[0], sp.inputs[0]); L(ad.outputs[0], sp.inputs["Offset"])
    ps = N("GeometryNodeInputPosition"); xy = N("ShaderNodeSeparateXYZ"); L(ps.outputs[0], xy.inputs[0]); grow = M('MINIMUM', M('MAXIMUM', M('MULTIPLY', age, .7), 0.), 1.); vis = M('MULTIPLY', grow, M('GREATER_THAN', xy.outputs[2], .001))
    ico = N("GeometryNodeMeshIcoSphere"); ico.inputs["Radius"].default_value = 1; ico.inputs["Subdivisions"].default_value = 3; sm = N("GeometryNodeSetShadeSmooth"); L(ico.outputs[0], sm.inputs[0]); mt = N("GeometryNodeSetMaterial"); L(sm.outputs[0], mt.inputs[0]); mt.inputs["Material"].default_value = mat
    wob = M('MULTIPLY', M('SINE', M('ADD', M('MULTIPLY', age, .55), A('w'))), .16); R = M('MULTIPLY', A('r'), vis); sv = N("ShaderNodeCombineXYZ"); L(M('MULTIPLY', R, M('ADD', 1., wob)), sv.inputs[0]); L(M('MULTIPLY', R, M('SUBTRACT', 1., M('MULTIPLY', wob, .5))), sv.inputs[1]); L(M('MULTIPLY', R, M('SUBTRACT', 1., M('MULTIPLY', wob, .5))), sv.inputs[2])
    ip = N("GeometryNodeInstanceOnPoints"); L(sp.outputs[0], ip.inputs["Points"]); L(mt.outputs[0], ip.inputs["Instance"]); L(sv.outputs[0], ip.inputs["Scale"]); ou = N("NodeGroupOutput"); L(ip.outputs[0], ou.inputs[0])
    md = o.modifiers.new(name, 'NODES'); md.node_group = g; return o

def cut_hole(""",1)
s=s.replace("    S.camera(camera_file(o)); \n","""    mp = P(o.get("mist", "work/SPLASH/mist05.npz"))
    if os.path.exists(mp):
        import rain; q = mist(S, "SPLASH_mist", mp, rain.water_glass("SPLASH_drop"), 4); q.location = sp.location; q.rotation_euler = sp.rotation_euler; q["wet"] = "none"
    S.camera(camera_file(o))
""",1)
open(p,'w').write(s)
