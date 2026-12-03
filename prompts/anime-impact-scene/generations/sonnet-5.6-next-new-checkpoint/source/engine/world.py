"""The world, built from code: ruined city, the stone colossus, the hero, the gauntlet."""
import math
import numpy as np
from .core import norm, instances, one, rot_axis_angle, basis_from_y, rot_y, rot_x, rot_z, lerp, clamp
from . import mesh as M

NROCK = 10


def register_meshes(r3d):
    for i in range(NROCK):
        r3d.add_mesh('rock%d' % i, M.rock(100 + i, npts=15 + i % 5))
    r3d.add_mesh('box', M.box())
    r3d.add_mesh('rbox', M.rounded_box(0.14, 4))
    r3d.add_mesh('sphere', M.sphere(20, 14))
    r3d.add_mesh('cyl', M.cylinder(14, 0.5, 0.5))
    r3d.add_mesh('cone', M.cylinder(10, 0.5, 0.0))
    r3d.add_mesh('spike', M.cylinder(6, 0.5, 0.0))
    xs = np.arange(-48, 49)
    verts = []
    step = 200.0
    # big ground plane as a grid so depth stays precise
    for i in xs[:-1]:
        for j in xs[:-1]:
            a = [i * step, 0, j * step, 0, 1, 0]
            b = [(i + 1) * step, 0, j * step, 0, 1, 0]
            c = [(i + 1) * step, 0, (j + 1) * step, 0, 1, 0]
            d = [i * step, 0, (j + 1) * step, 0, 1, 0]
            verts += [a, c, b, a, d, c]
    r3d.add_mesh('ground', np.array(verts, 'f4'))


def rock_batches(batches, data, variant_idx):
    for v in range(NROCK):
        sel = variant_idx % NROCK == v
        if sel.any():
            batches.setdefault('rock%d' % v, []).append(data[sel])


_range_cache = []


def ground(batches, oid=2, mountains=True):
    batches.setdefault('ground', []).append(one(color=(1, 1, 1), mat=4, oid=oid))
    if not mountains:
        return
    if not _range_cache:
        rng = np.random.default_rng(321)
        n = 150
        a = np.linspace(0, 2 * math.pi, n, endpoint=False) + rng.uniform(-0.02, 0.02, n)
        r = rng.uniform(6200, 8600, n)
        pos = np.stack([np.cos(a) * r, np.zeros(n), np.sin(a) * r], 1)
        sc = np.stack([rng.uniform(700, 1500, n), rng.uniform(180, 720, n), rng.uniform(700, 1500, n)], 1)
        R = np.stack([rot_y(x) for x in rng.uniform(0, 6.28, n)])
        data = instances(R, pos, sc, np.array([0.1, 0.1, 0.2]), (0, 0, 0), 0, 3, 0.0, 0.0)
        _range_cache.append((data, rng.integers(NROCK, size=n)))
    rock_batches(batches, *_range_cache[0])


# ====================================================================== CITY
class City:
    def __init__(self, seed=1, radius=2300.0, inner=125.0):
        rng = np.random.default_rng(seed)
        boxes, cyls, spikes = [], [], []
        cell = 62.0
        n = int(radius / cell)
        palette = np.array([[0.115, 0.13, 0.235], [0.15, 0.155, 0.26], [0.095, 0.12, 0.2], [0.18, 0.16, 0.25],
                            [0.13, 0.17, 0.27], [0.2, 0.185, 0.29]])
        for i in range(-n, n):
            for j in range(-n, n):
                cx, cz = (i + 0.5) * cell, (j + 0.5) * cell
                r = math.hypot(cx, cz)
                if r < inner or r > radius or rng.random() < 0.06:
                    continue
                downtown = math.exp(-((r - 420) / 330.0) ** 2)
                k = 1 if rng.random() < 0.45 else (2 if rng.random() < 0.6 else 4)
                if r > 1100:
                    k = min(k, 2)
                sub = [(0, 0, 48, 48)] if k == 1 else ([(-13, 0, 22, 48), (13, 0, 22, 48)] if k == 2 else
                                                       [(-13, -13, 22, 22), (13, -13, 22, 22), (-13, 13, 22, 22), (13, 13, 22, 22)])
                for (ox, oz, w, d) in sub:
                    w *= rng.uniform(0.7, 1.0)
                    d *= rng.uniform(0.7, 1.0)
                    h = rng.uniform(9, 34) + downtown * rng.uniform(0, 95)
                    if rng.random() < 0.025:
                        h += rng.uniform(40, 90)
                    if r < 230:
                        h *= 0.45
                    col = palette[rng.integers(len(palette))] * rng.uniform(0.85, 1.15)
                    x, z = cx + ox, cz + oz
                    seedv = rng.random()
                    ruined = rng.random() < 0.18 + 0.5 * math.exp(-((r - 130) / 120.0) ** 2)
                    boxes.append((x, 0, z, w, h, d, 0.0, *col, seedv, 2))
                    top = h
                    if ruined:
                        for q in range(rng.integers(3, 7)):
                            s = rng.uniform(2, 9)
                            boxes.append((x + rng.uniform(-w, w) * 0.4, top - 1.5, z + rng.uniform(-d, d) * 0.4,
                                          rng.uniform(1, 3), s, rng.uniform(1, w * 0.4), rng.uniform(-0.3, 0.3), *(col * 0.8), seedv, 1))
                        continue
                    if h > 40 and rng.random() < 0.55:
                        w2, d2, h2 = w * rng.uniform(0.55, 0.75), d * rng.uniform(0.55, 0.75), rng.uniform(8, 34)
                        boxes.append((x, top, z, w2, h2, d2, 0.0, *(col * 1.1), seedv + 0.31, 2))
                        top += h2
                        w, d = w2, d2
                    if r < 1000:
                        for q in range(rng.integers(0, 4)):
                            boxes.append((x + rng.uniform(-0.35, 0.35) * w, top, z + rng.uniform(-0.35, 0.35) * d,
                                          rng.uniform(2, 6), rng.uniform(1.2, 3.5), rng.uniform(2, 6), 0.0, *(col * 1.25), seedv, 1))
                        if rng.random() < 0.18:
                            cyls.append((x + 0.2 * w, top + 2.5, z - 0.2 * d, 6.5, 6.5, 6.5, 0.0, *(col * 1.35), seedv, 1))
                            for lx in (-2.2, 2.2):
                                for lz in (-2.2, 2.2):
                                    boxes.append((x + 0.2 * w + lx, top, z - 0.2 * d + lz, 0.4, 2.5, 0.4, 0.0, *col, seedv, 1))
                        if rng.random() < 0.25:
                            hh = rng.uniform(8, 24)
                            boxes.append((x - 0.2 * w, top, z + 0.1 * d, 0.45, hh, 0.45, 0.0, *col, seedv, 1))
                            for q in range(2):
                                boxes.append((x - 0.2 * w, top + hh * (0.55 + 0.3 * q), z + 0.1 * d, 3.0 - q, 0.3, 0.3, 0.0, *col, seedv, 1))
        # broken highway arcs
        for a0, rad in ((0.3, 190.0), (3.4, 300.0)):
            for k in range(34):
                a = a0 + k * 0.055
                if k % 13 == 11:
                    continue
                x, z = math.cos(a) * rad, math.sin(a) * rad
                boxes.append((x, 22, z, 17.5, 2.4, 11, -a - math.pi / 2, 0.17, 0.18, 0.27, 0.4, 1))
                if k % 2 == 0:
                    boxes.append((x, 0, z, 3, 22, 3, -a, 0.14, 0.15, 0.24, 0.4, 1))
        self.box = np.array(boxes, 'f4')
        self.cyl = np.array(cyls, 'f4')
        self.rng_cache = {}

    def _make(self, data, key, wave_t, blast, speed, mesh_is_box, push):
        n = len(data)
        if key not in self.rng_cache:
            rng = np.random.default_rng(len(data))
            self.rng_cache[key] = rng.random((n, 6))
        rr = self.rng_cache[key]
        base = data[:, 0:3].astype(float).copy()
        size = data[:, 3:6].astype(float)
        yaw = data[:, 6]
        c, s = np.cos(yaw), np.sin(yaw)
        R = np.zeros((n, 3, 3))
        R[:, 0, 0] = c
        R[:, 0, 2] = s
        R[:, 1, 1] = 1
        R[:, 2, 0] = -s
        R[:, 2, 2] = c
        off = np.zeros((n, 3))
        off[:, 1] = size[:, 1] * 0.5 if mesh_is_box else 0.0
        col = data[:, 7:10]
        extra_pos = np.zeros((n, 3))
        if wave_t is not None:
            rel = base - np.asarray(blast, float)
            rel[:, 1] = 0
            dist = np.linalg.norm(rel, axis=1)
            tau = wave_t - dist / speed
            hit = tau > 0
            if hit.any():
                radial = rel / np.maximum(dist, 1)[:, None]
                axis = np.cross(np.array([0.0, 1, 0]), radial)
                fall = 1.0 - np.clip(dist / 2600.0, 0, 1)
                ang = np.clip(tau * (0.7 + 2.2 * rr[:, 0]) * (0.35 + fall), 0, 1.5) * hit
                T = rot_axis_angle(axis + 1e-9, ang)
                R = T @ R
                off = np.einsum('nij,nj->ni', T, off)
                tt = np.maximum(tau, 0)
                near = np.exp(-dist / (520.0 * push))
                fly = (rr[:, 1] < near * 1.15)
                vout = radial * (60 + 190 * rr[:, 2:3]) * near[:, None]
                vup = (20 + 150 * rr[:, 3]) * near
                extra_pos = vout * tt[:, None] * fly[:, None]
                extra_pos[:, 1] = fly * (vup * tt - 22.0 * tt * tt)
                extra_pos[:, 1] = np.maximum(extra_pos[:, 1], -base[:, 1])
                extra_pos[:, 1] -= (~fly) * np.minimum(tt * 9.0, size[:, 1] * 0.45) * hit
                spin = rot_axis_angle(rr[:, 3:6] - 0.5, tt * (rr[:, 0] * 4.0) * fly)
                R = spin @ R
        pos = base + off + extra_pos
        out = instances(R, pos, size, col, (0, 0, 0), 2, 10, 0.0, 0.0)
        out[:, 18] = np.where(data[:, 11] > 1.5, 2, 0)
        out[:, 19] = 10 + np.arange(n) % 900
        out[:, 20] = data[:, 10]
        return out

    def add(self, batches, wave_t=None, blast=(0, 0, 0), speed=520.0, cam=None, cull=3000.0, push=1.0, clear=None):
        d = self.box
        cy = self.cyl
        if clear is not None:  # remove buildings around a point (e.g. the camera)
            cx, cz, cr = clear
            d = d[(d[:, 0] - cx) ** 2 + (d[:, 2] - cz) ** 2 > cr * cr]
            cy = cy[(cy[:, 0] - cx) ** 2 + (cy[:, 2] - cz) ** 2 > cr * cr]
        batches.setdefault('box', []).append(self._make(d, ('b', len(d)), wave_t, blast, speed, True, push))
        batches.setdefault('cyl', []).append(self._make(cy, ('c', len(cy)), wave_t, blast, speed, False, push))


