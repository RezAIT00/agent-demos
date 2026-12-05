"""The spread squirrel: a small square kite.  Built in 3-D so that every view
(from below, above, behind, head-on) stays the same animal, then inked flat."""
import math

import cv2
import numpy as np

from ..cel import add_tufts, blob, curve, fill_rings, mask_polys, mask_rings, Cel
from ..core import catmull, noise1, normals_of, resample
from .head import Face, Head, rotation
from .parts import Ink, capsule_outline, paw, part


def view_matrix(yaw=0.0, pitch=0.0, roll=0.0, face="below"):
    """Glide space (x right, y dorsal, z nose) -> camera space (x right, y up,
    z toward the viewer).  `face` picks the base view."""
    if face == "below":      # looking up at the belly, nose toward screen top
        B = np.array([[1.0, 0, 0], [0, 0, 1.0], [0, -1.0, 0]])
    elif face == "above":    # looking down on the back, nose toward screen top
        B = np.array([[1.0, 0, 0], [0, 0, 1.0], [0, 1.0, 0]])
        B = np.array([[1.0, 0, 0], [0, 0, 1.0], [0, 1.0, 0]])
        B = np.array([[-1.0, 0, 0], [0, 0, 1.0], [0, 1.0, 0]])
    elif face == "front":    # flying at us
        B = np.eye(3)
    elif face == "behind":   # flying away from us
        B = np.array([[-1.0, 0, 0], [0, 1.0, 0], [0, 0, -1.0]])
    else:
        raise ValueError(face)
    # camera-space turns: roll about view axis, pitch about x, yaw about y
    cy, sy = math.cos(yaw), math.sin(yaw)
    cp, sp = math.cos(pitch), math.sin(pitch)
    cr, sr = math.cos(roll), math.sin(roll)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
    Rz = np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
    return Rz @ Rx @ Ry @ B


