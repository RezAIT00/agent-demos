"""many stills from one load: blender -b file.blend --python shared/gen/shots.py -- outdir spec... ; spec = name:x,y,z:lx,ly,lz:lens[:frame[:roll]] ; or name:@frame (from handoff.json of --cc=jp) or name:#frame (the camera of the film)
options --night=1 --nightfrom=NAME (night from this spec on) --res=960x540 --spp=40 --az= --el= --exp= --cc= --cpu=6 (render on the processor, through ws.py cpu)
--vram=1 (or --vram=name,name) : renders every spec (or only these) twice, without and with NEAR and CUT, and prints the GPU memory of this process for both (MB)"""
import sys, os, json, time
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.dirname(H), os.path.join(os.path.dirname(os.path.dirname(H)), "lib")]
import bpy, wscommon as ws
a = sys.argv[sys.argv.index("--") + 1:]; o = dict(x[2:].split("=") for x in a if x.startswith("--")); sp = [x for x in a if not x.startswith("--")]
ws.low_priority(); sc = bpy.context.scene; ws.gpu(sc, int(o.get("spp", 40)), tuple(int(v) for v in o.get("res", "960x540").split("x")))
ho = {}; MEMX = []
sc.cycles.transparent_max_bounces = 96          # as in the film, or layered mist turns black
if "cpu" in o: sc.cycles.device = "CPU"; sc.render.threads_mode = "FIXED"; sc.render.threads = int(o["cpu"]); sc.cycles.denoising_use_gpu = False          # when the card is taken: ws.py cpu ... --cpu=6
STAT = []; bpy.app.handlers.render_stats.append(lambda *q: STAT.append(str(q[-1])) if "Mem" in str(q[-1]) else None)
def _poll():                                                        # dedicated memory of THIS process only (the card is shared with other jobs)
    import subprocess
    p = subprocess.Popen(["powershell", "-NoProfile", "-Command", f"while(1){{ $c = Get-Counter '\\GPU Process Memory(pid_{os.getpid()}_*)\\Dedicated Usage' -ErrorAction SilentlyContinue; if($c){{ [int](($c.CounterSamples | Measure-Object CookedValue -Sum).Sum/1MB) }}; Start-Sleep -Milliseconds 300 }}"], stdout=subprocess.PIPE, text=True)
    import atexit; atexit.register(p.kill)
    for l in p.stdout:
        if l.strip().isdigit(): MEMX.append(int(l))
if "vram" in o:
    import threading
    threading.Thread(target=_poll, daemon=True).start()
def split_near(on):
    for c in bpy.data.collections:
        if c.name.endswith(("_NEAR", "_CUT")): c.hide_render = not on
        if c.name.endswith("_FAR") and c.name[:-4] == o.get("cc"): c.hide_render = bool(on)          # the light twins, as in the film: either FAR or NEAR
if "cc" in o: ho = json.load(open(f"{ws.ROOT}/countries/{o['cc']}/handoff.json"))
s = ho.get("sun", {}); ws.look(sc, az=float(o.get("az", s.get("az", 285))), el=float(o.get("el", s.get("el", 14))), sun=float(s.get("sun", 5.5)), sky=float(s.get("sky", .07)), exposure=float(o.get("exp", 0)))
def go_night(n):                                                     # stand-in for the fold: sun gone, deep blue sky, the core as a warm sun from the middle of the disc
    from mathutils import Vector
    N = bpy.data.objects[f"{o['cc']}_NIGHT"]; N["night"] = n; N.update_tag(); q = bpy.data.objects["WS_SUN"]; q.data.energy = .30; q.data.color = (1., .45, .18); q.rotation_quaternion = Vector((.15, -.8, .6)).to_track_quat("Z", "Y"); t = sc.world.node_tree; t.nodes.clear(); bg, ou = t.nodes.new("ShaderNodeBackground"), t.nodes.new("ShaderNodeOutputWorld"); bg.inputs[0].default_value = (.10, .17, .42, 1); bg.inputs[1].default_value = .05; t.links.new(bg.outputs[0], ou.inputs[0])
if "night" in o: go_night(float(o["night"]))
split_near("far" not in o)                                         # --far=1 shows the light twins instead of the near details
def lerpcam(f):
    K = ho["camera"]; k = max(i for i, c in enumerate(K) if c["f"] <= f); b = K[min(k + 1, len(K) - 1)]; c = K[k]; t = 0 if b is c else (f - c["f"]) / (b["f"] - c["f"]); m = lambda p, q: [u + (v - u) * t for u, v in zip(p, q)]
    return m(c["pos"], b["pos"]), m(c["look"], b["look"]), c["lens"] + (b["lens"] - c["lens"]) * t, c.get("roll", 0) + (b.get("roll", 0) - c.get("roll", 0)) * t