# ====================================================================== TITAN
def titan_pose(name):
    J = dict(
        hips=(0, -25, 0), abdo=(0, 75, 0), chest=(0, 150, 0), upper=(0, 196, -2), neck=(0, 206, 0), head=(0, 236, 12),
        headtop=(0, 272, 20),
        sh_L=(-88, 190, -4), el_L=(-142, 118, 4), wr_L=(-146, 46, 44), hf_L=(0.0, -0.75, 0.66), hn_L=(0.9, 0.1, 0.2),
        sh_R=(88, 190, -4), el_R=(142, 118, 4), wr_R=(146, 46, 44), hf_R=(0.0, -0.75, 0.66), hn_R=(-0.9, 0.1, 0.2),
        curl_L=0.5, curl_R=0.5, headpitch=0.0, headyaw=0.0, lean=0.0,
    )
    if name == 'orb':
        J.update(el_R=(138, 130, 55), wr_R=(106, 168, 128), hf_R=(-0.25, 0.25, 0.93), hn_R=(0.0, 1.0, -0.1), curl_R=0.45,
                 headpitch=-0.1, headyaw=0.12)
    elif name == 'brace':
        J.update(el_R=(150, 245, 40), wr_R=(96, 318, 70), hf_R=(-0.93, 0.18, 0.32), hn_R=(0.12, 0.99, -0.03), curl_R=0.4,
                 el_L=(-150, 130, 30), wr_L=(-140, 90, 100), hf_L=(0.2, -0.2, 0.95), curl_L=0.9, headpitch=-0.55, headyaw=0.3)
    elif name == 'lookup':
        J.update(headpitch=-0.6, headyaw=0.22)
    return J


def blend_pose(a, b, t):
    out = {}
    for k in a:
        if isinstance(a[k], tuple):
            out[k] = tuple(lerp(x, y, t) for x, y in zip(a[k], b[k]))
        else:
            out[k] = lerp(a[k], b[k], t)
    return out


def _frame(a, b):
    """bone basis: y along bone, z toward world +z."""
    a = np.asarray(a, float)
    b = np.asarray(b, float)
    y = norm(b - a)
    hint = np.array([0.0, 0, 1.0])
    if abs(np.dot(hint, y)) > 0.9:
        hint = np.array([0.0, 1.0, 0])
    z = norm(hint - y * np.dot(hint, y))
    x = np.cross(y, z)
    return a, np.stack([x, y, z], axis=1), np.linalg.norm(b - a)


