"""several test shots in one Blender run. blender -b x.blend --python multi.py -- PREFIX RES SPP [env] name:pos:look:lens[:frame[:az,el[:exp]]] ...   (cam=NAME instead of pos uses that camera)"""
import sys, os, time; R = r"{{FOLDER}}"; sys.path[:0] = [os.path.join(R, "world"), os.path.join(R, "lib")]
import bpy, wscommon as ws
def vram():
    import subprocess
    try: o = subprocess.run(["typeperf", "-sc", "1", rf"\GPU Process Memory(pid_{os.getpid()}*)\Dedicated Usage"], capture_output=True, text=True, timeout=25).stdout; return " VRAM " + " ".join(f"{float(v.strip(chr(34)))/2**20:.0f}MB" for l in o.splitlines() if l.startswith('"') and "PDH" not in l for v in l.split(",")[1:])
    except Exception as e: return f" VRAM ? {e}"
a = sys.argv[sys.argv.index("--")+1:]; pre, res, spp = a[:3]; a = a[3:]; env = a[0] == "env"; a = a[1:] if env else a
a = [q for x in a for q in (open(os.path.join(R, x[1:]), encoding="utf-8").read().split() if x.startswith("@") else [x])]      # @file = list of shots, read when the job starts
ws.low_priority(); sc = bpy.context.scene; ws.gpu(sc, int(spp), tuple(int(v) for v in res.split("x"))); sc.render.use_persistent_data = True; last = None
sc.cycles.transparent_max_bounces = 24          # as in world/assemble.py
if os.environ.get("CPU"): sc.cycles.device = "CPU"; sc.render.threads_mode = "FIXED"; sc.render.threads = int(os.environ["CPU"]); sc.cycles.denoiser = "OPENIMAGEDENOISE"; sc.cycles.denoising_use_gpu = False
for s in a:
    f = s.split(":"); f += [""]*(8-len(f))
    if f[1].startswith("film="):                                    # name:film=ke:1240  -> camera AND sun of the frozen flight at that scene frame, seen from this land
        import json, math; from mathutils import Quaternion, Vector
        e = json.load(open(os.path.join(R, "flight/flight_scene.json")))[int(f[2])-1]; w = e["wedges"][["jp", "eg", "is", "br", "us", "in", "au", "ke"].index(f[1][5:])]; q_ = Quaternion(w[3:7]); qi = q_.inverted(); c = e["cam"]
        cam = ws.camera("SHOOT", (0, 0, 0), (0, 1, 0), c[7]); M_ = (qi @ Quaternion(c[3:7])).to_matrix().to_4x4(); M_.translation = qi @ (Vector(c[:3]) - Vector(w[:3])); cam.matrix_world = M_; f[1] = "cam=SHOOT"; f[4] = f[2]
        f[5] = f"{(e['sun_az'] + math.degrees(2*math.atan2(q_.z, q_.w))) % 360:.1f},{e['sun_el']:.1f}"; print("FILM", f[0], "sun", f[5], "cam", [round(v, 1) for v in M_.translation], "lens", round(c[7], 1), flush=True)
    big = f[7] or f"{res}@{spp}"; wh, sp_ = big.split("@"); sc.render.resolution_x, sc.render.resolution_y = [int(v) for v in wh.split("x")]; sc.cycles.samples = int(sp_); lk = (f[5] or "285,14", f[6] or "0")
    if lk != last:
        dark = lk[0].startswith("N"); az, el = [float(v) for v in lk[0].lstrip("N").split(",")]; last = lk
        for o in [o for o in bpy.data.objects if o.name.endswith("_NIGHT")]: o["night"] = 1.0 if dark else 0.0; o.update_tag()
        if env: import envlib; envlib.use(sc, az=az, el=el, sun=0.0 if dark else 5.5, sky=.006 if dark else .07, exposure=float(lk[1]), clouds=bool(os.environ.get("CLOUDS")))
        else: ws.look(sc, az=az, el=el, exposure=float(lk[1]))
    if f[1].startswith("path="):                                    # name:path=au:1100  -> the real camera of that frame
        import numpy as np, math; from mathutils import Matrix, Vector
        c = np.load(os.path.join(R, f"countries/{f[1][5:]}/assets/cam.npy")); c = c[int(np.argmin(np.abs(c[:, 0] - float(f[2]))))]; f[4] = f[2]; cam = ws.camera("SHOOT", list(c[1:4]), list(c[4:7]), float(c[7])); f[1] = "cam=SHOOT"
        d = (Vector(c[4:7]) - Vector(c[1:4])).to_track_quat("-Z", "Y").to_matrix().to_4x4(); cam.matrix_world = Matrix.Translation(Vector(c[1:4])) @ d @ Matrix.Rotation(math.radians(-c[8]), 4, "Z")
    if f[1].startswith("fold="):                                    # name:fold=au:1588 -> the film camera of that scene frame seen from this land, lit by the core
        import json; from mathutils import Quaternion, Vector
        cc = f[1][5:]; e = json.load(open(os.path.join(R, "flight/flight_scene.json")))[int(f[2])-1]; w = e["wedges"][["jp", "eg", "is", "br", "us", "in", "au", "ke"].index(cc)]; qi = Quaternion(w[3:7]).inverted(); L = lambda p: qi @ (Vector(p) - Vector(w[:3]))
        c = e["cam"]; cam = ws.camera("SHOOT", (0, 0, 0), (0, 1, 0), c[7]); cam.matrix_world = (qi @ Quaternion(c[3:7])).to_matrix().to_4x4(); cam.matrix_world.translation = L(c[:3]); cam.data.lens = c[7]; f[4] = f[2]; f[1] = "cam=SHOOT"
        lo = bpy.data.objects.get("CORE_L") or bpy.data.objects.new("CORE_L", bpy.data.lights.new("CORE_L", "POINT")); lo.name in sc.collection.objects or sc.collection.objects.link(lo); lo.location = L(e["core_pos"]); lo.data.energy = 4.0e6*e["core_power"]*lo.location.length**2/700**2; lo.data.color = (1, .72, .42); lo.data.shadow_soft_size = 45; print("FOLD cam", [round(v, 1) for v in cam.matrix_world.translation], "core", [round(v) for v in lo.location])
    sc.frame_set(int(f[4] or 1)); sc.camera = bpy.data.objects[f[1][4:]] if f[1].startswith("cam=") else ws.camera("SHOOT", *[[float(v) for v in q.split(",")] for q in f[1:3]], float(f[3] or 24))
    wide = f[0].startswith("w_")                                      # w_name = seen from outside: FAR twins, no NEAR, no CUT
    for c_ in bpy.data.collections:
        if c_.library is None and c_.name[2:] in ("_NEAR", "_CUT", "_FAR"): c_.hide_render = (c_.name.endswith("_FAR") != wide)
    sc.render.filepath = os.path.join(R, pre + f[0] + ".png"); t = time.time(); bpy.ops.render.render(write_still=True); print(f"SHOT {f[0]} {time.time()-t:.1f}s" + (vram() if f[7] else ""), flush=True)
