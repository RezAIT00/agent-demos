"""Secondary effects: sparks, liquid spray, glass crumbs, flakes, grit (rebuilt per frame) and smoke/dust volumes."""
import math, pickle, os
import numpy as np
import bpy
from mathutils import Vector, Matrix

from common import *
import motion as MO
import lib as L
from mats import M

G = 9.81
PI = math.pi
PARK = np.array((0.0, 0.0, -40.0))
NSEG = 4


# ---------------------------------------------------------------- trajectories
def _flight(p0, v0, k, tau):
    """Ballistic flight with linear drag k."""
    tau = np.asarray(tau, float)[..., None]
    vt = np.array((0.0, 0.0, -G)) / k
    e = np.exp(-k * tau)
    p = p0 + (v0 - vt) / k * (1 - e) + vt * tau
    v = (v0 - vt) * e + vt
    return p, v


def trajectories(t0, p0, v0, k, wall_x, restitution=0.35, friction=0.55, stick=False, floor=0.004):
    """Pre-solve bounce segments for N particles."""
    n = len(t0)
    ts = np.full((n, NSEG), 1e9)
    ps = np.zeros((n, NSEG, 3))
    vs = np.zeros((n, NSEG, 3))
    ts[:, 0], ps[:, 0], vs[:, 0] = t0, p0, v0
    alive = np.ones(n, bool)
    for s in range(NSEG - 1):
        idx = np.nonzero(alive)[0]
        if len(idx) == 0:
            break
        A, B = ps[idx, s], vs[idx, s]
        grid = np.linspace(0, 3.2, 161)
        z = _flight(A[:, None, :], B[:, None, :], k, np.broadcast_to(grid, (len(idx), 161)))[0][:, :, 2]
        below = z < floor
        below[:, 0] = False
        has = below.any(1)
        first = np.argmax(below, 1)
        lo = grid[np.maximum(first - 1, 0)]
        hi = grid[first]
        for _ in range(10):
            mid = (lo + hi) / 2
            zm = _flight(A, B, k, mid)[0][:, 2]
            lo = np.where(zm >= floor, mid, lo)
            hi = np.where(zm >= floor, hi, mid)
        pi_, vi = _flight(A, B, k, lo)
        pi_[:, 2] = floor
        vn = vi.copy()
        vn[:, 2] = -vi[:, 2] * restitution
        vn[:, 0] *= friction
        vn[:, 1] *= friction
        done = (np.abs(vn[:, 2]) < 0.35) | stick
        vn[done] = 0.0
        j = idx[has]
        ts[j, s + 1] = t0[j] * 0 + ts[j, s] + lo[has]
        ps[j, s + 1] = pi_[has]
        vs[j, s + 1] = vn[has]
        alive[:] = False
        alive[j[~done[has]]] = True
    return ts, ps, vs


class Particles:
    def __init__(self, name, mat, shape, t0, p0, v0, size, life, k=0.6, wall_x=None, restitution=0.35, friction=0.55, stick=False, seed=0, glow=False):
        self.name, self.mat, self.shape = name, mat, shape
        self.t0 = np.asarray(t0, float)
        self.size = np.asarray(size, float)
        self.life = np.asarray(life, float)
        self.k = k
        self.stick = stick
        self.wall_x = wall_x
        self.ts, self.ps, self.vs = trajectories(self.t0, np.asarray(p0, float), np.asarray(v0, float), k, wall_x, restitution, friction, stick)
        rng = np.random.default_rng(seed)
        self.axis = rng.normal(0, 1, (len(self.t0), 3))
        self.axis /= np.linalg.norm(self.axis, axis=1)[:, None]
        self.rate = rng.uniform(4, 30, len(self.t0))
        self.jit = rng.uniform(0.6, 1.4, (len(self.t0), 4, 3))

    def state(self, w):
        n = len(self.t0)
        born = (w >= self.t0) & (w < self.t0 + self.life)
        pos = np.tile(PARK, (n, 1))
        vel = np.zeros((n, 3))
        rest = np.zeros(n, bool)
        idx = np.nonzero(born)[0]
        if len(idx):
            seg = np.maximum((self.ts[idx] <= w).sum(1) - 1, 0)
            ta = self.ts[idx, seg]
            A, B = self.ps[idx, seg], self.vs[idx, seg]
            tau = w - ta
            p, v = _flight(A, B, self.k, tau)
            still = np.abs(B).sum(1) < 1e-9
            p[still] = A[still]
            v[still] = 0
            if self.wall_x is not None:
                over = p[:, 0] > self.wall_x - 0.004
                # only particles on the vehicle side are stopped by the concrete face
                low = over & (p[:, 2] < 1.75)
                p[low, 0] = self.wall_x - 0.004 - (p[low, 0] - self.wall_x) * 0.18
                v[low, 0] *= -0.2
            pos[idx] = p
            vel[idx] = v
            rest[idx] = still
        return born, pos, vel, rest