class Titan:
    def __init__(self, seed=7):
        self.rng = np.random.default_rng(seed)
        self.parts = {}   # bone name -> arrays
        self.order = []
        P = self._shell
        # name, length-ref, r0, r1, squash, chunk size
        P('pelvis', 100, 44, 40, (1.2, 0.85), 19)
        P('abdomen', 78, 40, 62, (1.3, 0.8), 18)
        P('chest', 48, 66, 56, (1.55, 0.82), 19, hole=True)
        P('neck', 30, 24, 20, (1.0, 1.0), 11)
        P('skull', 38, 27, 20, (1.0, 1.02), 10, face=True)
        for s in 'LR':
            P('uparm' + s, 95, 29, 21, (1.0, 1.0), 13)
            P('forearm' + s, 85, 22, 32, (1.0, 1.0), 13)
            P('pauldron' + s, 36, 44, 24, (1.1, 1.0), 20)
            P('palm' + s, 34, 20, 30, (1.35, 0.52), 11)
            for f in range(4):
                P('f%da%s' % (f, s), 24, 9.0, 7.6, (1.0, 0.9), 7)
                P('f%db%s' % (f, s), 22, 7.6, 3.2, (1.0, 0.9), 6)
            P('tha' + s, 22, 10, 8, (1.0, 1.0), 7)
            P('thb' + s, 18, 8, 3.5, (1.0, 1.0), 6)
        self._details()

    def _shell(self, name, length, r0, r1, squash, size, hole=False, face=False):
        rng = self.rng
        rows = max(2, int(round(length / (size * 0.62))) + 1)
        items = []
        for row in range(rows):
            t = (row + 0.5) / rows
            r = lerp(r0, r1, t)
            circ = math.pi * r * (squash[0] + squash[1])
            n = max(5, int(round(circ / (size * 0.72))))
            off = rng.random()
            for k in range(n):
                a = 2 * math.pi * (k + off + rng.uniform(-0.18, 0.18)) / n
                tt = clamp(t + rng.uniform(-0.35, 0.35) / rows, 0.02, 0.98)
                nx, nz = math.cos(a), math.sin(a)
                if hole and nz > 0.82 and abs(nx) < 0.34 and 0.05 < tt < 0.75:
                    continue
                if face and nz > 0.55 and 0.18 < tt < 0.7:
                    continue
                rr = r * rng.uniform(0.9, 1.04)
                pos = (nx * rr * squash[0], tt, nz * rr * squash[1])
                nrm = norm([nx / squash[0], 0.0, nz / squash[1]])
                sc = (size * rng.uniform(0.85, 1.3), size * rng.uniform(0.45, 0.7), size * rng.uniform(0.9, 1.35))
                items.append((pos, nrm, rng.uniform(0, 6.28), rng.normal(0, 0.13, 3), sc, rng.integers(NROCK), rng.random()))
        # end caps
        for t, sgn, r in ((0.0, -1, r0), (1.0, 1, r1)):
            for k in range(5):
                a = rng.uniform(0, 6.28)
                q = rng.uniform(0.0, 0.7)
                pos = (math.cos(a) * r * q * squash[0], t, math.sin(a) * r * q * squash[1])
                items.append((pos, np.array([0.0, sgn, 0.0]), rng.uniform(0, 6.28), rng.normal(0, 0.2, 3),
                              (size, size * 0.6, size), rng.integers(NROCK), rng.random()))
        pos = np.array([i[0] for i in items])
        nrm = np.array([i[1] for i in items])
        spin = np.array([i[2] for i in items])
        tilt = np.array([i[3] for i in items])
        R = np.stack([basis_from_y(n_) for n_ in nrm])
        Rs = rot_axis_angle(nrm, spin)
        Rt = rot_axis_angle(tilt + 1e-6, np.linalg.norm(tilt, axis=1))
        R = Rt @ Rs @ R
        self.parts[name] = dict(pos=pos, nrm=nrm, R=R, scale=np.array([i[4] for i in items]),
                                var=np.array([i[5] for i in items]), seed=np.array([i[6] for i in items]),
                                core=(r0, r1, squash))
        self.order.append(name)

    def _details(self):
        rng = self.rng
        # spikes along the back, shoulders and forearms: (bone, local pos (x,t,z), dir, length, width)
        S = []
        for i in range(9):
            S.append(('abdomen' if i < 4 else 'chest', (rng.uniform(-8, 8), (i % 4) / 4 + 0.1, -50 - (i > 3) * 8),
                      (rng.uniform(-0.2, 0.2), 0.75, -0.65), 30 + 22 * math.sin(i / 8 * 3.14), 12))
        for s, sg in (('L', -1), ('R', 1)):
            for i in range(5):
                a = -0.7 + i * 0.36
                S.append(('pauldron' + s, (math.cos(a) * 26 * sg, 0.55 + 0.1 * math.sin(i), math.sin(a) * 30),
                          (sg * 0.55, 0.8, math.sin(a) * 0.4), 34 - abs(i - 2) * 6 + rng.uniform(0, 8), 13))
            for i in range(4):
                S.append(('forearm' + s, (sg * 24, 0.2 + i * 0.17, -8), (sg * 0.9, -0.35, -0.3), 20 - i * 2, 7))
        self.spikes = S

    def bones(self, J):
        B = {}
        a = lambda n: np.asarray(J[n], float)
        B['pelvis'] = _frame(a('hips'), a('abdo'))
        B['abdomen'] = _frame(a('abdo'), a('chest'))
        B['chest'] = _frame(a('chest'), a('upper'))
        B['neck'] = _frame(a('neck'), a('head'))
        Hr = rot_y(J['headyaw']) @ rot_x(J['headpitch'])
        pivot = a('head') - np.array([0, 10.0, 6.0])
        o = pivot + Hr @ (np.array([0, -6.0, 6.0]))
        B['skull'] = (o, Hr, 38.0)
        for s, sg in (('L', -1), ('R', 1)):
            sh, el, wr = a('sh_' + s), a('el_' + s), a('wr_' + s)
            B['uparm' + s] = _frame(sh, el)
            B['forearm' + s] = _frame(el, wr)
            B['pauldron' + s] = _frame(sh + np.array([-sg * 12, -16, 0]), sh + np.array([sg * 8, 20, 0]))
            f = norm(a('hf_' + s))
            n = a('hn_' + s)
            n = norm(n - f * np.dot(n, f))
            side = np.cross(f, n)
            B['palm' + s] = (wr, np.stack([side, f, n], axis=1), 34.0)
            curl = J['curl_' + s]
            base = wr + f * 33
            for k in range(4):
                q = k - 1.5
                fb = base + side * q * 17.5 - f * abs(q) * 2.0
                d1 = norm(f * math.cos(curl * 0.8) + n * math.sin(curl * 0.8) + side * q * 0.07)
                tip = fb + d1 * (25 - abs(q) * 1.5)
                d2 = norm(f * math.cos(curl * 1.9) + n * math.sin(curl * 1.9) + side * q * 0.04)
                B['f%da%s' % (k, s)] = _frame(fb, tip)
                B['f%db%s' % (k, s)] = _frame(tip, tip + d2 * (23 - abs(q) * 1.5))
            ts = side * (-sg)
            tb = wr + f * 10 + ts * 26
            d1 = norm(f * 0.6 + ts * 0.65 + n * (0.2 + curl * 0.5))
            mid = tb + d1 * 22
            d2 = norm(f * 0.85 + ts * 0.15 + n * (0.35 + curl * 0.7))
            B['tha' + s] = _frame(tb, mid)
            B['thb' + s] = _frame(mid, mid + d2 * 18)
        return B

    def palm_point(self, J, s='R'):
        """centre of the palm surface and its normal."""
        o, Bm, _ = self.bones(J)['palm' + s]
        n = Bm[:, 2]
        return o + Bm[:, 1] * 26 + n * 15, n

    def add(self, batches, J, t, color=(0.17, 0.14, 0.2), magma=1.0, core=True, eyes=1.0, crack_center=None,
            crack_r=0.0, shatter=None, impact=(0, 0, 0), wave_speed=320.0, origin=(0, 0, 0), eye_col=(1.0, 0.25, 0.08),
            skip=(), scatter=1.0, dent=None):
        """shatter: seconds since the blast reached `impact` (None = intact)."""
        B = self.bones(J)
        origin = np.asarray(origin, float)
        impact = np.asarray(impact, float)
        all_data, all_var = [], []
        oid = 2000
        for name in self.order:
            if name in skip:
                continue
            oid += 1
            p = self.parts[name]
            o, Bm, L = B[name]
            loc = p['pos'].copy()
            loc[:, 1] *= L
            wpos = o + loc @ Bm.T + origin
            R = Bm @ p['R']
            wn = p['nrm'] @ Bm.T
            breathe = 0.6 * np.sin(t * 1.7 + p['seed'] * 6.28)
            wpos = wpos + wn * breathe[:, None]
            if crack_center is not None and crack_r > 0:
                d = np.linalg.norm(wpos - np.asarray(crack_center, float), axis=1)
                push = np.clip((crack_r - d) / max(crack_r, 1), 0, 1) ** 0.7
                wpos = wpos + wn * (push * 6.0)[:, None]
                jit = np.sin(t * 70 + p['seed'] * 100) * push * 0.9
                wpos = wpos + wn * jit[:, None]
            scale = p['scale']
            n = len(wpos)
            if dent is not None:          # blow a crater: (centre, axis, radius, depth)
                c_, ax_, rad_, dep_ = dent
                v = wpos - np.asarray(c_, float)
                along = v @ ax_
                lat = v - np.outer(along, ax_)
                ld = np.linalg.norm(lat, axis=1)
                amt = np.clip(1.0 - ld / rad_, 0, 1) ** 0.55 * (np.abs(along) < rad_ * 1.4)
                wpos = wpos + np.outer(amt * dep_, ax_) + lat / np.maximum(ld, 1e-3)[:, None] * (amt * rad_ * 0.28)[:, None]
            if shatter is not None:
                wpos, R, scale = self._burst(wpos, R, scale, p['seed'], shatter, impact, wave_speed, scatter)
            data = instances(R, wpos, scale, np.asarray(color) * (0.8 + 0.4 * p['seed'])[:, None], (0, 0, 0), 1, oid, p['seed'], 0.0)
            data[:, 21] = np.where(p['seed'] > 0.45, 1.0, 0.0)
            all_data.append(data)
            all_var.append(p['var'])
        # spikes
        sp_pos, sp_R, sp_s, sp_seed = [], [], [], []
        for i, (bone, lp, d, ln, wd) in enumerate(self.spikes):
            if bone in skip:
                continue
            o, Bm, L = B[bone]
            base = o + Bm @ np.array([lp[0], lp[1] * L, lp[2]]) + origin
            d = norm(d)
            sp_pos.append(base)
            sp_R.append(basis_from_y(d))
            sp_s.append((wd, ln, wd))
            sp_seed.append((i * 0.37) % 1)
        # horns: chains of tapering segments
        o, Hr, _ = B['skull']
        for sg in (-1, 1):
            pts = [(sg * 20, 26, 4), (sg * 40, 34, 2), (sg * 54, 50, 4), (sg * 58, 70, 12), (sg * 52, 90, 24)]
            wid = [19, 15.5, 11.5, 7.5, 4]
            for k in range(len(pts) - 1):
                a = o + Hr @ np.array(pts[k], float) + origin
                b = o + Hr @ np.array(pts[k + 1], float) + origin
                dv = b - a
                ln = np.linalg.norm(dv)
                R = basis_from_y(dv)
                last = k == len(pts) - 2
                batches.setdefault('cone' if last else 'cyl', []).append(
                    self._maybe_burst(one(a, (wid[k], ln * 1.12, wid[k]), np.asarray(color) * 1.5, mat=1, oid=2900 + k + (sg > 0) * 8,
                                          R=R, seed=0.1 * k), shatter, impact, wave_speed, scatter))
        if sp_pos:
            sp_pos = np.array(sp_pos)
            sp_R = np.array(sp_R)
            sp_s = np.array(sp_s, float)
            sp_seed = np.array(sp_seed)
            if shatter is not None:
                sp_pos, sp_R, sp_s = self._burst(sp_pos, sp_R, sp_s, sp_seed, shatter, impact, wave_speed, scatter)
            data = instances(sp_R, sp_pos, sp_s, np.asarray(color) * 1.35, (0, 0, 0), 1, 2950, 0.0, 0.0)
            data[:, 19] = 2950 + np.arange(len(data))
            data[:, 20] = sp_seed
            batches.setdefault('spike', []).append(data)
        rock_batches(batches, np.concatenate(all_data), np.concatenate(all_var))

        # molten core
        if core and (shatter is None or shatter < 0.9):
            fade = 1.0 if shatter is None else max(0.0, 1.0 - shatter / 0.9)
            for name in self.order:
                if name in skip:
                    continue
                o, Bm, L = B[name]
                r0, r1, sq = self.parts[name]['core']
                digit = (name.startswith('f') and name[1:2].isdigit()) or name.startswith('th')
                k = 0.42 if digit else (0.4 if name.startswith('palm') else (0.52 if name == 'skull' or name.startswith('forearm') else 0.7))
                m = 6 if digit else 6
                for i in range(m):
                    tt = (i + 0.5) / m
                    r = lerp(r0, r1, tt) * k * fade
                    pos = o + Bm @ np.array([0, tt * L, 0.0]) + origin
                    batches.setdefault('sphere', []).append(
                        one(pos, (2 * r * sq[0], max(L / m * 2.0, r), 2 * r * sq[1]), (0.1, 0.02, 0.02), mat=3, oid=3000, R=Bm))
        # face: brow, jaw, eyes, mouth
        o, Hr, _ = B['skull']
        dark = np.asarray(color)

        def face(mesh, lp, sc, c, mat=1, emis=(0, 0, 0), rot=None, oid=3100):
            R = Hr if rot is None else Hr @ rot
            d = one(o + Hr @ np.array(lp, float) + origin, sc, c, emis, mat, oid, R=R, seed=0.2)
            batches.setdefault(mesh, []).append(self._maybe_burst(d, shatter, impact, wave_speed, scatter))

        face('sphere', (0, 17, 6), (42, 40, 34), (0.03, 0.01, 0.02), mat=0, oid=3101)
        for sg in (-1, 1):
            face('rock1', (sg * 12.5, 24.5, 24), (27, 9, 18), dark * 1.5, rot=rot_z(sg * 0.38), oid=3110 + sg)
            face('rock3', (sg * 18, 10, 22), (13, 17, 14), dark * 1.15, rot=rot_z(sg * -0.2), oid=3120 + sg)
            if eyes > 0:
                face('sphere', (sg * 10.5, 18.2, 24.5), (13.5, 3.4, 5), (0.1, 0, 0), mat=6,
                     emis=tuple(np.asarray(eye_col) * 3.2 * eyes), rot=rot_z(sg * 0.38), oid=3130 + sg)
                face('sphere', (sg * 9.5, 18.0, 26.3), (6, 1.7, 3), (0, 0, 0), mat=6,
                     emis=tuple(np.array([1.0, 0.85, 0.5]) * 3.5 * eyes), rot=rot_z(sg * 0.38), oid=3135 + sg)
        face('rock5', (0, 15, 27), (6.5, 17, 10), dark * 1.35, oid=3140)
        face('rock2', (0, -8, 20), (30, 11, 22), dark * 1.25, oid=3141)
        face('sphere', (0, 1.0, 21.5), (24, 5, 8), (0.05, 0, 0), mat=6, emis=tuple(np.array([1.0, 0.22, 0.04]) * 1.5 * magma), oid=3142)
        for i in range(7):
            x = (i - 3) * 3.4
            face('spike', (x, 4.2, 25.0), (2.6, -5.0 - (i in (1, 5)) * 3, 2.6), dark * 2.3, oid=3150 + i)
            face('spike', (x * 0.92 + 1.5, -2.8, 25.0), (2.4, 4.2 + (i in (0, 5)) * 3, 2.4), dark * 2.3, oid=3160 + i)
        # heart
        if 'chest' not in skip and (shatter is None or shatter < 0.12):
            o2, Bm2, L2 = B['chest']
            pulse = 1.0 + 0.08 * math.sin(t * 4.2)
            pos = o2 + Bm2 @ np.array([0, 14.0, 40.0]) + origin
            batches.setdefault('sphere', []).append(one(pos, 27 * pulse, (0.1, 0, 0), tuple(np.array([1.0, 0.3, 0.06]) * 1.35 * magma), 6, 3200))
            batches.setdefault('sphere', []).append(one(pos + Bm2[:, 2] * 9, 13 * pulse, (0.1, 0, 0), tuple(np.array([1.0, 0.8, 0.4]) * 2.2 * magma), 6, 3201))
            for i in range(10):
                a = i / 10 * 6.283
                p = pos + Bm2 @ np.array([math.cos(a) * 24, math.sin(a) * 24, 7.0])
                batches.setdefault('spike', []).append(
                    one(p - Bm2 @ np.array([math.cos(a), math.sin(a), 0]) * -6, (8, 19, 8), dark * 1.5, mat=1, oid=3210 + i,
                        R=basis_from_y(-Bm2 @ np.array([math.cos(a), math.sin(a), 0.1])), seed=i * 0.1))

    def _burst(self, pos, R, scale, seed, tau, impact, speed, scatter):
        n = len(pos)
        rel = pos - impact
        dist = np.linalg.norm(rel, axis=1)
        age = np.maximum(tau - dist / speed, 0.0)
        s1 = (seed * 17.31) % 1.0
        s2 = (seed * 73.77) % 1.0
        s3 = (seed * 141.9) % 1.0
        d = rel / np.maximum(dist, 1)[:, None]
        jit = np.stack([s1 - 0.5, s2 - 0.5, s3 - 0.5], axis=1)
        axis_out = pos.copy()
        axis_out[:, 0] *= 1.0
        axis_out[:, 1] = 0
        axis_out = axis_out / np.maximum(np.linalg.norm(axis_out, axis=1), 1)[:, None]
        v = d * (30 + 110 * s1)[:, None] + axis_out * (20 + 70 * s2)[:, None] + jit * 90
        v *= scatter
        eased = (1.0 - np.exp(-age * 1.6)) / 1.6 + age * 0.35
        newpos = pos + v * eased[:, None]
        newpos[:, 1] -= 17.0 * age * age
        newpos[:, 1] = np.maximum(newpos[:, 1], scale[:, 1] * 0.3)
        spin = rot_axis_angle(jit + 1e-6, eased * (1.0 + 6.0 * s3))
        R = spin @ R
        shrink = np.clip(1.0 - np.maximum(age - 1.2, 0) * 0.12, 0.35, 1.0)
        return newpos, R, scale * shrink[:, None]

    def _maybe_burst(self, data, shatter, impact, speed, scatter):
        if shatter is None:
            return data
        pos = data[:, [3, 7, 11]].astype(float)
        Mx = np.stack([data[:, 0:3], data[:, 4:7], data[:, 8:11]], axis=1).astype(float)
        newpos, Rn, _ = self._burst(pos, Mx, np.ones((len(data), 3)) * 4, (data[:, 20] + data[:, 19] * 0.137) % 1.0,
                                    shatter, impact, speed, scatter)
        out = data.copy()
        out[:, 0:3] = Rn[:, 0, :]
        out[:, 4:7] = Rn[:, 1, :]
        out[:, 8:11] = Rn[:, 2, :]
        out[:, 3], out[:, 7], out[:, 11] = newpos[:, 0], newpos[:, 1], newpos[:, 2]
        return out


