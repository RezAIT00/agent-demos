"""Vehicle kinematics (as functions of world time) and the crumple field. Pure numpy + mathutils."""
import math
import numpy as np
from mathutils import Vector, Matrix, noise

from common import *

PI = math.pi

VEH = dict(
    sedan=dict(start_y=0.99, start_x=0.52, lane=LANE_S, nose=SEDAN_NOSE, hit=W_SEDAN_HIT, launch=W_SEDAN_LAUNCH, barrier=BARRIER_S, vmax=SEDAN_VMAX,
               travel=sedan_travel, speed=sedan_speed, cmax=0.50, L=1.36, k=1.75, crease=1.56, hood_h=0.27, hood_x=(0.99, 2.30),
               pitch_a=math.radians(6.2), pitch_t=0.62, yaw=math.radians(3.2), reb_v=3.5, reb_tau=0.64, pivot_z=0.40,
               squat=0.0042, wheel_r=0.345, axf=1.47, axr=-1.43, slip=9.0, idle_hz=11.6, idle_amp=0.0021, rev=0.0125,
               width=0.95, engine_back=0.04),
    truck=dict(start_y=-1.30, start_x=0.0, lane=LANE_T, nose=TRUCK_NOSE, hit=W_TRUCK_HIT, launch=W_TRUCK_LAUNCH, barrier=BARRIER_T, vmax=TRUCK_VMAX,
               travel=truck_travel, speed=truck_speed, cmax=0.46, L=1.55, k=1.75, crease=2.10, hood_h=0.30, hood_x=(1.51, 2.99),
               pitch_a=math.radians(10.0), pitch_t=0.86, yaw=math.radians(-2.4), reb_v=2.9, reb_tau=0.62, pivot_z=0.62,
               squat=0.0068, wheel_r=0.432, axf=2.05, axr=-2.20, slip=8.0, idle_hz=8.3, idle_amp=0.0030, rev=0.0090,
               width=1.02, engine_back=0.03),
)
REV_TIMES = dict(sedan=(1.05, 2.05, 2.62), truck=(1.55, 2.78, W_RUN2_START + 0.02))


def crush_amount(veh, w):
    p = VEH[veh]
    u = np.asarray(w, float) - p["hit"]
    tc = PI * p["cmax"] / (2 * p["vmax"]) * 1.12
    c = p["cmax"] * np.sin(PI / 2 * np.clip(u / tc, 0, 1))
    return np.where(u <= 0, 0.0, c)


def rebound(veh, w):
    p = VEH[veh]
    u = np.asarray(w, float) - p["hit"]
    tc = PI * p["cmax"] / (2 * p["vmax"]) * 1.12
    t = np.clip(u - tc, 0, None)
    ramp = t - 0.03 * (1 - np.exp(-t / 0.03))
    return p["reb_v"] * p["reb_tau"] * (1 - np.exp(-ramp / p["reb_tau"]))


def root_x(veh, w):
    p = VEH[veh]
    w = np.asarray(w, float)
    # parked a little ahead of its mark for the opening line-up; the offset is gone 48 m down the lane
    t_ = np.clip(p["travel"](w) / 48.0, 0.0, 1.0)
    pre = -p["nose"] + p["travel"](w) + p["start_x"] * (1.0 - t_ * t_ * (3 - 2 * t_))
    post = p["barrier"] - p["nose"] + crush_amount(veh, w) - rebound(veh, w)
    return np.where(w < p["hit"], pre, post)


def wall_local(veh, w):
    """x of the barrier face expressed in the vehicle's own frame."""
    return VEH[veh]["barrier"] - root_x(veh, w)


# ---------------------------------------------------------------- suspension
_SUSP = {}


