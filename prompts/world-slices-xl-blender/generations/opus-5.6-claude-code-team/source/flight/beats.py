"""Compose single views in the closed world: python flight/beats.py out.jpg  (views in flight/work/beats.txt: name f country x y h | target country x y h | roll lens ; roll 0 = land under the camera is the floor)"""
import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fold2 import *
def cam_of(M, c, p, t, roll, lens):
    P = P_(I[c], M, *p); T = P_(I[t[0]], M, *t[1:]) if t[0] != "core" else None; n = M[I[c]][:3, 2]; return P, T, n
def view(v, f, c, p, t, roll, lens, dy=0.):
    M = v.mats(f); P = P_(I[c], M, *p); C = v.core(f)[0]; T = C + np.array([0, 0, dy]) if t[0] == "core" else P_(I[t[0]], M, *t[1:]); d = unit(T - P); n = M[I[c]][:3, 2]; u = n - d * (n @ d); u = unit(u); s = np.cross(d, u); q = np.radians(roll); u = u * np.cos(q) + s * np.sin(q); s = np.cross(d, u); return P, d, u, s, lens
if __name__ == "__main__":
    import soft; from PIL import Image, ImageDraw
    v = VAR["S"](); L = [l for l in open(os.path.join(ROOT, "flight/work/beats.txt")) if l.strip() and l[0] != "#"]; im = []
    for l in L:
        a, b, c = [x.split() for x in l.split("|")]; P = view(v, float(a[1]), a[2], [float(q) for q in a[3:6]], [b[0]] + [float(q) for q in b[1:4]], float(c[0]), float(c[1])); x, st = soft.render(frame(v, float(a[1]), P), 640, 360); i = Image.fromarray(x); ImageDraw.Draw(i).text((5, 4), f"{a[0]} f{a[1]} land {st['land'] * 100:.0f} open {st['open'] * 100:.0f} core {st['core'] * 100:.0f} mid {st['med']:.0f} near {st['p5']:.0f}", fill=(255, 255, 90)); im.append(i)
    n = 4; G = Image.new("RGB", (640 * n, 360 * -(-len(im) // n))); [G.paste(x, (i % n * 640, i // n * 360)) for i, x in enumerate(im)]; G.save(sys.argv[1], quality=88)
