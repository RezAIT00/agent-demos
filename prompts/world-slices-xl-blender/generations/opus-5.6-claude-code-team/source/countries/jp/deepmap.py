"""Openings of Japan's big deep features (numpy only; read by terrain.py and deep.py). Frame of shared/gen/deepkit.py: x along the face, z up."""
import numpy as np
from a2np import fbm
from deepsd import box, blob, crack, rough, hall, ramp, vault
# ---- entry face: basalt columns with a sea cave, as in Genbudo and Takachiho. x = 690 - r
CX, CW, CH, CB = -8., 25., 35., -128.                                     # cave: middle, half width, height, water level
def ctop(x): return -70. - 15. * (np.abs(x) / 82.) ** 2.4 + 2.2 * fbm(np.asarray(x, float) / 13., np.asarray(x) * 0. + 3, 3, 21)
def basalt(x, z): return rough(np.maximum.reduce([np.abs(x) - 82 + 6 * fbm(z / 14., z * 0., 3, 23), z - ctop(x), CB + .6 - z]), x, z, 1.1, 2.4, 25)
def carch(x): u = np.clip(np.abs(np.asarray(x, float) - CX) / CW, 0, 1); return CB + CH * np.sqrt(1 - u ** 2) * (1 + .10 * fbm(np.asarray(x) / 5., np.asarray(x) * 0., 3, 27))
# ---- exit face: bullet train tunnel over a lava tube, joined by a ventilation shaft and a survey hole. x = r - 715
def tunnel_parts(x, z): return dict(tunnel=box(x, z, -82, 82, -50.6, -41.6), shaft=box(x, z, -39, -33.6, -42.5, -5.2), hole=box(x, z, 10.4, 12.6, -84, -50), tube=blob(x, z, 8, -93, 38, 12.5, 31, .30, .10), side=blob(x, z, -52, -86, 13, 5.5, 33, .3, .12), low=blob(x, z, 58, -101, 17, 6., 35, .3, .12))
def tunnel(x, z): p = tunnel_parts(x, z); return np.minimum.reduce([rough(np.minimum.reduce([p[k] for k in ("tunnel", "shaft", "hole")]), x, z, .25, 1.6, 9), p["tube"], p["side"], p["low"]])
# ---- rim: magma chamber with feeder cracks and a lava fall. x = 26 - r, z = height - 50
LK = -4.8                                                                  # level of the lava
VEINS = [([(-9, 8), (-15, 19), (-12, 30), (-21, 43), (-19, 56)], 1.25), ([(-30, 8), (-37, 24), (-34, 40)], 1.1), ([(-14, 22), (-24, 31), (-27, 42)], .7), ([(11, 9), (18, 20), (15, 32), (24, 47), (30, 58)], 1.1), ([(34, 8), (43, 22), (41, 37), (50, 48)], 1.2), ([(17, 24), (30, 33), (34, 41)], .65), ([(0, 10), (4, 27), (0, 44), (5, 63)], 1.5), ([(2, 38), (-7, 48), (-8, 57)], .6), ([(-46, 0), (-62, 6), (-77, 3)], 1.), ([(46, 3), (62, 9), (74, 19)], 1.)]
FLOW = [(6, -15), (6.8, -21), (5.0, -28), (8.4, -35), (7.0, -43), (10.4, -51), (9.2, -61)]                                             # the feeder below
def magma_parts(x, z): c = blob(x, z, 0, -3., 54, 18.5, 41, .30, .12); v = np.minimum.reduce([crack(x, z, P, w) for P, w in VEINS]) + .25 * fbm(x / 1.5, z / 1.5, 3, 43); return dict(room=c, vein=v, flow=crack(x, z, FLOW, 1.9) + .25 * fbm(x / 1.7, z / 1.7, 3, 44))
def magma(x, z): return np.minimum.reduce(list(magma_parts(x, z).values()))
# ---- the giants (CONTRACT 11), builders in big.py. n = natural cavern, b = built rooms with their depth
NONE = lambda x, z: np.zeros(np.shape(x)) + 99.
BIG = dict(
    superk=dict(n=lambda x, z: hall(np.asarray(x) - 70, z, 40, 25, -230, 45), b=[(lambda x, z: box(x, z, -23, 23, -250, -203), lambda x, z: 4.6 + np.sqrt(np.clip(23. ** 2 - np.asarray(x) ** 2, 0, None))), (lambda x, z: vault(x, z, -28, 28, -204, -198, 10.), 32.), (lambda x, z: vault(x, z, -112, -24, -204, -199.6, 3.), 10.), (lambda x, z: box(x, z, 20, 40, -223, -217.4), 8.)]),
    plates=dict(n=lambda x, z: hall(x, z, 82, 33, -106, 47, .5, 2.4), b=[(lambda x, z: ramp(x, z, 72, -95, 122, -68, 5.), 7.)]),
    flood=dict(n=NONE, b=[(lambda x, z: box(x, z, -88, 90, -206, -187), 40.), (lambda x, z: box(x, z, -126, -96, -212, -132), lambda x, z: 4.6 + np.sqrt(np.clip(15. ** 2 - (np.asarray(x) + 111) ** 2, 0, None))), (lambda x, z: box(x, z, -99, -86, -206, -191), 16.)]),
    steam=dict(n=lambda x, z: hall(x, z, 84, 28, -64, 83, .5, 2.8), b=[(lambda x, z, q=q: box(x, z, q - 1.1, q + 1.1, -44, 16), 2.4) for q in (-46, -14, 18, 50)]),
    dino=dict(n=lambda x, z: hall(x, z, 84, 25, -103, 89, .6, 3.), b=[(lambda x, z: ramp(x, z, -84, -100, -124, -76, 5.), 7.)]))
def bigsd(k): return lambda x, z: np.minimum.reduce([BIG[k]["n"](x, z)] + [rough(g(x, z), x, z, .22, 1.6, 17) for g, _ in BIG[k]["b"]])
DEEP = [dict(side="in", r=690., z=0., sd=basalt, kind="basalt"), dict(side="out", r=715., z=0., sd=tunnel, kind="tunnel"), dict(side="rim", r=26., z=50., sd=magma, kind="magma"),
        dict(side="in", r=610., z=0., sd=bigsd("superk"), kind="superk"), dict(side="in", r=950., z=0., sd=bigsd("plates"), kind="plates"), dict(side="out", r=555., z=0., sd=bigsd("flood"), kind="flood"), dict(side="rim", r=250., z=0., sd=bigsd("steam"), kind="steam"), dict(side="rim", r=-225., z=0., sd=bigsd("dino"), kind="dino")]
