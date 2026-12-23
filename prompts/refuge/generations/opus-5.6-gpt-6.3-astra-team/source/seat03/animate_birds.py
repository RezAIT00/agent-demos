"""SEAT 03 - bird performance f489-720. animate(rigA, rigB, tuft, nest_ctrl) runs on any file with the contract section 7 rig.

Authored as sparse keys per channel (KEYS_A / KEYS_B), layered with springs, breathing, saccade jitter and head
stabilisation, solved to bones by own FK (independent of bone rolls) and baked on a 0.25/0.5/1 frame grid.
Bird space: +X beak, +Y bird's left, +Z up. pitch + = nose up, yaw + = to its left, roll + = top of head to its right.
"""
import bpy, math, sys, json, os
import numpy as np
from mathutils import Vector, Matrix, Quaternion
sys.path.insert(0, r"{{FOLDER}}/common")
import refuge_common as rc

DT = 0.25
F0, F1 = 484.0, 722.0
T = np.arange(F0, F1 + DT / 2, DT)
N = len(T)
D2R = math.pi / 180

# ------------------------------------------------------------------ placement (world, nest dip = 0)
# A is moved 2 cm round the rim from the contract point so its tail passes in FRONT of the main hose, not through it.
FEET = {"A": Vector((-0.056, -0.067, 0.702)), "B": Vector((0.082, 0.015, 0.702))}
YAW = {"A": 8.0, "B": 128.0}
MEET = Vector((0.024, -0.031, 0.761))         # where the tuft changes beaks
TUCK = Vector((0.008, -0.084, 0.703))         # rim spot (near side) where the tuft ends up
# Heads in one plane of focus (seat 1): B sits further round the rim toward the lens and turns its back more to us.
# A stays: turned with B, its tail would go 33 mm into the main hose. All keys of B are authored for the first place, turned() moves them.
B_ROUND, B_YAW = -25.0, -18.0                 # degrees round the nest centre (x = y = 0), degrees of heading
FEET0 = {k: v.copy() for k, v in FEET.items()}; YAW0 = dict(YAW)
FEET["B"] = Matrix.Rotation(math.radians(B_ROUND), 4, "Z") @ FEET0["B"]; YAW["B"] += B_YAW
MEET += Vector((0.002, -0.013, 0))


def aim(C, keys):
    """adds to the authored head yaw and keeps its key list (caption 3 reads it)"""
    k = KEYS[id(C["h_yaw"])]; C["h_yaw"] = C["h_yaw"] + ch(keys); KEYS[id(C["h_yaw"])] = k; HOLD.append(C["h_yaw"])


def turned(who, C, w):
    """w 0..1: how much of the new place is in (the flight past the lens stays on its old line)"""
    C["pos"] = np.asarray(C["pos"], float) + w[:, None] * np.array((FEET[who] - FEET0[who])[:])
    C["root_yaw"] = C["root_yaw"] + (YAW[who] - YAW0[who]) * (w - 1)


# ------------------------------------------------------------------ curves
KEYS, HOLD = {}, []                              # authored key frames per channel (real keys for caption 3)


def ch(keys, default="s"):
    """sparse keys -> samples. key = (frame, value[, ease]); ease = how we ARRIVE: s smooth, o fast start, i slow start, l linear, h hold then jump"""
    keys = [(k[0], k[1], k[2] if len(k) > 2 else default) for k in keys]
    y = np.empty(N)
    fr = np.array([k[0] for k in keys], float)
    for i, t in enumerate(T):
        j = int(np.searchsorted(fr, t, side="right"))
        if j == 0: y[i] = keys[0][1]; continue
        if j >= len(keys): y[i] = keys[-1][1]; continue
        a, b = keys[j - 1], keys[j]
        u = (t - a[0]) / (b[0] - a[0]); e = b[2]
        if e == "s": u = u * u * (3 - 2 * u)
        elif e == "o": u = 1 - (1 - u) ** 2.6
        elif e == "i": u = u ** 2.2
        elif e == "h": u = 0.0
        y[i] = a[1] + (b[1] - a[1]) * u
    KEYS[id(y)] = [k[0] for k in keys]; HOLD.append(y)
    return y


def path(keys):
    """smooth cubic through points (catmull-rom, non-uniform). keys = (frame, (x,y,z))"""
    fr = np.array([k[0] for k in keys], float); P = np.array([k[1] for k in keys], float)
    m = np.zeros_like(P)
    for i in range(len(P)):
        a, b = max(i - 1, 0), min(i + 1, len(P) - 1)
        m[i] = (P[b] - P[a]) / (fr[b] - fr[a])
    m[-1] *= 0.0
    out = np.empty((N, 3))
    for i, t in enumerate(T):
        if t <= fr[0]: out[i] = P[0] + m[0] * (t - fr[0]); continue
        if t >= fr[-1]: out[i] = P[-1]; continue
        j = int(np.searchsorted(fr, t, side="right")) - 1
        h = fr[j + 1] - fr[j]; u = (t - fr[j]) / h
        out[i] = ((2 * u ** 3 - 3 * u ** 2 + 1) * P[j] + (u ** 3 - 2 * u ** 2 + u) * h * m[j] + (-2 * u ** 3 + 3 * u ** 2) * P[j + 1] + (u ** 3 - u ** 2) * h * m[j + 1])
    return out


def spring(x, hz, zeta):
    """second-order follower (lag and overshoot)"""
    w = 2 * math.pi * hz / rc.FPS; sub = 4; h = DT / sub
    y = np.empty(N); p, v = x[0], 0.0
    for i in range(N):
        for _ in range(sub):
            v += (w * w * (x[i] - p) - 2 * zeta * w * v) * h; p += v * h
        y[i] = p
    return y


def lowpass(x, tau):
    y = np.empty(N); p = x[0]; k = 1 - math.exp(-DT / tau)
    for i in range(N): p += (x[i] - p) * k; y[i] = p
    return y


def delay(x, d):
    return np.interp(T - d, T, x)


def noise(seed, period, amp):
    r = np.random.RandomState(seed); n = int((F1 - F0) / period) + 4
    return ch([(F0 + (i + 0.35 * r.rand()) * period, amp * (2 * r.rand() - 1)) for i in range(n)])


def saccades(seed, amp, lo=7, hi=17):
    """tiny snappy re-aims of the head between the big turns"""
    r = np.random.RandomState(seed); t = F0; k = [(t, 0.0)]; v = 0.0
    while t < F1:
        t += r.uniform(lo, hi); k.append((t, v, "l")); v = amp * r.uniform(-1, 1); k.append((t + 1.3, v, "o"))
    return ch(k)


def blinks(frames, dur=1.0):
    k = [(F0, 0.0)]
    for f in frames:
        k += [(f, 0.0, "l"), (f + 1.1, 1.0, "l"), (f + 1.1 + dur, 1.0, "l"), (f + 3.0 + dur, 0.0, "s")]
    return ch(k)


def bump(t0, t1, r=0.5):
    """1 inside t0..t1 with soft ends r frames"""
    return ch([(F0, 0), (t0 - r, 0), (t0 + r, 1), (t1 - r, 1), (t1 + r, 0)])


def ctrl(name):
    k = rc.CONTROLS[name]; return ch([(a, b) for a, b in k])


# ------------------------------------------------------------------ wing beats
def beats(tops, mid, amp, flex=0.45, sweep=26.0):
    """tops = frames at which the wing is at the top of its stroke. Returns flap, fold, sweep, lift(0..1 during downstroke), env.
    Downstroke: wing long (fold 0), swings forward and down. Upstroke: wrist flexes (partly folded), drawn back, quicker."""
    tops = list(tops); ph = np.interp(T, tops, np.arange(len(tops)), left=0, right=len(tops) - 1)
    u = ph % 1.0; down = 0.55
    c = np.where(u < down, np.cos(np.pi * u / down), -np.cos(np.pi * (u - down) / (1 - down)))
    upst = np.where(u >= down, np.sin(np.pi * (u - down) / (1 - down)), 0.0)
    dnst = np.where(u < down, np.sin(np.pi * u / down), 0.0)
    m, a = ch(mid), ch(amp)
    return m + a * c, flex * upst, sweep * (0.9 * (1 - c) / 2 - 0.55 * upst - 0.15), dnst, 16 * dnst - 24 * upst


