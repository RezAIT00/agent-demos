p='work/CAM/previz.py'; s=open(p).read()
a=s.index("    bpy.context.view_layer.update(); dg ="); b=s.index("    out = bpy.data.collections.new(\"FZ_\"")
s=s[:a]+'''    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); buckets = {}; todo = {}
    names = {o.name for o in co.all_objects if not o.hide_render}
    for i in dg.object_instances:
        o = i.object.original; root = i.parent.original if i.is_instance and i.parent else o
        if root.name in names and o.type in ('MESH', 'CURVE') and o.name in bpy.data.objects: todo.setdefault(o.name, []).append(np.array(i.matrix_world))
    for nm, mats in todo.items():
        ob = bpy.data.objects[nm]; oe = ob.evaluated_get(dg); me = oe.to_mesh(); n = len(me.vertices)
        if n and len(me.polygons):
            v = np.empty(n * 3, 'f'); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get("vertices", t)
            m = next((x for x in ob.data.materials if x), None); k = m.name if m else "none"; b = buckets.setdefault(k, [[], [], 0])
            for M in mats: b[0].append(v @ M[:3, :3].T + M[:3, 3]); b[1].append(t + b[2]); b[2] += n
        oe.to_mesh_clear()
'''+s[b:]
open(p,'w').write(s)
p='work/CAM/shots.py'; s=open(p).read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("dt = keys(N, {0: .006, 6: .005, 12: .0024, 54: .0020}, 1.2)","dt = np.where(np.arange(N + 2) < 6, .006, .0010)")
r("lin(N, .50, .56, 0, .5), lin(N, -.86, -.92, 0, .5), keys(N, {1: .075, 7: .07, 14: .085, 54: .13}, 3)","lin(N, .42, .47, 0, .5), lin(N, -.76, -.81, 0, .5), keys(N, {1: .055, 7: .05, 14: .055, 54: .085}, 3)")
r('45, 4.5, FOOT','40, 4.5, FOOT')
open(p,'w').write(s)
p='work/CAM/build.py'; s=open(p).read()
r("def write():\n","def write(theirs=('S06',)):\n    \"\"\"theirs = shots whose owner writes the camera; kept untouched once their file is not mine\"\"\"\n    old = json.load(open(os.path.join(R, 'core/shots.json')))\n    for k in theirs:\n        f = os.path.join(R, f'core/cams/{k}.json')\n        if os.path.exists(f) and k in old and 'owner' in old[k]: SHOTS[k] = {a: b for a, b in old[k].items() if a != 'start'}; CAMS.pop(k)\n")
r("def dof(name, frames, extra=0.05):\n","def dof(name, frames, extra=0.05):\n    if name not in CAMS: return\n")
open(p,'w').write(s)
