"""which objects blink: blender -b x.blend --python blame.py -- <pattern> a b   (rays through a 108x135 grid tell what lies under each blinking pixel)"""
import bpy, sys, numpy as np, re, collections
sys.path.insert(0, r"{{FOLDER}}\shared"); import ramgate; ramgate.enter(heavy=False)
from mathutils import Vector
pat, a, b = sys.argv[sys.argv.index("--")+1:][:3]; a, b = int(a), int(b); s = bpy.context.scene
def load(f):
    im = bpy.data.images.load(bpy.path.abspath(pat % f)); im.colorspace_settings.name = "Non-Color"; w, h = im.size; p = np.empty(w*h*4, "f4"); im.pixels.foreach_get(p); p = p.reshape(h, w, 4)[:, :, :3]@np.array([.299, .587, .114])*255; bpy.data.images.remove(im); return p[:540, :432]
G = [load(i) for i in range(a, b+1)]; tot = collections.Counter(); area = collections.Counter(); n = 0
for o in s.objects:
    if o.hide_render or any(c.hide_render for c in o.users_collection) or o.name.startswith(("PORTAL", "RW_")): o.hide_viewport = True
for i in range(0, len(G)-2, 2):
    B = np.minimum(np.abs(G[i+1]-G[i]), np.abs(G[i+1]-G[i+2]))*(np.sign(G[i+1]-G[i]) == np.sign(G[i+1]-G[i+2])); f = a+i+1; s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); M = s.camera.matrix_world; k = 18./s.camera.data.lens; C = M.translation.copy()
    for y in range(2, 540, 5):
        for x in range(2, 432, 5):
            d = (M.to_3x3()@Vector(((x/432*2-1)*k*.8, (y/540*2-1)*k, -1))).normalized(); hit, p, nn, idx, o, _ = s.ray_cast(dg, C, d); key = "sky"
            if hit:
                nm = re.sub(r"[._]?\d+$", "", o.name); mt = ""
                try: mt = o.evaluated_get(dg).data; mt = mt.materials[mt.polygons[idx].material_index].name if mt.materials else ""
                except Exception: mt = "?"
                key = re.sub(r"[_.]?\d+$", "", nm)+" / "+mt+(" near" if (p-C).length < 22 else " mid" if (p-C).length < 45 else " far")
            v = float(B[y-2:y+3, x-2:x+3].mean()); st = float((B[y-2:y+3, x-2:x+3] > 40).mean()); tot[key] += st; area[key] += 1; n += 1
T = sum(tot.values()); print("BLAME total strong per frame %.1f%%" % (100*T/n))
for k_, v in tot.most_common(26): print("BLAME %-52s %5.1f%% of the blinking, %4.1f%% of the picture, blinks %.0f%%" % (k_, 100*v/T, 100*area[k_]/n, 100*v/area[k_]))