# ------------------------------------------------------------------ performance: bird A
def perf_A():
    C = {}
    yaw0 = YAW["A"]
    C["pos"] = path([(487, (-0.500, -0.445, 1.030)), (489, (-0.385, -0.400, 0.972)), (490.5, (-0.318, -0.368, 0.932)), (492, (-0.265, -0.332, 0.892)), (494, (-0.210, -0.282, 0.840)), (496.5, (-0.158, -0.222, 0.785)),
                     (499, (-0.120, -0.166, 0.745)), (502, (-0.083, -0.114, 0.721)), (505, (-0.059, -0.073, 0.7145)), (507.5, tuple(FEET["A"]))])
    C["root_yaw"] = ch([(486, 10), (495, 24), (501, 28), (505.5, 9), (509, 4), (514, 4), (516, 0), (521, 0)])      # relative to perch heading
    # body: rest pose is the relaxed perch, everything is relative
    C["pitch"] = ch([(486, -22), (491, -20), (495.5, -8), (499, 24), (502.2, 46), (504, 40), (506.5, 4), (508.6, -15, "s"), (511.5, 5), (514.5, -1), (518, 2), (531, 2), (534.4, -8), (543, -9), (546.6, 7), (551, 4), (553.5, 1), (558.6, 1), (561.5, 7, "o"), (566, 8), (568.8, -15, "o"), (573.5, -12), (579, 4), (584, 6), (592, 1), (600, -1), (614.4, 0), (619.2, -13), (620.8, -11), (622.4, -14), (625.2, -9), (626.8, 3, "o"), (629.6, -3), (632.4, -1), (637.5, -30), (639.2, -29), (640.2, -33, "i"), (641.4, -28), (643, -34, "i"), (645.8, -25), (648.6, -24), (650, -19.5), (653.4, -38), (656.8, -43), (660, -24), (661.6, -25), (663.8, -37), (664.4, -33), (665.1, -37.5), (665.9, -34), (666.6, -37), (667.4, -34.5), (668.1, -36), (670.6, -26), (673.4, -28), (678.4, 12), (681.5, 6), (683.4, 3), (685.6, 14, "o"), (687.4, 11), (689, 15, "o"), (693, 5), (695.6, 5), (697.4, 1, "o"), (702, 6), (709, 11), (720, 10)])
    C["roll"] = ch([(486, -8), (494, 6), (499, 10), (504, -4), (508, 4), (512, -2), (517, 0), (533, 0), (535, 3), (543, 3), (547, -2), (566.2, -2), (569.4, 11, "o"), (574, 9), (581, -2), (590, 0), (604, 0), (607, -3), (618, 2), (632, 0), (640, 5), (652, -4), (664, 5), (674, 0), (697, 0), (698.5, 3), (706, 0)])
    C["yaw"] = ch([(486, 0), (517.4, 0), (521, -3), (526, -3), (530, 4), (534, 6), (543.4, 5), (547.5, -4), (560, -3), (563.5, 6), (567, 6), (570.4, 17, "o"), (575, 14), (583, 5), (603, 6), (613, 8), (618, 13), (628, 10), (636, -9), (648, -13), (662, -7), (672, -8), (679, 0), (696, 0), (700, 5), (710, 1)])
    # body offset in perch frame, mm (x fwd, y left, z up)
    C["bx"] = ch([(486, 0), (505, -3), (508.2, 4), (512, -1), (516, 0), (532, 0), (535, 3), (543, 3), (547, -1), (566.2, -1), (569.2, -8, "o"), (575, -7), (583, -1), (614.2, 0), (619.2, 8), (620.8, 4), (622.4, 8), (625.2, 2), (626.8, -7, "o"), (630, -1), (632.4, 0), (638, 8), (643, 9), (649.8, 4), (653.4, 11), (656.8, 13.5), (660, 5), (661.6, 5), (664, 10), (668, 10), (672, 3), (678.5, -8), (685.5, -10), (692, -13), (695.7, -13.5), (697.6, -16, "o"), (704, -15), (712, -15), (720, -15)])
    C["by"] = ch([(486, 0), (516.6, 0), (519, 2.5), (533, 2.5), (536.4, -2.5), (549, -2), (552.6, 2), (566.4, 2), (569.4, -4), (577, -3), (586, -2), (603, -2), (606.4, 2), (618, 3), (636, -3), (655, -1), (660, -4), (675, 0), (709, 0), (713, 1.8)])
    C["bz"] = ch([(486, 0), (504.8, 2), (508, -11, "o"), (511.6, 2), (514.6, -1.5), (518, 0), (531, 0), (534.4, -4), (543, -4), (546.8, 2), (558.6, 1.5), (561.2, 3, "o"), (566, 3), (569, -14, "o"), (573.6, -13), (580.5, 1), (584.5, 3), (591, 0), (614.2, 0), (619, -7), (625.2, -4), (626.9, 2, "o"), (630, -1), (638, -7), (643, -9), (646.6, -5), (650, -2), (653.4, -10), (656.8, -13), (660, -5), (661.6, -5), (663.8, -10), (668, -10), (671, -6), (674, -7), (678.8, 5), (682, 2), (683.6, 0.5), (685.4, 6, "o"), (687.3, 4), (689, 6.5, "o"), (692.6, 1.5), (695.7, 1.5), (697.4, -4, "o"), (703, -1), (711, -2.5), (720, -3)])
    # head in WORLD terms relative to perch heading. big turns take 2-3 frames, then hold
    C["h_yaw"] = ch([(486, 14), (495, 20), (501, 16), (505, 6), (511.2, 6), (513.2, -30, "o"), (516, -30), (517.4, -41, "o"), (525.6, -41), (528.2, 24, "o"), (531.2, 24), (533, 4, "o"), (537.2, 4), (538.4, -9, "o"), (543.4, -8), (546.2, -44, "o"), (551.2, -44), (552.7, -18, "o"), (557.9, -12), (560.2, 14, "o"), (566.3, 14), (568.9, -20, "o"), (574.4, -20), (577.2, 3), (580.4, 4), (581.8, 24, "o"), (592.4, 25), (594.6, -14, "o"), (606.6, -12), (608.8, 23, "o"), (614, 23), (618.6, 31), (627.8, 27), (630.4, -12, "o"), (633.6, -12), (637.5, -32), (644.4, -28), (646.2, -14, "o"), (649.4, -14), (652.2, -36), (656.8, -34), (659.4, -8, "o"), (661.4, -8), (663.6, -32), (669.5, -32), (672.6, -14), (678, 6), (682.4, 6), (684.6, 13, "o"), (692.4, 13), (695.9, 12), (698.1, 35, "o"), (704.8, 35), (707.1, 8, "o"), (720, 9)])
    C["h_pitch"] = ch([(486, -4), (497, -12), (503, -20), (506.6, -14), (508.6, -20), (511.2, -4), (513.2, 3, "o"), (516, 3), (517.4, 9, "o"), (525.6, 8), (528.2, -8, "o"), (531.2, -8), (533.2, -44, "o"), (537.2, -41), (538.4, -49, "o"), (543.4, -45), (546, 6, "o"), (551.2, 6), (552.7, -11, "o"), (557.9, -14), (560.2, 24, "o"), (566, 25), (568.6, -20, "o"), (573.8, -14), (577.2, 4), (580.4, 5), (583, 9), (592.4, 4), (594.6, -8, "o"), (598.4, -15), (603.6, -15), (606.6, -6), (608.8, 4, "o"), (613.6, 3), (618.6, -3), (627.6, 0), (630, 6), (633.2, 2), (638, -48), (639.2, -46), (640.2, -53, "i"), (641.4, -45), (643, -55, "i"), (645.8, -38), (648.6, -36), (650.2, -40), (653.4, -60), (656.8, -64), (659.6, -26, "o"), (661.6, -27), (663.8, -54), (668.1, -55), (670.2, -44), (673.2, -34), (678.6, 12), (681, 8), (683.4, 3), (685.5, 26, "o"), (687.3, 19), (689, 28, "o"), (692.8, 4), (695.8, 4), (698, -5, "o"), (704.6, -3), (707, 6, "o"), (720, 4)])
    C["h_roll"] = ch([(486, 0), (516, 0), (517.4, -9, "o"), (525.6, -9), (528.2, 4, "o"), (531.2, 3), (533.2, 9, "o"), (537.2, 9), (538.4, -7, "o"), (543.4, -6), (546.2, -4, "o"), (547.8, -4), (549.2, 17, "o"), (551.2, 17), (552.8, 0, "o"), (585.5, 0), (587.4, -15, "o"), (592.4, -15), (594.6, 4, "o"), (606, 2), (608.8, 0, "o"), (614, 0), (618.8, 10), (627.6, 6), (630.4, 0), (638, 6), (644.4, 4), (646.2, -16, "o"), (649.4, -15), (652.2, -4), (656.8, -6), (659.4, 17, "o"), (661.4, 17), (663.6, 4), (672, 0), (698, 0), (700.6, -8, "o"), (705, -8), (707.3, 7, "o"), (715, 7), (717, -6, "o"), (720, -6)])
    # head position offset in perch frame, mm, on top of what the keyed body gives
    C["hx"] = ch([(486, 0), (531.4, 0), (533.6, 5), (543.4, 6), (546, 0), (558, 0), (560.4, 3, "o"), (566.2, 2), (568.6, -5, "o"), (575, -4), (577, 2, "o"), (590, 0), (683, 0), (685.5, 2, "o"), (693, -1), (697.6, -4, "o"), (706, -3)])
    C["hz"] = ch([(486, 0), (531.4, 0), (533.6, -4), (543.4, -5), (546, 3), (551.2, 2), (552.8, 0), (558, 0), (560.4, 4, "o"), (566.2, 3.5), (568.6, -6, "o"), (574, -5), (576.6, 2, "o"), (584, 5), (595, 2), (683.4, -2), (685.5, 2, "o"), (693, 0), (695.8, 1), (697.6, -3, "o"), (704, 0)])
    # reach: beak tip pulled to a world point (0 free .. 1 exact)
    C["reach"] = ch([(486, 0), (614, 0), (618.8, 1), (627, 1), (630.8, 0), (632.8, 0), (637.6, 1), (669.2, 1), (674.4, 0)])
    m, k = MEET, TUCK
    C["target"] = path([(f, tuple({"m": m, "k": k}[o] + Vector(v))) for f, o, v in ((600, "m", (-0.012, -0.001, 0)),
                        (613.6, "m", (-0.012, -0.001, 0)),
                        (618.8, "m", (-0.004, 0, 0)),
                        (620.6, "m", (-0.009, -0.001, 0.002)),
                        (622.4, "m", (-0.005, 0, 0)),
                        (625, "m", (-0.013, -0.001, 0.005)),
                        (626.9, "m", (-0.021, -0.004, 0.011)),
                        (631.4, "m", (-0.02, -0.02, 0.006)),
                        (636, "k", (-0.006, 0.002, 0.022)),
                        (638.9, "k", (-0.003, 0, 0.011)),
                        (640.2, "k", (0, 0, 0.004)),
                        (641.4, "k", (-0.003, 0.001, 0.012)),
                        (643, "k", (0, 0, 0.002)),
                        (644.4, "k", (0, 0, 0.003)),
                        (647, "k", (-0.007, 0.002, 0.014)),
                        (648.6, "k", (-0.008, 0.002, 0.015)),
                        (650.2, "k", (-0.007, 0.002, 0.018)),
                        (653.4, "k", (0.002, 0.001, -0.002)),
                        (656.8, "k", (0.004, 0.001, -0.006)),
                        (660, "k", (-0.01, 0.003, 0.02)),
                        (661.6, "k", (-0.009, 0.003, 0.019)),
                        (663.8, "k", (0, 0, -0.001)),
                        (664.5, "k", (-0.001, 0, 0.003)),
                        (665.2, "k", (0, 0, -0.002)),
                        (665.9, "k", (-0.001, 0, 0.0025)),
                        (666.6, "k", (0, 0.001, -0.003)),
                        (667.4, "k", (-0.001, 0, 0.001)),
                        (668.1, "k", (0, 0.001, -0.0035)),
                        (671.6, "k", (-0.008, 0.003, 0.018)),
                        (680, "k", (-0.02, 0.01, 0.05)))])
    # wings
    fl, fd, sw, dn, tw = beats([487.2, 488.9, 490.6, 492.3, 494.1, 495.9, 497.6, 499.3, 501.05, 503.0, 505.0, 507.2, 509.6],
                           mid=[(486, 14), (497, 16), (502, 26), (506, 34), (509, 22)], amp=[(486, 50), (495, 46), (500, 56), (503.5, 54), (506, 30), (509, 7)], flex=0.5)
    fd = fd * ch([(486, 1), (499, 0.9), (501.5, 0.35), (507, 0.35)])
    air = ch([(486, 1), (507.4, 1), (511.8, 0)])
    C["lift"] = dn * ch([(486, 1), (503, 1), (506, 0)])
    flick = ch([(486, 0), (568.6, 0), (570.1, 1, "o"), (571.4, 0.35), (572.7, 0.8), (576.2, 0)])                 # wing flick in the flinch
    bal = ch([(486, 0), (625.6, 0), (626.8, 0.5, "o"), (629.6, 0), (651.4, 0), (654.2, 1), (656.8, 0.85), (658.8, 0), (663, 0), (664, 0.45, "o"), (668, 0.35), (670.2, 0)])         # balance while pushing
    for s, d in (("L", 0.0), ("R", 0.45)):
        shut = ch([(486, 0), (507.2 + d, 0), (509.6 + d, 0.55), (512.4 + d, 0.97), (514.2 + d, 1.0), (516.4 + 3 * d, 1.0), (517.7 + 3 * d, 0.94 if s == "L" else 0.85, "o"), (519.8 + 3 * d, 1.0), (539.4 + d, 1.0), (540.6 + d, 0.95, "o"), (543 + d, 1), (597.6, 1), (599.6, 0.9), (604, 0.9), (606.4 + 3 * d, 1),
                   (678.4 + 2 * d, 1.0), (680 + 2 * d, 0.9, "o"), (683 + 2 * d, 1.0), (708.4 + 3 * d, 1.0), (710 + 3 * d, 0.92, "o"), (713 + 3 * d, 1.0)])
        fk = delay(flick, d * (1 if s == "R" else 0))
        C["fold." + s] = np.clip(np.maximum(shut, fd * air) - fk * (0.46 if s == "R" else 0.12) - bal * (0.13 if s == "L" else 0.07), 0, 1)
        C["flap." + s] = fl * air + (24 * ch([(486, 0), (506.6, 0), (508.6, 1), (510.4, 1), (512.6, 0)]) if s == "L" else 0) + fk * (36 if s == "R" else 34) + bal * 7 + 5 * ch([(486, 0), (516.4 + 3 * d, 0), (517.8 + 3 * d, 1, "o"), (520 + 3 * d, 0)]) + 4 * ch([(486, 0), (678.4 + d, 0), (680 + d, 1, "o"), (683, 0)])
    C["wing_keys"] = [492.3, 494.1, 495.9, 497.6, 499.3, 501.05, 503.0, 505.0, 507.2] + [k for k in KEYS[id(shut)] if k > 509] + KEYS[id(flick)]
    C["wing_sweep"] = sw * air
    C["twist"] = tw * air
    C["tail_fan"] = ch([(486, 0.15), (497, 0.25), (500.5, 0.95), (506, 1), (511, 0.25), (516, 0.08), (528.3, 0.08), (529.5, 0.3, "o"), (532, 0.05), (565.8, 0.05), (569, 0.38, "o"), (574, 0.2), (580, 0.05), (651.4, 0.05), (654, 0.34), (656.8, 0.3), (659, 0.05), (684, 0.05), (685.6, 0.3, "o"), (688, 0.12), (689.4, 0.28, "o"), (694, 0.05)])
    C["tail_pitch"] = ch([(486, 0), (497, -4), (501.5, -26), (504, -22), (508.4, 22), (512, -4), (515, 5), (518, 5), (528, 5), (529.4, 19, "o"), (530.9, 0), (532.8, 6), (536, 3), (546.4, 3), (547.7, 17, "o"), (549.2, -1), (550.4, 9, "o"), (552, 4), (563, 5), (567, 8), (569.6, 24, "o"), (574, 16), (578, 10), (581, 2), (594, 4), (595.4, 17, "o"), (596.9, -2), (598.8, 8), (604, 10), (606.4, 4), (614, 4), (619, 11), (625, 9), (626.7, -10, "o"), (628.6, 9), (631, 3), (638, 17), (643, 20), (649, 10), (652.8, 27), (656.6, 33), (659.4, 9), (663.6, 20), (665, 15), (666.6, 21), (668.1, 16), (672, 12), (676, -10), (680, 9), (683, 4), (685.4, -9, "o"), (687.2, 3), (689, -10, "o"), (692.5, 4), (695.8, 4), (697.4, 13, "o"), (699.6, 2), (711, 4), (712.3, 12, "o"), (714, 2)])
    C["crest"] = ch([(486, 0.05), (503, 0.1), (508, 0.45), (512, 0.62), (521, 0.5), (533, 0.35), (543.4, 0.38), (546, 0.65), (551, 0.45), (558.3, 0.45), (560.8, 0.95, "o"), (566.1, 0.9), (568.2, 0, "o"), (575.2, 0), (583.6, 0.92), (588, 0.78), (594.6, 0.5), (599.4, 0.95), (603.6, 0.9), (607, 0.45), (609, 0.7, "o"), (614, 0.6), (619, 0.38), (625.4, 0.4), (627, 0.8, "o"), (631, 0.6), (638, 0.28), (646.4, 0.52), (651, 0.3), (653, 0.1), (656.6, 0.1), (659, 0.62, "o"), (662, 0.55), (664, 0.2), (672, 0.35), (679.8, 1), (683.6, 0.86), (685.4, 1, "o"), (692, 0.85), (695.8, 0.85), (697.6, 0.35, "o"), (702, 0.45), (709, 0.8), (720, 0.72)])
    C["beak"] = ch([(486, 0), (559.6, 0), (561, 0.18, "o"), (564, 0.1), (568, 0), (615.4, 0), (617.8, 0.62), (619.4, 0.16, "o"), (667.8, 0.14), (669.4, 0.5, "o"), (672, 0), (674.5, 0), (675.7, 0.22), (677, 0), (683.8, 0), (685.3, 1.45, "o"), (686.9, 0.45), (688.5, 1.55), (690.2, 0.8), (691.6, 0)])
    C["blink"] = np.maximum(blinks([509.0, 526.2, 541.0, 551.4, 567.8, 584.2, 593.2, 607.4, 628.6, 645.0, 664.4, 674.2, 698.2, 710.4]), blinks([600.0, 653.4], 2.4))
    C["fluff"] = ch([(486, 0), (506, 0.05), (516, 0.35), (550, 0.45), (560, 0.2), (567, 0.02, "o"), (575, 0), (590, 0.35), (596.4, 0.35), (599.8, 2.4, "o"), (603.4, 2.3), (606.4, 1), (612, 0.45), (640, 0.3), (676, 0.35), (680, 0.6), (693, 0.4), (697.4, 0.12, "o"), (704, 0.25), (714, 0.6), (720, 0.62)])
    C["throat"] = ch([(486, 0), (682, 0), (685, 1.0), (686.8, 0.7), (688.4, 1.0), (692, 0)])
    C["plant.L"] = ch([(486, 0), (503.7, 0), (504.7, 1, "s")]); C["plant.R"] = ch([(486, 0), (504.1, 0), (505.2, 1, "s")])
    C["legs"] = ch([(486, 0), (496.5, 0), (501, 1), (505, 1)])     # 0 tucked, 1 reaching
    C["stab"] = ch([(486, 0), (505, 0), (510, 1)])
    # little replant steps: (foot, start, end, lift mm, from (x,y mm, yaw deg)) -> settles at 0
    C["steps"] = {"L": [(515.6, 518.0, 5.0, (0, 0, 0))], "R": [(513.4, 515.8, 5.0, (0, 0, 0)), (607.0, 609.0, 4.0, (1.5, 0, 2))]}
    C["foot0"] = {"L": (-4.0, 1.5, 9.0), "R": (3.0, 1.0, 9.0)}
    shake = ch([(486, 0), (598.8, 0), (600.4, 1), (602.6, 0.9), (605.6, 0)]); w = 2 * np.pi * (T - 599.0) / 2.7
    C["shake"] = {"roll": 5.0 * shake * np.sin(w), "h_yaw": 9.0 * shake * np.sin(w - 1.1), "h_roll": -7.0 * shake * np.sin(w - 0.6), "tail": 6.0 * shake * np.sin(w - 1.7), "fluff": 0.35 * shake * np.sin(w - 0.4)}
    aim(C, [(486, 0), (580.4, 0), (581.8, -8, "o"), (592.4, -8), (594.6, 0), (606.6, 0), (608.8, -9, "o"), (627.8, -9), (630.4, 0), (720, 0)])      # B sits nearer to us now
    return C