def _suspension(veh):
    if veh in _SUSP:
        return _SUSP[veh]
    p = VEH[veh]
    dt = 1.0 / 600
    ws = np.arange(0.0, p["hit"] + 0.02, dt)
    sp = p["speed"](ws)
    acc = np.gradient(sp, dt)
    acc[ws >= p["hit"] - 0.01] = 0
    k = (2 * PI * 1.55) ** 2
    d = 2 * 0.36 * (2 * PI * 1.55)
    x, v = 0.0, 0.0
    out = np.zeros_like(ws)
    for i, a in enumerate(acc):
        target = -p["squat"] * a              # nose lifts under power (negative rotation about +Y)
        v += (k * (target - x) - d * v) * dt
        x += v * dt
        out[i] = x
    _SUSP[veh] = (ws, out)
    return _SUSP[veh]


def _nz(a, b=0.0):
    return noise.noise(Vector((a, b, 0.37)))


def body_motion(veh, w):
    """(pitch, roll, heave) of the sprung body before impact."""
    p = VEH[veh]
    ws, pit = _suspension(veh)
    pitch = float(np.interp(w, ws, pit))
    sp = float(p["speed"](w))
    idle = 1.0 - min(1.0, sp / 6.0)
    ph = 2 * PI * p["idle_hz"] * w
    roll = p["idle_amp"] * idle * (math.sin(ph) * 0.55 + _nz(w * 7.0, 1.0) * 0.9)
    heave = idle * 0.0022 * (math.sin(ph * 1.37 + 1.0) * 0.6 + _nz(w * 9.0, 2.0))
    pitch += idle * p["idle_amp"] * 0.35 * math.sin(ph * 0.83)
    for t0 in REV_TIMES[veh]:                 # throttle blips: torque reaction twists the body
        t = w - t0
        if 0 < t < 1.2:
            roll += p["rev"] * math.exp(-t * 4.2) * math.sin(2 * PI * 2.7 * t) * 1.5
            heave -= 0.006 * math.exp(-t * 6) * math.sin(2 * PI * 3.0 * t)
    k = min(1.0, sp / 20.0)
    heave += 0.0045 * k * _nz(w * 11.0, 3.0) + 0.0022 * k * _nz(w * 23.0, 4.0)
    roll += 0.0026 * k * _nz(w * 6.5, 5.0)
    pitch += 0.0016 * k * _nz(w * 8.0, 6.0)
    return pitch, roll, heave


def impact_pitch(veh, w):
    p = VEH[veh]
    u = w - p["hit"]
    if u <= 0:
        return 0.0
    T, A = p["pitch_t"], p["pitch_a"]
    if u < T:
        s = u / T
        return A * 4 * s * (1 - s) * (1 - math.exp(-u / 0.035))
    v = u - T
    T2 = T * 0.42
    if v < T2:
        s = v / T2
        return A * 0.16 * 4 * s * (1 - s)
    v -= T2
    T3 = T2 * 0.5
    if v < T3:
        s = v / T3
        return A * 0.03 * 4 * s * (1 - s)
    return 0.0


def impact_yaw(veh, w):
    p = VEH[veh]
    u = w - p["hit"]
    return 0.0 if u <= 0 else p["yaw"] * (1 - math.exp(-u / 0.42))


def lane_y(veh, w):
    p = VEH[veh]
    t = min(1.0, max(0.0, float(p["travel"](w)) / 48.0))
    return p["start_y"] + (p["lane"] - p["start_y"]) * t * t * (3 - 2 * t)


def root_matrix(veh, w):
    p = VEH[veh]
    M = Matrix.Translation((float(root_x(veh, w)), lane_y(veh, w), 0.0))
    u = w - p["hit"]
    if u > 0:
        c = float(crush_amount(veh, w))
        piv = Vector((p["nose"] - c - 0.05, 0.0, 0.0))
        M = M @ Matrix.Translation(piv) @ Matrix.Rotation(impact_yaw(veh, w), 4, "Z") @ Matrix.Translation(-piv)
    return M


