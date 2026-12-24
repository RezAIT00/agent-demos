p='work/CAM/previz.py'; s=open(p).read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r('''def rainy(''','''def freeze(co):
    """live rig -> plain static meshes (previz only), merged per colour"""
    import numpy as np
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); new = []; buckets = {}
    for i in dg.object_instances:
        o = i.object
        if o.type not in ('MESH', 'CURVE') : continue
        root = i.parent.original if i.is_instance else o.original
        if root.name not in co.all_objects or root.hide_render: continue
        try: me = o.to_mesh()
        except Exception: continue
        if me is None or not len(me.polygons): continue
        m = next((x for x in o.original.data.materials if x), None) if o.original.data else None; k = m.name if m else "none"
        n = len(me.vertices); v = np.empty(n * 3, 'f'); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); M = np.array(i.matrix_world); v = v @ M[:3, :3].T + M[:3, 3]
        me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get("vertices", t)
        b = buckets.setdefault(k, [[], [], 0]); b[0].append(v); b[1].append(t + b[2]); b[2] += n; o.to_mesh_clear()
    out = bpy.data.collections.new("FZ_" + co.name); bpy.context.scene.collection.children.link(out)
    for k, (vs, ts, n) in buckets.items():
        v = np.concatenate(vs); t = np.concatenate(ts); me = bpy.data.meshes.new("FZ_" + k); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype('f').ravel())
        me.loops.add(len(t)); me.loops.foreach_set("vertex_index", t); me.polygons.add(len(t) // 3); me.polygons.foreach_set("loop_start", np.arange(0, len(t), 3, dtype='i')); me.update(calc_edges=True); me.shade_smooth()
        if k in bpy.data.materials: me.materials.append(bpy.data.materials[k])
        out.objects.link(bpy.data.objects.new("FZ_" + k, me))
    print("FROZE", co.name, len(co.all_objects), "objects", sum(b[2] for b in buckets.values()), "verts")
    for o in list(co.all_objects): bpy.data.objects.remove(o)
    return out
def rainy(''')
r("            if sid == \"S05\" and w","            co = freeze(co)\n            if sid == \"S05\" and w")
r('''p.add_argument("--final"''','''p.add_argument("--range"); p.add_argument("--final"''')
r("else range(1, N + 1, a.step)","else (range(int(a.range.split('-')[0]), min(N, int(a.range.split('-')[1])) + 1, a.step) if a.range else range(1, N + 1, a.step))")
open(p,'w').write(s)
p='work/CAM/animatic.sh'; s=open(p).read()
r("rm" if False else "mkdir -p $D $D/log","mkdir -p $D $D/log; rm -f $D/log/*")
r('else print' if False else "        else: print('MISSING',f)\n","        else: miss+=1\n"); r("L=[]\n","L=[]; miss=0\n"); r("print(len(L),'frames')","print(len(L),'frames,',miss,'missing')")
r("$PY work/CAM/shots.py || exit 1","$PY work/CAM/shots.py | head -1 || exit 1")
open(p,'w').write(s)