# ------------------------------------------------------------------ performance: bird B
def perf_B():
    C = {}
    C["pos"] = path([(555, (0.300, -0.800, 1.060)), (556, (0.190, -0.725, 0.985)), (557, (0.108, -0.645, 0.915)), (558, (0.066, -0.562, 0.858)), (559, (0.056, -0.500, 0.836)), (560, (0.062, -0.446, 0.824)), (561, (0.069, -0.392, 0.812)), (562, (0.075, -0.338, 0.799)),
                     (564, (0.083, -0.226, 0.768)), (566, (0.086, -0.122, 0.741)), (568, (0.086, -0.044, 0.721)), (570, (0.0835, 0.004, 0.7145)), (572.6, tuple(FEET0["B"]))])
    # whole-bird turn on the rim: steps round to face A for the handover, then most of the way back
    C["root_yaw"] = ch([(486, 6), (556, 4), (559, -16), (563, -28), (567, -18), (570.5, -6), (575, 0), (603.4, 0), (609, 24), (633.6, 24), (640.4, 5), (720, 5)])
    C["pitch"] = ch([(486, -16), (557, -12), (559.2, 17), (561.5, 28), (564.5, 38), (567.4, 52), (569.2, 40), (571.6, 2), (573.6, -17), (577, 6), (580.5, -2), (584, 2), (597.6, 2), (601, -4), (606, 1), (609.8, 2), (616.2, -16), (620.6, -15), (622.2, -12), (624.6, -18), (626, -13, "o"), (629.6, -15), (636.4, 3), (641.4, -4), (651, -5), (655, -9), (667, -7), (673.5, 3), (681, 4), (686.4, 4), (689, 8), (694, 4), (698.7, 1, "o"), (705, 4), (720, 2)])
    C["roll"] = ch([(486, 20), (560, 22), (565, -10), (570, 5), (574, -4), (580, 0), (598, 0), (600.6, -4), (612, 2), (618, 5), (630, 0), (642.4, 4), (655, -4), (670, 0), (712, 0), (716, 3)])
    C["yaw"] = ch([(486, 0), (577, 0), (581.5, 7), (598.6, 5), (602, 2), (610, 4), (616.4, 20), (629.4, 18), (637, 4), (644, 13), (655, 10), (670, 5), (688, 8), (702, 8), (706.4, -2), (720, 3)])
    C["bx"] = ch([(486, 0), (570, -3), (573.2, 6), (577, -1), (581, 0), (608.8, 0), (616.4, 12), (620.6, 14), (622.2, 12), (624.6, 17), (626, 12, "o"), (629.6, 14), (636.4, 0), (643, 2), (655.6, 5), (669, 2), (676, 0), (701.6, 0), (703.6, -2), (720, 0)])
    C["by"] = ch([(486, 0), (597.6, 0), (600.4, 3), (610, 3), (618, 5), (632, 1), (653.6, 0), (657, -3), (685, -2), (709, -2), (712, 1.5)])
    C["bz"] = ch([(486, 0), (569.8, 2), (573, -13, "o"), (577, 3), (580.4, -2), (584, 0), (598.6, 0), (600.2, -3), (602.6, 1), (609.8, 1), (616.2, -9), (629.4, -8), (636.2, 3), (640, 0), (655, -3), (670, 0), (676, 2), (701.4, 1), (703.2, -3, "o"), (708.4, 0), (720, -2)])
    # head yaw is relative to B's perch heading (154.5): + turns toward the camera side / A
    C["h_yaw"] = ch([(486, 0), (558, 4), (565, 10), (571, 40), (578.2, 40), (580.5, 74, "o"), (588, 74), (590.6, 112, "o"), (601.2, 110), (603.2, 60, "o"), (608.4, 61), (610.2, 78, "o"), (611.4, 78), (616.4, 86), (629.8, 84), (632.4, 62, "o"), (641.8, 62), (643.9, 90, "o"), (661, 88), (662.8, 70, "o"), (671, 72), (673, 56, "o"), (678.7, 56), (680.7, 104, "o"), (685.6, 104), (687.7, 66, "o"), (699.6, 66), (702.4, 22, "o"), (711.4, 22), (714.2, 67), (720, 67)])
    C["h_pitch"] = ch([(486, -6), (563, -12), (569, -20), (574, -12), (578.4, 0), (580.6, 6, "o"), (588, 6), (590.6, -3, "o"), (601.2, -3), (603.3, -14, "o"), (608.4, -12), (610.2, 2, "o"), (611.4, 0), (616.4, -6), (629.6, -4), (632.4, 2, "o"), (641.8, -2), (643.9, -15, "o"), (652.4, -16), (656.4, -22), (661, -20), (662.8, -36, "o"), (671, -32), (673.1, -4, "o"), (675, -4), (678, 10), (686.4, 8), (688.5, 2, "o"), (699.6, 2), (702.4, -8, "o"), (711.4, -8), (714.2, 4), (720, 2)])
    C["h_roll"] = ch([(486, 0), (580, 0), (588, 0), (590.8, 10, "o"), (601, 10), (603.2, -9, "o"), (608.4, -8), (610.2, 0, "o"), (612, 0), (616.6, -8), (630, 0), (641.8, 0), (644.2, 27, "o"), (661, 25), (662.8, -9, "o"), (666.4, -9), (668.3, 17, "o"), (671, 17), (673.2, 0, "o"), (686.4, 0), (688.6, -14, "o"), (699.6, -13), (702.4, 0, "o"), (705.6, 0), (707.4, 13, "o"), (711.4, 13), (714.4, -8), (720, -7)])
    C["hx"] = ch([(486, 0), (642, 0), (645, 4), (656, 7), (670, 5), (673, 0)])
    C["hz"] = ch([(486, 0), (578, 0), (580.6, 5, "o"), (598.6, 4), (601, -2), (608.4, -1), (610.6, 3, "o"), (640, 0), (643, -2), (655.8, 2), (667, 2), (670, 4), (698, 3), (700, 0), (720, 0)])
    C["reach"] = ch([(486, 0), (608.6, 0), (616.6, 1), (626, 1), (633.8, 0)])
    m = MEET
    C["target"] = path([(f, tuple(m + Vector(v))) for f, v in ((600, (0.018, 0.004, 0.002)), (610, (0.018, 0.004, 0.002)), (616.2, (0.006, 0, 0)), (618.8, (0.006, 0, 0)), (620.6, (0.002, 0, 0.002)), (622.4, (0.007, 0.001, 0)), (624.8, (-0.001, 0, 0.004)), (626.2, (0.007, 0.002, 0.001)), (629.6, (0.009, 0.002, 0)), (636, (0.03, 0.006, 0.01)))])
    fl, fd, sw, dn, tw = beats([553.0, 554.8, 556.6, 558.4, 560.1, 561.8, 563.4, 565.0, 566.6, 568.2, 569.9, 571.9, 574.4],
                           mid=[(486, 14), (560, 14), (566, 24), (570.5, 44), (573, 46), (576, 24)], amp=[(486, 48), (560, 50), (564, 58), (568, 52), (571.2, 24), (574.6, 6)], flex=0.45, sweep=30)
    g = ch([(486, 0), (558.0, 0), (559.0, 1), (562.0, 1), (563.2, 0), (720, 0)])      # held brake: wings wide open, upper side to the lens
    v = ch([(486, 34), (558.5, 26), (560.5, 22), (562.5, 33), (720, 33)])
    fl, fd, sw, tw = fl * (1 - g) + g * v, fd * (1 - g) + g * 0.10, sw * (1 - g) + g * 6, tw * (1 - g)
    h = ch([(486, 0), (569.9, 0), (570.5, 1), (720, 1)])      # after the last stroke the wings stay up, close above the back, then come down
    air = ch([(486, 1), (573.4, 1), (578, 0)])
    C["lift"] = dn * ch([(486, 1), (568, 1), (571, 0)])
    lean = ch([(486, 0), (615.6, 0), (618.2, 1), (626, 0.7), (630.6, 0)])
    for s, d in (("L", 0.5), ("R", 0.0)):
        q = -1.0 if s == "L" else -0.3      # landing: the wing nearer to us closes first
        shut = ch([(486, 0), (571.4 + q, 0), (572.5 + q, 0.62), (573.5 + q, 0.92), (574.8 + q, 0.98), (576.6 + q, 1), (584 + 3 * d, 1), (585.3 + 3 * d, 0.85, "o"), (587.6 + 3 * d, 1), (599 + d, 1), (600.4 + d, 0.93, "o"), (603 + d, 1), (647 + 3 * d, 1), (648.4 + 3 * d, 0.92, "o"), (651 + 3 * d, 1), (676 + d, 1), (677.4 + d, 0.88, "o"), (680 + d, 1)])
        C["fold." + s] = np.clip(np.maximum(shut, fd * air) - lean * (0.10 if s == "L" else 0.06), 0, 1)
        up = ch([(486, 66), (572.0 + q, 66), (572.9 + q, 56), (573.8 + q, 15), (575 + q, 5), (577.4 + q, 0)])
        C["flap." + s] = fl * (1 - h) + up * h + lean * 4 + 5 * ch([(486, 0), (584 + 3 * d, 0), (585.4 + 3 * d, 1, "o"), (588 + 3 * d, 0)]) + 4 * ch([(486, 0), (676 + d, 0), (677.5 + d, 1, "o"), (680 + d, 0)])
    C["wing_sweep"] = sw * (1 - h) + h * ch([(486, 0), (570.8, 6), (572, 42), (573.2, 40), (575, 10), (576.6, 0)])
    C["twist"] = tw * (1 - h)
    C["tail_fan"] = ch([(486, 0.2), (558.5, 0.35), (560.5, 0.9), (564.5, 1), (571, 1), (577, 0.25), (582, 0.08), (590.8, 0.08), (592.2, 0.3, "o"), (595, 0.05), (617, 0.1), (619, 0.22), (631, 0.05), (720, 0.05)])
    C["tail_pitch"] = ch([(486, 0), (562, -5), (566, -10), (567.8, 24), (570.4, 27), (573.4, 24), (577.4, -5), (581, 5), (584, 2), (590.4, 2), (591.9, 20, "o"), (593.4, -4), (595.8, 6), (611, 4), (618, 14), (624, 12), (632, -3), (636, 5), (644.2, 5), (645.6, 18, "o"), (647.3, 0), (650, 6), (662.8, 6), (664.2, 15, "o"), (665.9, 2), (674, 4), (690.4, 4), (691.8, 15, "o"), (693.4, 1), (695, 4), (701.8, 4), (703.6, 12, "o"), (705.8, 3), (716, 3), (717.3, 11, "o"), (719, 3)])
    C["crest"] = ch([(486, 0.05), (567, 0.1), (574, 0.5), (580, 0.72), (590, 0.55), (600, 0.35), (611, 0.55), (618, 0.45), (628, 0.35), (640, 0.5), (656, 0.62), (670, 0.4), (687, 0.4), (689.6, 0.72, "o"), (699.8, 0.6), (702.2, 0.9, "o"), (710, 0.7), (720, 0.5)])
    C["beak"] = ch([(486, 0.18), (553, 0.18), (580, 0.18), (620, 0.17), (624.7, 0.2), (625.8, 0.65, "o"), (628.8, 0.3), (631.8, 0), (633, 0.2), (634.4, 0), (635.8, 0.12), (637, 0)])
    C["blink"] = blinks([574.2, 588.4, 601.4, 610.8, 630.2, 642.2, 655.0, 671.2, 679.4, 695.0, 712.0])
    C["fluff"] = ch([(486, 0), (571, 0.05), (584, 0.35), (612, 0.4), (618, 0.25), (636, 0.45), (690, 0.5), (700, 0.5), (702.2, 0.25), (713, 0.55), (720, 0.6)])
    C["throat"] = ch([(486, 0), (720, 0)])
    C["plant.L"] = ch([(486, 0), (569.2, 0), (570.3, 1)]); C["plant.R"] = ch([(486, 0), (568.7, 0), (569.8, 1)])
    C["legs"] = ch([(486, 0), (562, 0), (566, 1), (570, 1)])
    C["stab"] = ch([(486, 0), (570.5, 0), (576, 1)])
    C["steps"] = {"L": [(578.6, 581.0, 5.0, (0, 0, 0)), (603.6, 605.7, 5.0, (0, 0, 13)), (607.6, 609.7, 4.5, (0, 0, 24)), (636.4, 638.6, 4.5, (0, 0, 7))],
                  "R": [(581.6, 584.0, 4.5, (0, 0, 0)), (605.5, 607.8, 5.0, (0, 0, 24)), (634.0, 636.3, 5.0, (0, 0, 12)), (638.8, 640.8, 4.0, (0, 0, 5))]}
    C["foot0"] = {"L": (3.0, 1.0, -7.0), "R": (-3.0, -1.0, -8.0)}
    turned("B", C, ch([(486, 0), (559, 0), (569.5, 1)]))
    aim(C, [(486, 0), (578.2, 0), (580.5, 5), (601.2, 5), (603.2, 0), (608.4, 0), (610.2, -4), (629.8, -4), (632.4, 5), (699.6, 5), (702.4, 4), (711.4, 4), (714.2, 5), (720, 5)])
    return C


