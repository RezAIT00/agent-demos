"""Tall cumulus towers and small drifting puffs (system Python, numba) -> cache/clouds_tower0..2.npy, clouds_puff0..2.npy. Then world/vdb.py turns them into .vdb"""
import sys, os, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import clouds_gen as C
T0 = time.time()
def save(name, sp, vox, size, z0, z1, w):
    n, nz = int(size / vox), int((z1 - z0) / vox); sdf = np.full((n, n, nz), 1e4, np.float32); sp = sp[np.argsort(sp[:, 0])]; C.splat(sdf, sp, sp[:, 3].max(), vox, -size / 2, z0, w * 1.6); C.detail(sdf, vox, -size / 2, z0, w, 0.)
    sdf[[0, -1]] = 0; sdf[:, [0, -1]] = 0; sdf[:, :, -1] = 0; np.save(os.path.join(C.CACHE, f"clouds_{name}.npy"), sdf.astype(np.float16)); np.savez(os.path.join(C.CACHE, f"clouds_{name}_meta.npz"), vox=vox, x0=-size / 2, z0=z0, w=w); print(name, sdf.shape, "filled", round(float((sdf > .5).mean()), 3), round(time.time() - T0, 1), "s", flush=True)
def grow(g, c0, r0, gens=((10, .34, .62, 1.3, 0), (9, .32, .58, 1.1, 15))):
    out = [np.column_stack([c0, r0])]; c, r = c0, r0
    for n, a, b, up, m in gens: c, r = C.shell(g, c, r, n, a, b, up); k = r > m; c, r = c[k], r[k]; out.append(np.column_stack([c, r]))
    return np.vstack(out).astype(np.float64)
for k, (top, foot) in enumerate(((330, 950), (560, 820), (120, 1100))):                      # cloud mountains, about as wide as tall: many turrets under one dome, the highest off centre
    g = np.random.default_rng(40 + k); t = []; cx, cy = g.uniform(-.25, .25, 2) * foot
    for i in range(46):
        a, d = g.uniform(0, 6.28), g.uniform(0, 1) ** .62; tx, ty = cx * (1 - d) + np.cos(a) * d * foot * 1.15, cy * (1 - d) + np.sin(a) * d * foot * .85; tt = -900 + (top + 900) * (1 - .86 * d ** 1.5) * g.uniform(.66, 1.); r = foot * g.uniform(.17, .27) * (1.15 - .45 * d); z = -930.
        while z + r * .75 < tt: t.append([tx + (z + 900) * .12 + g.normal() * r * .3, ty + g.normal() * r * .3, z, r * g.uniform(.82, 1.12)]); z += r * g.uniform(.45, .75); r = max(70., r * (1 - .07 * g.uniform(.3, 1.7)))
    t = np.array(t); save(f"tower{k}", grow(g, t[:, :3], t[:, 3]), 18., 3600., -960., 860., 55.)
for k in range(3):                                                                          # flat-bottomed fair weather puffs
    g = np.random.default_rng(60 + k); n = 7 + 3 * k; a = g.uniform(0, 6.28, n); d = np.sqrt(g.random(n)); r = np.clip(g.lognormal(3.75, .35, n), 24, 78) * (1.15 - .5 * d); c = np.column_stack([np.cos(a) * d * 175, np.sin(a) * d * 100, r * .35 - 60]); sp = grow(g, c, r, ((9, .36, .62, 1.3, 0), (7, .34, .58, 1.1, 8))); sp = sp[sp[:, 2] > -78]; save(f"puff{k}", sp, 6.5, 620., -130., 190., 22.)
