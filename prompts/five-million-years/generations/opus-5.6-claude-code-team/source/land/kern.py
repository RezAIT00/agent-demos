"""Numba kernels of the landscape model."""
import numpy as np
from numba import njit, prange

DI = np.array([1, 1, 0, -1, -1, -1, 0, 1], np.int64)   # x
DJ = np.array([0, 1, 1, 1, 0, -1, -1, -1], np.int64)   # y
DD = np.array([1, 2**.5, 1, 2**.5, 1, 2**.5, 1, 2**.5], np.float32)


@njit(cache=True)
def _push(hz, hi, n, z, i):
    k = n
    while k > 0:
        p = (k - 1) >> 1
        if hz[p] <= z:
            break
        hz[k] = hz[p]; hi[k] = hi[p]; k = p
    hz[k] = z; hi[k] = i
    return n + 1


@njit(cache=True)
def _pop(hz, hi, n):
    z0 = hz[0]; i0 = hi[0]
    n -= 1
    z = hz[n]; i = hi[n]
    k = 0
    while True:
        c = 2 * k + 1
        if c >= n:
            break
        if c + 1 < n and hz[c + 1] < hz[c]:
            c += 1
        if hz[c] >= z:
            break
        hz[k] = hz[c]; hi[k] = hi[c]; k = c
    hz[k] = z; hi[k] = i
    return z0, i0, n


@njit(cache=True)
def flood(h, sea, eps):
    """Priority flood from the sea (cells <= sea).  Returns filled surface and pop order of land cells."""
    ny, nx = h.shape
    N = nx * ny
    H = h.ravel()
    F = H.copy()
    done = np.zeros(N, np.uint8)
    order = np.empty(N, np.int64)
    hz = np.empty(N, np.float32); hi = np.empty(N, np.int64)
    n = 0; m = 0
    for j in range(ny):
        for i in range(nx):
            k = j * nx + i
            if H[k] <= sea or i == 0 or j == 0 or i == nx - 1 or j == ny - 1:
                done[k] = 1
    for j in range(1, ny - 1):
        for i in range(1, nx - 1):
            k = j * nx + i
            if done[k]:
                continue
            for d in range(8):
                q = k + DJ[d] * nx + DI[d]
                if done[q] == 1:
                    n = _push(hz, hi, n, H[k], k)
                    done[k] = 2
                    break
    while n > 0:
        z, k, n = _pop(hz, hi, n)
        order[m] = k; m += 1
        for d in range(8):
            q = k + DJ[d] * nx + DI[d]
            if done[q] == 0:
                done[q] = 2
                zz = H[q]
                if zz <= z:
                    zz = z + eps
                F[q] = zz
                n = _push(hz, hi, n, zz, q)
    return F.reshape(ny, nx), order[:m]


@njit(cache=True, parallel=True)
def receivers(F, order, rnd, dx):
    """Steepest descent with a little fixed randomness, which hides the 8 grid directions."""
    ny, nx = F.shape
    f = F.ravel(); r = rnd.ravel()
    N = nx * ny
    rec = np.arange(N)
    dist = np.ones(N, np.float32)
    for m in prange(order.size):
        k = order[m]
        best = 0.0; b = k; bd = 1.0
        for d in range(8):
            q = k + DJ[d] * nx + DI[d]
            s = (f[k] - f[q]) / DD[d]
            if d & 1:
                s *= 0.82 + 0.42 * r[k]
            if s > best:
                best = s; b = q; bd = DD[d]
        rec[k] = b; dist[k] = bd * dx
    return rec, dist


@njit(cache=True)
def accumulate(order, rec, rain, cell):
    A = np.zeros(rec.size, np.float32)
    R = rain.ravel()
    for m in range(order.size):
        A[order[m]] = R[order[m]] * cell
    for m in range(order.size - 1, -1, -1):
        k = order[m]
        if rec[k] != k:
            A[rec[k]] += A[k]
    return A