# ------------------------------------------------------------------ rig access
def R_ypr(yaw, pitch, roll):
    return (Matrix.Rotation(yaw * D2R, 4, "Z") @ Matrix.Rotation(-pitch * D2R, 4, "Y") @ Matrix.Rotation(roll * D2R, 4, "X"))


def about(p, R, off=None):
    M = Matrix.Translation(p) @ R @ Matrix.Translation(-p)
    return Matrix.Translation(off) @ M if off is not None else M


class Rig:
    def __init__(s, ob):
        s.ob = ob; b = ob.data.bones; s.b = b
        s.rest = {x.name: x.matrix_local.copy() for x in b}
        s.head = {x.name: x.head_local.copy() for x in b}; s.tail = {x.name: x.tail_local.copy() for x in b}
        s.hip = (s.head["leg_1.L"] + s.head["leg_1.R"]) / 2
        s.leg = (s.tail["leg_1.L"] - s.head["leg_1.L"]).length + (s.tail["leg_2.L"] - s.head["leg_2.L"]).length
        s.foot = {k: s.head["ik_foot." + k].copy() for k in "LR"}
        s.beak = s.tail["beak_tip"].copy() if "beak_tip" not in b else s.head["beak_tip"].copy()
        s.basis = {}
        print("RIG", ob.name, "hip", [round(v, 4) for v in s.hip], "leg", round(s.leg, 4), "foot.L", [round(v, 4) for v in s.foot["L"]], "neck", [round(v, 4) for v in s.head["neck"]],
              "head", [round(v, 4) for v in s.head["head"]], "beak", [round(v, 4) for v in s.beak], "tail", [round(v, 4) for v in s.tail["tail"]])

    def local(s, bone, L):
        r = s.rest[bone]; return r.inverted() @ L @ r


