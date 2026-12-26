r"""The one render command of the film. Owner: director. Call it through shared\r.mjs (queue + low priority), see team notes.
blender -b --threads 8 --python shared/run.py -- --world seawall --frames 421,500,600 --res-pct 50 --spp 32"""
import sys, os, time, argparse, subprocess, runpy, traceback
if sys.platform == "win32":
    import ctypes; _k = ctypes.windll.kernel32; _k.SetPriorityClass(_k.GetCurrentProcess(), 0x4000)
else: os.nice(10)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); sys.path.insert(0, HERE)
import bpy, look
p = argparse.ArgumentParser(prog="run.py")
p.add_argument("--world", required=True, choices=look.ORDER)
p.add_argument("--blend", help="default worlds/<world>/<world>.blend"); p.add_argument("--build", help="run this build script instead of loading a .blend")
p.add_argument("--frames"); p.add_argument("--range", dest="rng"); p.add_argument("--step", type=int, default=1)
p.add_argument("--plates", action="store_true", help="render the world's 45 plates into plates/<world>/p_####.png + .exr")
p.add_argument("--grey", action="store_true", help="plates + whole range, 25 %%, 8 spp, every 2nd frame, into worlds/<world>/grey")
p.add_argument("--atlas", help="a=250,b=300: 1024x1024, 100 degree stills from the camera at those frames into shared/atlas")
p.add_argument("--res-pct", type=int); p.add_argument("--spp", type=int); p.add_argument("--threshold", type=float); p.add_argument("--outdir")
p.add_argument("--crop", help="x,y,w,h in 1080x1350 pixels from the top left: renders only that window at --res-pct 100")
p.add_argument("--camera", help="render from another camera object"); p.add_argument("--final", action="store_true"); p.add_argument("--resume", action="store_true", help="skip frames that exist"); p.add_argument("--max-min", type=float, default=25)
a = p.parse_args(sys.argv[sys.argv.index("--")+1:]); W = a.world; T0 = time.time()
import ramgate; ramgate.enter()

def peak_ram():
    if sys.platform != "win32": return 0
    class C(ctypes.Structure): _fields_ = [("cb", ctypes.c_ulong), ("pf", ctypes.c_ulong)]+[(n, ctypes.c_size_t) for n in ("pws", "ws", "a", "b", "c", "d", "pfu", "ppfu")]
    c = C(); c.cb = ctypes.sizeof(c); _k.GetCurrentProcess.restype = ctypes.c_void_p; g = ctypes.windll.psapi.GetProcessMemoryInfo; g.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_ulong]
    g(_k.GetCurrentProcess(), ctypes.byref(c), c.cb); return c.ppfu/2**30
