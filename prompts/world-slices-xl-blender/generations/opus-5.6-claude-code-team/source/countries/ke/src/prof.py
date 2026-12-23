"""where the render time of a frame goes. blender -b cc.blend --python prof.py -- cc frame az,el   : 1080p 64 spp on the real path, once as it is and once without each group"""
import sys, os, time, math, re; R = r"{{FOLDER}}"; sys.path[:0] = [os.path.join(R, "world"), os.path.join(R, "lib")]
import bpy, numpy as np, wscommon as ws, envlib; from mathutils import Matrix, Vector
cc, fr, sun = sys.argv[sys.argv.index("--")+1:]; ws.low_priority(); sc = bpy.context.scene; ws.gpu(sc, 64, (1920, 1080)); sc.render.use_persistent_data = True; sc.cycles.transparent_max_bounces = 24; az, el = [float(v) for v in sun.split(",")]; envlib.use(sc, az=az, el=el, sun=5.5, sky=.07, clouds=False)
for c in bpy.data.collections:
    if c.library is None and c.name == cc + "_FAR": c.hide_render = True
c = np.load(os.path.join(R, f"countries/{cc}/assets/cam.npy")); c = c[int(np.argmin(np.abs(c[:, 0] - float(fr))))]; cam = ws.camera("SHOOT", list(c[1:4]), list(c[4:7]), float(c[7])); d = (Vector(c[4:7]) - Vector(c[1:4])).to_track_quat("-Z", "Y").to_matrix().to_4x4(); cam.matrix_world = Matrix.Translation(Vector(c[1:4])) @ d @ Matrix.Rotation(math.radians(-c[8]), 4, "Z"); sc.camera = cam; sc.frame_set(int(float(fr))); sc.render.filepath = os.path.join(R, f"status/agent5/prof_{cc}.png")
obs = [o for o in sc.objects if o.library is None and not o.hide_render]
def go(nm):
    t = time.time(); bpy.ops.render.render(write_still=nm == "all"); print(f"PROF {cc} {fr} {nm}: {time.time()-t:.1f}s", flush=True)
go("warm up"); go("all")
G = dict(volumes=[o for o in obs if o.type == "VOLUME" or any(m and m.use_nodes and any(n.type.startswith("PRINCIPLED_VOLUME") or n.type.startswith("VOLUME") for n in m.node_tree.nodes) for m in (o.data.materials if o.type == "MESH" else []))])
for nm, rx in (("grass", r"grass|reed|tuft|sedge"), ("trees", r"acacia|tree|forest|gum|palm|bush|shrub|croton"), ("water", r"river|water|splash|foam|sea|fall"), ("animals", r"wilde|zebra|herd|march|gnu|animal|flam|gazel|hippo|croc|roo|bird|flock"), ("people and buildings", r"crowd|people|town|vill|lodge|tea|house|city|sub")): G[nm] = [o for o in obs if re.search(rx, o.name, re.I) and o not in G["volumes"]]
for nm, l in G.items():
    if not l: continue
    for o in l: o.hide_render = True
    print("  hides", len(l), [o.name for o in l][:14]); go("without " + nm)
    for o in l: o.hide_render = False
