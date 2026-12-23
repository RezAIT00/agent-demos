"""Temple statues as distance fields: avenue sphinx, seated colossus with double crown, standing king. System Python -> assets/statues.npz"""
import numpy as np
from prep_sphinx import su, cut, el, bx, cap, n3, H
from skimage.measure import marching_cubes
def khead(q, z0, s=1., crown=True):
    """king's head: chin at z0, face towards -u"""
    u, av, z = [k / s for k in q]; z = z - z0 / s; p = (u, av, z); w = np.interp(z, [-.9, -.35, .3, .8, 1.05], [.98, .92, .68, .52, .30]); d = (((av / w)**3 + (np.abs(u - .28) / .62)**3)**(1 / 3) - 1) * .5; d = np.maximum(d, np.maximum(-.9 - z, z - 1.12)); d = d + .015 * np.sin(z * 34) * (av > .45)
    f = el(p, (.05, 0, .42), (.60, .46, .62), 2.3); f = cut(f, el(p, (-.55, .20, .56), (.12, .14, .07)), .05); f = su(f, el(p, (-.42, .20, .555), (.10, .11, .045)), .02); f = su(f, cap(p, (-.50, 0, .60), (-.66, 0, .36), .05, .085), .05); f = su(f, cap(p, (-.55, 0, .20), (-.42, .18, .205), .05, .03), .04); f = su(f, cap(p, (-.42, 0, -.02), (-.50, 0, -.62), .10, .13), .04); f = su(f, el(p, (.02, .56, .50), (.09, .10, .19)), .03); d = su(d, f, .03)
    if crown: d = su(d, np.maximum(np.sqrt((u - .22)**2 + av**2) - np.interp(z, [.9, 1.25, 1.75], [.52, .56, .66]), np.maximum(.85 - z, z - 1.62)), .04); d = su(d, el(p, (.14, 0, 2.05), (.40, .40, .86)), .06); d = su(d, el(p, (.14, 0, 2.92), (.17, .17, .2)), .05)
    return d * s
def avenue(p):
    u, v, z = p; av = np.abs(v); q = (u, av, z); d = bx(p, (.35, 0, .35), (2.35, .72, .35), .04); b = su(el(q, (.8, 0, 1.25), (1.65, .55, .68)), el(q, (1.75, .30, 1.15), (.62, .36, .66)), .2); b = su(b, el(q, (-.35, 0, 1.45), (.6, .52, .85)), .3); b = su(b, cap(q, (-.4, .38, .92), (-1.8, .38, .86), .22, .19), .1); b = su(b, cap(q, (1.7, .58, .85), (.8, .62, .84), .18, .15), .08); return np.minimum(su(b, khead((u + .55, av, z), 2.05, .62, False), .10), d) + .03 * n3(p, .7, 3)
def seated(p):
    u, v, z = p; av = np.abs(v); q = (u, av, z); d = bx(p, (0, 0, .4), (2.2, 1.55, .4), .03); d = np.minimum(d, bx(p, (.75, 0, 1.75), (1.15, 1.25, 1.2), .05)); d = np.minimum(d, bx(p, (1.65, 0, 3.0), (.22, 1.05, 1.9), .05)); b = su(cap(q, (.9, .52, 3.05), (-1.05, .50, 3.05), .52, .44), cap(q, (-1.12, .50, 3.0), (-1.05, .50, 1.15), .40, .30), .12); b = su(b, el(q, (-1.35, .50, .95), (.72, .28, .22)), .1); b = su(b, bx(q, (.15, 0, 2.95), (1.1, .75, .32), .2), .15)
    b = su(b, el(q, (.75, 0, 4.2), (.52, .80, 1.35), 2.4), .3); b = su(b, el(q, (.70, .72, 5.05), (.42, .42, .42)), .25); b = su(b, cap(q, (.72, 1.02, 5.0), (.55, 1.08, 3.95), .27, .23), .1); b = su(b, cap(q, (.55, 1.08, 3.9), (-.75, .62, 3.62), .22, .17), .1); return np.minimum(su(b, khead((u - .55, av, z), 5.85, 1.15), .12), d) + .04 * n3(p, 1.1, 4)
def standing(p):
    u, v, z = p; av = np.abs(v); q = (u, av, z); d = bx(p, (0, 0, .35), (1.4, .95, .35), .03); d = np.minimum(d, bx(p, (.62, 0, 3.4), (.22, .55, 3.0), .04)); b = np.minimum(cap(p, (.18, -.36, 3.2), (.20, -.36, .85), .38, .25), cap(p, (.05, .36, 3.2), (-.62, .36, .85), .38, .25)); b = su(b, el(q, (.1, .36, .8), (.45, .24, .14)), .1); b = su(b, bx(q, (.08, 0, 3.35), (.42, .62, .75), .25), .12); b = su(b, el(q, (.12, 0, 4.7), (.42, .66, 1.2), 2.4), .2); b = su(b, el(q, (.12, .64, 5.35), (.33, .34, .34)), .15); b = su(b, cap(q, (.12, .85, 5.3), (.02, .88, 3.3), .21, .16), .06); return np.minimum(su(b, khead((u, av, z), 6.0, .95), .1), d) + .035 * n3(p, 1., 4)
o = {}
for nm, f, lo, hi, s in (("avenue", avenue, (-2.3, -1.1, -.1), (3., 1.1, 3.6), .075), ("seated", seated, (-2.6, -1.9, -.1), (2.4, 1.9, 10.2), .125), ("standing", standing, (-1.7, -1.3, -.1), (1.3, 1.3, 9.6), .11)):
    p = np.meshgrid(*[np.arange(a, b, s, dtype=np.float32) for a, b in zip(lo, hi)], indexing="ij"); d = f(p).astype(np.float32); d[0], d[-1], d[:, 0], d[:, -1], d[:, :, -1], d[:, :, 0] = 1, 1, 1, 1, 1, 1; v, t, n, _ = marching_cubes(d, 0., spacing=(s, s, s)); o[nm + "_v"] = (v + np.array(lo)).astype(np.float32); o[nm + "_t"] = t[:, ::-1].astype(np.int32); print(nm, len(t), "tris")
np.savez_compressed(H + "/assets/statues.npz", **o)