if "hide" in o:
    for q in bpy.data.objects:
        if q.name.startswith(tuple(o["hide"].split(","))): q.hide_render = True
def realcam(f):                                                     # the camera of the film (flight/flight_scene.json) in the country's own frame
    from mathutils import Quaternion, Vector
    global FL
    if "FL" not in globals(): FL = json.load(open(f"{ws.ROOT}/flight/flight_scene.json")); FL = FL if isinstance(FL, list) else FL["frames"]; bpy.data.objects.new("SHOOTQ", bpy.data.cameras.new("SHOOTQ")); sc.collection.objects.link(bpy.data.objects["SHOOTQ"])
    c = FL[int(f) - 1]; w = c["wedges"][("jp", "eg").index(o["cc"]) if "wedge" not in o else int(o["wedge"])]; q = Quaternion(w[3:7]).inverted(); k = bpy.data.objects["SHOOTQ"]; k.rotation_mode = "QUATERNION"; k.location = q @ (Vector(c["cam"][:3]) - Vector(w[:3])); k.rotation_quaternion = q @ Quaternion(c["cam"][3:7]); k.data.lens = c["cam"][7]; k.data.sensor_width = 36.; k.data.clip_start = .05; k.data.clip_end = 2e5; return k
for x in sp[1:]:
    p = x.split(":")
    if o.get("nightfrom") == p[0]: go_night(1.)
    if p[1].startswith("#"): f = float(p[1][1:]); P, Lk, ln, ro = (0, 0, 0), (0, 1, 0), 22, 0                          # name:#frame = the film's own camera
    elif p[1].startswith("@"): f = float(p[1][1:]); P, Lk, ln, ro = lerpcam(f)
    else: P, Lk = ([float(v) for v in q.split(",")] for q in p[1:3]); ln = float(p[3]) if len(p) > 3 else 22; f = float(p[4]) if len(p) > 4 else 1; ro = float(p[5]) if len(p) > 5 else 0
    sc.frame_set(int(f), subframe=f - int(f)); sc.camera = realcam(f) if p[1].startswith("#") else ws.camera("SHOOT", P, Lk, ln, ro); sc.render.filepath = os.path.join(ws.ROOT, sp[0], p[0] + ".png"); t = time.time(); 
    vr = "vram" in o and (o["vram"] == "1" or p[0] in o["vram"].split(","))
    if vr:                                                           # first without NEAR and CUT (the country as the other seven see it), then all of it
        split_near(False); MEMX.clear(); bpy.ops.render.render(); m0 = max(MEMX or [0]); time.sleep(3); split_near(True); MEMX.clear(); print(f"VRAM {p[0]} MAIN+FAR {m0} MB", flush=True)
    bpy.ops.render.render(write_still=True); print(f"SHOT {p[0]} {time.time() - t:.1f}s", STAT[-1][:160] if STAT else "", flush=True)
    if vr: print(f"VRAM {p[0]} everything {max(MEMX or [0])} MB ({len(MEMX)} samples)", flush=True)
if "clip" in o:                                                     # --clip=151-300/2 : a small preview along the real flight, one JPG per frame in <outdir>/clip
    a_, b_ = o["clip"].split("/")[0].split("-"); st_ = int(o["clip"].split("/")[1]) if "/" in o["clip"] else 1; W0, H0 = (int(v) for v in o.get("clipres", "480x270").split("x")); keep = (sc.render.resolution_x, sc.render.resolution_y, sc.cycles.samples, sc.render.image_settings.file_format); sc.render.resolution_x, sc.render.resolution_y, sc.cycles.samples = W0, H0, int(o.get("clipspp", 16)); sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 92; t0 = time.time(); n_ = 0; os.makedirs(os.path.join(ws.ROOT, sp[0], "clip"), exist_ok=True)
    for f in range(int(a_), int(b_) + 1, st_):
        out = os.path.join(ws.ROOT, sp[0], "clip", f"{o['cc']}_{f:04d}.jpg")
        if "resume" in o and os.path.exists(out) and (o["resume"] == "2" or os.path.getmtime(out) > os.path.getmtime(bpy.data.filepath)): continue        # 2 = any picture that is there
        if time.time() - t0 > float(o.get("clipmax", 300)): print("CLIP stopped by time at", f, flush=True); break
        sc.frame_set(f); sc.camera = realcam(f); sc.render.filepath = out; bpy.ops.render.render(write_still=True); n_ += 1
    print(f"SHOT clip {n_} frames {time.time() - t0:.0f}s", flush=True); sc.render.resolution_x, sc.render.resolution_y, sc.cycles.samples, sc.render.image_settings.file_format = keep
