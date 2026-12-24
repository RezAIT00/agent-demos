"""Shared Blender helpers. In your script:  import sys; sys.path.insert(0, 'core'); from common import *
Run from the project root through tools/q.py."""
import bpy, os, sys, math, json
from mathutils import Vector, Matrix, Quaternion, Euler
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def P(*a): return os.path.join(ROOT, *a)
def args(): return sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene
def gpu(scene=None):
    s = scene or bpy.context.scene; s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    s.cycles.device = 'GPU'; return s
def setup_render(scene=None, w=960, h=540, spp=48, denoise=True, bounces=8):
    s = gpu(scene); r = s.render; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.fps = 24
    c = s.cycles; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02
    c.use_denoising = denoise; c.denoiser = 'OPTIX'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = bounces; c.diffuse_bounces = 2; c.glossy_bounces = 4; c.transmission_bounces = 8; c.transparent_max_bounces = 12; c.volume_bounces = 0
    c.sample_clamp_indirect = 6; c.sample_clamp_direct = 0; c.caustics_reflective = False; c.caustics_refractive = False
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    return s
def coll(name, parent=None):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    par = parent or bpy.context.scene.collection
    if c.name not in par.children: par.children.link(c)
    return c
def append_collection(blend, name, link=False):
    with bpy.data.libraries.load(blend if os.path.isabs(blend) else P(blend), link=link) as (a, b):
        if name not in a.collections: raise KeyError(f"{name} not in {blend}: {a.collections}")
        b.collections = [name]
    c = b.collections[0]; bpy.context.scene.collection.children.link(c); return c
def publish(name, keep_objects=None):
    """Save the current file as publish/<name>.blend atomically (relative paths, compressed)."""
    out = P("publish", name + ".blend"); tmp = P("publish", f"_{name}_{os.getpid()}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True, relative_remap=True); os.replace(tmp, out); print("PUBLISHED", out)
def area(name, loc, target, size, power, color=(1, 1, 1), size_y=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.color = color; l.size = size
    if size_y: l.shape = 'RECTANGLE'; l.size_y = size_y
    o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
def camera(loc, target, lens=50, fstop=None, focus=None, name="CAM"):
    c = bpy.data.cameras.new(name); c.lens = lens; c.sensor_width = 36; c.clip_start = 0.001; c.clip_end = 500
    o = bpy.data.objects.new(name, c); bpy.context.scene.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus or (Vector(target) - Vector(loc)).length
    bpy.context.scene.camera = o; return o
def night_studio(center=(0, 0, 1), r=1.0, neutral=False):
    """Stand-in for the film light while you model: cold hard back/rim light, faint blue fill, warm lantern kick.
    r = rough radius of your object in metres. neutral=True gives a plain bright studio for checking form."""
    s = bpy.context.scene; w = bpy.data.worlds.new("W"); s.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); c = Vector(center)
    if neutral:
        bg.inputs[0].default_value = (.5, .5, .5, 1); bg.inputs[1].default_value = .5
        area("K", c + Vector((-2, -3, 3)) * r, c, 2 * r, 220 * r * r); return
    bg.inputs[0].default_value = (.010, .017, .03, 1); bg.inputs[1].default_value = 1
    area("BACK", c + Vector((1.2, 3.2, 2.6)) * r, c, 1.6 * r, 420 * r * r, (.62, .78, 1), 0.5 * r)
    area("RIM", c + Vector((-3.0, 1.6, 1.2)) * r, c, 1.2 * r, 160 * r * r, (.55, .72, 1))
    area("WARM", c + Vector((3.0, -1.0, .2)) * r, c, .8 * r, 45 * r * r, (1, .50, .18))
    area("FILL", c + Vector((-1.5, -4, 1.5)) * r, c, 4 * r, 28 * r * r, (.6, .75, 1))
def render(path):
    s = bpy.context.scene; path = path if os.path.isabs(path) else P(path); os.makedirs(os.path.dirname(path), exist_ok=True)
    s.render.image_settings.file_format = 'PNG'; s.render.filepath = path; bpy.ops.render.render(write_still=True); print("STILL", path)