TEMPLATES = {}


def template(shape):
    if shape in TEMPLATES:
        return TEMPLATES[shape]
    if shape == "drop":
        t = (1 + 5 ** 0.5) / 2
        V = np.array([(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)], float)
        V /= np.linalg.norm(V[0])
        F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    elif shape == "streak":
        V = np.array([(0, 0, 0.5), (1, 0, 0.05), (-0.5, 0.866, 0.05), (-0.5, -0.866, 0.05), (0, 0, -0.5)], float)
        F = [(0, 1, 2), (0, 2, 3), (0, 3, 1), (4, 2, 1), (4, 3, 2), (4, 1, 3)]
    elif shape == "shard":
        V = np.array([(1.2, 0, 0), (-0.6, 0.9, 0.05), (-0.6, -0.9, -0.05), (0, 0.05, 0.32)], float)
        F = [(0, 1, 2), (0, 3, 1), (1, 3, 2), (2, 3, 0)]
    elif shape == "flake":
        V = np.array([(1.1, 0, 0), (-0.6, 0.8, 0), (-0.5, -0.9, 0), (0.0, 0.0, 0.07)], float)
        F = [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)]
    else:  # grit: lumpy octahedron
        V = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 0.8), (0, 0, -0.8)], float)
        F = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]
    TEMPLATES[shape] = (V, F)
    return V, F


def make_mesh(ps):
    V, F = template(ps.shape)
    n, nv = len(ps.t0), len(V)
    verts = np.tile(PARK, (n * nv, 1))
    faces = [tuple(i * nv + j for j in f) for i in range(n) for f in F]
    me = bpy.data.meshes.new("fx_" + ps.name)
    me.from_pydata(verts.tolist(), [], faces)
    me.materials.append(M(ps.mat))
    if ps.shape == "drop":
        me.shade_smooth()
    o = bpy.data.objects.new("fx_" + ps.name, me)
    o["fx"] = ps.name
    if ps.shape == "streak":
        o.visible_shadow = False
    o.hide_render = False
    return o


def _basis(d):
    d = d / (np.linalg.norm(d, axis=1)[:, None] + 1e-12)
    ref = np.where(np.abs(d[:, 2:3]) < 0.9, np.array((0.0, 0.0, 1.0)), np.array((1.0, 0.0, 0.0)))
    a = np.cross(ref, d)
    a /= np.linalg.norm(a, axis=1)[:, None] + 1e-12
    b = np.cross(d, a)
    return a, b, d