def pitch_matrix(veh, w):
    """Impact pitch about a point just behind the crushed nose (vehicle frame). Lifts the tail."""
    p = VEH[veh]
    th = impact_pitch(veh, w)
    if th == 0.0:
        return Matrix.Identity(4)
    c = float(crush_amount(veh, w))
    piv = Vector((p["nose"] - c - 0.12, 0.0, p["pivot_z"]))
    return Matrix.Translation(piv) @ Matrix.Rotation(th, 4, "Y") @ Matrix.Translation(-piv)


def body_matrix(veh, w):
    p = VEH[veh]
    u = w - p["hit"]
    if u <= 0:
        pitch, roll, heave = body_motion(veh, w)
    else:
        pitch, roll, heave = body_motion(veh, p["hit"] - 1e-3)
        k = math.exp(-u / 0.03)
        pitch, roll, heave = pitch * k, roll * k, heave * k
    c0 = Vector((0.0, 0.0, 0.55))
    S = Matrix.Translation((0, 0, heave)) @ Matrix.Translation(c0) @ Matrix.Rotation(pitch, 4, "Y") @ Matrix.Rotation(roll, 4, "X") @ Matrix.Translation(-c0)
    return root_matrix(veh, w) @ pitch_matrix(veh, w) @ S


def hub_matrix(veh, w, local):
    """World matrix of a wheel hub (not spinning)."""
    p = VEH[veh]
    L = Matrix.Translation(local)
    u = w - p["hit"]
    if u <= 0:
        return root_matrix(veh, w) @ L
    c = float(crush_amount(veh, w))
    th = impact_pitch(veh, w)
    shift = 0.0
    droop = 0.0
    if local[0] > 0:                          # front wheels get shoved back with the structure
        shift = -c * 0.16
    else:
        droop = -min(0.085, max(0.0, th) * 0.9)
    return root_matrix(veh, w) @ pitch_matrix(veh, w) @ Matrix.Translation((local[0] + shift, local[1], local[2] + droop))


def wheel_angle(veh, w, rear):
    p = VEH[veh]
    w = float(w)
    wh = min(w, p["hit"])
    d = float(p["travel"](wh))
    ang = d / p["wheel_r"]
    if rear:
        tau = np.clip(wh - p["launch"], 0, TRUCK_RUN_T)
        # integral of a wheelspin pulse that peaks half a second after launch
        t = np.linspace(0, float(tau), 80)
        slip = p["slip"] * (t / 0.45) ** 1.2 * np.exp(1.2 * (1 - t / 0.45))
        ang += float(np.trapezoid(slip, t)) / p["wheel_r"]
    u = w - p["hit"]
    if u > 0:
        ang += p["vmax"] / p["wheel_r"] * 0.05 * (1 - math.exp(-u / 0.05)) * (1.0 if rear else 0.25)
    return ang


# ---------------------------------------------------------------- crumple field
def _vnoise(P, freq, seed):
    out = np.empty_like(P)
    off = Vector((seed * 5.17, seed * 1.31, seed * 9.7))
    for i, p in enumerate(P):
        out[i] = noise.noise_vector(Vector((p[0] * freq, p[1] * freq, p[2] * freq)) + off)
    return out


def _facets(P, freq, seed):
    """Creased-sheet displacement: ridges along Voronoi cell borders (continuous)."""
    out = np.empty(len(P))
    off = Vector((seed * 2.1, seed * 7.7, seed * 3.3))
    for i, p in enumerate(P):
        d, _ = noise.voronoi(Vector((p[0] * freq, p[1] * freq, p[2] * freq)) + off)
        out[i] = d[1] - d[0]
    return out