@njit(cache=True)
def spl(h, F, order, rec, dist, A, K, dt, m_, sea, dep, Ac):
    """Implicit stream power, n = 1 (Braun & Willett 2013)."""
    H = h.ravel(); f = F.ravel(); k_ = K.ravel()
    for m in range(order.size):
        k = order[m]
        r = rec[k]
        if r == k:
            continue
        hr = H[r]
        if hr < sea - 1.5:
            hr = sea - 1.5
        if H[k] <= hr:
            if f[k] > H[k]:
                H[k] += (f[k] - H[k]) * dep      # ponds silt up
            continue
        c = k_[k] * dt * (A[k] ** m_) * (A[k] / (A[k] + Ac)) / dist[k]
        H[k] = (H[k] + c * hr) / (1 + c)


@njit(cache=True)
def talus(h, order, Sc, dx, sea):
    """Slopes above the critical gradient fail.  Ascending pass (order comes from the flood)."""
    ny, nx = h.shape
    H = h.ravel(); S = Sc.ravel()
    for m in range(order.size):
        k = order[m]
        z = H[k]
        lim = 1e9
        for d in range(8):
            q = k + DJ[d] * nx + DI[d]
            v = H[q] + S[k] * DD[d] * dx
            if v < lim:
                lim = v
        if z > lim:
            H[k] = lim


@njit(cache=True, parallel=True)
def diffuse(h, kd, sea):
    ny, nx = h.shape
    o = h.copy()
    for j in prange(1, ny - 1):
        for i in range(1, nx - 1):
            if h[j, i] > sea:
                o[j, i] = h[j, i] + kd[j, i] * (h[j, i - 1] + h[j, i + 1] + h[j - 1, i] + h[j + 1, i] - 4 * h[j, i])
    return o


@njit(cache=True)
def alluvium(h, order, rec, dist, A, zmin, s0, dep, sea):
    """Valley floors: a graded river profile climbing from the sea.  h below it is filled at rate dep."""
    H = h.ravel(); Z = zmin.ravel()
    for m in range(order.size):
        k = order[m]
        r = rec[k]
        base = Z[r] if H[r] > sea else sea - 0.5
        s = s0 * (1e5 / (A[k] + 2e3)) ** 0.42
        z = base + s * dist[k]
        if H[k] > z:
            Z[k] = H[k]
        else:
            H[k] += (z - H[k]) * dep
            Z[k] = z


@njit(cache=True)
def edt_like(mask, dx):
    """Chamfer distance (m) to the nearest cell with mask != 0."""
    ny, nx = mask.shape
    D = np.full((ny, nx), 1e9, np.float32)
    a = dx; b = dx * 2 ** .5; c = dx * 5 ** .5
    for j in range(ny):
        for i in range(nx):
            if mask[j, i]:
                D[j, i] = 0
    for j in range(2, ny - 2):
        for i in range(2, nx - 2):
            v = D[j, i]
            v = min(v, D[j, i - 1] + a, D[j - 1, i] + a, D[j - 1, i - 1] + b, D[j - 1, i + 1] + b,
                    D[j - 1, i - 2] + c, D[j - 1, i + 2] + c, D[j - 2, i - 1] + c, D[j - 2, i + 1] + c)
            D[j, i] = v
    for j in range(ny - 3, 1, -1):
        for i in range(nx - 3, 1, -1):
            v = D[j, i]
            v = min(v, D[j, i + 1] + a, D[j + 1, i] + a, D[j + 1, i - 1] + b, D[j + 1, i + 1] + b,
                    D[j + 1, i - 2] + c, D[j + 1, i + 2] + c, D[j + 2, i - 1] + c, D[j + 2, i + 1] + c)
            D[j, i] = v
    return D


@njit(cache=True, parallel=True, fastmath=True)
def sstep(a, b, x):
    o = np.empty_like(x)
    f = np.float32(1.0) / (b - a)
    for j in prange(x.shape[0]):
        for i in range(x.shape[1]):
            v = (x[j, i] - a) * f
            v = min(max(v, np.float32(0)), np.float32(1))
            o[j, i] = v * v * (np.float32(3) - np.float32(2) * v)
    return o