def smooth_clamp(v, m):
    l = v.length
    return v if l < 1e-9 else v * (m * math.tanh(l / m) / l)


def solve(rig, C, who, dip, table=None):
    """returns dict bone -> (N,7) loc+quat basis, props dict, beak world matrices"""
    r = rig; H = r.head; feet = FEET[who]
    W = Matrix.Translation(feet) @ Matrix.Rotation(YAW[who] * D2R, 4, "Z"); Wi = W.inverted()
    # secondary layers
    seed = 11 if who == "A" else 47
    dhp = dip - lowpass(dip, 7.0)                                    # fast part of the nest bounce
    perched = C["stab"]
    br_rate = ch([(486, 9.5), (520, 13), (560, 13), (568, 8.5), (590, 11), (640, 13), (684, 12), (697, 9), (720, 14)]) if who == "A" else ch([(486, 9), (580, 8.5), (600, 12), (640, 14), (697, 10), (720, 14)])
    brph = np.cumsum(DT / br_rate) + (0.3 if who == "B" else 0)
    breathe = 0.5 - 0.5 * np.cos(2 * np.pi * brph); breathe = breathe ** 1.3
    sway = {k: noise(seed + i, p, a) for i, (k, p, a) in enumerate([("x", 17, 0.5), ("y", 21, 0.8), ("z", 15, 0.35), ("roll", 23, 1.0), ("pitch", 19, 0.8), ("yaw", 27, 1.0)])}
    sac = [saccades(seed + 20, 3.2), saccades(seed + 21, 2.2), saccades(seed + 22, 2.0)]
    hy = spring(C["h_yaw"], 9.5, 0.72) + sac[0] * perched; hp = spring(C["h_pitch"], 9.5, 0.75) + sac[1] * perched; hr = spring(C["h_roll"], 8.5, 0.72) + sac[2] * perched
    sh = C.get("shake")
    if sh: hy, hr = hy + sh["h_yaw"], hr + sh["h_roll"]
    # body follows the head a little late, with a trace of overshoot
    late = lambda k, d=0.7: np.where(perched > 0.5, spring(delay(C[k], d * 1.0), 7.0, 0.8), C[k]) * perched + C[k] * (1 - perched)
    P = {k: late(k) for k in ("pitch", "roll", "yaw", "bx", "by", "bz")}
    if sh: P["roll"] = P["roll"] + sh["roll"]
    bob = -C["lift"]                                                  # body rises on the downstroke
    tail_lag = spring(P["pitch"] + 0.6 * P["yaw"], 3.6, 0.35) - (P["pitch"] + 0.6 * P["yaw"])
    crest_t = np.clip(C["crest"] + noise(seed + 31, 9, 0.05), 0, 1)
    hv = np.gradient(hp, DT)                                           # crest feathers whip against head motion
    crest = np.clip(spring(crest_t - 0.010 * hv, 4.6, 0.42), 0, 1.0)
    # single crest feathers: each pair has its own weight, so they lag, cross and settle one after the other (radians: lift, sideways)
    hyv = np.gradient(hy, DT); quills = []
    for n in range(6):
        hz_, z_ = 5.6 - 0.42 * n, 0.30 - 0.018 * n; own = spring(crest_t - (0.012 + 0.0022 * n) * hv, hz_, z_) - spring(crest_t - 0.010 * hv, 4.6, 0.42)
        lift = np.clip(0.55 * own, -0.16, 0.16) + noise(seed + 90 + n, 6.5 + 1.7 * n, 0.045) * (0.4 + 0.6 * perched)
        side = np.clip(spring(-0.0045 * hyv, hz_ * 0.9, z_), -0.22, 0.22) + noise(seed + 110 + n, 8 + 1.3 * n, 0.04)
        quills.append((lift, side))
    out = {b: np.zeros((N, 7)) for b in ("root", "body", "chest", "neck", "head", "ik_foot.L", "ik_foot.R")}
    beakM = []; last = {}; resid = np.zeros(N); legq = np.zeros(N)
    I = Matrix.Identity(4)

    def put(b, i, L):
        M = r.local(b, L); l, q, _ = M.decompose()
        if b in last and last[b].dot(q) < 0: q.negate()
        last[b] = q; out[b][i, :3] = l; out[b][i, 3:] = q

    for i, t in enumerate(T):
        p = Vector(C["pos"][i]); st = perched[i]
        Lroot = Wi @ Matrix.Translation(p) @ Matrix.Rotation((YAW[who] + C["root_yaw"][i]) * D2R, 4, "Z")
        # lift bob in flight
        Lroot = Matrix.Translation((0, 0, 0.006 * (C["lift"][i] - 0.4) * (1 - st))) @ Lroot
        br = breathe[i]
        foot_m = {}
        for s_ in "LR":
            pose = np.array(C["foot0"][s_], float); lift = 0.0
            for (a, b, h, to) in C["steps"][s_]:
                u = min(max((t - a) / (b - a), 0), 1); us = u * u * (3 - 2 * u); pose = pose + (np.array(to, float) - pose) * us
                lift += h * math.sin(math.pi * u) if 0 < u < 1 else 0
            M = Matrix.Translation(Vector((pose[0], pose[1], 0)) * 0.001) @ Matrix.Rotation(pose[2] * D2R, 4, "Z")
            gz = C["ground"](who, s_, tuple(pose.round(2)), M @ r.foot[s_]) if C.get("ground") else 0.0
            foot_m[s_] = Matrix.Translation(Vector((0, 0, lift * 0.001 + gz))) @ M
        def body(pitch, roll, yaw, bx, by, bz):
            return about(r.hip, R_ypr(yaw, pitch, roll), Vector((bx, by, bz)) * 0.001)
        Lint = body(C["pitch"][i], C["roll"][i], C["yaw"][i], C["bx"][i], C["by"][i], C["bz"][i])
        up = 12.0 * dhp[i] * st
        Lbody = body(P["pitch"][i] + sway["pitch"][i] + 1.0 * br, P["roll"][i] + sway["roll"][i], P["yaw"][i] + sway["yaw"][i],
                     P["bx"][i] + sway["x"][i], P["by"][i] + sway["y"][i], P["bz"][i] + sway["z"][i] + 0.5 * br + 0.45 * up)
        # --- head goal in armature space
        Hh = H["head"]
        cp = 0.35 * C["pitch"][i] * st
        Lch_i = about(H["chest"], R_ypr(0.2 * C["h_yaw"][i] * 0.5, -0.15 * C["pitch"][i], 0))
        goal = Lroot @ Lint @ Lch_i @ Hh
        soft = lambda: None
        goal = goal + (Vector((C["hx"][i], 0, C["hz"][i])) * 0.001 + Vector((0, 0, 0.001 * 0.85 * up))) * 1.0
        yawh = hy[i] + (C["root_yaw"][i] * 0.6) * (1 - st)
        Rh = R_ypr(yawh, hp[i], hr[i])                                  # world-level orientation in the perch frame
        re = C["reach"][i]
        if re > 0:
            tgt = Wi @ Vector(C["target"][i]); tgt.z += 0.0
            g2 = tgt - (Rh.to_3x3() @ (r.beak - Hh))
            goal = goal.lerp(g2, re)
        # --- chain: body shift assist, chest, neck
        extra = Vector((0, 0, 0))
        for it in range(3):
            Lb = Matrix.Translation(extra) @ Lbody
            if st > 0:                                                  # legs have a length: never lift the hips past it
                for _ in range(4):
                    for s_ in "LR":
                        ank = foot_m[s_] @ r.foot[s_]; d = (Lroot @ Lb @ r.head["leg_1." + s_]) - ank; over = d.length - 0.975 * r.leg
                        if over > 0: Lb = Matrix.Translation(Lroot.to_3x3().inverted() @ (-d.normalized() * over * st)) @ Lb
            Db = Lroot @ Lb if extra.length == 0 else Lroot @ Lb
            Rc = R_ypr(0.12 * yawh, 0.18 * (hp[i] - 0) * 0.5, 0)
            Dc = Db @ about(H["chest"], Rc)
            nb = Dc @ H["neck"]; v0 = (Dc.to_3x3() @ (Hh - H["neck"])); v1 = goal - nb
            q = v0.rotation_difference(v1); ax, an = q.to_axis_angle(); an = max(-1.15, min(1.15, an)); Rn = Matrix.Rotation(an, 4, ax)
            Dn = Matrix.Translation(nb) @ Rn @ Matrix.Translation(-nb) @ Dc
            miss = goal - (Dn @ Hh)
            if it == 2: break
            keep = smooth_clamp(miss, 0.002)
            extra = extra + (Lroot.to_3x3().inverted() @ smooth_clamp(miss - keep, 0.022)) * 0.8
        resid[i] = miss.length
        legq[i] = extra.z
        put("root", i, Lroot); put("body", i, Lb); put("chest", i, about(H["chest"], Rc))
        # neck gets a third of the head's twist so feathers flow
        Ln = Dc.inverted() @ Dn; put("neck", i, Ln)
        sl = smooth_clamp(miss, 0.012)
        Dh = Matrix.Translation((Dn @ Hh) + sl) @ Rh @ Matrix.Translation(-Hh)
        put("head", i, Dn.inverted() @ Dh)
        beakM.append(W @ Dh @ Matrix.Translation(r.beak))
        # --- feet
        for s in "LR":
            sg = 1 if s == "L" else -1
            rf = r.foot[s]; pl = C["plant." + s][i]
            planted = foot_m[s]
            hipw = Lroot @ Lb @ r.head["leg_1." + s]
            fwd = Lroot.to_3x3() @ Vector((1, 0, 0)); side = Lroot.to_3x3() @ Vector((0, 1, 0))
            g = C["legs"][i]
            tuck = hipw + fwd * (-0.004) + Vector((0, 0, -0.42 * r.leg)) + side * sg * 0.001
            rch = hipw + fwd * (0.55 * r.leg) + Vector((0, 0, -0.70 * r.leg)) + side * sg * 0.004
            fp = tuck.lerp(rch, g)
            air = Matrix.Translation(fp - rf) @ about(rf, R_ypr(C["root_yaw"][i], (1 - g) * -35 + g * 28, 0))
            la, qa, _ = air.decompose(); lp, qp, _ = planted.decompose()
            fa = air @ rf; fpp = planted @ rf; q = qa.slerp(qp, pl); pt = fa.lerp(fpp, pl)
            Df = Matrix.Translation(pt) @ q.to_matrix().to_4x4() @ Matrix.Translation(-rf)
            put("ik_foot." + s, i, Df)
    e = {}
    pl = {s: C["plant." + s] for s in "LR"}
    for s in "LR":
        grip = ch([(486, 0), (505, 0), (507.5, 1), (720, 1)]) if who == "A" else ch([(486, 0), (570, 0), (572.6, 1), (720, 1)])
        for (a, b, h, to) in C["steps"][s]: grip = grip * (1 - bump(a + 0.4, b - 0.4, 0.6))
        curl = (1 - pl[s]) * ((1 - C["legs"]) * 38 + C["legs"] * -16) + pl[s] * (4 + 15 * grip + 1.5 * noise(seed + 60 + ord(s), 13, 1))
        for j in (1, 2, 3, 4):
            e[("toe_%d.%s" % (j, s), 1)] = (-curl * 0.9 if j == 1 else curl * (1 + 0.12 * (j - 3))) * D2R
        e[("wing_1." + s, 1)] = C["twist"] * D2R
    # the closed wing slips under the breast feathers (mm: back, inward, up)
    loc = {}
    # the wing toward the lens rests a touch open (0.94), so it lies whole on the flank instead of sinking to a thin blade. From f510 on: f486-509 is frozen
    near = "R" if who == "A" else "L"; f_ = C["fold." + near]; top = 0.94; soft = 0.03
    capped = np.where(f_ > top - soft, top - soft + soft * np.tanh((f_ - top + soft) / soft), f_)
    C["fold." + near] = np.where(T >= 510, capped, f_)
    # the far wing hangs on the chest, and the chest turns with the head: without a counter turn its tip swings off the back. tuck 0..1: laid on the flank, tip over the tail base
    far = "L" if who == "A" else "R"; f_ = C["fold." + far]; tuck = ch([(486, 0), (510.5, 0), (516, 1)]) if who == "A" else ch([(486, 0), (574.5, 0), (584, 1)])
    capped = np.where(f_ > top - soft, top - soft + soft * np.tanh((f_ - top + soft) / soft), f_); C["fold." + far] = f_ + (capped - f_) * tuck
    if who == "B": C["fold." + far] = np.where(T >= 580, np.maximum(C["fold." + far], 0.905), C["fold." + far])      # its flicks stay small
    tuck = tuck * np.clip((C["fold." + far] - 0.70) / 0.20, 0, 1); sf = 1.0 if far == "L" else -1.0
    inward = sf * (9 - 0.72 * sf * 0.12 * hy) * tuck
    for s in "LR":
        g = np.clip((C["fold." + s] - 0.84) / 0.16, 0, 1); g = g * g * (3 - 2 * g)
        for ax, v in ((0, -2.0), (1, -4.2 if s == "L" else 4.2), (2, 2.0)): loc[("wing_1." + s, ax)] = g * v * 0.001 * np.where((s == near) & (T >= 510), 0.35, 1.0) * (1 - (tuck if s == far else 0))
        if s == far: loc[("wing_1." + s, 1)] = loc[("wing_1." + s, 1)] - sf * 1.5 * 0.001 * tuck; loc[("wing_1." + s, 2)] = loc[("wing_1." + s, 2)] + -0.5 * 0.001 * tuck
    for n, (lift, side) in enumerate(quills): e[("crest_%d" % (n + 1), 0)] = side
    e[("wing_1." + far, 1)] = e[("wing_1." + far, 1)] + 0 * D2R * tuck
    pr = {"_euler": e, "_loc": loc, "_quill": [q[0] for q in quills], "_wing": (far, inward * D2R)}
    for k in ("fold.L", "fold.R", "flap.L", "flap.R", "wing_sweep", "tail_fan", "beak", "blink"): pr[k] = C[k].copy()
    if table:
        for sd in "LR":
            lo = np.interp(pr["fold." + sd], table[0], table[1]); x = pr["flap." + sd] - lo; k = 5.0
            pr["flap." + sd] = lo + 0.5 * (x + np.sqrt(x * x + k * k)) - np.where(pr["fold." + sd] > 0.985, 0.5 * (np.sqrt(x * x + k * k) - np.abs(x)), 0)      # soft floor
    pr["flap." + far] = pr["flap." + far] + 0 * tuck
    pr["tail_pitch"] = perched * (9 if who == "A" else 5) + C["tail_pitch"] * 0.55 + 0.45 * spring(C["tail_pitch"], 6.0, 0.45) + 0.5 * tail_lag * perched + noise(seed + 40, 11, 1.2) + (sh["tail"] * 0.5 if sh else 0)
    pr["tail_fan"] = np.clip(spring(C["tail_fan"], 7, 0.7), 0, 1)
    pr["crest"] = crest
    pr["breathe"] = np.clip(0.55 * breathe * perched + C["throat"] * 0.9, 0, 1)
    pr["fluff"] = np.clip(C["fluff"] + noise(seed + 41, 16, 0.05) + (sh["fluff"] if sh else 0), 0, 3)
    print("SOLVE", who, "head residual max mm", round(resid.max() * 1000, 2), "at", T[resid.argmax()], "during reach", round((resid * (C["reach"] > 0.95)).max() * 1000, 2))
    return out, pr, beakM


