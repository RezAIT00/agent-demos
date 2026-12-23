"""Cloud sea shapes (system Python, numba). Writes three nested soft-SDF volumes to world/cache/clouds_{near,mid,far}.npy.
Cumulus are modelled the way VFX does it: big puffs carry smaller puffs on their skin, three levels deep, hard union, so
the creases between puffs stay. Usage: python world/clouds_gen.py [near mid far]"""
import sys, os, time
import numpy as np
from numba import njit, prange
HERE = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(HERE, "cache"); os.makedirs(CACHE, exist_ok=True)
# ring: voxel, full size, z range, half width of the stored soft band, inner hole (half size)
RINGS = dict(near=(10., 12800., -1130., -90., 40., 0.), mid=(32., 40960., -1130., -90., 90., 6400.), far=(100., 140000., -1230., -30., 220., 20480.))


@njit(cache=True)
def h3(ix, iy, iz, s):
    h = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + s * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 16)) * 668265263) & 0xFFFFFFFF
    return ((h ^ (h >> 15)) & 0xFFFFFF) / 16777215.0


@njit(cache=True)
def vn3(x, y, z, s):
    ix, iy, iz = int(np.floor(x)), int(np.floor(y)), int(np.floor(z))
    fx, fy, fz = x - ix, y - iy, z - iz
    fx, fy, fz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
    r = 0.0
    for k in range(2):
        for j in range(2):
            a, b = h3(ix, iy + j, iz + k, s), h3(ix + 1, iy + j, iz + k, s)
            r += (a + (b - a) * fx) * (fy if j else 1 - fy) * (fz if k else 1 - fz)
    return r * 2 - 1


@njit(cache=True)
def fbm3(x, y, z, o, s):
    r, a, t = 0.0, 1.0, 0.0
    for i in range(o):
        r += a * vn3(x, y, z, s + i * 31); t += a
        a *= .5; x = x * 2.03 + 11.3; y = y * 2.03 - 4.7; z = z * 2.03 + 7.9
    return r / t


@njit(cache=True)
def worley3(x, y, z, s):
    ix, iy, iz = int(np.floor(x)), int(np.floor(y)), int(np.floor(z))
    m = 9.0
    for k in range(-1, 2):
        for j in range(-1, 2):
            for i in range(-1, 2):
                a, b, c = ix + i, iy + j, iz + k
                dx, dy, dz = a + h3(a, b, c, s) - x, b + h3(a, b, c, s + 1) - y, c + h3(a, b, c, s + 2) - z
                m = min(m, dx * dx + dy * dy + dz * dz)
    return np.sqrt(m)


@njit(parallel=True, cache=True)
def fmap(x, y, scale, o, s):
    r = np.empty(len(x), np.float32)
    for i in prange(len(x)):
        r[i] = fbm3(x[i] / scale, y[i] / scale, .37, o, s)
    return r


@njit(cache=True)
def lumpy(x, y):
    """0 = smooth sheet, 1 = popcorn cumulus field."""
    v = fbm3(x / 3600, y / 2600, 1.7, 3, 131) * 2.4 + .45
    return min(1.0, max(0.0, v))


@njit(parallel=True, cache=True)
def deck(sdf, vox, x0, z0):
    nx, ny, nz = sdf.shape
    for i in prange(nx):
        x = x0 + (i + .5) * vox
        for j in range(ny):
            y = x0 + (j + .5) * vox
            wx, wy = x + 420 * fbm3(x / 1500, y / 1500, 3.1, 3, 7), y + 420 * fbm3(x / 1500, y / 1500, 8.4, 3, 8)
            q = lumpy(x, y)
            swell = fbm3(wx / 5200, wy / 3600, .9, 2, 5)
            big = fbm3(wx / 1900, wy / 1300, .2, 4, 3)
            c1, c2 = worley3(wx / 760, wy / 560, .5, 11), worley3(wx / 250, wy / 200, .5, 17)
            h = -965 + 120 * swell + 95 * big + (45 + 75 * q) * (1 - min(1.0, c1 * 1.2) ** 2) + (6 + 30 * q) * (1 - min(1.0, c2 * 1.3) ** 2)
            h += (1 - q) * 14 * np.sin((wx * .8 + wy * .6) / 58 + 5 * big)      # faint wave clouds on the smooth sheets
            lane = fbm3(wx / 2300, wy / 1100, 5.2, 4, 21)
            h -= 190 * max(0.0, min(1.0, (lane - .2) * 3.5))        # sunk lanes that go blue
            for k in range(nz):
                sdf[i, j, k] = (z0 + (k + .5) * vox - h) * .8


