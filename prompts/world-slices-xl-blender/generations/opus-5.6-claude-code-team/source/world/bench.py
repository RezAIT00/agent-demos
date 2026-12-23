"""Timing of the real scene. python tools/ws.py gpu --exclusive -- blender -b --factory-startup --python world/bench.py -- main 1920x1080 "f=60 spp=1;f=60 spp=24;f=61 spp=24 hide=WS_SLICE_DUST"
keys: f spp persist mb tree denoise noise bounces hide=a,b (objects by prefix) save=name"""
import sys, os, time
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H]
import assemble as A, bpy, wscommon as ws
layer, res, cases = sys.argv[sys.argv.index("--") + 1:][:3]; T = time.time(); ws.fresh(); sc = bpy.context.scene; F = A.flight(os.environ.get("FLIGHT")); ONLY = os.environ.get("ONLY"); A.main_layer(F, ONLY.split(",") if ONLY else None, use=[int(x[2:]) for x in cases.replace(";", " ").split() if x.startswith("f=")]) if layer == "main" else A.sky_layer(F); A.camera(F); A.settings(layer, tuple(map(int, res.split("x"))), 24); print("SETUP", round(time.time() - T, 1), flush=True)
hid = {}
for c in cases.split(";"):
    k = dict(x.split("=") for x in c.split()); cy = sc.cycles; A.go(F[int(k["f"]) - 1]); cy.samples = int(k.get("spp", 24)); cy.adaptive_threshold = float(k.get("noise", .02)); sc.render.use_persistent_data = k.get("persist", "1") == "1"; sc.render.use_motion_blur = k.get("mb", "1") == "1"; cy.use_light_tree = k.get("tree", "1") == "1"; cy.use_denoising = k.get("denoise", "1") != "0"
    cy.denoiser = "OPTIX" if k.get("denoise") == "optix" else "OPENIMAGEDENOISE"; cy.denoising_use_gpu = True; cy.max_bounces = int(k.get("bounces", 6)); cy.seed = int(k.get("seed", 0)); cy.use_adaptive_sampling = k.get("adapt", "1") == "1"
    for o, v in hid.items(): o.hide_render = v
    hid = {}
    for p in filter(None, k.get("hide", "").split(",")):
        for o in bpy.data.objects:
            if o.name.startswith(p) and not o.library: hid[o] = o.hide_render; o.animation_data and setattr(o.animation_data, "action", o.animation_data.action); [setattr(fc, "mute", True) for fc in (o.animation_data.action.layers[0].strips[0].channelbags[0].fcurves if o.animation_data and o.animation_data.action else []) if fc.data_path == "hide_render"]; o.hide_render = True
    sc.render.filepath = os.path.join(A.RT, "renders", "bench", f"{layer}_{k.get('save', 'x')}_{int(k['f']):04d}.exr"); t = time.time(); bpy.ops.render.render(write_still="save" in k); print("BENCH", c, "->", round(time.time() - t, 1), "s", A.mem(), flush=True)