@njit(cache=True, parallel=True, fastmath=True)
def lava_step(z, h, T, glow, src, yld, fz, fh, fT, kq, cool, dgl, sea, dx):
    """One step of a viscoplastic lava cellular automaton (after MAGFLOW, Vicari et al. 2007).
    z solid ground, h molten thickness, T 1 eruption temperature .. 0 solidus, glow radiance of the skin.
    A cell gives lava to lower neighbours only above its yield thickness, which soars as it cools."""
    ny, nx = z.shape
    # outflow shares (8 neighbours) -> written as new h, heat into fh, fT
    for j in prange(1, ny - 1):
        for i in range(1, nx - 1):
            zi = z[j, i] + h[j, i]
            hin = 0.0; tin = 0.0; hout = 0.0; mv = 0.0
            for d in range(8):
                a = j + DJ[d]; b = i + DI[d]
                if a < 1 or b < 1 or a >= ny - 1 or b >= nx - 1:
                    continue
                zq = z[a, b] + h[a, b]
                # in
                if h[a, b] > 0.01 and zq > zi:
                    q = _flux(zq - zi, h[a, b], T[a, b], yld[a, b], DD[d], kq, dx)
                    hin += q; tin += q * T[a, b]
                if h[j, i] > 0.01 and zi > zq:
                    hout += _flux(zi - zq, h[j, i], T[j, i], yld[j, i], DD[d], kq, dx)
            h0 = h[j, i]; nh = h0 + hin - hout + src[j, i]
            heat = (h0 - hout) * T[j, i] + tin + src[j, i]
            t = heat / nh if nh > 0.02 else 0.0
            c = cool / (0.6 + nh)
            if z[j, i] < sea - 1.0:
                c *= 14.0
            t = max(0.0, t - c)
            mv = (hin + hout + 4 * src[j, i])
            gl = max(glow[j, i] * dgl, min(1.0, mv * 1.1) * t * t)
            if nh < 0.02:
                gl = glow[j, i] * dgl
            zz = z[j, i]
            if nh > 0 and (t < 0.12 or nh < 0.02):
                zz += nh; nh = 0.0; t = 0.0
            fz[j, i] = zz; fh[j, i] = nh; fT[j, i] = t; glow[j, i] = gl


@njit(cache=True, fastmath=True, inline="always")
def _flux(dz, h, T, y, dd, kq, dx):
    s = dz / (dd * dx)
    hc = (0.25 + 5.5 * (1 - T) ** 2) * y / (0.12 + s)
    if h <= hc:
        return 0.0
    q = kq * (h - hc) * min(1.0, 0.35 + 1.4 * s) * T
    return min(q, 0.105 * h, 0.12 * dz)


@njit(cache=True, parallel=True, fastmath=True)
def edifice(r, dth, shore, shw, mid, g, R0, H, shelf, shelf_z, floor, rc, expo, brw):
    """Target shape of the growing volcano: cone, crater with a breach, shallow shelf, steep submarine flank."""
    ny, nx = r.shape
    o = np.empty((ny, nx), np.float32)
    w0 = 90 + (shelf - 90) * g ** 1.3
    zs = -14 + (shelf_z + 14) * g
    sg = min(max(g / .5, 0.), 1.); sg = sg * sg * (3 - 2 * sg)
    for j in prange(ny):
        for i in range(nx):
            q = r[j, i]
            R = R0 * (1 + (shore[j, i] - 1) * sg + .03 * mid[j, i] * (1 - .6 * g))
            if q < R:
                h = H * (1 - q / R) ** expo
                rim = H * (1 - rc / R) ** expo
                fl = rim - (70 + 25 * g)
                if q < rc:
                    h = min(h, fl + (rim - fl) * (q / rc) ** 3)
                if brw > 0:
                    cut = max(fl + 6 - .16 * q, 1.5)
                    if h > cut:
                        b = np.exp(-(dth[j, i] / .42) ** 2) * brw
                        h += (cut - h) * b * .92
            else:
                d = q - R; w = w0 * shw[j, i]
                h = zs * (d / w) ** 1.2 if d < w else zs + (floor - zs) * (1 - np.exp(-(d - w) * .55 / (zs - floor)))
            o[j, i] = h
    return o


