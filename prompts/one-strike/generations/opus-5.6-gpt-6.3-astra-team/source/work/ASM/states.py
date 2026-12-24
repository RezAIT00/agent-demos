import sys, os, time, subprocess; sys.path.insert(0, "core")
a = sys.argv[sys.argv.index("--") + 1:]; f = a[0]
import shot; from common import *
bpy.ops.wm.open_mainfile(filepath=P("tmp/stress.blend")); s = bpy.context.scene; S = shot.Shot("S09"); S.scene = s
c0 = shot.commit_now(); r = []
for scale, spp in ((.5, 32), (1, 64)):
    shot.settings(S, spp, scale); s.cycles.use_adaptive_sampling = False; s.frame_set(40); bpy.ops.render.render(); t = time.time(); bpy.ops.render.render(); r.append(time.time() - t)
st = shot.Stats(); st.sample(); print(f"STATES factor {os.environ.get('CYCLES_CONCURRENT_STATES_FACTOR','-')}: 540p {r[0]:.2f}s, 1080p {r[1]:.2f}s, VRAM {st.peak:.1f} GB, commit {c0:.1f} -> peak {st.ram(1):.1f} GB; others on GPU {st.gpu_used()-st.peak:.1f} GB", flush=True)
