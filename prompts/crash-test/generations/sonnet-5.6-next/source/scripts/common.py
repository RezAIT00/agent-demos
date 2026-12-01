"""Shared constants, timeline, priority and GPU setup for the crash-sim video."""
import os, sys, math
if sys.platform == "win32":
    import ctypes
    _k = ctypes.windll.kernel32
    _k.GetCurrentProcess.restype = ctypes.c_void_p
    _k.SetPriorityClass.argtypes = [ctypes.c_void_p, ctypes.c_uint32]
    _k.SetPriorityClass(_k.GetCurrentProcess(), 0x4000)  # BELOW_NORMAL_PRIORITY_CLASS
else:
    os.nice(10)

import numpy as np

ROOT = os.environ.get("CRASH_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # the project folder (parent of scripts/)
SCRIPTS = os.path.join(ROOT, "scripts")
BUILD = os.path.join(ROOT, "build")
RENDERS = os.path.join(ROOT, "renders")
OUT = os.path.join(ROOT, "out")
AUDIO = os.path.join(ROOT, "audio")

RES_X, RES_Y = 1080, 1350
VIDEO_LEN = 34.0

# ----------------------------------------------------------------- track layout
LANE_S = 2.15     # sedan lane centre (y)
LANE_T = -2.15    # truck lane centre (y)

SEDAN_NOSE = 2.40      # local x of the sedan's front-most point
BAR_HALF_S, BAR_HALF_T = 1.36, 1.62      # half widths of the two barrier blocks
FRAC_HALF = 1.30                         # half width of the breakable slab in the truck's block
TRUCK_NOSE = 3.12      # local x of the truck's front-most point (bumper)

W_SEDAN_LAUNCH, W_SEDAN_HIT = 3.0, 10.0
W_TRUCK_HIT = 21.6
V_SEDAN_HIT, V_TRUCK_HIT = 10.0, 23.0
V_JUMP = 17.0                 # video time of the cut to run 2
V_SKIP = 19.0                 # a second cut inside run 2 skips part of the run-up
RUN_RATE = 1.25               # run 2 plays slightly compressed after that cut

SEDAN_VMAX = 110 / 3.6
TRUCK_VMAX = 100 / 3.6


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _speed_profile(vmax, T, shifts, shape):
    """v(tau) for tau in [0,T]; `shifts` = list of (speed_fraction, flat_seconds)."""
    n = 4000
    tau = np.linspace(0, T, n)
    s = tau / T
    acc = np.interp(s, shape[0], shape[1])
    # gear-shift dips in acceleration
    v = np.cumsum(acc) * (tau[1] - tau[0])
    v *= vmax / v[-1]
    for frac, dur in shifts:
        i = int(np.searchsorted(v, frac * vmax))
        i = min(max(i, 1), n - 1)
        t0 = tau[i]
        dip = 1 - 0.92 * np.exp(-(((tau - t0 - dur / 2) / (dur / 2.2)) ** 4))
        acc = acc * dip
        v = np.cumsum(acc) * (tau[1] - tau[0])
        v *= vmax / v[-1]
    v[0] = 0
    d = np.concatenate([[0], np.cumsum((v[1:] + v[:-1]) * 0.5 * (tau[1] - tau[0]))])
    return tau, v, d


# sedan: wheelspin at the line, then a hard pull
_SED = _speed_profile(SEDAN_VMAX, 7.0, [(0.40, 0.22), (0.70, 0.22)],
                      ([0, 0.05, 0.16, 0.32, 0.55, 0.8, 1.0], [0.35, 0.75, 1.25, 1.28, 1.10, 0.96, 0.90]))
SEDAN_DIST = float(_SED[2][-1])


# truck: heavy, slower to get going, more gear changes
def _truck_profile(T):
    return _speed_profile(TRUCK_VMAX, T, [(0.20, 0.28), (0.45, 0.30), (0.72, 0.32)],
                          ([0, 0.07, 0.2, 0.45, 0.7, 1.0], [0.55, 1.0, 1.2, 1.12, 1.0, 0.92]))


# both barriers stand level with each other, so the truck's run-up is timed to cover the same distance
_lo, _hi = 6.5, 9.0
for _ in range(40):
    _mid = 0.5 * (_lo + _hi)
    _lo, _hi = (_mid, _hi) if _truck_profile(_mid)[2][-1] < SEDAN_DIST else (_lo, _mid)
TRUCK_RUN_T = 0.5 * (_lo + _hi)          # seconds from launch to the barrier
W_TRUCK_LAUNCH = W_TRUCK_HIT - TRUCK_RUN_T
_TRK = _truck_profile(TRUCK_RUN_T)

TRUCK_DIST = float(_TRK[2][-1])
assert abs(TRUCK_DIST - SEDAN_DIST) < 0.01
# barrier faces: where each vehicle's nose arrives
BARRIER_S = SEDAN_DIST        # x of the face in the sedan lane (nose starts at x = 0)
BARRIER_T = TRUCK_DIST        # x of the face in the truck lane


def sedan_speed(w):
    tau = np.clip(w - W_SEDAN_LAUNCH, 0, 7.0)
    return np.interp(tau, _SED[0], _SED[1])


def sedan_travel(w):
    tau = np.clip(w - W_SEDAN_LAUNCH, 0, 7.0)
    return np.interp(tau, _SED[0], _SED[2])


def truck_speed(w):
    tau = np.clip(w - W_TRUCK_LAUNCH, 0, TRUCK_RUN_T)
    return np.interp(tau, _TRK[0], _TRK[1])


def truck_travel(w):
    tau = np.clip(w - W_TRUCK_LAUNCH, 0, TRUCK_RUN_T)
    return np.interp(tau, _TRK[0], _TRK[2])


# ----------------------------------------------------------------- time warp
# (video time, world seconds per video second)
_RATE_A = [(0, 1.0), (9.99, 1.0), (10.03, 0.125), (10.45, 0.12), (10.95, 0.095),
           (15.75, 0.095), (16.05, 0.45), (16.35, 1.0), (17.0, 1.0)]
_RATE_B = [(V_SKIP, RUN_RATE), (22.99, RUN_RATE), (23.03, 0.125), (23.45, 0.12), (23.95, 0.095),
           (25.15, 0.095), (25.40, 0.045), (26.30, 0.045), (26.55, 0.095),
           (28.75, 0.095), (29.05, 0.45), (29.4, 1.0), (34.5, 1.0)]


def _integrate(keys, v0, w0):
    v = np.linspace(keys[0][0], keys[-1][0], 20000)
    r = np.interp(v, [k[0] for k in keys], [k[1] for k in keys])
    w = np.concatenate([[0], np.cumsum((r[1:] + r[:-1]) * 0.5 * (v[1] - v[0]))])
    w = w - np.interp(v0, v, w) + w0
    return v, w, r


_WA = _integrate(_RATE_A, V_SEDAN_HIT, W_SEDAN_HIT)
_WB = _integrate(_RATE_B, V_TRUCK_HIT, W_TRUCK_HIT)
W_RUN2_START = W_TRUCK_LAUNCH - 0.10          # world time on the first frame of run 2 (truck still at rest)


def world_time(v):
    """World (physics) time shown at video time v."""
    v = np.asarray(v, dtype=float)
    a = np.interp(v, _WA[0], _WA[1])
    b = np.interp(v, _WB[0], _WB[1])
    c = W_RUN2_START + (v - V_JUMP)               # the launch itself, in real time
    return np.where(v < V_JUMP - 1e-6, a, np.where(v < V_SKIP - 1e-6, c, b))


def time_rate(v):
    v = np.asarray(v, dtype=float)
    a = np.interp(v, _WA[0], _WA[2])
    b = np.interp(v, _WB[0], _WB[2])
    return np.where(v < V_JUMP - 1e-6, a, np.where(v < V_SKIP - 1e-6, 1.0, b))


# ----------------------------------------------------------------- GPU
def setup_gpu(scene, quality="final"):
    import bpy
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    if hasattr(prefs, "refresh_devices"):
        prefs.refresh_devices()
    else:
        prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    used = [d.name for d in prefs.devices if d.use]
    scene.render.engine = "CYCLES"
    c = scene.cycles
    c.device = "GPU"
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    if hasattr(c, "denoising_use_gpu"):
        c.denoising_use_gpu = True
    print("RENDER DEVICE:", c.device, used)
    if not used:
        raise SystemExit("No OptiX GPU enabled - refusing to render on CPU")
    return used
