"""what is at this spot of the picture? blender -b x.blend --python pick.py -- frame,x,y frame,x,y ...  (x,y 0..1 from the top left)"""
import bpy, sys
from mathutils import Vector
s = bpy.context.scene; cam = s.camera; s.render.resolution_x, s.render.resolution_y = 1080, 1350
for a in sys.argv[sys.argv.index("--")+1:]:
    f, x, y = a.split(","); s.frame_set(int(f)); x, y = float(x), float(y); dg = bpy.context.evaluated_depsgraph_get(); fr = cam.data.view_frame(scene=s); m = cam.matrix_world; res = {}
    for dx in (-.02, -.01, 0, .01, .02):
        for dy in (-.02, -.01, 0, .01, .02):
            X, Y = x+dx, y+dy; q = fr[3].lerp(fr[0], X).lerp(fr[2].lerp(fr[1], X), Y); r = s.ray_cast(dg, m.translation+m.to_3x3() @ q.normalized()*.3, (m.to_3x3() @ q).normalized())
            if r[0]: me = r[4].evaluated_get(dg).data; mt = me.materials[me.polygons[r[3]].material_index].name if len(me.materials) and r[3] < len(me.polygons) else "?"; k = (r[4].name, mt, round((r[1]-m.translation).length), round(r[1].length)); res[k] = res.get(k, 0)+1
    print("PICK", a, sorted(res.items(), key=lambda t: -t[1])[:6])