# ====================================================================== HERO
def hero_pose(name):
    P = dict(
        hip_l=(-0.095, -0.02, 0.0), kn_l=(-0.15, -0.46, 0.03), ft_l=(-0.2, -0.9, -0.02),
        hip_r=(0.095, -0.02, 0.0), kn_r=(0.15, -0.46, 0.03), ft_r=(0.22, -0.9, -0.02),
        sh_l=(-0.21, 0.43, -0.01), el_l=(-0.3, 0.14, -0.03), hd_l=(-0.33, -0.13, 0.02),
        sh_r=(0.21, 0.43, -0.01), el_r=(0.31, 0.15, -0.02), hd_r=(0.37, -0.1, 0.05),
        head=(0.0, 0.7, 0.01), lean=(0.0, 0.0, 0.0),
    )
    if name == 'dive':    # +y is the direction of travel: right fist first
        P.update(sh_r=(0.16, 0.47, 0.03), el_r=(0.17, 0.82, 0.09), hd_r=(0.15, 1.15, 0.1),
                 sh_l=(-0.2, 0.4, -0.02), el_l=(-0.37, 0.16, -0.12), hd_l=(-0.42, -0.12, -0.24),
                 kn_l=(-0.15, -0.46, -0.04), ft_l=(-0.18, -0.86, -0.2),
                 kn_r=(0.14, -0.36, 0.2), ft_r=(0.17, -0.7, -0.02), head=(-0.03, 0.68, 0.03))
    elif name == 'cock':  # fist drawn back before the blow
        P.update(sh_r=(0.19, 0.45, -0.07), el_r=(0.46, 0.36, -0.28), hd_r=(0.42, 0.62, -0.2),
                 sh_l=(-0.2, 0.42, 0.05), el_l=(-0.32, 0.55, 0.28), hd_l=(-0.2, 0.78, 0.44),
                 kn_l=(-0.2, -0.38, 0.22), ft_l=(-0.24, -0.72, -0.02), kn_r=(0.16, -0.45, -0.1), ft_r=(0.2, -0.82, -0.34))
    elif name == 'float':
        P.update(el_l=(-0.46, 0.36, 0.08), hd_l=(-0.68, 0.34, 0.2), el_r=(0.48, 0.28, 0.04), hd_r=(0.72, 0.18, 0.12),
                 kn_l=(-0.15, -0.4, 0.2), ft_l=(-0.2, -0.82, 0.08), kn_r=(0.13, -0.46, 0.05), ft_r=(0.2, -0.9, -0.12))
    elif name == 'stand':
        P.update(kn_l=(-0.17, -0.46, 0.02), ft_l=(-0.26, -0.9, 0.0), kn_r=(0.16, -0.46, 0.04), ft_r=(0.27, -0.9, 0.04),
                 el_r=(0.36, 0.17, -0.01), hd_r=(0.46, -0.1, 0.08), el_l=(-0.29, 0.14, -0.04), hd_l=(-0.32, -0.14, 0.0))
    return P


