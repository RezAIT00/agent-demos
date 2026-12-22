"""Eruption: GPU smoke solver (warp + cupy FFT projection) with ballistic tephra clots.
Sim space: +x = downwind, z up, origin = first vent, metres. Rotated by wind azimuth when placed in the film.
python sim.py [--dx 5] [--out DIR] [--save-every 1] [--t0 -45] [--t1 0] [--preview 0,1,2]
"""
import argparse, json, math, os, sys, time
import numpy as np, warp as wp, cupy as cp
HERE = os.path.dirname(os.path.abspath(__file__)); LIFE = os.path.dirname(HERE); ROOT = os.path.dirname(LIFE)
sys.path[:0] = [LIFE, HERE, os.path.join(ROOT, "shared"), os.path.join(ROOT, "land")]
import timeline as TL
from gpulock import Turn
wp.config.quiet = True
wp.init(); wp.config.enable_backward = False
wp.set_module_options({"enable_backward": False, "fast_math": True})
F = wp.float32; V3 = wp.vec3
A3 = wp.array3d(dtype=F); AV = wp.array(dtype=V3, ndim=3)

@wp.func
def smp(A: wp.array(dtype=V3, ndim=3), p: V3):
    n = A.shape
    x = wp.clamp(p[0], 0.0, float(n[0]) - 1.001); y = wp.clamp(p[1], 0.0, float(n[1]) - 1.001); z = wp.clamp(p[2], 0.0, float(n[2]) - 1.001)
    i = int(x); j = int(y); k = int(z); u = x - float(i); v = y - float(j); w = z - float(k)
    a = (A[i, j, k] * (1.0 - w) + A[i, j, k + 1] * w) * (1.0 - v) + (A[i, j + 1, k] * (1.0 - w) + A[i, j + 1, k + 1] * w) * v
    b = (A[i + 1, j, k] * (1.0 - w) + A[i + 1, j, k + 1] * w) * (1.0 - v) + (A[i + 1, j + 1, k] * (1.0 - w) + A[i + 1, j + 1, k + 1] * w) * v
    return a * (1.0 - u) + b * u

@wp.func
def back(V: wp.array(dtype=V3, ndim=3), x: V3, c: float):
    v1 = smp(V, x - 0.5 * c * smp(V, x))
    return x - c * v1

@wp.kernel
def advect(A: wp.array(dtype=V3, ndim=3), V: wp.array(dtype=V3, ndim=3), c: float, out: wp.array(dtype=V3, ndim=3)):
    i, j, k = wp.tid()
    out[i, j, k] = smp(A, back(V, V3(float(i), float(j), float(k)), c))

@wp.kernel
def maccormack(A: wp.array(dtype=V3, ndim=3), H: wp.array(dtype=V3, ndim=3), V: wp.array(dtype=V3, ndim=3), c: float, amt: float, out: wp.array(dtype=V3, ndim=3)):
    i, j, k = wp.tid()
    x = V3(float(i), float(j), float(k))
    p = back(V, x, c)
    r = H[i, j, k] + 0.5 * amt * (A[i, j, k] - smp(H, back(V, x, -c)))
    n = A.shape
    a = wp.clamp(int(p[0]), 0, n[0] - 2); b = wp.clamp(int(p[1]), 0, n[1] - 2); d = wp.clamp(int(p[2]), 0, n[2] - 2)
    lo = A[a, b, d]; hi = lo
    for q in range(1, 8):
        s = A[a + (q & 1), b + ((q >> 1) & 1), d + (q >> 2)]
        lo = wp.min(lo, s); hi = wp.max(hi, s)
    out[i, j, k] = wp.max(lo, wp.min(hi, r))

@wp.kernel
def curl(V: wp.array(dtype=V3, ndim=3), out: wp.array(dtype=V3, ndim=3)):
    i, j, k = wp.tid(); n = V.shape
    x0 = V[wp.max(i - 1, 0), j, k]; x1 = V[wp.min(i + 1, n[0] - 1), j, k]
    y0 = V[i, wp.max(j - 1, 0), k]; y1 = V[i, wp.min(j + 1, n[1] - 1), k]
    z0 = V[i, j, wp.max(k - 1, 0)]; z1 = V[i, j, wp.min(k + 1, n[2] - 1)]
    out[i, j, k] = 0.5 * V3((y1[2] - y0[2]) - (z1[1] - z0[1]), (z1[0] - z0[0]) - (x1[2] - x0[2]), (x1[1] - x0[1]) - (y1[0] - y0[0]))

