"""packs 16 world stills into one 4096 atlas (WN_atlas.exr) + mean colours. Real stills from shared/atlas win, placeholders fill the gaps.
blender -b --factory-startup --python atlas.py"""
import os, sys, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import numpy as np
A = os.path.join(ROOT, "shared", "atlas"); V = r"{{FILMS}}"; EL = r"{{EARLIER_FILM_1}}\final\v2_frames\f_%04d.png"; XM = r"{{EARLIER_FILM_2}}\final\frames\f_%04d.png"; ADA = r"{{UNUSED}}"
T = 1536
SLOTS = [("gold", "PANO"), ("sea", "seawall_566"), ("whale", "seawall_466"), ("cherry", "dewstring_734"), ("lagoon", "dewstring_764"), ("autumn", "dewstring_794"), ("arctic", "dewstring_824"), ("mushroom", "dewstring_860"),
         ("desert", "dewstring_886"), ("street", "frozenrain_1067"), ("fold", "kaleido_1236"), ("star", "A:kaleido_d"), ("rosette", "A:kaleido_c"), ("roundcity", "A:eye_b"), ("iris", "eye_1547"), ("spider", "dewstring_923")]
TURN = {"whale"}                                              # seawall 466: the ship on the standing sea, a quarter turn clockwise, so it sails upright and the town hangs above it in the sky
WIDE = {"whale": (1.65, .465, .47), "sea": (1.75, .47, .54)}   # a drop shows only the middle 45 % of its tile, so the whole ship / whale needs a picture packed smaller, mirrored past its edge
CROP = { "iris": 1.0, "star": .92, "roundcity": .86, "fold": .9}                     # keep only the middle part, so the subject fills the drop
def path(q): return os.path.join(ROOT, "renders", "full", "f_"+q[2:]+".png") if q[:2] == "F:" else os.path.join(A, q[2:]+".exr") if q[:2] == "A:" else os.path.join(HERE, "stills", q+".exr")
def load(p):
    im = bpy.data.images.load(p); w, h = im.size; a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3].copy(); bpy.data.images.remove(im); return a
def square(a, n=T):
    h, w, _ = a.shape; m = min(h, w); a = a[(h-m)//2:(h-m)//2+m, (w-m)//2:(w-m)//2+m]
    k = max(1, m//n)
    if k > 1: q = m//k; a = a[:q*k, :q*k].reshape(q, k, q, k, 3).mean((1, 3)); m = q
    i = (np.arange(n)+.5)*m/n-.5; f = np.floor(i).astype(int); t = (i-f)[:, None]; f0, f1 = f.clip(0, m-1), (f+1).clip(0, m-1)
    a = a[f0]*(1-t[..., None])+a[f1]*t[..., None]; return a[:, f0]*(1-t[None])+a[:, f1]*t[None]
def tolin(a): a = np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4); return a/(1.06-.92*a.clip(0, 1))
def pano_view(p, fov=100):
    a = load(p); h, w, _ = a.shape; g = ((np.arange(T)+.5)/T*2-1)*np.tan(np.radians(fov/2)); x, y = np.meshgrid(g, g); n = np.sqrt(x*x+y*y+1)
    u = (np.arctan2(x, 1)/(2*np.pi)+.5)*w; v = (np.arcsin(y/n)/np.pi+.5)*h; return a[v.astype(int).clip(0, h-1), u.astype(int).clip(0, w-1)]
def pano_path():
    r = os.path.join(HERE, "pano", "insideout_b.exr"); return r if os.path.exists(r) else os.path.join(HERE, "ph", "insideout_pano.exr")
def main():
    out = np.ones((4*T, 4*T, 4), np.float32); mean = []; real = []
    for i, (name, src) in enumerate(SLOTS):
        if src == "PANO": a = pano_view(pano_path())
        else:
            a = load(path(src)); h, w, _ = a.shape
            if name in WIDE: z, cx, cy = WIDE[name]; m = int(h*.75); a = np.pad(a, ((m, m), (m, m), (0, 0)), "symmetric"); c = int(h*z); y0 = int(m+h*cy-c/2); x0 = int(m+w*cx-c/2); a = a[y0:y0+c, x0:x0+c].copy(); h, w, _ = a.shape
            q = CROP.get(name, 1.); q = q if isinstance(q, tuple) else (q, .5, .5); c = int(min(h, w)*q[0]); y0 = min(max(int(h*q[2]-c/2), 0), h-c); x0 = min(max(int(w*q[1]-c/2), 0), w-c); a = square(a[y0:y0+c, x0:x0+c]); a = np.rot90(a, 1).copy() if name in TURN else a
            if src[:2] == "F:": a = tolin(a)
        real.append(src)
        a = a.clip(0, 40); l = a@np.array([.2126, .7152, .0722]); a = a*(.42/np.clip(np.minimum(l, 3).mean(), .10, None))**.8          # even brightness between the worlds
        l = a.mean(-1, keepdims=True); a = (l+(a-l)*1.3).clip(0, 40); a = a*(np.minimum(l, 3)/.42).clip(.15, 3)**.22
        out[(i//4)*T:(i//4+1)*T, (i % 4)*T:(i % 4+1)*T, :3] = a; m = np.minimum(a, 3).mean((0, 1)); m = m/m.max(); mean.append([float(c**1.6) for c in m])
    im = bpy.data.images.new("WN_atlas", 4*T, 4*T, float_buffer=True); im.pixels.foreach_set(out.ravel()); im.filepath_raw = os.path.join(HERE, "work_atlas.exr"); im.file_format = "OPEN_EXR"
    s = bpy.context.scene; s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "16"; s.render.image_settings.color_mode = "RGB"; im.save_render(os.path.join(HERE, "WN_atlas.exr"), scene=s)
    json.dump({"mean": mean, "names": [n for n, _ in SLOTS], "real": real}, open(os.path.join(HERE, "WN_atlas.json"), "w")); print("INFO atlas real:", real, "size MB", os.path.getsize(os.path.join(HERE, "WN_atlas.exr"))//2**20)
    # preview
    s.view_settings.view_transform = "AgX"; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_depth = "8"; im.scale(1024, 1024); im.save_render(os.path.join(HERE, "tests", "atlas.png"), scene=s)
main()
