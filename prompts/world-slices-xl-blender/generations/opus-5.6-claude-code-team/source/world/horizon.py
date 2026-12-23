"""Colour of the clear horizon for every sun height -> cache/horizon.npz (haze takes its colour from here, so distance melts into the real sky)."""
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import bpy, numpy as np, math, wscommon as ws, envlib
ws.fresh(); sc = bpy.context.scene; envlib.load(); w = next(w for w in bpy.data.worlds if w.node_tree and w.node_tree.nodes.get("WS_CIRRUS")); sc.world = w
for o in bpy.data.collections["WS_ENV"].objects: o.hide_render = True
w.node_tree.nodes["WS_CIRRUS_AMOUNT"].outputs[0].default_value = 0
ws.gpu(sc, 4, (128, 1)); sc.cycles.use_denoising = False; sc.render.image_settings.file_format = "OPEN_EXR"
cd = bpy.data.cameras.new("P"); cd.type = "PANO"; cd.panorama_type = "EQUIRECTANGULAR"; cd.latitude_min, cd.latitude_max = math.radians(.6), math.radians(2.2); c = bpy.data.objects.new("P", cd); sc.collection.objects.link(c); sc.camera = c; c.rotation_euler = (math.pi / 2, 0, 0)
els = [-8, -5, -2, 1, 3, 4.5, 6, 7, 8, 10, 11, 12, 14, 17, 20, 24, 28, 32]; T = []
for e in els:
    envlib.set_sky(w, 0, e, 1.); w.node_tree.nodes["WS_BG"].inputs[1].default_value = 1.; sc.render.filepath = os.path.join(H, "tests", "hz.exr"); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(sc.render.filepath); T.append(np.array(im.pixels[:]).reshape(-1, 4)[:, :3]); bpy.data.images.remove(im)
T = np.array(T); T = (T + T[:, ::-1]) / 2; T = T[:, 64:]                                        # 0 = towards the sun .. 63 = away from it
np.savez(os.path.join(H, "cache", "horizon.npz"), el=els, lut=T); print("HORIZON", T[12, 0].round(2), T[12, 20].round(2), T[12, 63].round(2), T[0, 0].round(3))
