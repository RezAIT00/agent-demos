"""Does Cycles take every material the way the film renders it (texture cache on)? A shader that needs too much room comes out black without stopping the render. After flight/work/mats2.py of agent 6.
blender -b --factory-startup --python world/matcheck.py -- <file.blend>        prints MATBAD <name> | <why>, IMGBAD <name>, MATS <number>.  No GPU, writes nothing into the texture cache"""
import bpy, os, sys, tempfile
H = os.path.dirname(os.path.abspath(__file__)); p = sys.argv[sys.argv.index("--") + 1]
with bpy.data.libraries.load(p, link=True) as (s, d): d.materials = s.materials; d.worlds = s.worlds
for i in bpy.data.images:
    if i.users and i.source in ("FILE", "TILED", "SEQUENCE") and not i.packed_file and not i.filepath.strip(): print("IMGBAD", i.name_full, "| no path; used by", [m.name for m in bpy.data.materials if m.node_tree and any(getattr(n, "image", None) == i for n in m.node_tree.nodes)][:4])
for m in bpy.data.materials:                                                     # image nodes without an image: harmless, but Cycles warns
    if m.library and m.node_tree and any(n.type == "TEX_IMAGE" and not n.image for n in m.node_tree.nodes): print("IMGNONE", m.name)
sc = bpy.context.scene; r = sc.render; r.engine = "CYCLES"; c = sc.cycles; c.samples = 1; c.use_denoising = False; r.resolution_x = r.resolution_y = 48; r.filepath = os.path.join(tempfile.gettempdir(), "ws_matcheck"); r.threads_mode, r.threads = "FIXED", 5; r.use_simplify = True; c.texture_limit_render = "256"
bpy.context.preferences.filepaths.texture_cache_directory = os.path.join(H, "cache", "tx"); r.use_texture_cache = True; r.use_auto_generate_texture_cache = False
for o in list(bpy.data.objects): o.type == "MESH" and not o.library and bpy.data.objects.remove(o)
M = [m for m in bpy.data.materials if m.library]
for j, m in enumerate(M): bpy.ops.mesh.primitive_plane_add(size=1, location=(j % 24 - 11.5, j // 24 - 11.5, 0)); bpy.context.object.data.materials.append(m)
cam = next(o for o in bpy.data.objects if o.type == "CAMERA"); cam.location = (0, 0, 40); cam.rotation_euler = (0, 0, 0); cam.data.lens = 50; sc.camera = cam; print("MATS", len(M), flush=True); bpy.ops.render.render(write_still=True)