def mesh_verts(ps, w, shutter_w):
    """Vertex positions for world time w; shutter_w = world seconds covered by the exposure."""
    V, _ = template(ps.shape)
    born, pos, vel, rest = ps.state(w)
    n, nv = len(ps.t0), len(V)
    age = np.clip((w - ps.t0) / np.maximum(ps.life, 1e-3), 0, 1)
    size = ps.size.copy()
    speed = np.linalg.norm(vel, axis=1)
    if ps.shape == "streak":
        fade = np.clip((1 - age) * 2.2, 0, 1)
        a, b, d = _basis(np.where(speed[:, None] > 1e-4, vel, np.array((0.0, 0.0, 1.0))))
        length = np.clip(speed * shutter_w * 1.6, size * 3.0, 0.45)
        rad = size * (0.35 + 0.65 * fade)
        out = (a[:, None, :] * (V[None, :, 0:1] * rad[:, None, None]) + b[:, None, :] * (V[None, :, 1:2] * rad[:, None, None]) + d[:, None, :] * (V[None, :, 2:3] * length[:, None, None]))
    elif ps.shape == "drop":
        a, b, d = _basis(np.where(speed[:, None] > 0.05, vel, np.array((0.0, 0.0, 1.0))))
        stretch = 1.0 + np.clip(speed * (shutter_w + 0.0011) / np.maximum(size, 1e-4) * 0.5, 0, 3.2)
        rad = size / np.sqrt(stretch) * 1.05
        along = size * stretch ** 0.9
        flat = rest
        rad = np.where(flat, size * 2.2, rad)
        along = np.where(flat, size * 0.12, along)
        a[flat] = (1, 0, 0)
        b[flat] = (0, 1, 0)
        d[flat] = (0, 0, 1)
        out = (a[:, None, :] * (V[None, :, 0:1] * rad[:, None, None]) + b[:, None, :] * (V[None, :, 1:2] * rad[:, None, None]) + d[:, None, :] * (V[None, :, 2:3] * along[:, None, None]))
    else:
        ang = ps.rate * np.where(rest, 0.0, w - ps.t0)
        c, s = np.cos(ang), np.sin(ang)
        k = ps.axis
        base = V[None, :, :] * ps.jit[:, :nv, :] if nv <= 4 else V[None, :, :] * ps.jit[:, :1, :]
        base = base * size[:, None, None]
        out = base * c[:, None, None] + np.cross(np.broadcast_to(k[:, None, :], base.shape), base) * s[:, None, None] + k[:, None, :] * (np.sum(base * k[:, None, :], axis=2, keepdims=True)) * (1 - c[:, None, None])
        if rest.any():
            flat = (V[None, :, :] * size[rest, None, None] * np.array((1.0, 1.0, 0.18)))
            out[rest] = flat
    verts = pos[:, None, :] + out
    verts[~born] = PARK
    if ps.shape != "streak":
        verts[born, :, 2] = np.maximum(verts[born, :, 2], 0.0015)
    return verts.reshape(-1, 3)


# ---------------------------------------------------------------- emitters
def world_pts(veh, w, local):
    Mb = np.array(MO.body_matrix(veh, float(w)))
    return local @ Mb[:3, :3].T + Mb[:3, 3]


def wt(v):
    return float(world_time(v))


