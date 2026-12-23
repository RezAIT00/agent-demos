"""seconds per 1080p frame on the real path, film settings against cheaper ones. blender -b cc.blend --python times.py -- cc az,el f f f ..."""
import sys, os, time, math; R = r"{{FOLDER}}"; sys.path[:0] = [os.path.join(R, "world"), os.path.join(R, "lib")]
import bpy, numpy as np, wscommon as ws, envlib; from mathutils import Matrix, Vector
a = sys.argv[sys.argv.index("--")+1:]; cc, sun, fr = a[0], a[1], [float(v) for v in a[2:]]; ws.low_priority(); sc = bpy.context.scene; ws.gpu(sc, 64, (1920, 1080)); sc.render.use_persistent_data = True; FILM = sun == "film"; sys.path[:0] = [os.path.join(R, "countries/ke/src")]; import filmcam as FC; az, el = FC.view(cc, fr[0])[2:] if FILM else [float(v) for v in sun.split(",")]; envlib.use(sc, az=az, el=el, sun=5.5, sky=.07, clouds=False); cy = sc.cycles; cy.volume_biased = True
for c in bpy.data.collections:
    if c.library is None and c.name == cc + "_FAR": c.hide_render = True
P_ = np.load(os.path.join(R, f"countries/{cc}/assets/cam.npy"))
A = dict(samples=64, adaptive_threshold=.02, max_bounces=6, diffuse_bounces=2, glossy_bounces=3, transmission_bounces=5, transparent_max_bounces=24); B = dict(samples=48, adaptive_threshold=.02, max_bounces=6, diffuse_bounces=2, glossy_bounces=3, transmission_bounces=5, transparent_max_bounces=24)          # film setting
def cam(f):
    c = P_[int(np.argmin(np.abs(P_[:, 0] - f)))]; q = ws.camera("SHOOT", list(c[1:4]), list(c[4:7]), float(c[7])); d = (Vector(c[4:7]) - Vector(c[1:4])).to_track_quat("-Z", "Y").to_matrix().to_4x4(); q.matrix_world = Matrix.Translation(Vector(c[1:4])) @ d @ Matrix.Rotation(math.radians(-c[8]), 4, "Z"); sc.camera = q; sc.frame_set(int(f))
    if FILM: q.matrix_world, q.data.lens = FC.view(cc, f)[:2]
def shot(f, nm, k, save):
    for u, v in k.items(): setattr(cy, u, v)
    sc.render.filepath = os.path.join(R, f"countries/{cc}/stills/t_{int(f)}_{nm}.png"); t = time.time(); cam(f); bpy.ops.render.render(write_still=save); return time.time() - t
for i, f in enumerate(fr):          # every number holds one real step of the film: new frame, new positions, render
    if not i: shot(f - 2, "w", B, False)
    b0 = shot(f - 1, "w", B, False); b = shot(f, "B", B, True); a_ = shot(f + 1, "w", A, False); again = shot(f + 1, "w", A, False); print(f"TIME {cc} {int(f)}: 48 spp {b:.1f} s ({b0:.1f}), 64 spp {a_:.1f} s, of that scene update {max(a_ - again, 0):.1f} s", flush=True)