def _curve(a, b, c, n=7):
    a, b, c = (np.asarray(v, float) for v in (a, b, c))
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c


def _limb(a, b, c, r, n=12):
    a, b, c = (np.asarray(v, float) for v in (a, b, c))
    pts = [a, lerp(a, b, 0.35), lerp(a, b, 0.75), b, lerp(b, c, 0.3), lerp(b, c, 0.7), c]
    return M.tube(pts, r, n=n)


def hero_meshes(P, t, wind=(0.0, -1.0, -0.4), wind_amp=1.0, scarf_len=2.1, gauntlet_glow=1.0):
    """returns list of (verts, colour, mat, oid, emissive) in hero-local space."""
    out = []
    P = {k: np.asarray(v, float) for k, v in P.items()}
    wind = norm(wind)
    coat = (0.1, 0.13, 0.27)
    coat2 = (0.15, 0.2, 0.38)
    pants = (0.075, 0.08, 0.15)
    skin = (0.96, 0.74, 0.62)
    hair = (0.07, 0.07, 0.13)
    red = (0.88, 0.1, 0.16)
    steel = (0.36, 0.39, 0.52)
    boot = (0.16, 0.1, 0.12)

    torso = M.tube([(0, -0.07, 0), (0, 0.05, 0), (0, 0.16, 0.0), (0, 0.32, 0.012), (0, 0.43, 0.0), (0, 0.51, -0.012)],
                   [0.125, 0.128, 0.108, 0.158, 0.162, 0.075], n=18,
                   squash=[(1.08, .8), (1.05, .78), (1.05, .78), (1.22, .8), (1.35, .74), (1.3, .8)])
    out.append((torso, coat, 7, 41, (0, 0, 0)))
    out.append((M.tube([(0, -0.015, 0), (0, 0.035, 0)], [0.137, 0.137], n=18, squash=(1.09, 0.84)), (0.45, 0.3, 0.16), 5, 42, (0, 0, 0)))
    # chest straps
    out.append((M.tube([(-0.17, 0.46, 0.09), (-0.05, 0.28, 0.137), (0.1, 0.08, 0.11)], 0.018, n=8), (0.45, 0.3, 0.16), 5, 43, (0, 0, 0)))
    for side, sg, key in (('l', -1, 44), ('r', 1, 45)):
        leg = _limb(P['hip_' + side], P['kn_' + side], P['ft_' + side],
                    [0.1, 0.087, 0.066, 0.064, 0.072, 0.056, 0.045])
        out.append((leg, pants, 7, key, (0, 0, 0)))
        k, f = P['kn_' + side], P['ft_' + side]
        bt = M.tube([lerp(k, f, 0.52), lerp(k, f, 0.75), f], [0.082, 0.068, 0.06], n=12)
        out.append((bt, boot, 5, key + 10, (0, 0, 0)))
        down = norm(f - k)
        fwd = norm(np.array([0, 0, 1.0]) - down * down[2])
        out.append((M.tube([f + down * 0.01 - fwd * 0.04, f + down * 0.045 + fwd * 0.04, f + down * 0.05 + fwd * 0.14],
                           [0.055, 0.058, 0.038], n=10), boot, 5, key + 12, (0, 0, 0)))
        sh, el, hd = P['sh_' + side], P['el_' + side], P['hd_' + side]
        arm = _limb(sh, el, hd, [0.08, 0.062, 0.05, 0.047, 0.052, 0.041, 0.031])
        out.append((arm, coat2 if side == 'l' else coat, 7, 60 + (side == 'r'), (0, 0, 0)))
        # shoulder
        out.append((M.transform(M.sphere(14, 10), s=(0.14, 0.13, 0.15), t=sh), coat2, 7, 62 + (side == 'r'), (0, 0, 0)))
        if side == 'l':
            d = norm(hd - el)
            out.append((M.tube([hd, hd + d * 0.045, hd + d * 0.09], [0.033, 0.042, 0.022], n=10, squash=(1.0, 0.65)), skin, 7, 64, (0, 0, 0)))
            out.append((M.tube([lerp(el, hd, 0.7), hd], [0.052, 0.04], n=10), (0.35, 0.22, 0.14), 5, 65, (0, 0, 0)))

    # gauntlet on the right arm
    el, hd = P['el_r'], P['hd_r']
    d = norm(hd - el)
    Bm = basis_from_y(d)
    cuff = M.tube([lerp(el, hd, 0.22), lerp(el, hd, 0.5), lerp(el, hd, 0.82), hd], [0.067, 0.098, 0.108, 0.07], n=8)
    out.append((cuff, steel, 5, 70, (0, 0, 0)))
    for i, f in enumerate((0.2, 1.0)):
        c = lerp(el, hd, f)
        out.append((M.tube([c - d * 0.02, c + d * 0.02], [0.092, 0.092], n=8), (0.8, 0.56, 0.22), 5, 68 + i, (0, 0, 0)))
    fist = M.transform(M.rounded_box(0.16, 3), R=Bm, s=(0.17, 0.15, 0.15), t=hd + d * 0.075)
    out.append((fist, steel, 5, 71, (0, 0, 0)))
    for i in range(4):
        q = (i - 1.5) * 0.042
        out.append((M.transform(M.rounded_box(0.25, 2), R=Bm, s=(0.037, 0.07, 0.06), t=hd + d * 0.155 + Bm[:, 0] * q), steel, 5, 72 + i, (0, 0, 0)))
    for i, f in enumerate((0.34, 0.6, 0.86)):
        c = lerp(el, hd, f)
        out.append((M.tube([c - d * 0.012, c + d * 0.008], [0.115 - (i == 0) * 0.021, 0.115 - (i == 0) * 0.021], n=8),
                    (0.9, 0.95, 1.0), 6, 76 + i, (0.2 * gauntlet_glow, 1.5 * gauntlet_glow, 1.8 * gauntlet_glow)))

    # neck, head, face
    head = P['head']
    out.append((M.tube([(0, 0.49, -0.005), head + np.array([0, -0.08, 0.0])], [0.052, 0.048], n=10), skin, 7, 80, (0, 0, 0)))
    skull = M.transform(M.sphere(22, 16), s=(0.215, 0.255, 0.23), t=head)
    out.append((skull, skin, 7, 81, (0, 0, 0)))
    out.append((M.tube([head + np.array([0, -0.045, 0.045]), head + np.array([0, -0.12, 0.07]), head + np.array([0, -0.14, 0.085])],
                       [0.075, 0.032, 0.008], n=10), skin, 7, 81, (0, 0, 0)))
    for sg in (-1, 1):
        out.append((M.transform(M.sphere(8, 6), s=(0.04, 0.016, 0.012), t=head + np.array([sg * 0.043, 0.0, 0.113])),
                    (0.1, 0.8, 0.9), 6, 82, (0.2, 1.4 * gauntlet_glow, 1.6 * gauntlet_glow)))
    # hair: cap plus flowing locks
    out.append((M.transform(M.sphere(22, 14), s=(0.248, 0.24, 0.255), t=head + np.array([0, 0.032, -0.022])), hair, 7, 83, (0, 0, 0)))
    rng = np.random.default_rng(5)
    for i in range(46):
        th = rng.uniform(0, 2 * math.pi)
        ph = rng.uniform(0.05, 1.75)
        n_ = np.array([math.sin(ph) * math.cos(th), math.cos(ph), math.sin(ph) * math.sin(th)])
        if n_[2] > 0.45 and n_[1] < 0.55:
            continue
        root = head + np.array([0, 0.025, -0.015]) + n_ * np.array([0.11, 0.12, 0.115])
        sway = math.sin(t * 11 + i * 2.1) * 0.025 * wind_amp
        flow = norm(n_ * 0.9 + wind * (0.75 * wind_amp) + np.array([0, 0.25, -0.35]))
        ln = rng.uniform(0.11, 0.23)
        mid = root + (n_ * 0.55 + flow * 0.5) * ln * 0.7
        tip = root + flow * ln * 1.25 + np.array([sway, sway * 0.5, 0])
        out.append((M.tube(_curve(root, mid, tip, 6), [0.04, 0.037, 0.029, 0.02, 0.01, 0.001], n=6, cap=False, squash=(1.0, 0.55)),
                    hair, 7, 84 + i % 3, (0, 0, 0)))
    for i, (x, ln, bend) in enumerate(((-0.08, 0.15, -0.04), (-0.035, 0.12, 0.01), (0.012, 0.17, 0.03), (0.062, 0.13, 0.05), (0.095, 0.16, 0.06))):
        root = head + np.array([x * 0.7, 0.115, 0.065])
        tip = head + np.array([x + bend + math.sin(t * 9 + i) * 0.012 * wind_amp, 0.115 - ln * 0.9, 0.135])
        mid = head + np.array([x, 0.1, 0.15])
        out.append((M.tube(_curve(root, mid, tip, 6), [0.03, 0.03, 0.025, 0.016, 0.008, 0.001], n=6, cap=False, squash=(1.0, 0.4)), hair, 7, 88, (0, 0, 0)))

    # coat tails: two broad flaring panels with a ragged hem
    for i, (ax, lng, wd) in enumerate(((-0.075, 0.6, 0.15), (0.075, 0.54, 0.15), (0.0, 0.4, 0.2))):
        K = 16
        u = np.linspace(0, 1, K)
        root = np.array([ax, -0.005, -0.075 - 0.012 * i])
        down = norm(wind * min(wind_amp, 1.2) * 0.75 + np.array([ax * 1.3, -0.8, -0.22]))
        pts = root + down[None, :] * (u * lng)[:, None]
        wob = np.sin(u * 6 - t * 11 + i * 2.1) * u * 0.06 * wind_amp
        pts[:, 2] += wob - 0.1 * u * u
        pts[:, 0] += ax * u * 1.3
        side = np.tile(norm([1.0, 0.0, ax * 1.2]), (K, 1))
        wid = wd * (1.0 + 0.55 * u) * np.where(u > 0.93, 0.55, 1.0)
        out.append((M.ribbon(pts, side, wid), coat if i == 2 else coat2, 7, 90 + i, (0, 0, 0)))
        out.append((M.ribbon(pts[-5:] + np.array([0, 0, -0.004]), side[-5:], wid[-5:] * np.array([0.0, 0.1, 0.14, 0.14, 0.1])),
                    (0.7, 0.55, 0.28), 7, 93, (0, 0, 0)))
    # collar, front placket and a shoulder plate
    for sg in (-1, 1):
        out.append((M.tube([(sg * 0.03, 0.43, 0.115), (sg * 0.1, 0.52, 0.06), (sg * 0.095, 0.55, -0.04)], [0.012, 0.036, 0.012], n=8, squash=(1.0, 0.4)),
                    coat2, 7, 48, (0, 0, 0)))
    out.append((M.tube([(0.0, 0.43, 0.123), (0.0, 0.3, 0.134), (0.0, 0.12, 0.092), (0.0, 0.02, 0.108)], 0.008, n=6), (0.85, 0.68, 0.34), 5, 49, (0, 0, 0)))
    for k in range(3):
        out.append((M.transform(M.rounded_box(0.2, 2), s=(0.15 - k * 0.022, 0.04, 0.17 - k * 0.02),
                                R=rot_z(0.45 + k * 0.2), t=P['sh_l'] + np.array([-0.025 - k * 0.032, 0.055 - k * 0.045, 0.0])),
                    steel, 5, 55 + k, (0, 0, 0)))
    # scarf: wrap + two long tails
    ang = np.linspace(0, 2 * math.pi, 22)
    ring = np.stack([np.cos(ang) * 0.105, 0.525 + np.sin(ang * 2) * 0.012, np.sin(ang) * 0.095], axis=1)
    out.append((M.tube(ring, 0.042, n=10, cap=False), red, 7, 95, (0, 0, 0)))
    for j, (off, ln, ph, w) in enumerate(((0.06, scarf_len, 0.0, 0.15), (-0.05, scarf_len * 0.72, 2.2, 0.11))):
        K = 40
        u = np.linspace(0, 1, K)
        root = np.array([off, 0.52, -0.085])
        side = norm(np.cross(wind, [0.0, 0.0, 1.0]) + 1e-6)
        if np.linalg.norm(np.cross(wind, [0.0, 0.0, 1.0])) < 0.2:
            side = np.array([1.0, 0, 0])
        up = norm(np.cross(side, wind))
        pts = root + wind[None, :] * (u * ln)[:, None]
        pts = pts + up[None, :] * (np.sin(u * 8.5 - t * 9.0 * min(wind_amp, 1.5) + ph) * u * 0.17 * wind_amp)[:, None]
        pts = pts + side[None, :] * (np.sin(u * 5.0 - t * 6.0 + ph * 1.7) * u * 0.11 * wind_amp + off * u * 3)[:, None]
        twist = np.sin(u * 4.0 - t * 5.0 + ph) * 0.9
        sd = norm(side[None, :] * np.cos(twist)[:, None] + up[None, :] * np.sin(twist)[:, None])
        wid = w * (0.55 + 0.7 * np.sin(u * 2.6)) * (1.0 - u ** 6 * 0.65)
        out.append((M.ribbon(pts, sd, wid), red if j == 0 else (0.72, 0.06, 0.14), 7, 96 + j, (0.05, 0.0, 0.01)))
    return out