# ------------------------------------------------------------------ writing keys
def grid():
    """sample indices: quarter frames in flight, half frames elsewhere"""
    idx = []
    for i, t in enumerate(T):
        fast = 486 <= t <= 514 or 553 <= t <= 580
        if fast or abs(t * 2 - round(t * 2)) < 1e-6: idx.append(i)
    return np.array(idx)


def new_action(ob, name):
    if ob.animation_data is None: ob.animation_data_create()
    old = bpy.data.actions.get(name)
    if old: bpy.data.actions.remove(old)
    a = bpy.data.actions.new(name); ob.animation_data.action = a
    return a


def write(ob, act, dp, index, vals, idx, group=""):
    fc = act.fcurve_ensure_for_datablock(ob, dp, index=index, group_name=group) if hasattr(act, "fcurve_ensure_for_datablock") else act.fcurves.new(dp, index=index)
    n = len(idx); fc.keyframe_points.clear(); fc.keyframe_points.add(n)
    co = np.empty(2 * n); co[0::2] = T[idx]; co[1::2] = np.asarray(vals)[idx]
    fc.keyframe_points.foreach_set("co", co)
    en = fc.keyframe_points[0].bl_rna.properties["interpolation"].enum_items["LINEAR"].value
    fc.keyframe_points.foreach_set("interpolation", np.full(n, en, dtype=np.int32))
    fc.update()
    return fc