def crush_points(veh, P, c, kind="panel", seed=0):
    """Deform vehicle-frame points for crush depth c. P: (N,3)."""
    p = VEH[veh]
    P = np.asarray(P, float)
    Q = P.copy()
    if c <= 1e-5:
        return Q
    L, k, nose = p["L"], p["k"], p["nose"]
    X0 = nose - L
    wallx = nose - c
    front = P[:, 0] > X0
    if not front.any():
        return Q
    idx = np.nonzero(front)[0]
    A = P[idx]
    u = np.clip((A[:, 0] - X0) / L, 0, 1.15)
    skew = 1.0 + 0.10 * np.sin(A[:, 1] * 3.1 + 0.7) + 0.07 * np.sin(A[:, 2] * 5.3)
    comp = np.minimum(c * skew, L / k * 0.97) * np.clip(u, 0, 1) ** k
    newx = A[:, 0] - comp
    strain = np.clip(k * (c / L) * np.clip(u, 0, 1) ** (k - 1), 0, 1)
    frac = c / p["cmax"]
    if kind != "engine":
        soft = 0.42 if kind == "hood" else 1.0
        n1 = _vnoise(A, 2.7, 1)
        n2 = _vnoise(A, 7.5, 2)
        ridge = _facets(A, 3.6, 3) - 0.35
        amp = (strain ** 1.15)[:, None] * soft
        disp = amp * (n1 * 0.105 + n2 * 0.011)
        out_dir = np.stack([np.zeros(len(A)), np.sign(A[:, 1]) * np.clip(np.abs(A[:, 1]) / 0.8, 0, 1), np.clip((A[:, 2] - 0.55) / 0.4, -0.4, 1.0)], 1)
        disp += out_dir * (strain * ridge * 0.075 * soft)[:, None]
        # accordion folds across the compression axis
        phase = A[:, 1] * 4.0 + np.sin(A[:, 2] * 6.0)
        wave = np.sin((A[:, 0] - X0) * 2 * PI / 0.31 + phase * 0.55)
        disp[:, 2] += strain * 0.042 * wave * soft
        disp[:, 1] += strain * 0.046 * wave * np.sign(A[:, 1]) * np.clip((np.abs(A[:, 1]) - 0.40) / 0.15, 0, 1) * soft
        # corners flare outward
        disp[:, 1] += np.sign(A[:, 1]) * frac * 0.085 * np.clip((u - 0.55) / 0.45, 0, 1) * np.clip((np.abs(A[:, 1]) - 0.5) / 0.4, 0, 1)
        disp[:, 0] *= 0.55
        Q[idx] = A + disp
        newx = newx + disp[:, 0]
        if kind == "hood":
            half = (p["hood_x"][1] - p["hood_x"][0]) * 0.40
            tri = np.clip(1 - np.abs(A[:, 0] - p["crease"]) / half, 0, 1) ** 1.15
            across = 1.0 - 0.30 * np.clip(np.abs(A[:, 1]) / 0.8, 0, 1) + 0.12 * np.sin(A[:, 1] * 7.0)
            Q[idx, 2] += frac * p["hood_h"] * tri * across
            newx = newx - frac * 0.04 * tri
    else:
        nz = _vnoise(A, 3.0, 5)
        Q[idx, 2] += strain * 0.02 * nz[:, 2]
    # nothing goes through the wall
    margin = 0.012 + 0.025 * np.abs(_vnoise(A, 9.0, 6)[:, 0])
    lim = wallx - margin
    over = newx > lim
    newx = np.where(over, lim + (newx - lim) * 0.03, newx)
    Q[idx, 0] = newx
    Q[idx, 2] = np.maximum(Q[idx, 2], np.minimum(A[:, 2], 0.13))
    return Q


def engine_shift(veh, centroid, w):
    """Rigid translation of a still-attached part."""
    c = float(crush_amount(veh, w))
    if c <= 0:
        return np.zeros(3)
    p = VEH[veh]
    a = np.asarray(centroid, float)[None, :]
    b = crush_points(veh, a, c, "engine")[0]
    d = b - a[0]
    d[0] = max(d[0], -0.16)
    return d