# ------------------------------------------------------------ cell-wise physics, parallel
@njit(cache=True, inline="always", fastmath=True)
def ss(a, b, x):
    v = (x - a) / (b - a)
    v = 0.0 if v < 0 else 1.0 if v > 1 else v
    return v * v * (3 - 2 * v)


@njit(cache=True, parallel=True, fastmath=True)
def rock(h, zoff, r, mid, m2, big, fine, hard, soft, K0, ksoft, lay, lay_k, lay_s, dip, Sc, Sv, K, S):
    nl = lay.size
    ny, nx = h.shape
    for j in prange(ny):
        for i in range(nx):
            if h[j, i] <= -2:
                continue
            zr = h[j, i] + zoff + dip * r[j, i] + 9 * mid[j, i]
            u = min(max((zr + 500) * 2, 0.), nl - 2.); q = int(u); u -= q
            L = lay[q] * (1 - u) + lay[q + 1] * u
            K[j, i] = K0 * (1 + ksoft * soft[j, i]) * (1 - .82 * hard[j, i]) * (1 + lay_k * (1 - 2 * L)) * np.exp(.28 * m2[j, i])
            v = min(max(big[j, i] * .6 + m2[j, i] * .7, -1.6), 1.6)
            q = Sc * np.exp(Sv * v) * (1 + lay_s * (L - .5)) * (1 + .75 * hard[j, i]) * (1 - .10 * soft[j, i]) * (1 + .10 * fine[j, i])
            S[j, i] = min(max(q, .6), 4.2)


@njit(cache=True, parallel=True, fastmath=True)
def surf(h, sea5, notch, A, windward, m2, rnd, hard, k):
    ny, nx = h.shape
    a = A.reshape(ny, nx)
    fall = np.zeros((ny, nx), np.uint8)
    for j in prange(1, ny - 1):
        for i in range(1, nx - 1):
            if h[j, i] <= 0 or sea5[j, i] < .12:
                continue
            ex = min(max(.8 + .9 * windward[j, i] + .30 * m2[j, i] + 1.2 * (sea5[j, i] - .5), .05), 2.2)
            riv = min(a[j, i] / 3e5, 1.0)
            notch[j, i] += k * ex * (1 - .9 * riv)
            if notch[j, i] > .55 + .012 * min(h[j, i], 80.0) + .3 * rnd[j, i] + 1.2 * hard[j, i]:
                fall[j, i] = 1
    for j in prange(1, ny - 1):
        for i in range(1, nx - 1):
            if fall[j, i]:
                h[j, i] = -1.0 - 1.5 * rnd[j, i]


@njit(cache=True, parallel=True, fastmath=True)
def floors(h, d, idx, A, mid, hard, tw):
    """lateral river work around channel cells (idx = nearest channel cell)"""
    ny, nx = h.shape
    H = h.copy(); g = H.ravel()
    for j in prange(ny):
        for i in range(nx):
            dd = d[j, i]
            if dd > 170 or dd <= 0 or H[j, i] <= 0:
                continue
            c = idx[j, i]; zc = g[c]; a = A[c]
            w = min(18.0 * (a / 1e5) ** .42 * tw * (1 + .3 * mid[j, i]), 75.0) * (1 - ss(60., 170., zc)) * (1 - .8 * hard[j, i])
            z = zc + .035 * dd
            if dd < w and H[j, i] > z:
                h[j, i] += (z - H[j, i]) * .22
            elif dd < 2.2 * w and H[j, i] < z:
                h[j, i] += (z - H[j, i]) * .5


@njit(cache=True, parallel=True, fastmath=True)
def delta(h, d, idx, A, mid, tw):
    ny, nx = h.shape
    for j in prange(ny):
        for i in range(nx):
            dd = d[j, i]
            if dd > 330 or h[j, i] < -22:
                continue
            R = max(min(60 * (A[idx[j, i]] / 5e5) ** .5 * tw, 190.0) * (1 + .25 * mid[j, i]), 1.0)
            z = 1.6 - 1.6 * dd / R - max(dd - R, 0.0) * .06
            if h[j, i] < z and dd < 1.6 * R:
                h[j, i] += (z - h[j, i]) * .25