def add_hero(dynamic, parts, pos, R=None, scale=1.0, glow=0.0, glow_col=(0.3, 0.8, 1.0), tint=1.0):
    if R is None:
        R = np.eye(3)
    for verts, colr, mat, oid, emis in parts:
        e = np.asarray(emis, float) + np.asarray(glow_col) * glow
        dynamic.append((verts, one(pos, scale, np.asarray(colr) * tint, tuple(e), mat, 4000 + oid, R=R, seed=oid * 0.013, extra=1.0)))


def aim_y(direction, facing=(0, 0, 1)):
    """rotation taking hero +y onto `direction`, with hero +z as close to `facing` as possible."""
    y = norm(direction)
    f = np.asarray(facing, float)
    z = norm(f - y * np.dot(f, y))
    x = np.cross(y, z)
    return np.stack([x, y, z], axis=1)


# ====================================================================== GAUNTLET (close-up)
def gauntlet(batches, curl, t, energy=1.0, R=None, origin=(0, 0, 0), scale=1.0):
    """right hand, fingers toward +y, palm toward +z. curl: 4 fingers + thumb in 0..1"""
    if R is None:
        R = np.eye(3)
    origin = np.asarray(origin, float)
    steel = np.array([0.5, 0.55, 0.7])
    dark = np.array([0.13, 0.13, 0.22])
    gold = np.array([0.8, 0.55, 0.22])

    def put(mesh, p, s, c, mat=5, oid=1, Rl=None, emis=(0, 0, 0), extra=1.0, seed=0.0):
        Rl = np.eye(3) if Rl is None else Rl
        batches.setdefault(mesh, []).append(
            one(origin + R @ (np.asarray(p, float) * scale), np.asarray(s, float) * scale, c, emis, mat, 5000 + oid,
                R=R @ Rl, seed=seed, extra=extra))

    cyan = np.array([0.25, 0.95, 1.2]) * energy
    # palm and back-of-hand armour
    put('rbox', (0, 0.0, 0), (1.18, 1.1, 0.5), dark, 5, 1)
    put('rbox', (0, 0.04, -0.27), (1.06, 0.92, 0.2), steel, 8, 2, seed=0.2)
    put('rbox', (0, 0.1, -0.4), (0.62, 0.62, 0.1), steel * 1.15, 8, 3, seed=0.6)
    put('cyl', (0, 0.1, -0.44), (0.34, 0.07, 0.34), gold, 5, 4, Rl=rot_x(-math.pi / 2))
    put('sphere', (0, 0.1, -0.5), (0.2, 0.2, 0.12), (0, 0, 0), 6, 5, emis=tuple(cyan * 1.7 + 0.15))
    for sg in (-1, 1):
        for yy in (-0.32, 0.46):
            put('sphere', (sg * 0.42, yy, -0.385), (0.09, 0.09, 0.07), gold, 5, 6)
        put('rbox', (sg * 0.56, -0.02, -0.12), (0.13, 0.86, 0.34), gold * 0.8, 5, 7 + sg)
    put('cyl', (0, -0.02, 0.23), (0.56, 0.07, 0.56), gold, 5, 15, Rl=rot_x(math.pi / 2))
    put('cyl', (0, -0.02, 0.27), (0.42, 0.05, 0.42), dark, 5, 16, Rl=rot_x(math.pi / 2))
    put('sphere', (0, -0.02, 0.31), (0.24, 0.24, 0.12), (0, 0, 0), 6, 17, emis=tuple(cyan * 1.6 + 0.1))
    for k in range(6):
        a = k / 6 * 6.283 + 0.4
        put('rbox', (math.cos(a) * 0.41, -0.02 + math.sin(a) * 0.41, 0.27), (0.07, 0.2, 0.05), steel, 5, 18, Rl=rot_z(a - math.pi / 2))
    # fingers
    for i in range(4):
        x = (i - 1.5) * 0.3
        c = curl[i]
        base = np.array([x, 0.56, -0.02])
        put('sphere', base + np.array([0, 0.02, -0.2]), (0.27, 0.24, 0.2), gold, 5, 10 + i)
        ang = 0.0
        lens = (0.46 - 0.03 * abs(i - 1.5), 0.36, 0.29)
        bends = (c * 1.45, c * 1.65, c * 1.25)
        p = base.copy()
        for k in range(3):
            ang += bends[k]
            d = np.array([0, math.cos(ang), math.sin(ang)])
            Rl = rot_x(ang)
            mid = p + d * lens[k] * 0.5
            w = 0.265 - k * 0.018
            put('rbox', mid, (w, lens[k] * 0.9, w * 0.95), dark if k == 1 else steel * 0.9, 5, 20 + i * 4 + k, Rl)
            put('rbox', mid + Rl @ np.array([0, 0, -w * 0.46]), (w * 0.86, lens[k] * 0.7, w * 0.3), steel, 8, 40 + i * 4 + k, Rl,
                seed=i * 0.17 + k * 0.4, extra=1.0 if energy > 0.05 else 0.0)
            put('cyl', p + np.array([-w * 0.56, 0, 0]), (w * 0.52, w * 1.12, w * 0.52), gold * 0.7, 5, 60 + i * 4 + k, rot_z(-math.pi / 2))
            if k == 2:
                put('cone', p + d * lens[k] * 0.9, (w * 0.75, 0.15, w * 0.75), steel * 0.8, 5, 80 + i, Rl)
            p = p + d * lens[k]
    # thumb
    c = curl[4]
    p = np.array([0.6, -0.18, 0.05])
    d1 = norm(np.array([0.75 - c * 0.75, 0.62, 0.15 + c * 0.55]))
    d2 = norm(np.array([0.35 - c * 1.25, 0.8 - c * 0.55, 0.1 + c * 0.45]))
    for k, (d, ln, w) in enumerate(((d1, 0.46, 0.31), (d2, 0.36, 0.26))):
        Rl = basis_from_y(d)
        put('rbox', p + d * ln * 0.5, (w, ln * 0.95, w), steel if k else dark, 5, 90 + k, Rl)
        put('rbox', p + d * ln * 0.5 + Rl[:, 0] * w * 0.45, (w * 0.3, ln * 0.7, w * 0.7), steel, 8, 92 + k, Rl, seed=0.8)
        put('sphere', p, (w * 0.95, w * 0.95, w * 0.95), gold * 0.8, 5, 94 + k)
        p = p + d * ln
    # wrist and vambrace
    put('cyl', (0, -0.78, -0.02), (0.92, 0.26, 0.68), dark, 5, 100)
    for k, (y, wx, wz, hh, c_, m) in enumerate(((-0.92, 1.18, 0.84, 0.14, gold, 5), (-1.74, 1.3, 0.96, 0.82, steel * 0.85, 5),
                                                (-1.9, 1.46, 1.08, 0.16, gold, 5), (-2.8, 1.34, 1.0, 0.9, dark, 5),
                                                (-3.0, 1.55, 1.15, 0.2, gold, 5))):
        put('cyl', (0, y, -0.02), (wx, hh, wz), c_, m, 101 + k)
    for i in range(8):
        a = i / 8 * 6.283 + 0.2
        put('rbox', (math.cos(a) * 0.65, -1.33, math.sin(a) * 0.48 - 0.02), (0.24, 0.62, 0.1), steel, 8, 120 + i,
            rot_y(-a + math.pi / 2), seed=i * 0.13)
        put('sphere', (math.cos(a) * 0.74, -1.82, math.sin(a) * 0.55 - 0.02), (0.1, 0.1, 0.1), gold, 5, 130 + i)
    put('cyl', (0, -0.84, -0.02), (1.02, 0.05, 0.75), (0, 0, 0), 6, 140, emis=tuple(cyan * 1.3))
    put('cyl', (0, -1.96, -0.02), (1.36, 0.045, 1.0), (0, 0, 0), 6, 141, emis=tuple(cyan * 1.2))
