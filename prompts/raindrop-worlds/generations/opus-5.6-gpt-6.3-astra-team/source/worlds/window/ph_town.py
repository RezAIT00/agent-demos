"""placeholder: a town inside a ball, as a 360 panorama (until insideout's real one exists)"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import math, random, numpy as np
from mathutils import Vector, Matrix
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.world = bpy.data.worlds.new("w"); rnd = random.Random(4)
def mat(c, e=0., r=.5):
    m = bpy.data.materials.new("m"); b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*c, 1); b.inputs["Roughness"].default_value = r
    b.inputs["Emission Color"].default_value = (*c, 1); b.inputs["Emission Strength"].default_value = e; return m
M = [mat((.32, .22, .15)), mat((.035, .06, .10), r=.3), mat((1., .52, .16), 9.), mat((.45, .33, .22)), mat((.10, .045, .03), r=.35), mat((.02, .10, .14), r=.05), mat((1, .75, .4), 25.)]
def house(w, d, h, roof, wall):
    v, f, k = [], [], []
    def quad(p, m): n = len(v); v.extend(p); f.append(tuple(range(n, n+len(p)))); k.append(m)
    x, y = w/2, d/2; R = h+w*.75
    for sx in (-1, 1): quad([(sx*x, -y, -1), (sx*x, y, -1), (sx*x, y, h), (sx*x, -y, h)], wall)
    for sy in (-1, 1): quad([(-x, sy*y, -1), (x, sy*y, -1), (x, sy*y, h), (0, sy*y, R), (-x, sy*y, h)], wall)
    o = .5
    for sx in (-1, 1): quad([(sx*(x+o), -y-o, h-o*1.4), (sx*(x+o), y+o, h-o*1.4), (0, y+o, R+.15), (0, -y-o, R+.15)], roof)
    nx = max(1, int(d/2.4)); nz = max(1, int(h/3))
    for sx in (-1, 1):
        for i in range(nx):
            for j in range(nz):
                if rnd.random() < .62: cy = -y+(i+.5)*d/nx; cz = 1.6+j*3; quad([(sx*(x+.06), cy-.55, cz-.7), (sx*(x+.06), cy+.55, cz-.7), (sx*(x+.06), cy+.55, cz+.8), (sx*(x+.06), cy-.55, cz+.8)], 2)
    for sy in (-1, 1):
        for i in range(max(1, int(w/2.6))):
            for j in range(nz+1):
                if rnd.random() < .62: cx = (i+.5)/max(1, int(w/2.6))*w*.8-w*.4; cz = 1.6+j*3; quad([(cx-.5, sy*(y+.06), cz-.7), (cx+.5, sy*(y+.06), cz-.7), (cx+.5, sy*(y+.06), cz+.8), (cx-.5, sy*(y+.06), cz+.8)], 2)
    cx = rnd.uniform(-.3, .3)*w; cy = rnd.uniform(-.4, .4)*d
    for a, b in ((-.5, 0), (.5, 0), (0, -.5), (0, .5)): t = (-b, a); quad([(cx+a+t[0], cy+b+t[1], h), (cx+a-t[0], cy+b-t[1], h), (cx+a-t[0], cy+b-t[1], R+2), (cx+a+t[0], cy+b+t[1], R+2)], 3)
    me = bpy.data.meshes.new("h"); me.from_pydata(v, [], f); [me.materials.append(m) for m in M]; me.polygons.foreach_set("material_index", k); return me
kit = [house(rnd.uniform(6, 11), rnd.uniform(8, 16), rnd.uniform(5, 12), rnd.choice([1, 1, 4]), rnd.choice([0, 3])) for _ in range(30)]
R = 110; col = s.collection
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=R); b = bpy.context.object; b.data.materials.append(mat((.10, .085, .075), r=.25))
def place(me, lat, lon, spin, sc=1.):
    p = Vector((math.cos(lat)*math.cos(lon), math.cos(lat)*math.sin(lon), math.sin(lat))); z = -p; x = z.cross(Vector((0, 0, 1))) if abs(p.z) < .98 else Vector((1, 0, 0)); x.normalize(); y = z.cross(x)
    m = Matrix((x, y, z)).transposed().to_4x4() @ Matrix.Rotation(spin, 4, "Z"); m.translation = p*R; o = bpy.data.objects.new("h", me); o.matrix_world = m @ Matrix.Scale(sc, 4); col.objects.link(o); return o
rows = 38
for i in range(rows):
    lat = -math.pi/2+(i+.5)/rows*math.pi; n = int(2*math.pi*math.cos(lat)*R/12.5)
    if abs(lat-.25) < .045: continue                      # canal
    for j in range(n):
        lon = (j+rnd.uniform(-.12, .12))/max(n, 1)*2*math.pi
        if n > 20 and j % 11 == 0: continue
        place(rnd.choice(kit), lat, lon, (0 if i % 2 else math.pi/2)+rnd.uniform(-.12, .12), rnd.uniform(.85, 1.2))
        if rnd.random() < .35:
            o = place(bpy.data.meshes.get("lamp") or (lambda: (bpy.ops.mesh.primitive_ico_sphere_add(radius=.55, subdivisions=2), setattr(bpy.context.object.data, "name", "lamp"), bpy.context.object.data.materials.append(M[6]), bpy.context.object.data)[-1])(), lat, lon+.04, 0); o.location *= .955
# towers
for k in range(9):
    h = house(9, 9, rnd.uniform(28, 44), 4, 3); place(h, rnd.uniform(-1.1, 1.1), rnd.uniform(0, 6.28), rnd.uniform(0, 3))
bpy.ops.mesh.primitive_ico_sphere_add(radius=5, subdivisions=5); bpy.context.object.data.materials.append(mat((1, .62, .22), 60.)); bpy.context.object.visible_shadow = False
l = bpy.data.objects.new("p", bpy.data.lights.new("p", "POINT")); l.data.energy = 1.6e6; l.data.color = (1, .62, .3); l.data.shadow_soft_size = 5; col.objects.link(l)
c = bpy.data.objects.new("c", bpy.data.cameras.new("c")); col.objects.link(c); s.camera = c; c.location = (-46, 8, -14); c.rotation_euler = (math.pi/2, 0, -math.pi/2)
quick(s, 100, 96); s.render.resolution_x, s.render.resolution_y = 3072, 1536; c.data.type = "PANO"; c.data.panorama_type = "EQUIRECTANGULAR"
im = s.render.image_settings; im.file_format = "OPEN_EXR"; im.color_depth = "16"; im.color_mode = "RGB"; s.render.filepath = os.path.join(HERE, "ph", "insideout_pano.exr"); bpy.ops.render.render(write_still=True)
im.file_format = "PNG"; im.color_depth = "8"; bpy.data.images["Render Result"].save_render(os.path.join(HERE, "ph", "insideout_pano.png")); print("FRAME pano ok")