@wp.struct
class Src:
    p: V3        # base centre (m)
    r: float     # radius
    h: float     # height of the inflow zone
    v: V3        # inflow velocity
    k: float     # coupling rate 1/s
    s: V3        # temperature excess K, ash, steam targets
    f: float     # noise frequency 1/m
    seed: float

@wp.struct
class Par:
    o: V3; h: float; dt: float; t: float
    wind: float; conf: float; cool: float; loss: V3; nsrc: int; shore: float; shore_k: float; rate: float; topz: float; edge: float

@wp.func
def hgt(H: wp.array2d(dtype=F), p: V3):   # terrain height at sim position, H covers the sim box footprint one value per column
    return 0.0

@wp.kernel
def forces(V: wp.array(dtype=V3, ndim=3), W: wp.array(dtype=V3, ndim=3), S: wp.array(dtype=V3, ndim=3), H: wp.array2d(dtype=F), L: wp.array2d(dtype=F),
           src: wp.array(dtype=Src), P: Par):
    i, j, k = wp.tid(); n = V.shape
    x = P.o + P.h * V3(float(i), float(j), float(k))
    v = V[i, j, k]; s = S[i, j, k]; dt = P.dt
    g = H[i, j]; above = x[2] - g
    # buoyancy (T in K over 300 K) minus the weight of ash and steam water
    v = v + V3(0.0, 0.0, dt * 9.8 * (s[0] / 300.0 - 0.10 * s[1] - 0.03 * s[2]))
    # vorticity confinement
    if i > 0 and j > 0 and k > 0 and i < n[0] - 1 and j < n[1] - 1 and k < n[2] - 1:
        g3 = V3(wp.length(W[i + 1, j, k]) - wp.length(W[i - 1, j, k]), wp.length(W[i, j + 1, k]) - wp.length(W[i, j - 1, k]), wp.length(W[i, j, k + 1]) - wp.length(W[i, j, k - 1]))
        l = wp.length(g3)
        if l > 1.0e-5:
            v = v + (dt * P.conf) * wp.cross(g3 / l, W[i, j, k])
    # inflow zones
    for q in range(P.nsrc):
        e = src[q]; d = x - e.p
        if d[2] > -2.0 * P.h and d[2] < e.h:
            r = wp.sqrt(d[0] * d[0] + d[1] * d[1]) / e.r
            if r < 1.35:
                st = wp.uint32(int(e.seed) * 7919 + 13)
                nn = wp.noise(st, wp.vec4(x[0] * e.f, x[1] * e.f, x[2] * e.f * 0.7, P.t * 0.55)) + 0.5 * wp.noise(st, wp.vec4(x[0] * e.f * 2.3, x[1] * e.f * 2.3, x[2] * e.f * 1.6, P.t * 1.1 + 5.0))
                m = wp.smoothstep(0.0, 0.35, 1.0 - r + 0.55 * nn) * (1.0 - wp.max(d[2], 0.0) / e.h)
                a = 1.0 - wp.exp(-e.k * dt * m)
                sp = wp.max(0.25, 1.0 + 1.1 * nn)
                out = V3(d[0], d[1], 0.0) / e.r * 0.35 * e.v[2]
                v = v + (e.v * sp + out * nn - v) * a
                s = s + (V3(e.s[0], e.s[1] * sp, e.s[2] * sp) - s) * a
    # steam where hot rock meets the sea: along the waterline, in patches
    if P.shore_k > 0.0 and above > -1.5 * P.h and above < 3.5 * P.h and x[2] < 14.0:
        hot = L[i, j]
        st2 = wp.uint32(4242)
        nn = wp.noise(st2, wp.vec4(x[0] * 0.021, x[1] * 0.021, 3.0, P.t * 0.11)) + 0.55 * wp.noise(st2, wp.vec4(x[0] * 0.06, x[1] * 0.06, 9.0, P.t * 0.6))
        m = hot * wp.smoothstep(-0.12, 0.35, nn)
        if m > 0.001:
            a = 1.0 - wp.exp(-P.shore_k * dt * m)
            s = s + V3((95.0 - s[0]) * a, 0.0, (1.0 * m - s[2]) * a * wp.step(s[2] - m))
            v = v + (V3(v[0], v[1], 12.0 + 10.0 * nn) - v) * a * 0.8
    # wisps off the new flows
    if P.rate > 0.0 and above > -0.5 * P.h and above < 1.6 * P.h and L[i, j] > 0.05 and x[2] > 14.0:
        st3 = wp.uint32(77)
        n3 = wp.noise(st3, wp.vec4(x[0] * 0.013, x[1] * 0.013, 5.0, P.t * 0.06)) + 0.6 * wp.noise(st3, wp.vec4(x[0] * 0.041, x[1] * 0.041, 2.0, P.t * 0.15))
        m3 = L[i, j] * wp.smoothstep(0.05, 0.60, n3)
        a3 = 1.0 - wp.exp(-2.4 * dt * m3)
        s = s + V3((75.0 - s[0]) * a3, 0.0, wp.max(0.15 - s[2], 0.0) * a3)
        v = v + V3(0.0, 0.0, 9.0 - v[2]) * a3 * 0.6
    # cooling and thinning
    s = V3(s[0] * wp.exp(-P.cool * dt), s[1] * wp.exp(-P.loss[1] * dt), s[2] * wp.exp(-P.loss[2] * dt))
    # borders: blend to the ambient wind
    bx = wp.min(float(wp.min(i, n[0] - 1 - i)), float(wp.min(j, n[1] - 1 - j))) * P.h
    b = 1.0 - wp.smoothstep(0.0, P.edge, wp.min(bx, float(n[2] - 1 - k) * P.h * 0.8))
    amb = V3(P.wind * (0.75 + 0.45 * wp.min(wp.max(x[2], 0.0) / 1000.0, 1.0)), 0.0, 0.0)
    if b > 0.0:
        v = v + (amb - v) * (1.0 - wp.exp(-6.0 * b * dt)); s = s * wp.exp(-4.0 * b * b * dt)
    if b > 0.97:
        s = V3(0.0, 0.0, 0.0)
    # rock and sea
    fl = wp.max(g, 0.0)
    if x[2] < fl:
        v = V3(0.0, 0.0, 0.0)
        if x[2] < fl - 2.0 * P.h:
            s = V3(0.0, 0.0, 0.0)
    V[i, j, k] = v; S[i, j, k] = s