def hide_before(obs, frame, last=None):
    for o in obs:
        for f, h in ((1, True), (frame, False)):
            o.hide_render = h; o.keyframe_insert("hide_render", frame=f)
            o.hide_viewport = h; o.keyframe_insert("hide_viewport", frame=f)
        o.hide_viewport = False; o.hide_render = False
        for fc in rc._fcurves(o):
            if fc.data_path.startswith("hide"):
                for k in fc.keyframe_points: k.interpolation = "CONSTANT"


def bake(rigob, out, pr, name):
    act = new_action(rigob, name); idx = grid(); rt = rigob.pose.bones["root"]
    for k, hi in (("beak", 1.7), ("crest", 1.15), ("fluff", 3.0)):                      # the property's UI max also clamps animation
        if k in rt.keys(): rt.id_properties_ui(k).update(max=hi, soft_max=hi)
    for o in rigob.children_recursive:                                  # the ruffle at f600 goes past the normal fluff range of the rig
        sk = getattr(o.data, "shape_keys", None)
        if sk and "Fluff" in sk.key_blocks: sk.key_blocks["Fluff"].slider_max = 3.0
    for b, arr in out.items():
        pb = rigob.pose.bones[b]; pb.rotation_mode = "QUATERNION"
        base = 'pose.bones["%s"].' % b
        for k in range(3): write(rigob, act, base + "location", k, arr[:, k], idx, b)
        for k in range(4): write(rigob, act, base + "rotation_quaternion", k, arr[:, 3 + k], idx, b)
    for (b, ax), v in pr.pop("_euler").items():
        write(rigob, act, 'pose.bones["%s"].rotation_euler' % b, ax, v, idx, b)
    far, own = pr.pop("_wing"); pb = rigob.pose.bones["wing_1." + far]; pb["own"] = 0.0; pb.id_properties_ui("own").update(min=-2.0, max=2.0)
    write(rigob, act, 'pose.bones["wing_1.%s"]["own"]' % far, 0, own, idx, "wing_1." + far)
    for fc in rigob.animation_data.drivers:
        if fc.data_path == 'pose.bones["wing_1.%s"].rotation_euler' % far and fc.array_index == 2 and "own" not in fc.driver.expression:
            q = fc.driver.variables.new(); q.name = "own"; q.type = "SINGLE_PROP"; q.targets[0].id = rigob; q.targets[0].data_path = 'pose.bones["wing_1.%s"]["own"]' % far; fc.driver.expression = "(" + fc.driver.expression + ") + own"
    for (b, ax), v in pr.pop("_loc").items():
        write(rigob, act, 'pose.bones["%s"].location' % b, ax, v, idx, b)
    for n, v in enumerate(pr.pop("_quill", [])):                      # own lift per crest bone, added to the driver of the rig
        b = "crest_%d" % (n + 1); dp = 'pose.bones["%s"].rotation_euler' % b; pb = rigob.pose.bones.get(b)
        dr = next((d for d in rigob.animation_data.drivers if d.data_path == dp and d.array_index == 1), None)
        if not pb or not dr: continue
        pb["own"] = 0.0
        if "own" not in dr.driver.variables:
            va = dr.driver.variables.new(); va.name = "own"; va.targets[0].id = rigob; va.targets[0].data_path = 'pose.bones["%s"]["own"]' % b; dr.driver.expression = dr.driver.expression + " + own"
        write(rigob, act, 'pose.bones["%s"]["own"]' % b, 0, v, idx, b)
    for p, v in pr.items():
        if p not in rigob.pose.bones["root"].keys(): print("  no control", p, "on", rigob.name); continue
        write(rigob, act, 'pose.bones["root"]["%s"]' % p, 0, v, idx, "controls")


SIGN = {"wing_sweep": -1.0, "tail_pitch": 1.0, "flap": 1.0}


def animate(rigA=None, rigB=None, nest_ctrl=None, ground=None, export=True, tables=None):
    rigA = rigA or bpy.data.objects["BIRD_A_rig"]; rigB = rigB or bpy.data.objects["BIRD_B_rig"]
    dip = ctrl("nest_dip"); res = {}
    for who, ob, perf in (("A", rigA, perf_A), ("B", rigB, perf_B)):
        ob.parent = None; ob.matrix_world = Matrix.Translation(FEET[who]) @ Matrix.Rotation(YAW[who] * D2R, 4, "Z")
        if nest_ctrl:
            # bird rides on the nest. inverse uses the undipped nest position
            ob.parent = nest_ctrl; ob.matrix_parent_inverse = Matrix.Translation(-nest_ctrl.matrix_basis.to_translation()) if False else Matrix.Translation(-Vector(nest_ctrl.get("rest_loc", tuple(nest_ctrl.location))))
        rig = Rig(ob); C = perf()
        C["ground"] = ground
        out, pr, beak = solve(rig, C, who, dip, (tables or {}).get(who))
        for k in list(pr):
            if k in ("_euler", "_loc", "_quill", "_wing"): continue
            s = SIGN.get(k.split(".")[0]);
            if s: pr[k] = pr[k] * s
        bake(ob, out, pr, "S3_" + who)
        res[who] = dict(C=C, out=out, pr=pr, beak=beak, rig=rig)
    if export: export_curves(res["A"])
    return res


def export_curves(r):
    C, pr = r["C"], r["pr"]; fr = list(range(486, 601)); at = lambda a, f: round(float(np.interp(f, T, a)), 4)
    hp = spring(C["h_pitch"], 9.5, 0.75); hy = spring(C["h_yaw"], 9.5, 0.72)
    inside = lambda ks: sorted({round(float(k), 2) for k in ks if 486 < k <= 600})
    fold, flap = pr["fold.R"], pr["flap.R"]; opened = np.clip(1 - fold, 0, 1) * 0.75 + np.clip(flap, -40, 80) / 80 * 0.25
    hk = inside(KEYS[id(C["h_pitch"])]); wk = inside(C["wing_keys"])
    d = {"bird": "A", "range": [486, 600], "fps": 24,
         "note": "Real animation data of bird A, read from the same arrays that are baked on BIRD_A_rig. wing.value = drawable mix of fold.R and flap.R (0 shut .. 1 wide open and up). head.value = head pitch in degrees, + is up. keys = the authored key frames (fractional frames are real).",
         "frames": fr,
         "wing": {"value": [at(opened, f) for f in fr], "fold": [at(fold, f) for f in fr], "flap_deg": [at(flap, f) for f in fr], "keys": [{"f": k, "value": at(opened, k)} for k in wk]},
         "head": {"value": [at(hp, f) for f in fr], "yaw_deg": [at(hy, f) for f in fr], "keys": [{"f": k, "value": at(hp, k)} for k in hk]}}
    os.makedirs(rc.ROOT + "/seat03/out", exist_ok=True); tmp = rc.ROOT + "/seat03/out/.curves.tmp"
    json.dump(d, open(tmp, "w"), indent=1); os.replace(tmp, rc.ROOT + "/seat03/out/curves.json")


# ------------------------------------------------------------------ nest contact, tuft, finishing
def foot_ground(nest):
    """returns ground(who, side, pose, point): height of the nest under a foot, so soles touch the strands wherever it steps"""
    s = bpy.context.scene; s.frame_set(400); dg = bpy.context.evaluated_depsgraph_get()
    from mathutils.bvhtree import BVHTree
    e = nest.evaluated_get(dg); me = e.to_mesh(); mw = nest.matrix_world
    vs = [mw @ v.co for v in me.vertices]; bvh = BVHTree.FromPolygons(vs, [tuple(p.vertices) for p in me.polygons]); e.to_mesh_clear()
    print("NEST verts", len(vs), "z", round(min(v.z for v in vs), 4), round(max(v.z for v in vs), 4)); cache = {}

    def ground(who, side, pose, pt):
        k = (who, side, pose)
        if k not in cache:
            W = Matrix.Translation(FEET[who]) @ Matrix.Rotation(YAW[who] * D2R, 4, "Z"); c = W @ Vector((pt.x, pt.y, 0.06)); zs = []
            for dx in (-0.007, -0.0035, 0, 0.0035, 0.007):
                for dy in (-0.004, 0, 0.004):
                    h = bvh.ray_cast(c + Vector((dx, dy, 0)), Vector((0, 0, -1)), 0.12)[0]
                    if h: zs.append(h.z)
            zs.sort(); z = zs[int(len(zs) * 0.7)] if zs else FEET[who].z
            cache[k] = max(-0.010, min(0.008, z - FEET[who].z))
        return cache[k]
    ground.cache = cache
    return ground


