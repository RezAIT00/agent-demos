"""07. Sizes and grips of the props as plain numbers. Read by the asset modules in assets/07/ and by lib/fx_lib.py. Pure Python; keep it small and stable:
every prop of 07 is rebuilt when it changes."""
import random

# ---- the train: length of each part, 0.5 m between them (the same numbers as lib/stage.py)
TRAIN_PARTS = (("loco", 7.2), ("tender", 4.0), ("car1", 7.6), ("car2", 7.6), ("car3", 7.6), ("car4", 7.6))
TRAIN_GAP = 0.5
DRIVE_R, SMALL_R, CAR_R = 0.56, 0.34, 0.40          # wheel radii: driving, front and tender, carriages
CRANK = 0.26                                        # crank radius of the rods
STACK_TOP = (0.0, -2.35, 4.02)                      # mouth of the chimney in the axes of the locomotive (its middle, rail top, front to -Y)
CYLINDER = (1.05, -2.55, 0.62)                      # steam cocks, left side; the right side is mirrored
WHISTLE = (0.28, 1.05, 3.12)
WINDOW = dict(z=1.80, h=0.86, w=1.02)               # the open window in the middle of each carriage, on both sides: sill height above the rail, height, width
CAR_HALF = 1.28                                     # half width of a carriage at the windows


def part_offset(name):
    """Metres from the nose of the locomotive back to the middle of a part."""
    s = 0.0
    for n, ln in TRAIN_PARTS:
        if n == name:
            return s + ln / 2
        s += ln + TRAIN_GAP
    raise KeyError(name)


# ---- presents
def present(i):
    """(width x, depth y, height z) of PRP_present_<i> without the bow; the bow adds present_bow(i)."""
    h = 0.22 + 0.04 * (i * 7 % 6)
    r = random.Random(900 + i)
    kind = ("cube", "flat", "tall", "long")[(i * 5) % 4]
    w, d, k = {"cube": (1.05, 1.0, 1.0), "flat": (1.45, 1.2, 0.72), "tall": (0.82, 0.78, 1.0), "long": (1.65, 0.85, 0.80)}[kind]
    return h * w * r.uniform(0.92, 1.08), h * d * r.uniform(0.92, 1.08), h * k


def present_bow(i):
    return 0.13 * present(i)[2] + 0.02


# ---- hand lantern (origin = top of the ring) and pole (origin = grip)
LANTERN_FLAME = (0.0, 0.0, -0.194)
POLE_WICK = (0.0, -0.09, 0.955)

# ---- sleigh (origin = ground under the seat)
SLEIGH_SEAT_L, SLEIGH_SEAT_R = (0.23, 0.42, 0.56), (-0.23, 0.42, 0.56)
SLEIGH_HITCH = (0.0, -1.02, 0.62)

# ---- skates: height of the blade under the sole, for a foot 0.12 m long
SKATE_LEN, SKATE_BLADE = 0.12, 0.028