@wp.kernel
def comp_get(V: wp.array(dtype=V3, ndim=3), c: int, out: wp.array3d(dtype=F)):
    i, j, k = wp.tid(); out[i, j, k] = V[i, j, k][c]
@wp.kernel
def comp_set(V: wp.array(dtype=V3, ndim=3), c: int, a: wp.array3d(dtype=F)):
    i, j, k = wp.tid(); v = V[i, j, k]; v[c] = a[i, j, k]; V[i, j, k] = v

# ---------------------------------------------------------------- clots: ballistic, each trailing puffs
@wp.kernel
def clot_push(P: Par, pos: wp.array(dtype=V3), vel: wp.array(dtype=V3), size: wp.array(dtype=F), kind: wp.array(dtype=F), V: wp.array(dtype=V3, ndim=3), S: wp.array(dtype=V3, ndim=3)):
    q = wp.tid(); c = (pos[q] - P.o) / P.h; r = 3.5 / P.h + 1.0; R = int(r) + 1; n = V.shape
    ci = int(c[0]); cj = int(c[1]); ck = int(c[2])
    for a in range(-R, R + 2):
        for b in range(-R, R + 2):
            for d in range(-R, R + 2):
                i = ci + a; j = cj + b; k = ck + d
                if i > 1 and j > 1 and k > 1 and i < n[0] - 2 and j < n[1] - 2 and k < n[2] - 2:
                    e = wp.length(V3(float(i), float(j), float(k)) - c) / r
                    if e < 1.0:
                        w = (1.0 - e) * (1.0 - e)
                        m = 1.0 - wp.exp(-P.dt * 5.0 * w * size[q])
                        V[i, j, k] = V[i, j, k] + (vel[q] * 0.75 - V[i, j, k]) * m
                        s = S[i, j, k]
                        S[i, j, k] = s + V3((90.0 - s[0]) * m * 0.5, wp.max(0.55 * kind[q] - s[1], 0.0) * m, wp.max(0.5 - s[2], 0.0) * m * (1.0 - 0.75 * kind[q]))

@wp.kernel
def puff_move(P: Par, pos: wp.array(dtype=V3), vel: wp.array(dtype=V3), age: wp.array(dtype=F), V: wp.array(dtype=V3, ndim=3)):
    q = wp.tid()
    if age[q] < 0.0 or age[q] > 60.0: return
    u = smp(V, (pos[q] - P.o) / P.h)
    a = age[q]
    tau = 0.35 + 0.25 * a
    v = vel[q] + (u - V3(0.0, 0.0, 3.0) - vel[q]) * (1.0 - wp.exp(-P.dt / tau))
    vel[q] = v; pos[q] = pos[q] + v * P.dt; age[q] = a + P.dt

