"""low preview clip along the real path. blender -b cc.blend --python clip.py -- cc f0 f1 step WxH spp az,el   -> countries/<cc>/stills/clip/f_####.jpg"""
import sys, os, time, math; R = r"{{FOLDER}}"; sys.path[:0] = [os.path.join(R, "world"), os.path.join(R, "lib")]
import bpy, numpy as np, wscommon as ws, envlib; from mathutils import Matrix, Vector
cc, f0, f1, st, wh, spp, sun, *base = sys.argv[sys.argv.index("--")+1:]; base = float(base[0]) if base else float(f0); FILM = sun == "film"; sun = "285,14" if FILM else sun; sys.path[:0] = [os.path.join(R, "countries/ke/src")]; import filmcam as FC; ws.low_priority(); sc = bpy.context.scene; ws.gpu(sc, int(spp), tuple(int(v) for v in wh.split("x"))); sc.render.use_persistent_data = True; az, el = [float(v) for v in sun.split(",")]; envlib.use(sc, az=az, el=el, sun=5.5, sky=.07, clouds=False)
c = np.load(os.path.join(R, f"countries/{cc}/assets/cam.npy")); cam = ws.camera("CLIP", list(c[0, 1:4]), list(c[0, 4:7]), 24); sc.camera = cam; out = os.path.join(R, f"countries/{cc}/stills/clip"); os.makedirs(out, exist_ok=True); sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 90
sc.render.use_motion_blur = False; t0 = time.time(); f = float(f0); n = 0
while f <= float(f1) + 1e-6:
    q = np.array([np.interp(f, c[:, 0], c[:, k]) for k in range(1, 9)]); d = (Vector(q[3:6]) - Vector(q[:3])).to_track_quat("-Z", "Y").to_matrix().to_4x4(); cam.matrix_world = Matrix.Translation(Vector(q[:3])) @ d @ Matrix.Rotation(math.radians(-q[7]), 4, "Z"); cam.data.lens = q[6]
    if FILM: M_, cam.data.lens, az_, el_ = FC.view(cc, round(f)); cam.matrix_world = M_; envlib.use(sc, az=az_, el=el_, sun=5.5, sky=.07, clouds=False)
    sc.frame_set(int(f), subframe=f - int(f)); sc.render.filepath = os.path.join(out, f"f_{int(round((f - base)/float(st))) + 1:04d}.jpg"); bpy.ops.render.render(write_still=True); n += 1; f += float(st)
    if n % 25 == 0: print(f"CLIP {cc} {n} frames {time.time()-t0:.0f}s", flush=True)
print("CLIP done", n, round(time.time()-t0), "s", flush=True)
