"""The valley as a place: a metric heightfield (metres) with a river, spurs,
terraces, a cliff and a shrine hill.  A pinhole camera finds where everything
is; the painters then work on top of that layout in 2-D."""
import math

import numpy as np
from numba import njit

from ..core import fbm, smooth

X0, X1, DX = -2000.0, 2000.0, 4.0
Z0, Z1, DZ = 0.0, 7000.0, 5.0
NX = int((X1 - X0) / DX) + 1
NZ = int((Z1 - Z0) / DZ) + 1

# materials
FOREST, MEADOW, FIELD, WATER, ROCK, PATH, PRECINCT = range(7)

CLIFF_Z = 940.0          # the face the water falls from
FALL_X = -292.0
FALL_TOP, FALL_FOOT = 168.0, 14.0
SHRINE = (150.0, 594.0)  # x, z of the shrine platform
SHRINE_Y = 52.0
STAIR_FOOT = (56.0, 540.0)
VILLAGE = (-92.0, 575.0)
POOL = (FALL_X, CLIFF_Z - 34.0)


def river_x(z):
    z = np.asarray(z, np.float64)
    return (44.0 * np.sin(z / 230.0 + 0.5) + 26.0 * np.sin(z / 93.0 + 1.9) - 14.0
            + 90.0 * np.sin(z / 900.0 + 2.6) * smooth(800.0, 1800.0, z))


def river_w(z):
    return 17.0 + 5.0 * np.sin(np.asarray(z) / 71.0)


def _spur(X, Z, z0, side, reach, height, width, skew, noise):
    """A ridge running out from one wall into the valley.  side: which wall;
    reach: x of the tip."""
    wall = side * 430.0
    tip = reach
    s = np.clip((wall - X) / (wall - tip + 1e-6), 0.0, 1.35)     # 0 at the wall, 1 at the tip
    line = z0 + skew * s * 200.0 + (noise - 0.5) * 130.0
    d = (Z - line) / (width * (1.0 - 0.35 * np.clip(s, 0, 1)))
    crest = height * (1.0 - np.clip(s, 0, 1.35) ** 1.7 * 0.78) * smooth(1.35, 1.0, s)
    return crest * np.maximum(0.0, 1.0 - np.abs(d) ** 1.35) ** 1.1


