"""Film-wide constants and the master timeline (picture and sound both read it)."""
import os
import zlib

import numpy as np

W, H = 2048, 1152
FPS = 24
SS = 2  # supersampling for inked cels

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
WORK = os.path.join(ROOT, "work")
PLATES = os.path.join(WORK, "plates")
FRAMES = os.path.join(WORK, "frames")
STILLS = os.path.join(ROOT, "stills")

# (name, start seconds, end seconds)
SHOTS = [
    ("s01_sea_of_mist", 0.0, 7.0),
    ("s02_hollow", 7.0, 14.0),
    ("s03_squirrel", 14.0, 18.0),
    ("s04_edge", 18.0, 25.0),
    ("s05_fall", 25.0, 32.0),
    ("s06_into_wind", 32.0, 39.0),
    ("s07_above_mist", 39.0, 44.0),
    ("s08_valley", 44.0, 52.0),
    ("s09_far_branch", 52.0, 62.5),
]
DURATION = SHOTS[-1][2]
NFRAMES = int(round(DURATION * FPS))

# Sync points, in absolute seconds.  The animation and the sound design share them.
EV = dict(
    fade_in_end=2.2,
    wake=9.15,
    stretch=9.9,
    yawn=11.05,
    groom=12.0,
    peek=12.85,
    ear_flick_l=14.55,
    ear_flick_r=14.85,
    blink=15.2,
    leaf_pass=15.75,
    tilt_start=16.25,
    shrink=17.3,
    creep=18.1,
    wiggle=19.6,
    scramble=20.55,
    sunrise=21.35,
    gust=23.15,
    feather_snatch=23.55,
    leap=24.2,
    fall=25.0,
    eyes_open=27.15,
    snap=27.95,
    stillness=30.75,
    updraft=32.0,
    lookup=34.75,
    catch=37.9,
    burst=39.0,
    bank=40.3,
    climax=44.0,
    land=52.35,
    breathe=53.0,
    release=54.65,
    leaf_head=55.90,
    look_up=56.35,
    look_us=56.85,
    paper=57.55,
    ink=58.05,
    seal=59.85,
    tagline=60.15,
    fade_out=62.0,
)


def shot_frames(name):
    for n, a, b in SHOTS:
        if n == name:
            return int(round(a * FPS)), int(round(b * FPS))
    raise KeyError(name)


def shot_at(frame):
    t = frame / FPS
    for n, a, b in SHOTS:
        if a - 1e-6 <= t < b - 1e-6:
            return n, a, b
    return SHOTS[-1]


def seed_of(*parts):
    """Stable seed from any printable parts (never use hash())."""
    return zlib.crc32("|".join(str(p) for p in parts).encode()) & 0x7FFFFFFF


def rng(*parts):
    return np.random.default_rng(seed_of(*parts))