def build_particles(plan):
    rng = np.random.default_rng(2024)
    out = []
    U = rng.uniform
    for veh, hit_w, bx, ly, vh in (("sedan", W_SEDAN_HIT, BARRIER_S, LANE_S, 10.0), ("truck", W_TRUCK_HIT, BARRIER_T, LANE_T, 23.0)):
        big = 1.0 if veh == "sedan" else 1.35
        # ---- sparks at the contact line, and a second crackle as metal grinds
        n = int(360 * big)
        t0 = hit_w + np.concatenate([U(0.0, 0.02, n * 2 // 3), U(0.02, 0.20, n - n * 2 // 3)])
        zhi = 0.75 if veh == "sedan" else 1.05
        p0 = np.stack([bx - U(0.01, 0.14, n), ly + U(-0.95, 0.95, n), U(0.22, zhi, n)], 1)
        v0 = np.stack([-U(0.5, 11, n), rng.normal(0, 5.5, n) + (p0[:, 1] - ly) * 4.0, U(-1.5, 6.5, n)], 1)
        out.append(Particles(veh + "_sparks", "spark", "streak", t0, p0, v0, U(0.0016, 0.0042, n), U(0.08, 0.55, n), 1.6, bx, 0.55, 0.7, seed=1))
        n = int(36 * big)
        t0 = U(wt(vh + 1.3), wt(vh + 5.2), n)
        c = np.array((1.75, 0.0, 0.55)) if veh == "sedan" else np.array((2.45, -0.2, 0.95))
        bursts = [wt(vh + a) for a in (0.9, 1.9, 2.7, 3.4, 4.3)]
        centres = [world_pts(veh, b, c[None, :] + rng.normal(0, 0.16, (1, 3)))[0] for b in bursts]
        which = rng.integers(0, len(bursts), n)
        t0 = np.array([bursts[i] for i in which]) + U(0, 0.014, n)
        p0 = np.array([centres[i] for i in which]) + rng.normal(0, 0.025, (n, 3))
        v0 = rng.normal(0, 3.2, (n, 3)) + np.array((-1.0, 0, 1.2))
        out.append(Particles(veh + "_sparks_bay", "spark_hot", "streak", t0, p0, v0, U(0.0011, 0.0026, n), U(0.03, 0.22, n), 2.6, bx, 0.5, 0.7, seed=2))
        # ---- coolant out of the split radiator, then from hoses and the bottle
        rad_v = vh + (0.46 if veh == "sedan" else 0.66)
        lx, hy, z0, z1 = (2.07, 0.33, 0.30, 0.66) if veh == "sedan" else (2.74, 0.45, 0.68, 1.28)
        n = int(620 * big)
        t0 = wt(rad_v) + np.abs(rng.normal(0, 0.035, n)) - 0.002
        loc = np.stack([lx + U(-0.04, 0.04, n), rng.normal(0, hy * 0.45, n).clip(-hy, hy), U(z0, z1, n)], 1)
        w_r = wt(rad_v)
        p0 = world_pts(veh, w_r, loc)
        radial = np.stack([np.zeros(n), loc[:, 1] / hy, (loc[:, 2] - (z0 + z1) / 2) / (z1 - z0) * 2], 1)
        v0 = radial * U(0.6, 4.6, (n, 1)) + np.stack([-U(-0.8, 3.2, n), rng.normal(0, 0.9, n), U(-0.2, 3.6, n)], 1)
        sz = U(0.0027, 0.0080, n)
        sz[rng.random(n) < 0.03] *= 1.9
        out.append(Particles(veh + "_coolant", "coolant", "drop", t0, p0, v0, sz, U(3.0, 9.0, n), 1.1, bx, 0.05, 0.2, True, seed=3))
        n = int(190 * big)
        jets = [(wt(vh + a), np.array(q)) for a, q in ((1.1, (2.0, -0.45, 0.65)), (1.5, (1.95, 0.25, 0.45)), (2.1, (1.7, 0.1, 0.7)))] if veh == "sedan" else \
               [(wt(vh + a), np.array(q)) for a, q in ((1.5, (2.65, -0.25, 1.3)), (1.9, (2.6, 0.3, 0.72)), (2.3, (2.5, -0.1, 1.1)))]
        which = rng.integers(0, len(jets), n)
        t0 = np.array([jets[i][0] for i in which]) + U(0, 0.05, n)
        p0 = np.array([world_pts(veh, jets[i][0], jets[i][1][None, :])[0] for i in range(len(jets))])[which] + rng.normal(0, 0.018, (n, 3))
        dirs = rng.normal(0, 1, (len(jets), 3))
        dirs[:, 2] = np.abs(dirs[:, 2]) + 0.6
        dirs /= np.linalg.norm(dirs, axis=1)[:, None]
        v0 = dirs[which] * U(1.0, 4.4, (n, 1)) + rng.normal(0, 0.45, (n, 3))
        out.append(Particles(veh + "_coolant_jets", "coolant", "drop", t0, p0, v0, U(0.003, 0.009, n), U(3.0, 8.0, n), 1.2, bx, 0.05, 0.2, True, seed=4))
        # ---- oil when the block and sump let go
        n = int(240 * big)
        ov = vh + (3.35 if veh == "sedan" else 3.65)
        c = np.array((1.55, 0.0, 0.45)) if veh == "sedan" else np.array((2.05, -0.03, 0.88))
        loc = c + np.stack([U(-0.24, 0.24, n), rng.normal(0, 0.09, n), rng.normal(0, 0.09, n)], 1)
        t0 = wt(ov) + np.abs(rng.normal(0, 0.035, n))
        p0 = world_pts(veh, wt(ov), loc)
        v0 = (loc - c) * U(5, 16, (n, 1)) + np.stack([rng.normal(-0.2, 0.9, n), rng.normal(0, 1.3, n), U(-0.3, 2.9, n)], 1)
        out.append(Particles(veh + "_oil", "oil", "drop", t0, p0, v0, U(0.0032, 0.011, n), U(3.0, 9.0, n), 1.0, bx, 0.03, 0.2, True, seed=5))
        if veh == "truck":
            n = 110
            loc = np.array((1.97, -0.39, 1.10)) + rng.normal(0, 0.04, (n, 3))
            t0 = wt(24.62) + np.abs(rng.normal(0, 0.012, n))
            v0 = rng.normal(0, 1.5, (n, 3)) + np.array((0.1, -1.4, 0.9))
            out.append(Particles("truck_turbo_oil", "oil", "drop", t0, world_pts(veh, wt(24.62), loc), v0, U(0.0025, 0.007, n), U(3, 8, n), 1.2, bx, 0.03, 0.2, True, seed=15))
        # ---- glass: windscreen and lamp crumbs
        n = int(130 * big)
        shards = [b for b in plan[veh] if b["group"] == "windscreen" and b["kind"] == "shard"]
        if shards:
            pick = rng.integers(0, len(shards), n)
            p0 = np.array([shards[i]["p0"] for i in pick]) + rng.normal(0, 0.035, (n, 3))
            v0 = np.array([shards[i]["v0"] for i in pick]) * U(0.55, 1.35, (n, 1)) + rng.normal(0, 0.8, (n, 3))
            t0 = np.array([shards[i]["w_r"] for i in pick]) + U(0, 0.012, n)
            out.append(Particles(veh + "_glasscrumbs", "glass_shard", "shard", t0, p0, v0, U(0.004, 0.010, n), np.full(n, 99.0), 0.9, bx, 0.3, 0.6, seed=6))
        # tempered side windows burst into granules that spray out sideways and fall
        for side, pts in sorted(plan.get("sidewin", {}).get(veh, {}).items()):
            n = int(170 * big)
            loc = np.asarray(pts, float)[rng.integers(0, len(pts), n)] + rng.normal(0, 0.008, (n, 3))
            sgn = 1.0 if side == "l" else -1.0
            t_ = wt(vh + 0.17)
            t0 = t_ + np.abs(rng.normal(0, 0.012, n))
            v0 = np.stack([rng.normal(-0.4, 0.8, n), sgn * U(0.4, 2.6, n), rng.normal(0.1, 0.7, n)], 1)
            out.append(Particles(veh + "_sideglass_" + side, "glass_shard", "shard", t0, world_pts(veh, t_, loc), v0, U(0.0035, 0.0085, n), np.full(n, 99.0), 0.9, bx, 0.3, 0.6, seed=16))
        n = int(170 * big)
        zl = 0.64 if veh == "sedan" else 1.13
        yl = 0.62 if veh == "sedan" else 0.86
        side = rng.choice([-1.0, 1.0], n)
        p0 = np.stack([bx - U(0.02, 0.2, n), ly + side * yl + rng.normal(0, 0.09, n), zl + rng.normal(0, 0.05, n)], 1)
        v0 = np.stack([-U(0.2, 5.5, n), side * U(0.2, 4.8, n), U(-0.4, 4.6, n)], 1)
        t0 = hit_w + U(0.002, 0.03, n)
        out.append(Particles(veh + "_lampcrumbs", "glass_lamp", "shard", t0, p0, v0, U(0.003, 0.0095, n), np.full(n, 99.0), 0.9, bx, 0.3, 0.6, seed=7))
        # ---- paint and trim flakes
        for tag, mat, count in (("paint", "paint_sedan" if veh == "sedan" else "paint_truck", 55), ("trim", "plastic_black", 45), ("metal", "satin_chrome", 22)):
            n = int(count * big)
            p0 = np.stack([bx - U(0.01, 0.35, n), ly + U(-0.95, 0.95, n), U(0.18, 0.8 if veh == "sedan" else 1.25, n)], 1)
            v0 = np.stack([-U(0.2, 6.5, n), (p0[:, 1] - ly) * U(1, 5, n) + rng.normal(0, 1.4, n), U(-0.5, 4.8, n)], 1)
            t0 = hit_w + np.abs(rng.normal(0, 0.03, n)) + 0.003
            out.append(Particles(veh + "_flk_" + tag, mat, "flake", t0, p0, v0, U(0.0045, 0.016, n) * (0.7 if tag == "metal" else 1.0), np.full(n, 99.0), 1.7, bx, 0.2, 0.5, seed=8 + len(tag)))
        # ---- concrete grit
        n = 120 if veh == "sedan" else 560
        spread_y, zc = (0.9, 0.55) if veh == "sedan" else (1.35, 0.95)
        p0 = np.stack([np.full(n, bx - 0.015), ly + rng.normal(0, spread_y * 0.5, n).clip(-spread_y, spread_y), (zc + rng.normal(0, 0.36, n)).clip(0.05, 1.74)], 1)
        radial = np.stack([np.zeros(n), p0[:, 1] - ly, p0[:, 2] - zc + 0.15], 1)
        radial /= np.linalg.norm(radial, axis=1)[:, None] + 1e-6
        v0 = radial * U(0.6, 7.0, (n, 1)) + np.stack([-U(0.1, 4.2, n) ** 1.1, rng.normal(0, 0.5, n), U(0.0, 2.6, n)], 1)
        t0 = hit_w + np.abs(rng.normal(0, 0.022 if veh == "sedan" else 0.04, n)) + 0.002
        sz = U(0.0025, 0.010, n)
        sz[rng.random(n) < 0.04] *= 2.2
        out.append(Particles(veh + "_grit", "grit", "grit", t0, p0, v0, sz, np.full(n, 99.0), 1.25, bx, 0.18, 0.4, seed=11))
    return out


def update(particles, objs, vframe, fps):
    v = vframe / fps
    w = float(world_time(v))
    rate = float(time_rate(v))
    shutter = 0.5 / fps * rate
    for ps in particles:
        o = objs[ps.name]
        verts = mesh_verts(ps, w, shutter)
        o.data.vertices.foreach_set("co", verts.astype(np.float32).ravel())
        o.data.update()


# ---------------------------------------------------------------- volumes
def puff_material(name, color, scale, seed):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    outn = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = (*color, 1)
    vol.inputs["Anisotropy"].default_value = 0.25
    co = nt.nodes.new("ShaderNodeTexCoord")
    ln = nt.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    nt.links.new(co.outputs["Object"], ln.inputs[0])
    add = nt.nodes.new("ShaderNodeVectorMath")
    add.operation = "ADD"
    nt.links.new(co.outputs["Object"], add.inputs[0])
    add.inputs[1].default_value = (seed * 3.7, seed * 1.9, seed * 5.3)
    add.name = "churn"
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = 3.5
    nz.inputs["Roughness"].default_value = 0.68
    nt.links.new(add.outputs[0], nz.inputs["Vector"])
    # shape = falloff from the centre, broken up by noise
    pert = nt.nodes.new("ShaderNodeMath")
    pert.operation = "MULTIPLY_ADD"
    nt.links.new(nz.outputs[0], pert.inputs[0])
    pert.inputs[1].default_value = -2.35
    pert.inputs[2].default_value = 1.18
    s = nt.nodes.new("ShaderNodeMath")
    s.operation = "ADD"
    nt.links.new(ln.outputs["Value"], s.inputs[0])
    nt.links.new(pert.outputs[0], s.inputs[1])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.interpolation_type = "SMOOTHSTEP"
    nt.links.new(s.outputs[0], mr.inputs[0])
    for i, val in enumerate((0.45, 1.0, 1.0, 0.0)):
        mr.inputs[1 + i].default_value = val
    dens = nt.nodes.new("ShaderNodeValue")
    dens.name = "density"
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    nt.links.new(mr.outputs[0], mul.inputs[0])
    nt.links.new(dens.outputs[0], mul.inputs[1])
    nt.links.new(mul.outputs[0], vol.inputs["Density"])
    nt.links.new(vol.outputs[0], outn.inputs["Volume"])
    return m


def puff_specs():
    """Each puff: spawn world time, life, start centre, velocity, radius range, peak density, colour, squash."""
    rng = np.random.default_rng(77)
    U = rng.uniform
    P = []

    def add(w0, life, c, v, r0, r1, dens, color, squash=0.75, scale=2.1, rise=0.12):
        P.append(dict(w0=float(w0), life=float(life), c=np.array(c, float), v=np.array(v, float), r0=r0, r1=r1, dens=dens, color=color, squash=squash, scale=scale, rise=rise))

    # tyre smoke at both launches
    for veh, n, dens, size, gap in (("sedan", 20, 5.4, 1.12, 0.082), ("truck", 11, 1.8, 0.72, 0.15)):
        p = MO.VEH[veh]
        for i in range(n):
            w0 = p["launch"] + 0.03 + i * gap
            spd = float(p["speed"](w0))
            for s in (-1, 1):
                x = float(MO.root_x(veh, w0)) + p["axr"] - 0.22
                y = MO.lane_y(veh, w0) + s * (0.84 if veh == "sedan" else 0.96)
                # the wake drags part of the cloud along with the car for a moment
                carry = spd * 0.62 if veh == "sedan" else spd * 0.3
                add(w0, 2.9, (x + U(-0.2, 0.1), y + U(-0.08, 0.08), U(0.10, 0.26)), (carry + U(-1.7, -0.3), s * U(0.1, 0.6), U(0.1, 0.55)), 0.15 * size, U(0.55, 0.95) * size,
                    dens * (1 - i / (n + 6)), (0.85, 0.85, 0.87), 0.66, 3.2, 0.16)
    # diesel soot on launch and at each gear change
    for w0, d in [(W_TRUCK_LAUNCH + a, b) for a, b in ((-0.06, 4.5), (0.22, 5.2), (0.65, 4.0), (1.35, 3.4), (3.2, 3.0), (4.7, 2.2), (6.1, 1.6))]:
        x = float(MO.root_x("truck", w0)) - 3.78
        add(w0, 1.4, (x, MO.lane_y("truck", w0) - 0.62, 0.52), (U(-2.4, -1.2), U(-0.05, 0.25), U(0.25, 0.6)), 0.12, 0.55, d, (0.045, 0.042, 0.040), 0.8, 2.6, 0.3)
    # barrier dust: thrown out past both sides of the block so it frames the wreck without hiding the engine
    for veh, hit, bx, ly, half, n, scale_, dens in (("sedan", W_SEDAN_HIT, BARRIER_S, LANE_S, BAR_HALF_S, 6, 1.0, 0.85), ("truck", W_TRUCK_HIT, BARRIER_T, LANE_T, BAR_HALF_T, 10, 1.3, 1.05)):
        for i in range(n):
            s = 1 if i % 2 == 0 else -1
            far = s > 0 if veh == "sedan" else s < 0
            y = ly + s * U(half - 0.1, half + 0.55)
            z = U(0.12, 0.7 if veh == "sedan" else 1.1)
            x = bx - U(-0.1, 0.35)
            camera_side = (s < 0)
            add(hit + U(0.004, 0.05), U(3.5, 5.5), (x, y, z), (U(-0.9, 0.5), s * U(1.2, 3.4), U(0.05, 0.9)), 0.12 * scale_, U(0.45, 0.85) * scale_,
                dens * U(0.6, 1.1) * (0.45 if camera_side else 1.0), (0.46, 0.43, 0.38) if veh == "truck" else (0.55, 0.54, 0.52), 0.72, 2.0, 0.06)
        for i in range(2):                                  # a wisp of steam drifting up behind the bay
            add(hit + 0.16 + i * 0.5, 3.4, (bx - 0.25, ly + (1.0 if veh == "sedan" else 1.2) + U(-0.2, 0.2), (0.9 if veh == "sedan" else 1.4)),
                (U(-0.3, 0.3), U(0.2, 0.7), U(0.6, 1.2)), 0.08, 0.42, 0.75, (0.85, 0.87, 0.9), 0.9, 3.0, 0.35)
    return P


def puff_state(s, w):
    age = w - s["w0"]
    if age < 0 or age > s["life"]:
        return None
    ease = 1 - math.exp(-age / 0.45)
    travel = 0.42 * (1 - math.exp(-age / 0.42))
    c = s["c"] + s["v"] * travel + np.array((0, 0, s["rise"] * age))
    r = s["r0"] + (s["r1"] - s["r0"]) * ease + 0.07 * age
    fade_in = min(1.0, age / 0.03 + 0.15)
    fade_out = max(0.0, 1 - age / s["life"]) ** 1.5
    dens = s["dens"] * fade_in * fade_out * (s["r0"] * 2.2 + 0.35) / (r + 0.25)
    c[2] = max(c[2], r * s["squash"] * 0.55)
    return c, r, dens, age


# ---------------------------------------------------------------- fluid pools
def puddle(name, mat, centre, radius, seed):
    rng = np.random.default_rng(seed)
    n = 96
    ang = np.linspace(0, 2 * PI, n, endpoint=False)
    r = np.ones(n)
    for k, amp in ((3, 0.18), (5, 0.12), (9, 0.08), (17, 0.05), (31, 0.025)):
        r += amp * np.sin(ang * k + rng.uniform(0, 2 * PI))
    pts = [(radius * r[i] * math.cos(ang[i]), radius * r[i] * math.sin(ang[i]), 0.0) for i in range(n)]
    verts = [(0, 0, 0.0005)] + pts
    faces = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    o = L.obj(name, verts, faces, M(mat), False)
    o.location = (centre[0], centre[1], 0.0016)
    return o