class Glide:
    def __init__(self, cx, cy, U, V, spread=1.0, billow=0.35, flutter=0.0, drawing=0,
                 head_pitch=0.0, head_yaw=0.0, head_roll=0.0, face=None, tail_swing=0.0,
                 tail_lift=0.0, arm_up=0.0, persp=11.0, tail_len=1.0):
        self.cx, self.cy, self.U = cx, cy, U
        self.V = V
        self.spread = spread
        self.billow, self.flutter, self.drawing = billow, flutter, drawing
        self.head_pitch, self.head_yaw, self.head_roll = head_pitch, head_yaw, head_roll
        self.face = face or Face(mouth="o", gape=0.1, ear_flat=0.35)
        self.tail_swing, self.tail_lift, self.arm_up = tail_swing, tail_lift, arm_up
        self.D = persp
        self.tail_len = tail_len

    def proj(self, pts):
        P = np.atleast_2d(np.asarray(pts, np.float64)) @ self.V.T
        s = self.D / (self.D - np.clip(P[:, 2], -self.D * 0.5, self.D * 0.5))
        return np.stack([self.cx + P[:, 0] * self.U * s, self.cy - P[:, 1] * self.U * s], 1), P[:, 2], s

    def p2(self, pts):
        return self.proj(pts)[0]

    def wing(self, x, z, y=0.0, k=0):
        """A membrane point; the skin billows up like a little parachute."""
        yy = y + self.billow * (abs(x) / 2.2) ** 2
        if self.flutter:
            yy += self.flutter * 0.14 * float(noise1(self.drawing * 1.7 + k * 3.1 + x, 91)) * min(1.0, abs(x))
        return (x, yy, z)

    def points(self):
        k = self.spread
        up = self.arm_up

        def L(a, b):
            return tuple(a[i] + (b[i] - a[i]) * k for i in range(len(a)))

        pts = {}
        for s in (-1, 1):
            wr = L((0.80, 0.95), (2.15, 1.30))
            an = L((0.72, -1.10), (1.80, -1.32))
            sp = L((0.82, 0.70), (2.42, 0.92))
            md = L((0.78, -0.05), (1.98, 0.02))
            pts[s] = dict(
                neck=self.wing(s * 0.46, 1.12, k=1),
                prop=self.wing(s * L((0.7,), (1.30,))[0], L((1.1,), (1.36,))[0], k=2),
                wrist=self.wing(s * wr[0], wr[1], up, k=3),
                spur=self.wing(s * sp[0], sp[1], up * 0.8, k=4),
                e1=self.wing(s * L((0.80, 0.4), (2.04, 0.50))[0], 0.50, up * 0.4, k=5),
                mid=self.wing(s * md[0], md[1], k=6),
                e2=self.wing(s * L((0.76,), (1.92,))[0], -0.62, k=7),
                ankle=self.wing(s * an[0], an[1], k=8),
                uro=self.wing(s * L((0.5,), (0.95,))[0], -1.30, k=9),
                tb=(s * 0.20, 0.0, -1.55),
            )
        return pts

    def membrane_outline(self, pts):
        seq = ["neck", "prop", "wrist", "spur", "e1", "mid", "e2", "ankle", "uro", "tb"]
        right = [pts[1][n] for n in seq]
        left = [pts[-1][n] for n in seq][::-1]
        ctrl = right + left
        P3 = np.array(ctrl)
        samples = 10
        dense = []
        n = len(P3)
        for i in range(n):
            p0, p1, p2_, p3_ = P3[(i - 1) % n], P3[i], P3[(i + 1) % n], P3[(i + 2) % n]
            sharp = (i % n) in (2, 3, n - 3, n - 4, 7, n - 8)
            for t in np.linspace(0, 1, samples, endpoint=False):
                m1 = (p2_ - p0) * (0.22 if sharp else 0.4)
                m2 = (p3_ - p1) * (0.22 if sharp else 0.4)
                t2, t3 = t * t, t * t * t
                dense.append((2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 +
                             (-2 * t3 + 3 * t2) * p2_ + (t3 - t2) * m2)
        dense = np.array(dense)
        edges = [(2 * samples, 7 * samples), ((n - 8) * samples, (n - 3) * samples)]
        return self.p2(dense), edges

    # ------------------------------------------------------------ parts
    def draw_membrane(self, ink, pts, top):
        p = ink.pal
        cel = ink.cel
        ol, edges = self.membrane_outline(pts)
        base = p.memb if top else p.memb_under
        shade = p.memb_sh if top else p.memb_under_sh
        cel.fill(ol, base)
        off = ink.shade_off(0.34)
        with cel.clip(ol):
            cel.crescent(ol, off[0], off[1], shade)
            # soft glow through the skin, and the long creases
            for s in (-1, 1):
                q = pts[s]
                for a, b, c in ((("neck", 0.9), "e1", "spur"), (("neck", 0.5), "mid", "e1"),
                                (("uro", 0.6), "e2", "ankle")):
                    p0 = np.array(q[a[0]]) * (a[1], 1, a[1] * 0.4 + 0.6)
                    pa = self.p2([p0, (np.array(p0) + np.array(q[b])) / 2 + (0, 0.04, -0.1), q[b]])
                    cel.line(pa, ink.lw * 0.9, shade, taper=(0.3, 0.7))
            # fur rim along the free edges
            for a, b in edges:
                seg = ol[a:b]
                cel.ink(seg, self.U * 0.16, p.fur_dk if top else p.fur, taper=(0.12, 0.12), wobble=0.08)
                if not top:
                    cen = ol.mean(0)
                    inner = seg + (cen - seg) * 0.06
                    cel.ink(inner, ink.lw * 0.8, p.memb_under_sh, taper=(0.3, 0.3))
        cel.ink(ol, ink.lw * 1.0, p.line, closed=True, light=ink.light, seed=ink.seed)
        return ol

    def draw_limb(self, ink, pts, s, hind, top):
        p = ink.pal
        q = pts[s]
        if not hind:
            spine = [(s * 0.50, -0.08, 0.80), (s * 1.22, 0.02, 0.96 + 0.1 * self.spread), q["wrist"]]
            rad = [0.24, 0.13, 0.085]
        else:
            spine = [(s * 0.46, -0.08, -0.82), (s * 1.05, 0.0, -0.92), q["ankle"]]
            rad = [0.29, 0.15, 0.09]
        S, z, sc = self.proj(spine)
        sp = catmull(S, samples=18)
        ol, Sd, nr, r = capsule_outline(S, np.array(rad) * self.U * sc.mean(), samples=18)
        col = p.fur if top else p.belly
        sh = p.fur_sh if top else p.belly_sh
        patches = []
        if not top:
            # a rim of grey fur on the leading side of each leg
            side = np.sign((self.p2([(0, 0, 2.5 if not hind else -2.5)])[0] - sp[len(sp) // 2]) @ nr[len(nr) // 2]) or 1
            band = np.vstack([Sd + nr * (r * 0.35 * side)[:, None], (Sd + nr * (r * 1.6 * side)[:, None])[::-1]])
            patches.append((band, p.fur, p.fur_sh))
        part(ink, ol, col, sh, patches=patches, shade_amt=0.1, lw=0.9)
        tip3 = np.array(spine[-1], np.float64)
        prev = np.array(spine[-2], np.float64)
        d = tip3 - prev
        d /= np.linalg.norm(d)
        c = self.p2([tip3 + d * 0.10])[0]
        e = self.p2([tip3 + d * 0.45])[0]
        ang = math.atan2(e[1] - c[1], e[0] - c[0])
        paw(ink, c, 0.165 * (1.1 if hind else 1.0) * sc.mean(), ang, spread=0.85 * self.spread, back=top)

    def draw_body(self, ink, top_visible):
        p = ink.pal
        cel = ink.cel
        U = self.U
        prims = [((0.0, -0.06, 0.20), (0.74, 0.50, 1.28)), ((0.0, -0.06, -0.62), (0.64, 0.45, 0.98)),
                 ((0.0, 0.0, 0.95), (0.58, 0.48, 0.62))]
        G = min(max(U * 1.2, 40.0), 160.0)
        ext = 2.2
        n = int(2 * ext * G)
        xs = (np.arange(n) + 0.5) / G - ext
        X, Yd = np.meshgrid(xs, xs)
        Y = -Yd
        Rt = self.V.T
        a = Rt[:, 2]
        o0 = np.stack([X * Rt[k, 0] + Y * Rt[k, 1] for k in range(3)], axis=-1)
        best = np.full((n, n), -1e9)
        which = np.full((n, n), -1, np.int8)
        for i, (c, r) in enumerate(prims):
            c = np.array(c)
            r = np.array(r)
            q = (o0 - c) / r
            d = a / r
            A = float(d @ d)
            B = 2 * (q @ d)
            C = np.sum(q * q, axis=-1) - 1
            disc = B * B - 4 * A * C
            s = np.where(disc > 0, (-B + np.sqrt(np.maximum(disc, 0))) / (2 * A), -1e9)
            upd = s > best
            best = np.where(upd, s, best)
            which = np.where(upd, i, which)
        mask = cv2.GaussianBlur((which >= 0).astype(np.float32), (0, 0), 0.07 * G) > 0.5
        hit = o0 + np.where(which >= 0, best, 0.0)[..., None] * a
        nrm = np.zeros_like(hit)
        for i, (c, r) in enumerate(prims):
            sel = which == i
            nrm[sel] = (hit[sel] - np.array(c)) / np.array(r) ** 2
        nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True) + 1e-9
        wn = nrm @ self.V.T
        Lv = np.array([ink.light[0], ink.light[1], 0.9])
        Lv /= np.linalg.norm(Lv)
        lit = cv2.GaussianBlur(np.where(which >= 0, wn @ Lv, -0.5).astype(np.float32), (0, 0), 0.1 * G)
        pl = cv2.GaussianBlur(hit.astype(np.float32), (0, 0), 0.03 * G)
        px, py, pz = pl[..., 0], pl[..., 1], pl[..., 2]
        wob = 0.025 * np.sin(pz * 17.0) + 0.015 * np.sin(pz * 31.0)
        belly = mask & (py < -0.04 + wob) & (np.abs(px) < 0.56 + wob)
        stripe = mask & (py > 0.2) & (np.abs(px) < 0.12 * np.clip(1.1 - np.abs(pz + 0.2) * 0.85, 0, 1))
        sh = mask & (lit < 0.16)
        scale = U / G
        off = (self.cx - ext * U, self.cy - ext * U)
        outline = mask_polys(mask, offset=off, scale=scale, sigma=0.03 * G + 0.5)
        if not outline:
            return
        outline = outline[0]
        # fur locks around the flanks
        tufts = []
        for s in (-1, 1):
            for z in (0.55, -0.05, -0.65, -1.1):
                q = self.p2([(s * 0.70, 0.0, z)])[0]
                q2 = self.p2([(s * 0.70, 0.0, z - 0.4)])[0]
                tufts.append((q, 0.10 * U, 0.24 * U, 0.9))
        outline = add_tufts(outline, tufts, step=max(1.0, U / 90.0))
        cel.fill(outline, p.fur)
        with cel.clip(outline):
            fill_rings(cel, mask_rings(stripe, off, scale, 3.0), p.fur_dk, 0.55)
            fill_rings(cel, mask_rings(belly, off, scale, 1.6), p.belly)
            fill_rings(cel, mask_rings(sh & ~belly, off, scale, 2.0), p.fur_sh)
            fill_rings(cel, mask_rings(sh & belly, off, scale, 2.0), p.belly_sh)
            if top_visible:
                gg = np.random.default_rng(907)
                for i in range(90 if U > 40 else 0):
                    x0 = float(gg.uniform(-0.62, 0.62))
                    z0 = float(gg.uniform(-1.25, 0.95))
                    y0 = 0.46 - 0.30 * x0 * x0
                    q, zz, _ = self.proj([(x0, y0, z0), (x0 * 1.07, y0 - 0.01, z0 - 0.11), (x0 * 1.16, y0 - 0.04, z0 - 0.19)])
                    tone = p.fur_dk if i % 3 else p.fur_hi
                    cel.line(q, ink.lw * 0.7, tone, taper=(0.45, 0.6))
                for s in (-1, 1):
                    for z0 in (0.55, 0.1, -0.35, -0.75):
                        q, zz, _ = self.proj([(s * 0.34, 0.45, z0), (s * 0.40, 0.43, z0 - 0.18), (s * 0.47, 0.38, z0 - 0.32)])
                        cel.line(q, ink.lw * 1.1, p.fur_hi, taper=(0.4, 0.6))
            else:
                for x0, z0 in ((-0.1, 0.55), (0.12, 0.5), (-0.02, 0.2), (0.05, -0.7)):
                    q, zz, _ = self.proj([(x0, -0.54, z0), (x0 * 1.1, -0.55, z0 - 0.14), (x0 * 1.4, -0.54, z0 - 0.24)])
                    cel.line(q, ink.lw * 0.9, p.belly_sh, taper=(0.4, 0.6))
        cel.ink(outline, ink.lw, p.line, closed=True, light=ink.light, seed=ink.seed + 4)

    def draw_tail(self, ink, top):
        p = ink.pal
        cel = ink.cel
        sw, lf = self.tail_swing, self.tail_lift
        spine = np.array([(0, 0.0, -1.35), (0.05 * sw, 0.02, -2.0), (0.22 * sw, 0.06 + 0.15 * lf, -2.75),
                          (0.52 * sw, 0.10 + 0.40 * lf, -3.50), (0.80 * sw, 0.12 + 0.75 * lf, -4.15),
                          (0.98 * sw, 0.12 + 1.0 * lf, -4.60)])
        spine[:, 2] = -1.35 + (spine[:, 2] + 1.35) * self.tail_len
        S3 = catmull_3d(spine, 14)
        n = len(S3)
        t = np.linspace(0, 1, n)
        w = np.interp(t, [0, 0.12, 0.35, 0.65, 0.88, 0.95, 1.0], [0.20, 0.38, 0.56, 0.54, 0.41, 0.33, 0.23])
        g = np.random.default_rng(311)
        # lock offsets are fixed to the tail so they do not boil
        lock = np.zeros((2, n))
        pos = 3
        while pos < n - 2:
            for side in range(2):
                j = pos + (side * 2)
                if j < n:
                    ln = g.uniform(0.06, 0.16)
                    for k in range(4):
                        if j - k >= 0:
                            lock[side, j - k] = max(lock[side, j - k], ln * ((4 - k) / 4) ** 1.8)
            pos += int(g.uniform(4, 6))
        lock[:, n - 4:] = 0.0
        xa = np.array([1.0, 0, 0])
        sh_back = np.zeros((n, 3))
        sh_back[:, 2] = -0.16
        left = S3 - xa * (w + lock[0])[:, None] + sh_back * (lock[0] > 0.02)[:, None]
        right = S3 + xa * (w + lock[1])[:, None] + sh_back * (lock[1] > 0.02)[:, None]
        # the broad rounded end of a flying squirrel's tail, a little ragged
        along = S3[-1] - S3[-3]
        along = along / (np.linalg.norm(along) + 1e-9)
        arc = np.linspace(0.0, math.pi, 11)[1:-1]
        ragged = 1.0 + 0.16 * (np.arange(len(arc)) % 2)
        cap = S3[-1] + (-np.cos(arc)[:, None] * xa * w[-1] + (np.sin(arc) * ragged)[:, None] * along * w[-1] * 1.35)
        ol = self.p2(np.vstack([left, cap, right[::-1]]))
        c = self.p2(S3)
        # never thinner than a brush when seen edge-on
        nr = normals_of(c)
        thick = np.interp(t, [0, 0.4, 1.0], [0.12, 0.17, 0.05]) * self.U
        edge_on = abs(self.V[1, 2]) < 0.55
        base = p.fur if top else p.memb
        shade = p.fur_sh if top else p.memb_sh
        if edge_on:
            fat = np.vstack([c + nr * thick[:, None], (c - nr * thick[:, None])[::-1]])
            cel.fill(fat, base)
            cel.ink(fat, ink.lw * 0.9, p.line, closed=True, seed=19)
        cel.fill(ol, base)
        off = ink.shade_off(0.18)
        with cel.clip(ol):
            cel.crescent(ol, off[0], off[1], shade)
            i0 = int(n * 0.70)
            ks = np.linspace(-1.3, 1.3, 15)
            jag = np.array([S3[i0] + xa * w[i0] * k + np.array([0, 0, -0.30 if j % 2 else 0.02]) * (0.6 + 0.4 * math.sin(j * 2.1))
                            for j, k in enumerate(ks)])
            tipz = self.p2(np.vstack([jag, (S3 + xa * (w * 1.4)[:, None])[i0 + 4:], (S3 - xa * (w * 1.4)[:, None])[i0 + 4:][::-1]]))
            cel.fill(tipz, p.fur_dk, 0.5)
            cel.ink(c[2:int(n * 0.8)], ink.lw * 1.3, p.fur_dk, taper=(0.1, 0.6))
            g = np.random.default_rng(312)
            for i in range(16):
                a = int(g.uniform(0.05, 0.8) * n)
                b = min(n - 1, a + int(n * 0.13))
                v = g.uniform(-0.7, 0.7)
                seg3 = S3[a:b] + xa * (w[a:b] * v * np.linspace(1, 1.25, b - a))[:, None]
                cel.ink(self.p2(seg3), ink.lw * 0.8, p.fur_dk if g.random() < 0.6 else p.fur_hi, taper=(0.5, 0.5), wobble=0)
        cel.ink(ol, ink.lw * 0.9, p.line, closed=True, light=ink.light, seed=17)

    def draw_head(self, ink):
        c3 = np.array((0.0, 0.14, 1.62))
        q, z, s = self.proj([c3])
        Rl = rotation(self.head_yaw, self.head_pitch, self.head_roll)
        h = Head(q[0, 0], q[0, 1], self.U * s[0] * 0.96, face=self.face, R=self.V @ Rl)
        a = h.draw(ink.cel, ink.pal, light=ink.light, lw=ink.lw, seed=ink.seed)
        a["head"] = q[0]
        return a

    def draw(self, ink):
        pts = self.points()
        V = self.V
        nose = V[:, 2]      # forward in camera space
        dorsal = V[:, 1]
        top = dorsal[2] > 0
        anchors = {}

        def limbs(hind):
            order = sorted((-1, 1), key=lambda s: (V @ np.array(pts[s]["ankle" if hind else "wrist"]))[2])
            for s in order:
                self.draw_limb(ink, pts, s, hind, top)

        if nose[2] > 0.65:        # head-on
            self.draw_tail(ink, top)
            self.draw_membrane(ink, pts, top)
            limbs(True)
            self.draw_body(ink, top)
            limbs(False)
            anchors = self.draw_head(ink)
        elif nose[2] < -0.55:     # going away
            anchors = self.draw_head(ink) if dorsal[2] < 0.12 else {}
            self.draw_membrane(ink, pts, top)
            limbs(False)
            limbs(True)
            self.draw_body(ink, top)
            if dorsal[2] >= 0.12:
                # looking down on it, the head rides above the shoulders
                anchors = self.draw_head(ink)
            self.draw_tail(ink, top)
        else:                     # seen from below or above
            tail_near = (V @ np.array((0, 0.1, -3.2)))[2] > 0.5
            if not tail_near:
                self.draw_tail(ink, top)
            self.draw_membrane(ink, pts, top)
            limbs(True)
            limbs(False)
            self.draw_body(ink, top)
            if tail_near:
                self.draw_tail(ink, top)
            anchors = self.draw_head(ink)
        for s in (-1, 1):
            anchors["wrist_%d" % s] = self.p2([pts[s]["wrist"]])[0]
        anchors["tail_tip"] = self.p2([(0.9 * self.tail_swing, 0.1 + self.tail_lift, -1.35 - 3.15 * self.tail_len)])[0]
        return anchors


def catmull_3d(P, samples):
    P = np.asarray(P, np.float64)
    n = len(P)
    out = []
    t = np.linspace(0, 1, samples, endpoint=False)[:, None]
    for i in range(n - 1):
        p0, p1, p2_, p3_ = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, n - 1)]
        m1, m2 = (p2_ - p0) * 0.5, (p3_ - p1) * 0.5
        t2, t3 = t * t, t * t * t
        out.append((2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2_ + (t3 - t2) * m2)
    out.append(P[-1:])
    return np.concatenate(out, 0)


def render_glide(center, U, V, pal, light=(-0.45, 0.75), lw=None, seed=0, reach=5.6, **kw):
    if lw is None:
        lw = 2.4 + 1.5 * min(1.0, U / 320.0)
        if U < 70:
            lw = max(1.1, lw * (0.4 + 0.6 * U / 70.0))
    cx, cy = center
    cel = Cel(cx - reach * U, cy - reach * U, 2 * reach * U, 2 * reach * U)
    ink = Ink(cel, pal, U, light, lw, seed)
    g = Glide(cx, cy, U, V, **kw)
    anchors = g.draw(ink)
    return cel, anchors