def wing_table(rigob, letter):
    """lowest flap angle (deg) at which the half-folded wing stays outside the body, per fold value. Measured on the real mesh."""
    from mathutils.bvhtree import BVHTree
    s = bpy.context.scene; root = rigob.pose.bones["root"]; kids = [o for o in rigob.children_recursive if o.type == "MESH"]
    wing = [o for o in kids if "wing" in o.name.lower() and o.name.split(".")[1:2] == ["R"]] or [o for o in kids if "wing" in o.name.lower()]
    body = [o for o in kids if "body" in o.name.lower()][:1]
    if not wing or not body: print("WING no meshes", [o.name for o in kids]); return None
    keep = {k: root[k] for k in ("fold.R", "flap.R", "wing_sweep")}; folds = [0.0, 0.25, 0.5, 0.65, 0.8, 0.88, 0.94, 0.98, 1.0]; flaps = [-30, -15, 0, 6, 12, 18, 25, 35, 50]

    def co(o, dg):
        e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices); a = np.empty(3 * n, np.float32); me.vertices.foreach_get("co", a); po = [tuple(p.vertices) for p in me.polygons]; e.to_mesh_clear(); return a.reshape(-1, 3), po

    def inside(fo, fl):
        root["fold.R"], root["flap.R"] = float(fo), float(fl); rigob.update_tag(); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); tot = 0.0; n = 0
        for o in wing:
            c, _ = co(o, dg); c = c[::max(1, len(c) // 500)]
            for v in c:
                h, no, _i, _d = bv.find_nearest(Vector(v)); d = (Vector(v) - h).dot(no); n += 1
                tot += 100.0 if d < 0.0002 else 0.0                       # percent of the wing under the body surface
        return tot / max(n, 1)
    dg = bpy.context.evaluated_depsgraph_get(); c, po = co(body[0], dg); bv = BVHTree.FromPolygons(c.tolist(), po)
    base = inside(1.0, 0.0); T_ = {fo: [inside(fo, fl) for fl in flaps] for fo in folds}
    for k, v in keep.items(): root[k] = v
    out = []
    for fo in folds:
        lim = min(T_[fo]) + (1.5 if fo >= 0.8 else 9.0);        # open wings may sweep low, nearly folded ones may not ok = [fl for fl, v in zip(flaps, T_[fo]) if v <= lim]
        # lowest flap from which everything above is clear
        low = flaps[-1]
        for fl, v in reversed(list(zip(flaps, T_[fo]))):
            if v <= lim: low = fl
            else: break
        out.append(0.0 if fo == 1.0 else low)
    print("WING", letter, "%% under skin when folded %.1f; per fold: (lowest clear flap, [%% under skin at flaps %s])" % (base, flaps), {fo: (lo, [round(v) for v in T_[fo]]) for fo, lo in zip(folds, out)})
    return folds, out


def key_obj(ob, name, locs, quats):
    act = new_action(ob, name); idx = grid(); ob.rotation_mode = "QUATERNION"
    for k in range(3): write(ob, act, "location", k, locs[:, k], idx, "tuft")
    for k in range(4): write(ob, act, "rotation_quaternion", k, quats[:, k], idx, "tuft")
    return act


def animate_tuft(res, tuft, nc):
    """held by B, shared, held by A, pushed into the rim, stays there. Pendulum lag makes it soft."""
    A, B = res["A"]["beak"], res["B"]["beak"]
    pa = np.array([m.translation[:] for m in A]); pb = np.array([m.translation[:] for m in B])
    wA = ch([(486, 0), (617.8, 0), (626.4, 1)])[:, None]
    hold = pb * (1 - wA) + pa * wA
    # in the rim: three pushes, each leaves it deeper
    k = np.array(TUCK[:])
    rimz = ch([(486, 0.008), (643, 0.004), (645, 0.0055), (650.7, 0.005), (653.4, -0.002), (656.6, -0.004), (659.4, 0.0005), (662, 0.0005), (663.6, -0.0022), (664.4, -0.001), (665.1, -0.0026), (665.9, -0.0014), (666.6, -0.003), (667.4, -0.0018), (668.1, -0.0032), (670, -0.0004), (673, 0.0), (680, -0.0003)])
    rim = np.stack([k[0] + ch([(486, 0), (652, 0.001), (667, -0.001)]), k[1] + ch([(486, 0), (667, 0.001)]), k[2] + rimz], 1)
    stay = ch([(486, 0), (641.6, 0), (643.2, 1), (644.4, 1), (647.6, 0.35), (650.4, 0.4), (653.4, 1), (656.8, 1), (660, 0.8), (661.8, 0.8), (663.8, 1), (720, 1)])[:, None]
    pos = hold * (1 - stay) + rim * stay
    vel = np.gradient(pos, DT / rc.FPS, axis=0); acc = np.gradient(vel, DT / rc.FPS, axis=0)
    free = ch([(486, 1), (641, 1), (643, 0.25), (647, 0.6), (652, 0.12), (657, 0.3), (663, 0.05), (720, 0.02)])
    tx = -np.clip(vel * 0.42 + acc * 0.018, -1.25, 1.25)
    ax, ay = spring(tx[:, 0], 4.2, 0.28) * free, spring(tx[:, 1], 4.2, 0.28) * free     # lean of the hanging mass (radians)
    ax2 = spring(tx[:, 0], 2.7, 0.2) * free
    lay = ch([(486, 0), (641, 0), (643, 20), (652, 48), (663.8, 52), (667, 50), (720, 50)])     # laid along the rim
    qs = np.empty((N, 4)); last = None
    for i in range(N):
        fr = (B[i].to_quaternion().slerp(A[i].to_quaternion(), float(wA[i, 0])))
        fwd = fr @ Vector((1, 0, 0)); yaw = math.atan2(fwd.y, fwd.x)
        q = Quaternion((0, 1, 0), -ax[i]) @ Quaternion((1, 0, 0), ay[i]) @ Quaternion((0, 0, 1), yaw * (1 - min(1, lay[i] / 50)))
        q = Quaternion((0, 1, 0), -lay[i] * D2R) @ q
        if last and last.dot(q) < 0: q.negate()
        last = q; qs[i] = q[:]
    ob = tuft; ob.parent = nc; ob.matrix_parent_inverse = Matrix.Translation(-Vector(nc["rest_loc"]))
    key_obj(ob, "S3_TUFT", pos, qs)
    sk = ob.data.shape_keys
    if sk and len(sk.key_blocks) > 1:
        act = new_action(sk, "S3_TUFT_keys"); idx = grid()
        pinch = bump(619, 625.5, 1.5); tug = ch([(486, 0), (618.6, 0), (620.6, 0.6), (622.4, 0.2), (624.9, 1), (626.4, -0.4, "o"), (630, 0)])
        V = {"squash": ch([(486, 0), (641.4, 0), (643.2, 0.45), (647, 0.22), (650.7, 0.25), (653.4, 0.65), (656.8, 0.85), (659.4, 0.55), (663.6, 0.72), (664.4, 0.62), (665.1, 0.76), (665.9, 0.64), (666.6, 0.8), (667.4, 0.66), (668.1, 0.82), (670.6, 0.62), (674, 0.66), (720, 0.66)]) + 0.12 * pinch,
             "sway": np.clip((ax2 - ax) * 1.6 + 0.25 * noise(5, 9, 1) * free, -1, 1),
             "spread": np.clip(0.25 + 0.35 * tug + 0.25 * np.clip(np.linalg.norm(vel, axis=1) / 1.5, 0, 1) + ch([(486, 0), (643, 0.15), (652, 0.35), (667, 0.25), (720, 0.25)]) + 0.06 * noise(8, 7, 1) * free, 0, 1)}
        for n, v in V.items():
            if n in sk.key_blocks:
                sk.key_blocks[n].slider_min = -1; write(sk, act, 'key_blocks["%s"].value' % n, 0, v, idx, "tuft")
            else: print("  tuft has no key", n, [x.name for x in sk.key_blocks])
    res["tuft"] = pos


def finish(res, nc, B):
    """nest rocks under landings and pushes; birds are hidden before they enter"""
    # nest rocks: rotation about its base, degrees. y>0 tips toward screen right
    ry = spring(ch([(486, 0), (504.8, 0), (506.4, -2.6, "o"), (508, -1.0), (569.8, -1.0), (571.4, 2.4, "o"), (573, 0.3), (720, 0.3)]), 3.4, 0.22)
    rx = spring(ch([(486, 0), (504.8, 0), (506.4, 1.5, "o"), (508, 0.7), (569.8, 0.7), (571.4, 0.1, "o"), (573, 0.5), (639.4, 0.5), (640.3, 0.9), (641.4, 0.6), (643.1, 1.2), (645, 0.5), (650.9, 0.5), (653.8, 1.7), (656.8, 2.2), (659.2, 0.4), (663, 0.6), (663.8, 1.2), (664.5, 0.8), (665.3, 1.2), (666, 0.8), (666.8, 1.1), (667.6, 0.8), (668.3, 1.0), (671, 0.6), (720, 0.6)]), 4.2, 0.25)
    act = nc.animation_data.action if nc.animation_data and nc.animation_data.action else new_action(nc, "S3_NEST"); idx = grid(); nc.rotation_mode = "XYZ"
    write(nc, act, "rotation_euler", 0, rx * D2R, idx, "rock"); write(nc, act, "rotation_euler", 1, ry * D2R, idx, "rock")
    for who, f in (("A", 487), ("B", 556)):
        rig = res[who]["rig"].ob; obs = [o for o in rig.children_recursive if o.type != "EMPTY"]
        hide_before(obs, f)
    hide_before([bpy.data.objects["TUFT"]], 556)
