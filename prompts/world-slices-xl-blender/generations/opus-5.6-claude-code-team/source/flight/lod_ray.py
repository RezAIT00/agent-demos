"""Does the light copy of a land look like the full one? Depth pictures from the real film cameras (Cycles on the CPU, 1 sample, one plain material), MAIN + FAR only. Run by flight/lod_diff.py, once in countries/<cc>/<cc>.blend, once in world/cache/lod/<cc>.blend.
blender -b <file> --python flight/lod_ray.py -- cc=eg out=<file.npz> frames=1481,2160 [w=480]      ask=<file.npz> names the objects at given points instead"""
import bpy, json, sys, os, time, numpy as np, OpenImageIO as oiio
from mathutils import Matrix, Vector, Quaternion
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = dict(a.split("=", 1) for a in sys.argv[sys.argv.index("--") + 1:]); cc = A["cc"]; W = int(A.get("w", 480)); HH = W * 9 // 16; t0 = time.time()
F = json.load(open(R + "/flight/flight.json")); F = {e["f"]: e for e in (F if isinstance(F, list) else F["frames"])}; K = ("jp", "eg", "is", "br", "us", "in", "au", "ke").index(cc); sc = bpy.context.scene; who = os.path.basename(os.path.dirname(bpy.data.filepath)); fr = [int(x) for x in A["frames"].split(",")]
for c in list(sc.collection.children): sc.collection.children.unlink(c)
for o in list(sc.collection.objects): sc.collection.objects.unlink(o)
for n in (cc + "_MAIN", cc + "_FAR"):
    if n in bpy.data.collections: sc.collection.children.link(bpy.data.collections[n])
def volume(m): o = next((n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL"), None) if m and m.node_tree else None; return bool(o and o.inputs["Volume"].is_linked and not o.inputs["Surface"].is_linked)
for o in bpy.data.objects:
    if o.type == "VOLUME" or (o.type == "MESH" and any(volume(s.material) for s in o.material_slots)):
        try: o.hide_render = True
        except Exception: pass
sc.frame_set(int(round(F[fr[len(fr) // 2]]["scene_frame"]))); cam = bpy.data.objects.new("LODCAM", bpy.data.cameras.new("LODCAM")); sc.collection.objects.link(cam); cam.rotation_mode = "QUATERNION"; cam.data.clip_start, cam.data.clip_end, cam.data.sensor_width = .1, 30000, 36; sc.camera = cam      # one moment for all frames: both files stand the same
if "thin" in A:                                                                         # self test: thin one mesh the old way
    n, k = A["thin"].split(":"); d = bpy.data.objects[n].modifiers.new("d", "DECIMATE"); d.ratio = float(k)
def place(f): e = F[f]; w = e["wedges"][K]; M = (Matrix.Translation(w[:3]) @ Quaternion(w[3:7]).to_matrix().to_4x4()).inverted() @ (Matrix.Translation(e["cam"][:3]) @ Quaternion(e["cam"][3:7]).to_matrix().to_4x4()); cam.location, cam.rotation_quaternion = M.translation, M.to_quaternion(); cam.data.lens = e["cam"][7]; return M
if "ask" in A:
    q = np.load(A["ask"]); dg = bpy.context.evaluated_depsgraph_get(); out = {}
    for f, x, y in q["p"]:
        M = place(int(f)); k = 36. / F[int(f)]["cam"][7]; ok, h, _, _, ob, _ = sc.ray_cast(dg, M.translation, (M.to_3x3() @ Vector((((x + .5) / W - .5) * k, (HH / 2 - y - .5) / W * k, -1))).normalized()); n = ob.name if ok else "(nothing)"; out.setdefault((int(f), n), 0); out[(int(f), n)] += 1
    for (f, n), v in sorted(out.items(), key=lambda t: -t[1])[:12]: print("LODASK", cc, who, f"film {f}: {n} at {v} of the asked points")
    sys.exit()
r = sc.render; r.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = 1; sc.cycles.use_denoising = sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 0; sc.cycles.pixel_filter_type = "BOX"; sc.cycles.filter_width = .01; r.use_motion_blur = r.use_compositing = r.use_sequencer = False; r.use_persistent_data = True; r.threads_mode, r.threads = "FIXED", 6
r.resolution_x, r.resolution_y, r.resolution_percentage = W, HH, 100; r.image_settings.media_type = "MULTI_LAYER_IMAGE"; r.image_settings.file_format = "OPEN_EXR_MULTILAYER"; r.image_settings.color_depth = "32"; r.use_simplify = False; vl = sc.view_layers[0]; vl.use_pass_z = True; vl.material_override = bpy.data.materials.new("LODPLAIN")
for v in sc.view_layers: v.use = v == vl
Z = []
for f in fr:
    place(f); p = A["out"][:-4] + "_z.exr"; r.filepath = p; bpy.ops.render.render(write_still=True); i = oiio.ImageInput.open(p); z = None; j = 0
    while i.seek_subimage(j, 0):
        s = i.spec(); c = next((k for k, n in enumerate(s.channelnames) if n.endswith("Depth.Z") or n.endswith("Depth.V") or n == "Z"), None)
        if c is not None: z = np.asarray(i.read_image(j, 0, c, c + 1, oiio.FLOAT)).reshape(s.height, s.width)
        j += 1
    i.close(); Z.append(np.where(z > 29000, 0, z).astype(np.float32)); print("LODRAY", cc, who, f, round(time.time() - t0, 1), "s", int((Z[-1] > 0).sum()), "points hit", flush=True)
np.savez_compressed(A["out"], f=fr, z=np.array(Z)); print("LODDONE", cc, who, len(Z), "frames", round(time.time() - t0, 1), "s", flush=True)