def vram():
    try: return int(subprocess.run(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"], capture_output=True, text=True, creationflags=0x08000000 if sys.platform == "win32" else 0, timeout=10).stdout.split()[0])
    except Exception: return 0
V0 = vram(); PEAK = [0.0]
def on_stats(*args):
    t = " ".join(x for x in args if isinstance(x, str)); i = t.find("Mem: ")
    if i >= 0:
        try: q = t[i+5:].split()[0].strip(",| "); PEAK[0] = max(PEAK[0], float(q[:-1])*{"M": 1/1024, "G": 1, "K": 1/2**20}.get(q[-1], 0))
        except Exception: pass
bpy.app.handlers.render_stats.append(on_stats)

if a.build:
    sys.path.insert(0, os.path.dirname(os.path.abspath(a.build))); old, sys.argv = sys.argv, [a.build, "--"]
    try: runpy.run_path(a.build, run_name="__main__")
    finally: sys.argv = old
else:
    f = a.blend or os.path.join(ROOT, "worlds", W, W+".blend")
    if not os.path.exists(f): raise SystemExit("NO FILE "+f)
    bpy.ops.wm.open_mainfile(filepath=f, load_ui=False)
if on_stats not in bpy.app.handlers.render_stats: bpy.app.handlers.render_stats.append(on_stats)
s = bpy.context.scene
if a.camera: s.camera = bpy.data.objects[a.camera]
if not s.camera: raise SystemExit("NO CAMERA in the scene")
try:
    import portal
    early = a.final and os.environ.get("RW_EARLY") == "1"        # only director/final_render.mjs sets this: frames that do NOT show the next world, rendered before its final plates exist
    if early: print("EARLY FINAL: next world not visible in these frames, test plates used", flush=True)
    if a.final:
        def not_real(): return sorted({int(g["portal_X"]) for g in bpy.data.node_groups if "portal_X" in g and portal.plate_path(g["portal_X"])[1] != "real"})
        norm = portal.ROOT
        if not early: portal.ROOT = os.path.join(ROOT, "final")      # finals only ever use final/plates/<world>/
        if not early and not_real():
            if not a.plates: raise SystemExit("NO FINAL PLATES for crossing %s, render them first" % not_real())
            portal.ROOT = norm; print("FINAL PLATES: the next world is only a far dot here, its approved full-size test plates are used", flush=True)
        if not_real(): raise SystemExit("NO REAL PLATES at all for crossing %s" % not_real())      # never a placeholder picture in a final
        print("PLATES FROM", portal.ROOT, flush=True)
    if hasattr(portal, "refresh"): print("PORTAL refresh:", portal.refresh(W), "burst fix:", look.burst_fix(), flush=True)
except ImportError: print("PORTAL not there yet", flush=True)
except Exception: traceback.print_exc()
look.gpu(s); print("LOADED %s in %.0fs" % (W, time.time()-T0), flush=True)

def frames():
    if a.frames: return [int(x) for x in a.frames.split(",")]
    lo, hi = (int(x) for x in a.rng.split("-")) if a.rng else look.RANGE[W]
    return list(range(lo, hi+1, a.step))
jobs = []        # (frame, png path, also exr?, res_pct, spp)
def add(fr, d, pre, ex, pct, spp): jobs.extend((f, os.path.join(d, "%s_%04d.png" % (pre, f)), ex, pct, spp) for f in fr)
PL = range(look.PLATES[W][0], look.PLATES[W][1]+1); pdir = os.path.join(ROOT, "plates", W); final = a.final
if a.grey:
    add(PL, a.outdir and os.path.join(a.outdir, "plates") or pdir, "p", True, a.res_pct or 25, a.spp or 8)
    lo, hi = look.RANGE[W]; add(range(lo, hi+1, 2 if a.step == 1 else a.step), a.outdir or os.path.join(ROOT, "worlds", W, "grey"), "f", False, a.res_pct or 25, a.spp or 8)
elif a.plates: add([f for f in (frames() if a.frames or a.rng else PL)], a.outdir or pdir, "p", True, a.res_pct or 100, a.spp)
elif not a.atlas: add(frames(), a.outdir or os.path.join(ROOT, "worlds", W, "tests"), "f", False, a.res_pct or (100 if final or a.crop else 25), a.spp)

look.apply(s, W, a.spp, final)
if a.threshold: s.cycles.adaptive_threshold = a.threshold
def save(path, fmt):
    getattr(look, fmt)(s); tmp = path+".%d.tmp%s" % (os.getpid(), os.path.splitext(path)[1]); bpy.data.images["Render Result"].save_render(tmp, scene=s); look.png(s); os.replace(tmp, path)
def shot(f, png, ex, pct, spp):
    r = s.render; r.resolution_percentage = pct
    if spp: s.cycles.samples = spp; s.cycles.adaptive_min_samples = min(spp, s.cycles.adaptive_min_samples)
    s.frame_set(f); look.frame_look(s, W, f); t = time.time(); bpy.ops.render.render(write_still=False)
    os.makedirs(os.path.dirname(png), exist_ok=True)
    if ex: save(png[:-4]+".exr", "exr")
    save(png, "png"); dt = time.time()-t
    print("FRAME %d %.1fs %dx%d spp %d gpu-peak %.1f GB -> %s" % (f, dt, r.resolution_x*pct//100, r.resolution_y*pct//100, s.cycles.samples, PEAK[0], png), flush=True); return dt

if a.atlas:
    import math
    cam = s.camera.data
    for it in a.atlas.split(","):
        k, f = it.split("="); f = int(f); s.frame_set(f)
        s.render.resolution_x = s.render.resolution_y = 1024; lens = cam.lens
        hold = cam.animation_data and cam.animation_data.action
        if hold: cam.animation_data.action = None
        cam.lens = cam.sensor_width/2/math.tan(math.radians(50)); shot(f, os.path.join(HERE, "atlas", "%s_%s.png" % (W, k)), True, a.res_pct or 100, a.spp or 64)
        cam.lens = lens
        if hold: cam.animation_data.action = hold
    s.render.resolution_x, s.render.resolution_y = look.RES
if a.crop:
    x, y, w, h = (float(v) for v in a.crop.split(",")); r = s.render; r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x/1080, (x+w)/1080, 1-(y+h)/1350, 1-y/1350
ts, last = [], None
for f, png, ex, pct, spp in jobs:
    if a.resume and os.path.exists(png) and os.path.getsize(png) > 1000 and (not ex or os.path.exists(png[:-4]+".exr")): continue
    if time.time()-T0 > a.max_min*60: print("TIME CAP: run the same command with --resume to go on from", f); break
    try: ts.append(shot(f, png, ex, pct, spp))
    except Exception: traceback.print_exc(); print("FRAME", f, "FAILED", flush=True)
if ts:
    m = sorted(ts[1:] or ts); print("SUMMARY %s: %d frames, first %.1fs, average %.1fs, worst %.1fs | gpu memory: cycles peak %.1f GB, card before %.1f now %.1f GB | RAM peak %.1f GB | total %.0fs" % (W, len(ts), ts[0], sum(m)/len(m), m[-1], PEAK[0], V0/1024, vram()/1024, peak_ram(), time.time()-T0), flush=True)
