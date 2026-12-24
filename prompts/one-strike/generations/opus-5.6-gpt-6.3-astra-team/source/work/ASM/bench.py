"""Noise / flicker bench. -- OUTDIR NAME  frames  setting=value ...   Saves linear npy-able EXR of a 960x540 full frame at 100% pixels crop."""
import sys, os, time, json; sys.path.insert(0, "core")
import shot; from common import *
a = args(); out, name, frames = P(a[0]), a[1], [int(x) for x in a[2].split(",")]; kv = dict(x.split("=", 1) for x in a[3:])
src = kv.pop("scene", "stress"); crop = kv.pop("crop", ".35,.3,.65,.6")
if src == "stress":
    import random
    reset(); S = shot.Shot("S09"); s = S.scene; S.env(); A = S.samurai("A", "CLASH"); B = S.samurai("B", "CLASH")
    def bump(m, sc, d, r0, r1):
        nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = sc; n.inputs["Detail"].default_value = 6
        bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Distance"].default_value = d; nt.links.new(n.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs[0], b.inputs["Normal"])
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs[3].default_value, mr.inputs[4].default_value = r0, r1; nt.links.new(n.outputs[0], mr.inputs[0]); nt.links.new(mr.outputs[0], b.inputs["Roughness"])
    wa = S.mat("ST_a", (.02, .02, .025), .2); wb = S.mat("ST_b", (.16, .015, .01), .2); bump(wa, 60, .002, .08, .5); bump(wb, 60, .002, .08, .5)
    if bpy.data.materials.get("FB_water"): bump(bpy.data.materials["FB_water"], 6, .02, .02, .1)
    for c, m in ((A, wa), (B, wb)):
        for o in c.all_objects:
            if o.type == 'MESH': o.data.materials.clear(); o.data.materials.append(m)
    gl = S.mat("ST_glass", (1, 1, 1), 0, 0); next(n for n in gl.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs["Transmission Weight"].default_value = 1; next(n for n in gl.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs["IOR"].default_value = 1.33
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1); me = bpy.context.object.data; bpy.ops.object.shade_smooth(); me.materials.append(gl); bpy.context.object.hide_render = True
    r = random.Random(3)
    for i in range(2500):
        o = bpy.data.objects.new("ST_drop", me); s.collection.objects.link(o); R = r.uniform(.004, .016); p = (r.uniform(-2, 2), r.uniform(-1.6, 1.6), r.uniform(.1, 2.4)); o.scale = (R, R, R * 1.1); S.key(o, "location", {0: p, 158: (p[0], p[1], p[2] - .12)})
    S.camera(); S.look()
    if "save" in kv: shot.settings(S, 64, 1, final=True); s["shot"] = "S09"; bpy.ops.wm.save_as_mainfile(filepath=P(kv["save"])); print("FROZEN"); sys.exit()
elif src.endswith(".blend"): bpy.ops.wm.open_mainfile(filepath=P(src)); S = shot.Shot(bpy.context.scene.get("shot", "S09")); s = S.scene = bpy.context.scene
else: S = shot.build(src); s = S.scene
runs = [x for x in name.split("+")]                       # several variants in one Blender: name = a+b+c, settings  a.samples=64
for nm in runs:
    shot.settings(S, 64, 1, final=True); c = s.cycles
    haze = [o for o in s.objects if "haze" in o.name.lower()]; glass = [m for m in bpy.data.materials if m.name.startswith("ST_glass")]
    for o in haze: o.hide_render = False
    for m in glass: next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs["Roughness"].default_value = 0
    for k, v in kv.items():
        if "." in k:
            w, k = k.split(".", 1)
            if w != nm: continue
        try: v = json.loads(v)
        except Exception: pass
        if k == "nohaze":
            for o in haze: o.hide_render = True
            continue
        if k == "rough":
            for m in glass: next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs["Roughness"].default_value = v
            continue
        tgt = s.render if hasattr(s.render, k) and not hasattr(c, k) else c; setattr(tgt, k, v)
    r = s.render; r.use_border = r.use_crop_to_border = True; x0, y0, x1, y1 = map(float, crop.split(",")); r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    shot.fmt(s, "exr"); ts = []
    for f in frames:
        s.frame_set(f); r.filepath = f"{out}/{nm}_{f:04d}.exr"; t = time.time(); bpy.ops.render.render(write_still=True); ts.append(time.time() - t)
    print("BENCH", nm, " ".join(f"{t:.2f}" for t in ts), flush=True)
