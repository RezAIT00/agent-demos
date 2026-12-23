"""side view strip of every pose collection. blender -b an_x.blend --python prev_an.py -- out.png [step]"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
a = sys.argv[sys.argv.index("--")+1:]; sc = bpy.context.scene; C = sorted([c for c in bpy.data.collections if c.name.startswith("pose_")], key=lambda c: c.name); y0 = 0; W = 0
big = max(max(o.dimensions) for c in C for o in c.objects)*1.12; HH = max(o.dimensions[2] for c in C for o in c.objects)*1.2
for c in C: 
    for ch in list(c.children): c.children.unlink(ch)
    if c.name in sc.collection.children: sc.collection.children.unlink(c)
    ob = sorted(c.objects, key=lambda o: o.name); st = max(1, len(ob)//6)
    for i, o in enumerate(ob[::st][:7]): q = o.copy(); q.location = (0, i*big, y0); sc.collection.objects.link(q); W = max(W, i+1)
    y0 -= HH
ws.gpu(sc, 24, (1500, int(1500*HH*len(C)/(W*big)))); ws.look(sc, el=35, az=250); cd = bpy.data.cameras.new("c"); cd.type = "ORTHO"; cd.ortho_scale = W*big; cam = bpy.data.objects.new("c", cd); cam.location = (60, (W-1)*big/2, HH*.45 - HH*(len(C)-1)/2); cam.rotation_euler = (math.pi/2, 0, math.pi/2); sc.collection.objects.link(cam); sc.camera = cam; sc.render.filepath = a[0]; bpy.ops.render.render(write_still=True); print("SHOT")