@wp.kernel
def puff_splat(o: V3, h: float, pos: wp.array(dtype=V3), age: wp.array(dtype=F), m0: wp.array(dtype=F), kind: wp.array(dtype=F), H: wp.array2d(dtype=F), D: wp.array(dtype=V3, ndim=3)):
    q = wp.tid(); a = age[q]
    if a < 0.0 or a > 14.0 or m0[q] <= 0.0: return
    r0 = 1.6 + 1.5 * m0[q]
    r = r0 + 3.1 * wp.pow(a, 0.75) * (0.55 + 0.45 * m0[q])
    dens = 4.5 * m0[q] * wp.pow(r0 / r, 1.6) * (1.0 - wp.smoothstep(wp.where(kind[q] < 0.7, 1.6, 5.0), wp.where(kind[q] < 0.7, 5.0, 12.0), a)) * wp.smoothstep(0.0, 0.05, a + 0.02)
    rr = wp.max(r, 1.25 * h)
    dens = dens * wp.pow(r / rr, 3.0)
    c = (pos[q] - o) / h; R = int(rr / h) + 1; n = D.shape
    ci = int(c[0]); cj = int(c[1]); ck = int(c[2])
    for x in range(-R, R + 2):
        for y in range(-R, R + 2):
            for z in range(-R, R + 2):
                i = ci + x; j = cj + y; k = ck + z
                if i > 1 and j > 1 and k > 1 and i < n[0] - 2 and j < n[1] - 2 and k < n[2] - 2:
                    e = wp.length_sq(V3(float(i), float(j), float(k)) - c) * h * h / (rr * rr)
                    if e < 1.0:
                        w = (1.0 - e) * (1.0 - e) * dens
                        wp.atomic_add(D, i, j, k, V3(0.0, w * kind[q], w * (1.0 - kind[q])))

@wp.kernel
def finish(S: wp.array(dtype=V3, ndim=3), D: wp.array(dtype=V3, ndim=3), H: wp.array2d(dtype=F), P: Par, ash: wp.array3d(dtype=F), steam: wp.array3d(dtype=F)):
    i, j, k = wp.tid(); s = S[i, j, k]; d = D[i, j, k]
    z = P.o[2] + P.h * float(k)
    a = wp.max(s[1] - 0.012, 0.0) + d[1]; b = wp.max(s[2] - 0.012, 0.0) + d[2]
    if z < wp.max(H[i, j], 0.0) - 1.6 * P.h: a = 0.0; b = 0.0
    # beyond this it is a wall anyway, and a high peak would make every light path in the block slow
    ash[i, j, k] = 3.0 * (1.0 - wp.exp(-a / 3.0)); steam[i, j, k] = 3.0 * (1.0 - wp.exp(-b / 3.0))

@wp.kernel
def tear(P: Par, steam: wp.array3d(dtype=F)):
    """steam is torn and thin at its edges: noise that rises with it eats holes where it is thin"""
    i, j, k = wp.tid(); b = steam[i, j, k]
    if b > 0.0:
        x = P.o + P.h * V3(float(i), float(j), float(k)); z = x[2] - 15.0 * P.t; u = x[0] - 0.5 * P.wind * P.t; st = wp.uint32(991)
        n = wp.noise(st, wp.vec4(u / 62.0, x[1] / 62.0, z / 62.0, P.t * 0.05)) + 0.6 * wp.noise(st, wp.vec4(u / 27.0, x[1] / 27.0, z / 27.0, P.t * 0.09)) + 0.35 * wp.noise(st, wp.vec4(u / 14.0, x[1] / 14.0, z / 14.0, P.t * 0.13))
        steam[i, j, k] = wp.max(b * (1.0 + 0.7 * n) - 0.30 * wp.smoothstep(-0.25, 0.75, n + 0.30), 0.0)

# ---------------------------------------------------------------- light, worked out here once and stored with the smoke (half resolution)
@wp.func
def s1(A: wp.array3d(dtype=F), p: V3):
    n = A.shape
    if p[0] < 0.0 or p[1] < 0.0 or p[2] < 0.0 or p[0] > float(n[0]) - 1.01 or p[1] > float(n[1]) - 1.01 or p[2] > float(n[2]) - 1.01: return 0.0
    i = int(p[0]); j = int(p[1]); k = int(p[2]); u = p[0] - float(i); v = p[1] - float(j); w = p[2] - float(k)
    a = (A[i, j, k] * (1.0 - w) + A[i, j, k + 1] * w) * (1.0 - v) + (A[i, j + 1, k] * (1.0 - w) + A[i, j + 1, k + 1] * w) * v
    b = (A[i + 1, j, k] * (1.0 - w) + A[i + 1, j, k + 1] * w) * (1.0 - v) + (A[i + 1, j + 1, k] * (1.0 - w) + A[i + 1, j + 1, k + 1] * w) * v
    return a * (1.0 - u) + b * u