@njit(cache=True, parallel=True, fastmath=True)
def corals(h, De, Do, Di, E, patch, motu, dl, rnd, mid, lobe, m2, t, dtf, lagfloor, fr, heart, fringe, passm):
    ny, nx = h.shape
    on = ss(8.7, 10.2, t); age = ss(9.8, 12.2, t) * .35 + .65 * ss(14.5, 19.5, t)
    f0 = 900 * (1 - ss(8.7, 10.6, t)); l0 = 500 * (1 - ss(8.8, 10.9, t)); gp = ss(9.6, 11.6, t); mg = ss(15.6, 19.8, t)
    rf = 260 * dtf * ss(9.2, 10.6, t); ap = 60 + 260 * age; late = ss(15.5, 19.5, t); dm = 17. - 8. * late
    for j in prange(ny):
        for i in range(nx):
            z = h[j, i]
            if z > 9:
                fr[j, i] = 0
                continue
            d = -z
            if d < 60:
                gr = 420 * dtf * np.tanh(3.2 * np.exp(-max(d, 0.) / 16.0)) * E[j, i] * on
                cap = -.55 - .25 * rnd[j, i] - 1.1 * (1 - ss(20., 70., De[j, i])) - .8 * min(max(1 - E[j, i], 0.), 1.)
                if z < cap:
                    z = min(z + gr, cap)
            if De[j, i] <= 60:
                if Do[j, i] > 0:
                    o = Do[j, i] * max(1 + .30 * mid[j, i] + .14 * lobe[j, i], .45)
                    z = max(z, -(1.3 + .05 * o + .0034 * o * o) - 15 * passm[j, i] - f0)
            else:
                di = Di[j, i]
                lag = -(1.2 + 2.2 * min(di / ap, 1.) + dm * (1 - np.exp(-max(di - ap, 0.) / 420.0)) + 21 * heart[j, i] * late)
                lag -= (.5 * mid[j, i] + .25 * m2[j, i]) * min(di / 200., 1.) + l0 + 14 * passm[j, i]
                lagfloor[j, i] = lag
                if z < lag:
                    z = lag
                wf = min(max(70 + 60 * m2[j, i], 0.), 190.) * fringe[j, i]
                fr[j, i] = 0
                if 0 < dl[j, i] < 1.6 * wf and z > -45:
                    ft = -(.8 + .012 * dl[j, i] + max(dl[j, i] - wf, 0.) * .35)
                    if dl[j, i] < wf:
                        fr[j, i] = 1
                    if z < ft:
                        z = min(ft, z + rf)
                if patch[j, i] > .05 and z < -1 and passm[j, i] < .3:
                    pt = -1.1 - .48 * rnd[j, i] - max(di - ap, 0.) * .012
                    z = max(z, lag + patch[j, i] * (pt - lag) * gp)
            if motu[j, i] > .02 and z > -6:
                z = max(z, -.9 + motu[j, i] * mg * (3.9 + .5 * min(max(lobe[j, i], -1.5), 1.5)))
            h[j, i] = z