class Land:
    def __init__(self, seed=2000):
        xs = np.linspace(X0, X1, NX)
        zs = np.linspace(Z0, Z1, NZ)
        X, Z = np.meshgrid(xs, zs)
        n1 = fbm(NZ, NX, 90, seed, 4, cell_y=70)
        n2 = fbm(NZ, NX, 34, seed + 1, 4, cell_y=28)
        n3 = fbm(NZ, NX, 12, seed + 2, 3, cell_y=10)
        rx = river_x(Z)
        centre = rx * 0.55
        half = 150.0 + 60.0 * np.sin(Z / 410.0 + 0.8) + 40.0 * smooth(300.0, 900.0, Z)
        d = np.abs(X - centre) - half
        rise = np.clip(d / 330.0, 0.0, 1.0)
        wall = (rise ** 1.25) * (240.0 + 150.0 * (n1 - 0.4)) * (0.55 + 0.45 * smooth(250.0, 1000.0, Z))
        H = np.maximum(0.0, d) * 0.04 + wall + np.abs(n2 - 0.5) * 120.0 * rise + (n3 - 0.5) * 14.0 * rise
        H += (n3 - 0.5) * 1.2 + smooth(1400.0, 4000.0, Z) * 28.0
        # interlocking spurs, ridge behind ridge
        for k, (z0, side, reach, height, width, skew) in enumerate((
                (1330.0, -1, 40.0, 230.0, 190.0, 0.5), (1750.0, 1, -20.0, 270.0, 230.0, -0.4),
                (2350.0, -1, -80.0, 320.0, 270.0, 0.7), (2950.0, 1, 30.0, 360.0, 320.0, -0.6),
                (3650.0, -1, 60.0, 400.0, 380.0, 0.4), (430.0, 1, 250.0, 130.0, 120.0, 0.2),
                (360.0, -1, -230.0, 120.0, 130.0, -0.3), (1120.0, 1, 130.0, 150.0, 140.0, 0.6))):
            nz = fbm(NZ, NX, 60, seed + 20 + k, 3)
            sp = _spur(X, Z, z0, side, reach, height, width, skew, nz)
            sp = sp * (0.86 + 0.28 * n2) + (np.abs(n3 - 0.5) * 22.0) * (sp > 6)
            H = np.maximum(H, sp)
        # the far range
        far = smooth(3600.0, 4700.0, Z) * (150.0 + 520.0 * np.clip(fbm(NZ, NX, 150, seed + 40, 5, cell_y=120) - 0.25, 0, 1))
        H = np.maximum(H, far)

        M = np.full(H.shape, FOREST, np.uint8)
        flat = (H < 16.0) & (d < 30.0)
        M[flat] = MEADOW

        # terraces: the slope right of the river stepped into golden fields
        tx = X - rx
        terr = (tx > 24.0) & (tx < 175.0 + 40 * (n1 - 0.5)) & (Z > 390.0) & (Z < 985.0) & (H < 46.0)
        base = np.maximum(0.0, tx - 24.0) * 0.17 + (n2 - 0.5) * 5.0 + 1.0
        H = np.where(terr, np.maximum(0.0, np.floor(base / 2.6) * 2.6), H)
        M[terr] = FIELD
        # and a few paddies on the village side
        terr2 = (tx < -105.0) & (tx > -185.0) & (Z > 440.0) & (Z < 760.0) & (H < 30.0)
        base2 = np.maximum(0.0, -tx - 105.0) * 0.16 + (n2 - 0.5) * 4.0
        H = np.where(terr2, np.floor(base2 / 2.4) * 2.4, H)
        M[terr2] = FIELD

        # the shrine hill with its level precinct
        sx, sz = SHRINE
        r = np.hypot((X - sx - 26.0) / 1.25, (Z - sz - 22.0) / 1.05)
        hill = (SHRINE_Y + 26.0) * np.clip(1.0 - (r / 150.0) ** 2, 0.0, 1.0) ** 0.9
        H = np.maximum(H, hill + (n3 - 0.5) * 6.0 * (hill > 5))
        M[(hill > 6) & (H <= hill + 8)] = FOREST
        pr = np.maximum(np.abs(X - sx) / 27.0, np.abs(Z - sz) / 20.0)
        flatten = smooth(1.45, 1.0, pr)
        H = H * (1 - flatten) + SHRINE_Y * flatten
        M[pr < 1.05] = PRECINCT
        # the ground the stair climbs: a smooth ramp
        ax, az = STAIR_FOOT
        vx, vz = sx - 18.0 - ax, sz - 8.0 - az
        L2 = vx * vx + vz * vz
        t = np.clip(((X - ax) * vx + (Z - az) * vz) / L2, 0.0, 1.0)
        dist = np.hypot(X - (ax + vx * t), Z - (az + vz * t))
        ramp = 3.0 + (SHRINE_Y - 3.0) * t ** 1.05
        w = smooth(30.0 + (n2 - 0.5) * 36.0, 9.0, dist)
        H = H * (1 - w) + ramp * w
        M[dist < 7.0] = PATH

        # the cliff and the plateau above it
        edge = CLIFF_Z + (n2 - 0.5) * 46.0 + np.abs(X - FALL_X) * 0.10
        inplat = smooth(-168.0, -214.0, X + (n3 - 0.5) * 30.0)
        step = smooth(-7.0, 7.0, Z - edge) * smooth(CLIFF_Z + 420.0, CLIFF_Z + 250.0, Z) * inplat
        top = FALL_TOP + (n2 - 0.5) * 38.0 + np.maximum(0.0, Z - edge) * 0.12 + np.maximum(0.0, np.abs(X - FALL_X) - 60) * 0.18
        top = np.where(np.abs(X - FALL_X) < 11.0, FALL_TOP - 4.0, top)
        H = np.where(step > 0.02, np.maximum(H, H + (top - H) * step), H)
        cliff = (np.abs(Z - edge) < 15.0) & (inplat > 0.4)
        M[cliff] = ROCK
        # bare rock where it is steep
        gz, gx = np.gradient(H, DZ, DX)
        slope = np.hypot(gx, gz)
        M[(slope > 1.5) & (M == FOREST) & (n1 > 0.45)] = ROCK
        # the pool under the fall and its stream
        pr = np.hypot((X - POOL[0]) / 36.0, (Z - POOL[1]) / 24.0)
        H = np.where(pr < 1.3, np.minimum(H, FALL_FOOT + np.maximum(0, pr - 1.0) * 30), H)
        M[pr < 1.0] = WATER
        ax, az = POOL
        bx, bz = float(river_x(700.0)), 700.0
        vx, vz = bx - ax, bz - az
        t = np.clip(((X - ax) * vx + (Z - az) * vz) / (vx * vx + vz * vz), 0.0, 1.0)
        dist = np.hypot(X - (ax + vx * t) + 14 * np.sin(t * 9.0), Z - (az + vz * t))
        brook = (dist < 8.5) & (pr >= 1.0)
        M[brook] = WATER
        H = np.where(dist < 16.0, np.minimum(H, FALL_FOOT * (1 - t) + 1.0 + np.maximum(0, dist - 6) * 0.8), H)
        # the river
        dr = np.abs(X - rx)
        rw = river_w(Z) * 0.5
        bed = (dr < rw + 18.0) & (Z < 3400.0) & (H < 22.0)
        H = np.where(bed, np.minimum(H, np.maximum(0.0, dr - rw) * 0.18), H)
        M[(dr < rw) & bed] = WATER
        M[(dr >= rw) & (dr < rw + 5.0) & bed] = PATH
        # village ground
        vr = np.hypot((X - VILLAGE[0]) / 78.0, (Z - VILLAGE[1]) / 92.0)
        yard = (vr < 1.0) & (M != WATER)
        H = np.where(yard, np.minimum(H, 5.0), H)
        M[yard & (M != FIELD)] = MEADOW

        self.H = np.ascontiguousarray(np.maximum(H, 0.0), np.float32)
        self.M = np.ascontiguousarray(M, np.uint8)
        gz, gx = np.gradient(self.H, DZ, DX)
        self.gx, self.gz = gx.astype(np.float32), gz.astype(np.float32)

    def sample(self, x, z, grid=None):
        grid = self.H if grid is None else grid
        fx = np.clip((np.asarray(x, np.float64) - X0) / DX, 0, NX - 1.001)
        fz = np.clip((np.asarray(z, np.float64) - Z0) / DZ, 0, NZ - 1.001)
        ix, iz = fx.astype(int), fz.astype(int)
        ax, az = fx - ix, fz - iz
        return ((grid[iz, ix] * (1 - ax) + grid[iz, ix + 1] * ax) * (1 - az)
                + (grid[iz + 1, ix] * (1 - ax) + grid[iz + 1, ix + 1] * ax) * az)

    def material(self, x, z):
        ix = np.clip(np.round((np.asarray(x) - X0) / DX).astype(int), 0, NX - 1)
        iz = np.clip(np.round((np.asarray(z) - Z0) / DZ).astype(int), 0, NZ - 1)
        return self.M[iz, ix]

    def shadows(self, sun, step=14.0, n=46):
        """1 where the sun reaches the ground, 0 where a ridge stands in the way."""
        sx, sy, sz = sun
        hl = math.hypot(sx, sz)
        ux, uz, rise = sx / hl, sz / hl, sy / hl
        xs = np.linspace(X0, X1, NX)
        zs = np.linspace(Z0, Z1, NZ)
        X, Z = np.meshgrid(xs, zs)
        lit = np.ones(self.H.shape, np.float32)
        base = self.H + 5.0
        for k in range(1, n + 1):
            d = step * k * (1 + k * 0.03)
            h = self.sample(X + ux * d, Z + uz * d)
            lit = np.minimum(lit, np.clip((base + rise * d - h) / 14.0 + 0.5, 0, 1))
        return lit.astype(np.float32)


