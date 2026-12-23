"""blender -b master.blend --python blockout.py -- [step] [percent] [outdir] [f0] [f1]   cheap Workbench render of the whole film"""
import bpy, sys, os
a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
step = int(a[0]) if a else 4; pct = int(a[1]) if len(a) > 1 else 25; out = a[2] if len(a) > 2 else r"{{FOLDER}}/seat01/tests/block"
f0 = int(a[3]) if len(a) > 3 else 1; f1 = int(a[4]) if len(a) > 4 else 720
s = bpy.context.scene; os.makedirs(out, exist_ok=True)
for f in os.listdir(out):
    if f.endswith(".png"): os.remove(os.path.join(out, f))
s.render.engine = "BLENDER_WORKBENCH"; sh = s.display.shading
sh.light = "STUDIO"; sh.color_type = "MATERIAL"; sh.show_shadows = True; sh.shadow_intensity = 0.55; sh.show_cavity = True; sh.cavity_type = "BOTH"
sh.show_object_outline = False
try: sh.use_dof = True
except Exception as e: print(e)
s.display.light_direction = (-0.5, -0.45, 0.75); s.display.render_aa = "8"
for m in bpy.data.materials:                      # viewport colour from the shader so that Workbench shows something sensible
    if m.node_tree:
        b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if b and not b.inputs["Base Color"].is_linked: m.diffuse_color = b.inputs["Base Color"].default_value
        elif m.name.startswith("M_enamel_white"): m.diffuse_color = (.6, .58, .52, 1)
        elif "yellow" in m.name: m.diffuse_color = (.7, .4, .03, 1)
        elif "rust" in m.name: m.diffuse_color = (.3, .1, .03, 1)
        else: m.diffuse_color = (.12, .125, .13, 1)
s.world.color = (0.25, 0.28, 0.33) if s.world else None
s.view_settings.view_transform = "Standard"
for o in bpy.data.objects:                        # mist cards are see-through in Cycles but solid here
    if o.name.startswith("MIST_") or "mist" in o.name.lower():
        if o.animation_data: o.animation_data_clear()
        o.hide_render = True
s.render.resolution_percentage = pct; s.render.image_settings.file_format = "PNG"; s.render.use_motion_blur = False
s.render.use_stamp = True
for k in ("date", "time", "render_time", "camera", "scene", "filename", "memory", "hostname", "lens", "marker"):
    if hasattr(s.render, "use_stamp_" + k): setattr(s.render, "use_stamp_" + k, False)
s.render.use_stamp_frame = True; s.render.stamp_font_size = 14
s.use_nodes = False if hasattr(s, "use_nodes") else None
s.render.use_compositing = False; s.render.use_sequencer = False
for i, f in enumerate(range(f0, f1 + 1, step)):
    s.frame_set(f); s.render.filepath = "%s/b_%04d.png" % (out, i); bpy.ops.render.render(write_still=True)
print("BLOCKOUT", i + 1, "frames")
