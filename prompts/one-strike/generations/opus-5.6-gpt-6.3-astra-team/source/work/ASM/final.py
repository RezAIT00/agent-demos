"""-- S02 frames variant[:k=v;k=v] ...   real final conditions (1080p, persistent). Prints seconds per frame split in sync and sampling."""
import sys, os, time, json; sys.path.insert(0, "core")
import shot; from common import *
a = args(); sid = a[0]; frames = [int(x) for x in a[1].split(",")]
bpy.ops.wm.open_mainfile(filepath=P("render/scenes", sid + ".blend")); S = shot.Shot(sid); s = S.scene = bpy.context.scene; out = P("tmp/final"); os.makedirs(out, exist_ok=True); c = s.cycles
def vols(): return [o for o in s.objects if o.type == 'MESH' and any('VOLUME' in n.type for sl in o.material_slots if sl.material and sl.material.node_tree for n in sl.material.node_tree.nodes)]
V = vols()
def run(tag, spp, fr, save):
    c.samples = spp; ts = []
    for f in fr:
        s.frame_set(f); t = time.time(); s.render.filepath = f"{out}/{sid}_{tag}_{f:04d}.exr"; bpy.ops.render.render(write_still=save); ts.append(time.time() - t)
    return ts
for v in a[2:]:
    name, _, kv = v.partition(":"); shot.settings(S, 48, 1, final=True); shot.fmt(s, "exr"); spp = 48; s.view_layers[0].material_override = None
    for o in V: o.hide_render = False
    for x in filter(None, kv.split(";")):
        k, val = x.split("=")
        try: val = json.loads(val)
        except Exception: pass
        if k == "nohaze":
            for o in V: o.hide_render = True
        elif k == "grey": s.view_layers[0].material_override = S.mat("CLAY", (.1, .1, .1), .3)
        elif k == "samples": spp = val
        else: setattr(c if hasattr(c, k) else s.render, k, val)
    t = run(name, spp, frames, True); dn = c.use_denoising; q = run(name + "_sync", 1, frames[-2:], False); st = shot.Stats(); st.sample()
    print(f"FINAL {sid} {name:14s} first {t[0]:5.1f}s next {sum(t[1:])/max(1,len(t)-1):5.1f}s | with 1 sample {q[-1]:4.1f}s | VRAM {st.peak:.1f} GB, commit {shot.commit_now():.1f} GB, whole GPU {st.gpu_used():.0f} GB", flush=True)
