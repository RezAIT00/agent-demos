"""-- frames : consecutive frames of HAIR's saved scene S03.blend (read only) at .4, 24 spp, for the bead motion check"""
import sys, os, subprocess; sys.path[:0] = ["core", "render", "tools"]
import shot; from common import *
fr = [int(x) for x in args()[0].split(",")]; bpy.ops.wm.open_mainfile(filepath=P("render/scenes/S03.blend")); s = bpy.context.scene; S = shot.Shot("S03"); S.scene = s
shot.settings(S, 24, .4, True, True, False); out = P("stills/WET/mot3"); os.makedirs(out, exist_ok=True); shot.fmt(s, "exr"); E = []; O = []
for f in fr: s.frame_set(f); e = f"{out}/S03_{f:04d}.exr"; s.render.filepath = e; bpy.ops.render.render(write_still=True); E.append(e); O.append(e[:-3] + "png")
subprocess.run([shot.PY, P("post", "grade.py"), "--shot", "S03", "--frames", ",".join(map(str, fr)), "--in", *E, "--out", *O]); [os.remove(e) for e in E if os.path.exists(e)]; print("S3MOT done")
