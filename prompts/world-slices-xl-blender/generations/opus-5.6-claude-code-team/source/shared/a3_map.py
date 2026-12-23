"""python -X utf8 shared/a3_map.py is|br [out.png]  shaded height map of a wedge with a metre grid, camera path and the places in countries/<cc>/places.json. No Blender."""
import sys, os, json, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); cc = sys.argv[1]; os.chdir(R)
sys.path[:0] = [os.path.join(R, "countries", cc), os.path.join(R, "shared"), os.path.join(R, "lib")]
import types; sys.modules.setdefault('bpy', types.ModuleType('bpy')); sys.modules.setdefault('mathutils', types.ModuleType('mathutils')); sys.modules['mathutils'].Vector = tuple; sys.modules['mathutils'].Matrix = tuple
import terrain as T, path as PT
from PIL import Image, ImageDraw, ImageFont
st = 1.0; X, Y = np.meshgrid(np.arange(-480, 480, st), np.arange(1210, 40, -st)); r = np.hypot(X, Y); ins = (r < 1200) & (r > 60) & (np.abs(np.arctan2(X, Y)) < np.pi / 8)
Z = T.height(X, Y); gy, gx = np.gradient(Z, st); gy = -gy; L = np.array([-.7, .25, .55]); L /= np.linalg.norm(L); n = np.stack([-gx, -gy, 0 * Z + 1], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); sh = np.clip(n @ L, 0, 1)
c = np.stack([np.interp(Z, [0, 5, 30, 70, 160], a) for a in ([200, 140, 170, 190, 250], [190, 175, 175, 170, 250], [150, 110, 120, 140, 250])], -1); c[Z < 0] = np.stack([np.interp(Z[Z < 0], [-45, 0], a) for a in ([20, 90], [50, 150], [120, 190])], -1)
im = (c * (.35 + .75 * sh[..., None])).clip(0, 255); im[~ins] = 25; im = Image.fromarray(im.astype(np.uint8)); s = 2; im = im.resize((im.width * s, im.height * s)); d = ImageDraw.Draw(im); F = ImageFont.truetype("arial.ttf", 20)
P = lambda x, y: ((x + 480) * s, (1210 - y) * s)
for v in range(-400, 401, 100): d.line([P(v, 1200), P(v, 50)], fill=(255, 255, 255, 60)); d.text(P(v + 3, 1205), str(v), fill="white", font=F)
for v in range(100, 1201, 100): d.line([P(-470, v), P(470, v)], fill=(255, 255, 255)); d.text(P(-476, v + 12), str(v), fill="white", font=F)
for hgt, col in ((0, "cyan"),):
    k = (Z > hgt) != (np.roll(Z, 1, 0) > hgt); k |= (Z > hgt) != (np.roll(Z, 1, 1) > hgt); k &= ins
    for j, i in zip(*np.nonzero(k)): d.point((i * s, j * s), fill=col)
q, pos, *_ = PT.path(); d.line([P(p[0], p[1]) for p in pos], fill="yellow", width=5)
for i in range(0, len(q), 10): d.text(P(pos[i][0], pos[i][1]), str(int(q[i])), fill="yellow", font=F)
pj = os.path.join(R, "countries", cc, "places.json")
if os.path.exists(pj):
    for nm, v in json.load(open(pj)).items():
        x, y, rr = v[:3]; a, b = P(x, y); d.ellipse([a - rr * s, b - rr * s, a + rr * s, b + rr * s], outline="red", width=3); d.text((a - 40, b - 10), nm, fill="red", font=F)
out = sys.argv[2] if len(sys.argv) > 2 else f"countries/{cc}/work/map.png"; im.save(out); print(out, im.size, "slope>20deg share", float((np.hypot(gx, gy)[ins] > .36).mean()).__round__(2))