class View:
    def __init__(self, W=2048, H=1152, cam_x=0.0, cam_y=200.0, horizon=300.0, hfov=62.0):
        self.W, self.H = W, H
        self.cx, self.cy = W / 2.0, float(horizon)
        self.f = (W / 2.0) / math.tan(math.radians(hfov / 2.0))
        self.x, self.y = cam_x, cam_y

    def project(self, x, y, z):
        z = np.maximum(np.asarray(z, np.float64), 1.0)
        return (self.cx + self.f * (np.asarray(x) - self.x) / z, self.cy + self.f * (self.y - np.asarray(y)) / z)

    def px(self, metres, z):
        return self.f * metres / np.maximum(z, 1.0)


@njit(cache=True)
def _march(Hg, W, H, f, cx, cy, camx, camy, znear, zfar, depth, wx, wy, wz):
    for u in range(W):
        slope = (u + 0.5 - cx) / f
        ymin = float(H)
        z = znear
        while z < zfar and ymin > 0.0:
            x = camx + slope * z
            fx = (x - X0) / DX
            fz = (z - Z0) / DZ
            fx = min(max(fx, 0.0), NX - 1.001)
            fz = min(max(fz, 0.0), NZ - 1.001)
            ix = int(fx)
            iz = int(fz)
            ax = fx - ix
            az = fz - iz
            h = ((Hg[iz, ix] * (1 - ax) + Hg[iz, ix + 1] * ax) * (1 - az)
                 + (Hg[iz + 1, ix] * (1 - ax) + Hg[iz + 1, ix + 1] * ax) * az)
            v = cy + f * (camy - h) / z
            if v < ymin:
                top = max(0, int(math.floor(v + 0.5)))
                bot = min(H, int(math.floor(ymin + 0.5)))
                for row in range(top, bot):
                    # height actually seen on this row of a standing face
                    seen = camy - (row + 0.5 - cy) * z / f
                    depth[row, u] = z
                    wx[row, u] = x
                    wy[row, u] = min(h, seen) if bot - top > 3 else h
                    wz[row, u] = z
                ymin = v
            z += max(0.7, z * 0.0022)


def raycast(land, view, znear, zfar):
    """Depth and world position of the ground seen between two distances."""
    W, H = view.W, view.H
    depth = np.full((H, W), np.inf, np.float32)
    wx = np.zeros((H, W), np.float32)
    wy = np.zeros((H, W), np.float32)
    wz = np.zeros((H, W), np.float32)
    _march(land.H, W, H, view.f, view.cx, view.cy, view.x, view.y, max(znear, 40.0), zfar, depth, wx, wy, wz)
    return depth, wx, wy, wz