@wp.kernel
def ext2(ash: wp.array3d(dtype=F), steam: wp.array3d(dtype=F), KA: float, KS: float, out: wp.array3d(dtype=F)):
    i, j, k = wp.tid(); e = float(0.0)
    for q in range(8):
        a = 2 * i + (q & 1); b = 2 * j + ((q >> 1) & 1); c = 2 * k + (q >> 2); e += KA * ash[a, b, c] + KS * steam[a, b, c]
    out[i, j, k] = e * 0.125
@wp.kernel
def half3(A: wp.array3d(dtype=F), out: wp.array3d(dtype=F)):
    i, j, k = wp.tid(); e = float(0.0)
    for q in range(8): e += A[2 * i + (q & 1), 2 * j + ((q >> 1) & 1), 2 * k + (q >> 2)]
    out[i, j, k] = e * 0.125
@wp.func
def depth(E2: wp.array3d(dtype=F), E4: wp.array3d(dtype=F), x: V3, d: V3, l: float, h2: float):
    """optical depth from the half-grid place x along d over l metres: fine steps first, then coarse ones"""
    tau = float(0.0); s = float(0.8); m = l / h2; n = E2.shape
    for a in range(12):
        if s > m: return tau * h2
        tau += s1(E2, x + d * s); s += 1.0
    y = (x - V3(0.5, 0.5, 0.5)) * 0.5; s = s * 0.5 + 0.25; m = m * 0.5; far = float(0.0)
    for a in range(56):
        if s > m or far * h2 > 5.0: break
        p = y + d * s
        if p[0] < 0.0 or p[1] < 0.0 or p[2] < 0.0 or p[0] > float(n[0] // 2) or p[1] > float(n[1] // 2) or p[2] > float(n[2] // 2): break
        far += s1(E4, p); s += 1.0
    return (tau + 2.0 * far) * h2
@wp.func
def hg(c: float, g: float): return (1.0 - g * g) / wp.pow(1.0 + g * g - 2.0 * g * c, 1.5)
@wp.kernel
def bake(E2: wp.array3d(dtype=F), E4: wp.array3d(dtype=F), H: wp.array2d(dtype=F), Lv: wp.array2d(dtype=F), P: Par, lp: wp.array(dtype=V3), ls: wp.array(dtype=F), nl: int, sun: V3, eye: V3, dirs: wp.array(dtype=V3), lava: float, out: wp.array(dtype=V3, ndim=3)):
    i, j, k = wp.tid(); n = E2.shape; m = float(0.0)
    for a in range(-1, 2):
        for b in range(-1, 2):
            for c in range(-1, 2): m = wp.max(m, E2[wp.clamp(i + a, 0, n[0] - 1), wp.clamp(j + b, 0, n[1] - 1), wp.clamp(k + c, 0, n[2] - 1)])
    if m < 1.0e-5:
        out[i, j, k] = V3(0.0, 0.0, 0.0); return
    h2 = 2.0 * P.h; x = V3(float(i), float(j), float(k)); X = P.o + P.h * (2.0 * x + V3(0.5, 0.5, 0.5)); ed = wp.normalize(eye - X)
    fi = float(0.0)
    for q in range(nl):
        d = lp[q] - X; r = wp.length(d) + 0.01; d = d / r; t = depth(E2, E4, x, d, r, h2)
        fi += ls[q] * hg(-wp.dot(d, ed), 0.30) * (0.72 * wp.exp(-0.85 * t) + 0.28 * wp.exp(-0.24 * t)) / (r * r + 1000.0)
    t = depth(E2, E4, x, sun, 1500.0, h2); su = hg(-wp.dot(sun, ed), 0.35) * (0.70 * wp.exp(-0.80 * t) + 0.30 * wp.exp(-0.20 * t))
    ao = float(0.0)
    for q in range(8): ao += wp.exp(-0.55 * depth(E2, E4, x, dirs[q], 420.0, h2))
    g = wp.max(H[2 * i, 2 * j], 0.0); lv = Lv[2 * i, 2 * j] * lava * wp.exp(-wp.max(X[2] - g, 0.0) / 38.0)
    out[i, j, k] = V3(fi * 1.0e4 + lv, su, ao * 0.125)