@njit(parallel=True, cache=True)
def splat(sdf, lo, rm, vox, x0, z0, w):
    nx, ny, nz = sdf.shape
    xs = lo[:, 0]
    for i in prange(nx):
        x = x0 + (i + .5) * vox
        a, b = np.searchsorted(xs, x - rm - w), np.searchsorted(xs, x + rm + w)
        for n in range(a, b):
            cx, cy, cz, r = lo[n]
            dx = x - cx
            if abs(dx) > r + w:
                continue
            m = np.sqrt((r + w) ** 2 - dx * dx)
            j0, j1 = max(0, int((cy - m - x0) / vox)), min(ny, int((cy + m - x0) / vox) + 1)
            k0, k1 = max(0, int((cz - m - z0) / vox)), min(nz, int((cz + m - z0) / vox) + 1)
            for j in range(j0, j1):
                dy = x0 + (j + .5) * vox - cy
                for k in range(k0, k1):
                    dz = z0 + (k + .5) * vox - cz
                    d = np.sqrt(dx * dx + dy * dy + dz * dz) - r
                    if d < sdf[i, j, k]:
                        sdf[i, j, k] = d


@njit(parallel=True, cache=True)
def detail(sdf, vox, x0, z0, w, hole):
    """Billows on every skin sized to what the voxels can carry, wispy erosion low down, then pack to 0..1."""
    nx, ny, nz = sdf.shape
    s1, s2 = max(74., vox * 5), max(33., vox * 2.6)
    for i in prange(nx):
        x = x0 + (i + .5) * vox
        for j in range(ny):
            y = x0 + (j + .5) * vox
            q = lumpy(x, y)
            cut = 0.
            if hole > 0:
                m = max(abs(x), abs(y))
                cut = max(0., (hole + vox * 1.5 - m)) * 4
            for k in range(nz):
                d = sdf[i, j, k]
                if d < w * 1.6 and d > -w * 1.6:
                    z = z0 + (k + .5) * vox
                    b = worley3(x / s1, y / s1, z / s1, 41) * .62 + worley3(x / s2, y / s2, z / s2, 43) * .38
                    up = min(1., max(0., (z + 900) / 200))
                    d += (b - .48) * s1 * .62 * (.35 + .65 * max(q, up))
                    d += (22 - 10 * up) * fbm3(x / 190, y / 150, z / 60, 3, 47)
                d += cut
                sdf[i, j, k] = min(1.0, max(0.0, .5 - d / (2 * w)))


def shell(g, c, r, n, q0, q1, up):
    """n smaller puffs on the upper skin of each parent."""
    c, r = np.repeat(c, n, 0), np.repeat(r, n)
    v = g.normal(size=(len(c), 3)); v[:, 2] = np.abs(v[:, 2]) * up - .15
    v /= np.linalg.norm(v, axis=1)[:, None]
    rr = r * g.uniform(q0, q1, len(c))
    return c + v * (r - rr * .25)[:, None], rr


def cluster(g, x, y, top, foot):
    """A towering cumulus: turrets that get shorter away from the middle, each a leaning stack of bubbles."""
    out = []
    for i in range(int(foot / 42) + 4):
        a, d = g.uniform(0, 6.28), foot * g.uniform(0, 1) ** .6 * (i > 1)
        tx, ty = x + np.cos(a) * d * 1.35, y + np.sin(a) * d * .8
        tt = -880 + (top + 880) * (1 - .8 * (d / foot) ** 1.3) * g.uniform(.72, 1.0)
        r = foot * g.uniform(.26, .4)
        z = -930.
        while z + r * .75 < tt:
            q = (z + 930) / max(1., tt + 930)
            out.append([tx + (z + 900) * .16 + g.normal() * r * .3, ty + g.normal() * r * .3, z, r * g.uniform(.8, 1.12)])
            z += r * g.uniform(.45, .75)
            r = max(38., r * (1 - .13 * g.uniform(.4, 1.6) * (.6 + q)))
    return out