@njit(cache=True, parallel=True, fastmath=True)
def skins(h, dx, A, conc, blur, near, neag, lava, age, soil, forest, grass, sand, reef, flow, mid, m2, De, E, patch, motu, lagfloor, fr, t, dtf, plan):
    ny, nx = h.shape; a = A.reshape(ny, nx)
    ka = dtf * .26 * ss(5.8, 7.2, t); ks = ss(7.0, 9.3, t); go = ss(7.6, 8.6, t); cal = 1.0 if t < 11.5 else .5
    b1 = ss(8.8, 11.0, t); b2 = ss(9.2, 11.0, t); b3 = ss(8.8, 10.2, t); b4 = ss(9.6, 11.4, t); b5 = ss(15.6, 17., t); b6 = ss(16.6, 20.2, t)
    for j in prange(1, ny - 1):
        for i in range(1, nx - 1):
            z = h[j, i]
            gx = (h[j, i + 1] - h[j, i - 1]) / (2 * dx); gy = (h[j + 1, i] - h[j - 1, i]) / (2 * dx); sl = (gx * gx + gy * gy) ** .5
            la = np.log10(a[j, i] + 1)
            wet = min(max((la - 3) / 3, 0.), 1.)
            flow[j, i] = min(la / 7.5, 1.) if z > 0 else 0.
            v = age[j, i] + ka * (1.1 - age[j, i]) * min(max(.8 + .3 * m2[j, i], .3), 1.5)
            age[j, i] = min(max(v, 0.), 1.) * (.1 if lava[j, i] > .1 else 1.)
            if z > 1.2:
                so = (1 - ss(1.08, 2.05, sl)) * ks * (.55 + .45 * min(max(.5 + (blur[j, i] - z) / 9 + wet, 0.), 1.))
            else:
                so = 0.
            soil[j, i] = so
            low = 1 - ss(20., 420., z)
            suit = min(so * 1.15, 1.) * ss(1.6, 5., z)
            f = forest[j, i]
            df = dtf * go * (6.5 * near[j, i] * (suit - f) + (.8 * (wet * .8 + low * .35) * suit if suit > .1 else 0.))
            f = min(max(f + (df * cal if df > 0 else df * 3), 0.), 1.)
            gs = (1 - ss(1.7, 3.3, sl)) * ss(1.2, 3., z) * min(max(.5 + .3 * mid[j, i] + wet, .15), 1.)
            q = grass[j, i]
            q = min(max(q + dtf * go * (4.5 * neag[j, i] * (gs - q) + .5 * gs * (wet + .5 * low + .1)), 0.), 1.)
            if z < 1.0:
                f = 0.; q = 0.
            if plan:
                beach = ss(-9., -1., z) * (1 - ss(2.0, 3.2, z)) * (1 - ss(.12, .30, sl)) * b1 * ss(.40, .56, conc[j, i])
                lg = 0.; bk = 0.
                if De[j, i] > 60:
                    lg = ss(-2.5, 1., lagfloor[j, i] + 1.2 - z) * (1 - ss(.3, .6, sl)) * b2
                    if fr[j, i]:
                        lg = max(lg, .75 * ss(-5., -1.2, z) * b2)
                crest = 1 - ss(60., 150., De[j, i])
                r = E[j, i] * ss(-26., -2., z) * (1. if z < .2 else 0.) * b3 * (.35 + .65 * crest)
                if patch[j, i] > 0 and z < -.6 and z > lagfloor[j, i] + .6:
                    r += patch[j, i] * b4
                reef[j, i] = min(r, 1.)
                mo = motu[j, i] * b5 if z > -1.2 else 0.
                bk = E[j, i] * ss(110., 190., De[j, i]) * .8 * b2 if z < .5 else 0.
                s = max(beach, lg if z < .3 else 0., mo if z < 6 else 0., bk)
                if z < -.6:
                    s *= 1 - .9 * patch[j, i]
                sand[j, i] = min(s, 1.)
                if motu[j, i] > .3 and z < 7:
                    p = ss(2., 3., z) * mo * b6
                    f = p; q = .6 * p
            forest[j, i] = f; grass[j, i] = q


@njit(cache=True, parallel=True, fastmath=True)
def shrink2(a):
    ny, nx = a.shape[0] // 2, a.shape[1] // 2
    o = np.empty((ny, nx), np.float32)
    for j in prange(ny):
        for i in range(nx):
            o[j, i] = .25 * (a[2 * j, 2 * i] + a[2 * j + 1, 2 * i] + a[2 * j, 2 * i + 1] + a[2 * j + 1, 2 * i + 1])
    return o


@njit(cache=True, parallel=True, fastmath=True)
def enc16(h, s):
    o = np.empty(h.shape, np.int16)
    for j in prange(h.shape[0]):
        for i in range(h.shape[1]):
            v = h[j, i]; q = min((abs(v) / s) ** .5, 1.0) * 32767
            o[j, i] = int(q + .5) if v > 0 else -int(q + .5)
    return o


@njit(cache=True, parallel=True, fastmath=True)
def enc8(h):
    o = np.empty(h.shape, np.uint8)
    for j in prange(h.shape[0]):
        for i in range(h.shape[1]):
            o[j, i] = np.uint8(min(max(h[j, i], 0.0), 1.0) * 255 + .5)
    return o