def puffs(size, inner, seed, per_km2, towers, gens):
    g = np.random.default_rng(seed)
    n = int(per_km2 * (size / 1000) ** 2)
    p = g.uniform(-size / 2, size / 2, (n, 2))
    if inner:
        p = p[np.abs(p).max(1) > inner - 400]
    x, y = p[:, 0], p[:, 1]
    q = np.clip(fmap(x / 3600 * 3600, y * 3600 / 2600, 3600, 3, 131) * 2.4 + .45, 0, 1)
    cov = fmap(x, y * 1.35, 1500, 3, 71) + .5 * fmap(x, y, 480, 2, 73) + .28 * (q - .55)
    k = cov > .06
    p, cov = p[k], cov[k]
    r0 = np.clip(42 + 210 * np.clip(cov - .06, 0, .7) ** 1.1 * g.lognormal(0, .5, len(p)), 38, 260)
    base = -925 + 120 * fmap(p[:, 0], p[:, 1] * 5200 / 3600, 5200, 2, 5) + 30 * fmap(p[:, 0], p[:, 1], 1400, 2, 77)
    c0 = np.column_stack([p, base + r0 * g.uniform(.1, .7, len(p))])
    if towers:
        tw = np.array(sum((cluster(g, *t) for t in towers), []))
        c0, r0 = np.vstack([c0, tw[:, :3]]), np.append(r0, tw[:, 3])
    out = [np.column_stack([c0, r0])]
    c, r = c0, r0
    for n, q0, q1, up, rmin in ((9, .36, .66, 1.3, 0), (8, .34, .6, 1.1, 14))[:gens]:
        c, r = shell(g, c, r, n, q0, q1, up)
        c, r = c[r > rmin], r[r > rmin]
        out.append(np.column_stack([c, r]))
    o = np.vstack(out).astype(np.float64)
    return o[np.argsort(o[:, 0])]


def rand_towers(seed, n, half, inner, top, foot):
    g = np.random.default_rng(seed)
    t = []
    while len(t) < n:
        x, y = g.uniform(-half, half, 2)
        if max(abs(x), abs(y)) > inner:
            t.append((x, y, g.uniform(*top), g.uniform(*foot)))
    return t


# hand placed near the disc: tops stay under the land (z < -60), so the low sun never puts a cloud shadow on a country
TOWERS = [(-2700, 2500, -190, 620), (-3700, 1500, -430, 430), (3300, 2300, -330, 480), (4300, 3100, -170, 700), (3600, -1500, -420, 420),
          (2300, -3700, -300, 520), (-3900, -1900, -210, 640), (-2700, -3300, -470, 380), (-700, 4700, -240, 620), (700, 5300, -420, 480),
          (-5300, 4300, -160, 760), (5400, -4300, -180, 740), (-5200, -4900, -260, 640), (300, -5500, -330, 560), (5600, 400, -300, 560), (-5700, 300, -380, 480)]

if __name__ == "__main__":
    import cv2
    for ring in sys.argv[1:] or list(RINGS):
        t = time.time()
        vox, size, z0, z1, w, hole = RINGS[ring]
        n, nz = int(size / vox), int((z1 - z0) / vox)
        sdf = np.empty((n, n, nz), np.float32)
        deck(sdf, vox, -size / 2, z0)
        if ring == "near":
            sp = puffs(size + 900, 0, 5, 42, TOWERS, 2)
        elif ring == "mid":
            sp = puffs(size, hole, 6, 42, rand_towers(8, 70, 20000, 7200, (-560, -170), (380, 820)), 1)
        else:
            sp = puffs(size, hole, 7, 14, rand_towers(9, 420, 69000, 21000, (-520, -130), (500, 1100)), 1)
        splat(sdf, sp, sp[:, 3].max(), vox, -size / 2, z0, w * 1.6)
        detail(sdf, vox, -size / 2, z0, w, hole)
        np.save(os.path.join(CACHE, f"clouds_{ring}.npy"), sdf.astype(np.float16))
        np.savez(os.path.join(CACHE, f"clouds_{ring}_meta.npz"), vox=vox, x0=-size / 2, z0=z0, w=w)
        top = z0 + vox * (nz - np.argmax(sdf[:, :, ::-1] > .5, 2)); top[(sdf > .5).sum(2) == 0] = z0
        gx, gy = np.gradient(top, vox); shade = np.clip((.24 - gx * .97) / np.sqrt(1 + gx**2 + gy**2), 0, 1.2)
        im = np.hstack([(top.T[::-1] - z0) / 950 * 255, shade.T[::-1] * 200]).clip(0, 255).astype(np.uint8)
        cv2.imwrite(os.path.join(HERE, "tests", f"{ring}_top.png"), cv2.resize(im, (1600, 800), interpolation=cv2.INTER_AREA))
        print(ring, sdf.shape, "puffs", len(sp), "active", round(float((sdf > 0).mean()), 3), round(time.time() - t, 1), "s", flush=True)
