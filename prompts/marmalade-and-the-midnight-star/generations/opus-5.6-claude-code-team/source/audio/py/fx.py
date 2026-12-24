"""All effects from build/cues.json.   python -B fx.py [--shots SH010,SH020] [--list]     -> audio/final/fx.wav, audio/final/ambience.wav (float)

A recipe is a function (k, c, d) -> [(second relative to the cue, sound, dB), ...]; k = Kit, c = the cue, d = its length in seconds if it has `until`.
0 dB means: the loudest 50 ms at -20 dBFS for a sound six metres away. Strength .5 is neutral. Music in the same film lies between -28 and -9 LUFS.
Unknown names are reported and skipped. The film's own fixed moments (FIXED) sound even if nobody registers them."""
import json
import sys
import time
from pathlib import Path

import orchestra                                        # thread limits first  # noqa: F401
import numpy as np
import soundfile as sf
from scipy import ndimage, signal

import hall
import jobs as pool
import sampler
import score
from fx_kit import AUDIO, ROOT, Ear, Kit, clips, edge, env, filt, layers, nrm, place
from tempo import N, SHOTS, SR, f2t

# from this frame on nothing that began earlier may still sound: (frame, seconds of fade). f1201 the star dies; f2167 he lies in the snow and hears nothing
STOPS = [(1201, .004), (2166, .05)]
# no effect that begins in these frames may be louder (dBFS, loudest 50 ms), whatever strength and place a cue brings: the dark square, and the silence in the snow
CEIL = [(1201, 1408, -25), (1236, 1236, -31), (2162, 2176, -34), (2125, 2135, -17)]
HERO = 5.0                                              # semitones: human breaths and gasps up to the size of a small cat
SIZE = {"CRD_05": -5, "CRD_12": -1, "CRD_16": -4, "CRD_17": -5, "CHR_bramble": -7, "CRD_03": 5, "CRD_07": 5, "CRD_14": 5, "CRD_22": 5, "CRD_10": 4, "CRD_13": 3, "CHR_pip": 4, "CHR_hazel": 1}


# ------------------------------------------------------------------ voices of the hero: short, soft, never a word
def trill(k, st=0., d=None, ev="r"):
    return k.c("200336", ev=ev, d=d or .45, st=st, hp=250, a=.01, r=.08)


def breath(k, d=.6, st=HERO, out=True):
    return k.c("398944" if out else "65620", ev=0, d=d, st=st, hp=500, lp=7000, a=.06, r=.25, pre=.05)


def gasp(k, st=HERO, d=.4):
    return k.c("gasp", ev=0, only=("344415", "363586"), d=d, st=st, hp=350, a=.01, r=.12, pre=.06)


def mew(k, st=0., d=.4, bend=0., wob=0.):
    return k.c("cat_meow", only=("64005", "64008", "64010", "64014", "64018", "262314"), st=st, d=d, bend=bend, wob=wob, hp=300, a=.02, r=.12)


def bright(y, by=1.6):
    """A voice through a whole orchestra: more of what lies above 1.4 kHz, where the strings leave room."""
    return (y + by * signal.sosfilt(signal.butter(2, 1400, "high", fs=SR, output="sos"), y, axis=-1)).astype(np.float32)


def flump(k, big=1.0):
    """Soft snow falling on something."""
    return layers((0, k.n(.45 * big, 90, 1700, [(0, 0), (.006, 1), (.09, .45), (.45 * big, 0)]), 0), (.0, k.boom(.4 * big, 48, 45, .28), -2), (.01, k.c("snow_steps", only=("94345", "262699"), ev="r", st=-3, d=.35), -5))[1]


def flutter(k, y, f=8.5, depth=.4):
    """Air that flaps: slow uneven trembling, the same in both ears."""
    m = y.shape[1]; t = np.arange(m) / SR; a = 1 + depth * np.sin(2 * np.pi * f * t + 1.5 * np.sin(2 * np.pi * 2.3 * t + k.r.uniform(0, 6))); y = y.mean(0) * a; return nrm(np.stack([y, y]).astype(np.float32))


def paper(k, d, r0, r1, f0, f1):
    """A paper tube that rolls out: air in little gusts, faster and higher."""
    y = k.sw(d, f0, f1, .9, [(0, 0), (.02, .5), (d * .85, 1), (d, 0)]); m = y.shape[1]; ph = np.cumsum(np.linspace(r0, r1, m)) / SR; return nrm((y * (.12 + .88 * (1 - ph % 1) ** 2)).astype(np.float32))


def pan(y, p):
    """One voice at a place between left (-1) and right (1)."""
    m = y.mean(0); p = (np.clip(p, -1, 1) + 1) * np.pi / 4; return np.stack([m * np.cos(p), m * np.sin(p)]).astype(np.float32) * 1.414


def slow(k, m, lo, hi, every):
    """A gain that wanders between lo and hi, a new place every so many seconds."""
    t = np.arange(m) / SR; x = np.arange(0, m / SR + 2 * every, every); return np.interp(t, x, k.r.uniform(lo, hi, len(x))).astype(np.float32)


# ---- SH100: one front of light, five places. It winds down the tree, strikes the ground, runs up the streets, goes into the forest; then the sky answers with air and voices
SPIRAL = (5274, 4435, 3951, 3322, 2960, 2637, 2217, 1975.5, 1661.2, 1480, 1318.5)             # E major without its fourth and seventh, downwards
STREET = (1318.5, 1480, 1661.2, 1975.5, 2217, 2637, 2960, 3322, 3951, 4435, 5274)              # and up again, one pair of lamps a step


def spiral_air(k, d):
    """The comet's wind: round the tree five times, left and right, faster and further away."""
    y = k.sw(d, 2300, 700, 1.1, [(0, 0), (.12, 1), (d - .12, .8), (d, 0)]).mean(0); u = np.clip((np.arange(len(y)) / SR + 1 / 24) * 24 / 64, 0, 1) ** 1.15; a = 2 * np.pi * 5 * u; g = (.62 + .38 * np.cos(a)) * (1 - .30 * u); p = (.85 * np.sin(a) + 1) * np.pi / 4
    return nrm(np.stack([y * g * np.cos(p), y * g * np.sin(p)]).astype(np.float32))


def forest(k, d):
    """Far trees, one after the other, let go of their snow while the light goes through them."""
    out = np.zeros((2, int((d + 1.2) * SR)), np.float32)
    for i, x in enumerate(np.linspace(0, 1, 13)):
        y = pan(filt(flump(k, k.r.uniform(1., 1.5)), 130, 1500 - 900 * x), k.r.uniform(-.9, .9)); a = int((x * d + k.r.uniform(0, .08)) * SR); q = min(y.shape[1], out.shape[1] - a); out[:, a:a + q] += y[:, :q] * 10 ** ((-9 * x + k.r.uniform(-3, 0)) / 20)
    return nrm(out)


def ah(k, p, d, a=.5, r=.7):
    """Somebody far away holds one note."""
    rs = [x for x in sampler.index()["voice_a"] if abs(x["midi"] - (p if p <= 58 else 56)) <= 3]; x = rs[int(k.r.integers(len(rs)))]; top = 2 ** ((p - x["midi"]) / 12); d = min(d, (x["dur"] - .3) / top); t = np.arange(int(d * SR)) / SR
    cents = (p - x["midi"]) * 100 - x["cents"] + 12 * np.sin(2 * np.pi * k.r.uniform(4.2, 5.2) * t + k.r.uniform(0, 6)) * np.clip(t / .8, 0, 1) + k.r.normal(0, 7); return nrm(edge(filt(sampler.read(x["file"], x["on"] + .08, 2 ** (cents / 1200)), 160, 3600), a, r))


def sky_voices(k, chords, d):
    """[(second, midi notes)] -> a choir as wide as the sky; three voices to a note, nobody together, each chord flows into the next."""
    out = np.zeros((2, int((d + 1.5) * SR)), np.float32)
    for i, (at, ps) in enumerate(chords):
        end = chords[i + 1][0] if i + 1 < len(chords) else d
        for p in ps:
            for q in range(3):
                t0 = max(0, at - .12 + k.r.uniform(0, .3)); left = end + .55 - t0
                while left > .5:                       # high notes use the recordings up faster: they breathe and go on
                    y = ah(k, p, left); g = 10 ** ((-abs(p - 66) * .15 - 3 * k.r.random()) / 20); z = pan(y, k.r.uniform(-1, 1)) * g; s = int(t0 * SR); m = min(z.shape[1], out.shape[1] - s); out[:, s:s + m] += z[:, :m]; got = y.shape[1] / SR
                    if got >= left - .3:
                        break
                    t0 += got - .55; left -= got - .55
    return out


def curtains(k, d, pts):
    """Air of the aurora: two thin veils of high air that open and close by themselves on both sides."""
    y = k.n(d, 3500, 12000, pts, 1); m = y.shape[1]; return nrm(y * np.stack([slow(k, m, .25, 1, .55), slow(k, m, .25, 1, .7)]))


def ice_sings(k, f0=2600., f1=320., d=.42):
    """A lake answers from far away: the high tones run through the ice faster than the low ones, so every knock comes back as a falling 'piu'."""
    m = int((d + .3) * SR); t = np.arange(m) / SR; f = f1 + (f0 - f1) * np.exp(-t / (d * .22)); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * .4)); y[:240] *= np.linspace(0, 1, 240); z = np.zeros((2, m + 1400)); z[0, :m] = y; z[1, 700:700 + m] = y; z[1, :m] += .4 * y; return nrm(z.astype(np.float32))


def alive(k, d, pts):
    """The star itself, while one stands under it: an open fifth that trembles a little."""
    y = k.tone(d, [(293.66, 1), (440, .8), (587.3, .3), (880, .22), (1760, .05)], pts, spread=1.5); return y * slow(k, y.shape[1], .7, 1, .35)


def step(k, c, st=0.):
    who = c.get("who") or ""; s = st + SIZE.get(who, 0) + (3 if c.get("module") == "hero" else 0) + k.r.normal(0, .6)
    y = k.c("snow_steps", only=("187381", "231852", "262699", "379212"), ev="r", d=.26, st=s, hp=140, lp=9000, a=.004, r=.1)
    return y


def crunch(k, d=.2, st=6):
    return k.c("snow_steps", only=("231852", "379212"), ev="r", d=d, st=st, hp=800)


def creak(k, d=.5, st=0., bend=0.):
    y = k.c("95264", ev="r", d=d, st=st, hp=180, lp=6000, a=.03, r=.15, bend=bend); m = 2.5 * np.sqrt((y ** 2).mean()); return nrm((m * np.tanh(y / m)).astype(np.float32))          # wood sticks and slips: round the snaps


def cloth(k, d=.35, st=0.):
    return k.c("cloth", only=("381656", "97167"), ev="r", d=d, st=st, hp=300, lp=6500, a=.05, r=.15)


def whoosh(k, d=.5, st=0., pick=("402194", "402203", "402204", "398608")):
    return k.c("whoosh", only=pick, d=d, st=st, a=.03, r=.2)


def tinkle(k, d, rate=14, lo=2300, hi=6500, shape=None, dec=.25):
    scale = [f for f in (2349.3, 2637, 2960, 3520, 3951, 4698.6, 5274, 5920, 7040) if lo <= f <= hi]
    return k.grains(d, lambda i, x: (k.ring(float(k.r.choice(scale)), .4, ((1, 1), (2.76, .25)), dec), k.r.uniform(-16, 0)), rate, shape)


def crackle(k, d, rate=30, lo=1500, hi=9000, shape=None):
    return k.grains(d, lambda i, x: (k.n(.012, lo, hi, [(0, 1), (.012, 0)]), k.r.uniform(-18, 0)), rate, shape)


def buzz(k, d, f=117., pts=None):
    m = int(d * SR); t = np.arange(m) / SR; gate = np.repeat(k.r.random(m // 480 + 1) > .42, 480)[:m]
    y = signal.square(2 * np.pi * f * t) * gate; y = filt(np.stack([y, np.roll(y, 40)]).astype(np.float32), 350, 5200)
    return nrm(layers((0, nrm(y), 0), (0, k.c("341612", at=float(k.r.uniform(.1, 2.)), d=d, hp=900, lp=5200), -5))[1][:, :m] * env(m, pts or [(0, 0), (.004, 1), (d, .2)]))


def hum(k, d, f=147., pts=None):
    return k.tone(d, [(f, 1), (f * 2.002, .5), (f * 3.001, .22), (f * 4.99, .08)], pts or [(0, 0), (.1, 1), (d, 0)], spread=2.5)


def melody_at(time):
    """What the tune holds at this moment: so that carol singers sing the film's own song."""
    s = _score(); q = [n for n in s.notes if n.track == "vln1" and n.time <= time + .05 < n.time + n.dur + .1]
    return q[-1].pitch if q else 81


_S = []


def _score():
    if not _S:
        _S.append(score.build())
    return _S[0]


def sing(k, pitch, d, st):
    """One small animal sings 'ah' (from the free vocal samples, read faster: small throat)."""
    r = min(sampler.index()["voice_a"], key=lambda r: abs(r["midi"] - (pitch - st)) + k.r.random()); m = int(d * SR); t = np.arange(m) / SR
    c = (pitch - r["midi"]) * 100 - r["cents"] + 18 * np.sin(2 * np.pi * 5.6 * t) * np.clip(t / .3, 0, 1)
    return nrm(edge(filt(sampler.read(r["file"], r["on"] + .05, 2 ** (c / 1200)), 250, 5000), .08, .25))


def thump(k, f, d):
    """A heart inside a chest: a soft swell of low tone, no edge anywhere."""
    return k.tone(d, [(f, 1), (2 * f, .35), (3 * f, .08)], [(0, 0), (.02, .35), (.05, 1), (.10, .7), (d, 0)], glide=-3)


def gallop(k, d):
    return k.loop("322448", d, st=2, hp=300, a=.02, r=.05)


# ------------------------------------------------------------------ the recipes
def whee(k, c, d):
    return [(0, trill(k, 5, .5, 1), 0), (.1, mew(k, 2, .5, bend=5), -5)]


R = {
    # ---- SH010
    "flake_shimmer": lambda k, c, d: [(0, tinkle(k, d or 3, 9, 2900, 7100, [(0, 1), (.6, .8), (1, 0)]), -11), (0, k.c("399538", at=2, d=min(6, (d or 3) + 1), st=5, a=.02, r=1), -13)],
    "cloud_rush": lambda k, c, d: (lambda out: [(0, flutter(k, k.n(.80, 70, 520, [(0, 0), (.12, .8), (.4, 1), (.66, .8), (.80, 0)])), 6),          # f66-82 the lens is inside: cotton wool, close, no height
                                                (.60, k.sw(out, 380, 4200, 1.0, [(0, 0), (out * .5, .5), (out - .04, 1), (out, 0)]), 5), (.62, k.c("407013", at=2, d=out - .02, st=3, a=.3, r=.04), -2), (.55, k.n(out + .05, 40, 160, [(0, 0), (out - .05, 1), (out + .05, 0)]), 2)])(d - .66),
    "reveal": lambda k, c, d: [(0, k.n(1.2, 1500, 9000, [(0, 1), (.12, .4), (1.2, 0)]), -14), (0, k.boom(1.4, 36, 50, 1.1), 0)],
    "train_chuff": lambda k, c, d: [(0, k.n(.17, 220, 3600, [(0, 0), (.012, 1), (.06, .5), (.17, 0)]), -3), (0, k.c("203175", ev="r", d=.2, lp=5000, a=.006, r=.1), -6), (0, k.boom(.14, 60, 30, .1), -10)],
    "train_whistle": lambda k, c, d: [(0, k.c("407394", ev=0, d=1.15, st=2, hp=400, a=.03, r=.3), 3), (0, k.tone(1.2, [(880, 1), (1108.7, .8), (1318.5, .7), (1760, .2)], [(0, 0), (.07, 1), (.8, .9), (1.2, 0)], glide=-.25), -4)],
    "steam_wipe": lambda k, c, d: [(.04, k.c("398077", ev=0, d=.62, a=.26, r=.26, lp=5200), 0), (.04, k.n(.62, 220, 2600, [(0, 0), (.16, .4), (.30, 1), (.40, .7), (.52, .15), (.62, 0)]), 1), (.10, k.n(.5, 60, 260, [(0, 0), (.24, 1), (.5, 0)]), 0)],          # thickest on f208, off the lens by f214
    "gate_whoosh": lambda k, c, d: [(-.70, k.sw(.88, 380, 2300, 1.0, [(0, 0), (.35, .2), (.60, .75), (.70, 1), (.76, .45), (.88, 0)]), 0), (-.16, k.n(.36, 45, 260, [(0, 0), (.16, 1), (.21, .6), (.36, 0)]), -1),
                                    *((-.035, pan(k.n(.13, 300, 3000, [(0, 0), (.035, 1), (.13, 0)]), s), -4) for s in (-1, 1))],          # up to the arch, one stone pier at each ear, and gone before the next "one"
    # what the lens passes in the street, one small sound to a scene, now left, now right
    "sledge_whee": lambda k, c, d: [(0, k.c("333420", ev=0, d=.62, st=8, hp=350, a=.03, r=.25, bend=2), -4)],
    "shop_bell": lambda k, c, d: [(t, k.ring(f, .7, ((1, 1), (2.76, .3), (5.4, .08)), .5), g) for t, f, g in ((0, 2637, -8), (.12, 1975.5, -11), (.21, 2637, -13))],          # a door on the right opens
    "old_couple": lambda k, c, d: [(0, trill(k, -5, .35), -6), (.42, trill(k, -1, .28), -9)],
    "owl_snort": lambda k, c, d: [(0, k.c("126150", ev=2, d=.5, st=0, lp=3500, a=.06, r=.25), -6)],
    "stove_pass": lambda k, c, d: [(0, crackle(k, d, 24, 900, 5200), -8), (0, k.n(d, 160, 900, [(0, 0), (.25, 1), (d - .3, 1), (d, 0)]), -12)],
    "tender_pass": lambda k, c, d: [(0, k.c("199828", at=3, d=.85, st=-5, lp=1400, a=.3, r=.42), 0), (0, k.n(.85, 35, 170, [(0, 0), (.36, 1), (.85, 0)]), 1), (.02, k.c("402074", at=1, d=.8, st=-3, hp=200, lp=4500, a=.28, r=.4), -5)],
    "street_pulse": lambda k, c, d: [(0, k.tone(.24, [(62, 1), (124, .3)], [(0, 0), (.025, 1), (.24, 0)], glide=-3), 0), (.20, k.tone(.2, [(54, 1), (108, .3)], [(0, 0), (.02, 1), (.2, 0)], glide=-3), -5), (-.02, k.grains(.10, lambda i, x: (step(k, c, k.r.uniform(-6, 0)), k.r.uniform(-8, 0)), 50), -5)],          # everybody's boots and hearts, one beat
    "chestnut_pan": lambda k, c, d: [(0, k.c("396428", ev="r", d=.3, st=4, hp=600), -7), (.05, crackle(k, .3, 25), -10), (0, k.ring(1240, .3, dec=.12), -14)],
    "giggle": lambda k, c, d: [(0, k.c("children", only=("184616", "365632", "388252"), ev=0, d=1.0, st=4, hp=300, a=.02, r=.25), -4)],
    "laugh": lambda k, c, d: [(0, k.c("crowd_laugh", only=("242232", "242240"), ev=0, d=1.6, st=3, hp=250, a=.02, r=.4), -3)],
    "laugh_child": lambda k, c, d: [(0, k.c("children", only=("184616", "416703"), ev="r", d=1.3, st=3, hp=300, a=.02, r=.4), -2)],
    "sweep": lambda k, c, d: [(-.05, k.n(.42, 1800, 7500, [(0, 0), (.15, 1), (.42, 0)]), -9), (0, crunch(k, .3, 5), -14)],
    "skate": lambda k, c, d: [(0, k.c("391767", ev="r", d=.32, st=-3, hp=1200, lp=11000, a=.04, r=.15), -7), (0, k.n(.4, 2600, 8500, [(0, 0), (.1, 1), (.4, 0)]), -11)],
    "carol_voice": lambda k, c, d: (lambda p: [(0, sing(k, p - 12, 1.1, 12), -5), (0, sing(k, p, .9, 19), -11), (.0, sing(k, p - 24, 1.1, 0), -9)])(melody_at(f2t(c["frame"]))),
    "footstep_snow": lambda k, c, d: [(-.01, step(k, c), -8)],
    "footsteps_crowd": lambda k, c, d: [(0, k.grains(d or 2, lambda i, x: (step(k, c, k.r.uniform(-4, 5)), k.r.uniform(-9, 0)), 9), -6)],
    "heavy_step": lambda k, c, d: [(-.01, step(k, c, -4), -4), (0, k.boom(.35, 44, 25, .25), -3)],
    "heavy_run": lambda k, c, d: [(j * .3, y, g) for j in range(max(1, int((d or 1.9) / .3))) for y, g in ((step(k, c, -6), -2), (k.boom(.35, 42, 30, .25), -1))],
    "cheer_small": lambda k, c, d: [(0, k.c("333420", ev=0, d=1.1, st=5, hp=300, a=.03, r=.4), -4)],
    "children_cheer": lambda k, c, d: [(.1, k.c("139972", at=.2, d=1.5, st=5, hp=350, a=.08, r=.6), -4), (.12, k.c("397317", ev="r", d=.8, st=4, hp=300, a=.05, r=.4), -7)],
    "snowball_throw": lambda k, c, d: [(-.04, k.c("402657", d=.3, st=1), -5)],
    "snowball_hit": lambda k, c, d: [(0, k.c("94345", ev="r", d=.25, st=4, hp=120), -1), (0, k.n(.18, 400, 6000, [(0, 1), (.18, 0)]), -5)],
    "carrot_pop": lambda k, c, d: [(0, k.tone(.07, [(420, 1), (840, .3)], [(0, 0), (.004, 1), (.07, 0)], glide=9), -3), (0, crunch(k, .15), -8)],
    "snore": lambda k, c, d: [(0, k.c("126150", ev=2, d=1.1, st=-3, lp=3500, a=.35, r=.5), -6)],
    "throw_light": lambda k, c, d: [(-.05, k.c("395368", d=.3, st=2), -7)],
    "cookie_whoosh": lambda k, c, d: [(-.10, k.c("402262", d=.45, st=3, hp=120), 3), (-.05, k.c("402204", d=.6, a=.03, r=.3), -2)],
    "breath_out": lambda k, c, d: [(0, breath(k, .75 * k.r.uniform(.8, 1.15), HERO + k.r.uniform(-1.2, 1.)), -15)],          # one recording for all: never twice the same length and pitch
    "breath_out_slow": lambda k, c, d: [(0, breath(k, 1.3), -19)],
    "flake_lands": lambda k, c, d: [(0, k.ring(4698.6, .9, ((1, 1), (2.76, .2)), .7), -10)],          # one, and only one
    "breath_held": lambda k, c, d: [(.29, breath(k, .22, HERO + 1, False), -25)],          # after the flake, never on it
    "eyes_cross": lambda k, c, d: [(0, trill(k, 6, .16), -13)],
    # ---- SH020
    "sniff": lambda k, c, d: [(0, k.c("218307", ev=0, d=.15, st=HERO, hp=700), -6)] if c["shot"] == "SH020" else [(0, k.c("218307", ev=0, d=.28, st=HERO, hp=700), -6), (.24, k.c("218307", ev=1, d=.22, st=HERO + 1, hp=700), -8)],
    "sniff_small": lambda k, c, d: [(0, k.c("412854", ev=0, d=.3, st=HERO, hp=700, lp=9000), -10)],
    "tickle_in": lambda k, c, d: [(-.125, k.c("65620", ev=0, d=.24, st=HERO + 2 + 2 * (c["strength"] > .5), hp=450, a=.05, r=.04, bend=2), -5), (-.105, mew(k, 6, .16, bend=3), -15)],
    "tickle_out": lambda k, c, d: [(-.16, breath(k, .3, HERO + 2), -9)],          # these three: 09's cue is the frame where the pose is reached, the breath belongs to the way there
    "sigh_relief": lambda k, c, d: [(-.12, k.c("318089", ev=0, d=.42, st=HERO + 1, hp=350, a=.03, r=.15), -7), (-.07, trill(k, 1, .25, 2), -14)],
    "sneeze_ah": lambda k, c, d: (lambda s: [(-.08, k.c("65620", ev=0, d=.2, st=HERO + 5 * s, hp=400, a=.02, r=.02, bend=3), -4), (-.08, mew(k, 3 + 5 * s, .16, bend=3), -9 + 3 * s)])(c["strength"]),
    "sneeze": lambda k, c, d: [(-.004, k.c("221593", ev=0, d=.62, st=HERO, hp=180, a=.001, r=.25, pre=.004), 7), (-.004, k.c("130978", ev=0, d=.5, st=HERO + 3, hp=300, a=.001, r=.25, pre=.004), 3), (0, k.sw(.4, 6500, 900, 1, [(0, 1), (.05, .7), (.4, 0)]), 5),
                               (.015, k.c("64010", ev=0, d=.32, st=-2, bend=-7, hp=250, r=.2), -1), (0, k.boom(.25, 85, 90, .16), -3)],
    "snow_blast": lambda k, c, d: [(.01, k.n(.5, 700, 9000, [(0, 0), (.02, 1), (.14, .4), (.5, 0)]), -4), (.03, k.grains(.42, lambda i, x: (crunch(k, .08, 9), k.r.uniform(-14, 0)), 26, [(0, 1), (1, .05)]), -8)],
    "land": lambda k, c, d: [(-.008, step(k, c, -2), -4), (0, k.boom(.22, 62, 30, .14), -7)],
    "pole_falls": lambda k, c, d: [(0, k.c("13837", ev=0, d=.12, hp=150, lp=1700, st=-3), -7), (0, k.n(.14, 90, 900, [(0, 0), (.008, 1), (.14, 0)]), -8)],          # into snow: a dull tock, no bounce, the hat's snow needs the room
    "snow_trickle": lambda k, c, d: [(0, crackle(k, d or .3, 60, 1800, 7000), -13)],
    "hat_snow_drop": lambda k, c, d: [(-.012, k.n(.34, 70, 620, [(0, 0), (.018, 1), (.07, .55), (.18, .16), (.34, 0)]), 0), (-.012, k.tone(.28, [(66, 1), (132, .25)], [(0, 0), (.02, 1), (.10, .45), (.28, 0)], glide=-4), 0), (0, k.c("snow_steps", only=("94345", "262699"), ev="r", st=-5, d=.2, lp=2200, a=.012, r=.1), -7)],
    "snow_plop": lambda k, c, d: [(0, k.c("405705", ev=0, d=.4, lp=900), -8)],
    "blink_ice": lambda k, c, d: [(-1 / 24, k.c("405634", d=.05, st=12, hp=2500), -14), (4 / 24, k.c("405634", ev=1, d=.05, st=14, hp=2500), -14)],          # f582 and f587, all that moves
    "tail_wind": lambda k, c, d: [(0, k.c("201285", ev="r", d=.16, st=4 + 8 * c["strength"], bend=4, hp=600, lp=6000, a=.03, r=.05), 0), (0, cloth(k, .16, 6), -6)],
    "tail_horn": lambda k, c, d: [(0, paper(k, .27, 46, 92, 480, 3200), 0), (.01, k.tone(.24, [(247, 1), (494, .7), (741, .5), (988, .3)], [(0, 0), (.03, .5), (.20, 1), (.24, 0)], glide=7), -9), (.235, k.c("402657", d=.10, st=-2), -3),
                                  (.42, paper(k, .22, 60, 26, 1500, 420), -9)],          # f562 the tail unrolls like a party horn, f568 it is out, f572 it goes limp
    "paw_wave": lambda k, c, d: [(j / 24, k.c("cloth", only=("381656",), ev="r", d=.16, st=7 + (i % 2), hp=700, lp=6000, a=.06, r=.07), -2 * (i != 0)) for i, j in enumerate((1, 7, 13))],
    "tail_flick": lambda k, c, d: [(-.01, k.c("402657", d=.10, st=6, hp=700), 0), (.02, cloth(k, .10, 7), -6)],
    "blink_soft": lambda k, c, d: [(0, cloth(k, .05, 12), 0), (.09, cloth(k, .05, 10), -3)],
    "soft_drop": lambda k, c, d: [(0, flump(k, .6), -5)],
    "bough_snow": lambda k, c, d: [(0, flump(k, .7), -5), (.03, crackle(k, .28, 50, 1500, 6000, [(0, 1), (1, 0)]), -12)],
    "laugh_far": lambda k, c, d: [(0, k.c("crowd_laugh", only=("242240",), ev=0, d=1.0, st=5, hp=300, lp=2800, a=.05, r=.4), -3)],
    "fur_shake": lambda k, c, d: [(j / 24, k.c("280205", ev="r", d=.085, st=5 + .5 * i, hp=420, a=.014, r=.035), g) for i, (j, g) in enumerate(((.9, -11), (2.4, -5), (4.6, -3), (6.8, -3), (9, -4), (11, -6), (12.7, -11)))]          # his head goes over to the other side
        + [((j + 1.2) / 24, k.c("280205", ev="r", d=.06, st=10 + .5 * i, hp=700, a=.012, r=.03), -11 - i) for i, j in enumerate((2.4, 4.6, 6.8, 9, 11))] + [(0, mew(k, 4, d or .5, wob=1.6), -15)],          # the ears and the coat follow
    "snow_shake": lambda k, c, d: [(0, crackle(k, (d or .5) + .3, 70, 1500, 8000, [(0, 1), (.6, .7), (1, 0)]), -9)],
    "chuckle": lambda k, c, d: (lambda t, g: [(t, trill(k, 3, .2, 1), g - 4), (t + .208, trill(k, 5, .2, 1), g - 6), (t + .417, trill(k, 4, .24, 2), g - 8)])(*((.125, -5) if c["shot"] == "SH020" else (0., 0))),          # shoulders f610, 615, 620
    # ---- SH030-060
    "pole_tap": lambda k, c, d: [(-.006, k.c("13837", ev="r", d=.15, st=5, hp=700), -6), (0, k.ring(2100, .25, dec=.12), -13)],
    "lamp_lit": lambda k, c, d: ([(0, k.c("386385", ev=0, d=.6, st=2 + (0 if c.get("echo") else 1), a=.004, r=.3, lp=6500), -10 - 6 * bool(c.get("echo") or c.get("wave"))), (0, k.ring({"D": 1174.7, "F#": 1480., "A": 1760.}.get(str(c.get("note", "D"))[:2].strip(), 1174.7), .9, ((1, 1), (2.0, .3), (2.76, .2)), .6), -9)]
                                 + ([] if c.get("wave") or c.get("echo") else [(.0, k.c("423809", ev=0, d=.4, st=3, hp=900, lp=6500), -12), (.1, hum(k, 1.6, 146.8, [(0, 0), (.4, 1), (1.6, 0)]), -18)])),
    "cloth_swish": lambda k, c, d: [(-.1, cloth(k, .4), -10), (-.05, k.c("395368", d=.3, st=-1), -13)],
    "paw_take": lambda k, c, d: [(0, k.c("334214", ev="r", d=.16, st=2, hp=400), -12)],
    "hat_tip": lambda k, c, d: [(0, cloth(k, .25, 3), -13)],
    "bite": lambda k, c, d: [(0, k.c("405632", ev=0, d=.14, st=5, hp=700), -4), (.17, crunch(k, .14, 8), -11), (.36, crunch(k, .12, 8), -14)],
    "gasp_cat": lambda k, c, d: [(0, gasp(k), -3), (.03, mew(k, 5, .22, bend=4), -11)],
    "gasp_small": lambda k, c, d: [(0, gasp(k, HERO + 3, .35), -5)],
    "phew": lambda k, c, d: [(0, k.c("340985", ev=0, d=.45, st=2, hp=300), -7)],
    "boxes_wobble": lambda k, c, d: [(j * .13, k.c("334214" if j % 2 else "396428", ev="r", d=.16, hp=200, lp=3500), -6 - abs(2 - j)) for j in range(5)],          # without lp one slice ticks at 9.6 kHz, 2.6 ms, louder than the music
    "boxes_settle": lambda k, c, d: [(0, k.c("215473", ev="r", d=.35, hp=60), -3), (.12, k.c("334214", ev="r", d=.2, hp=300), -9)],
    "jump": lambda k, c, d: [(-.03, cloth(k, .28, 2), -10), (0, k.c("402657", d=.3, st=2), -14)],
    "skate_push": lambda k, c, d: [(-.02, k.c("391767", ev="r", d=.45, st=-7, hp=450, lp=4800, a=.05, r=.22), -4), (0, k.n(.5, 700, 3200, [(0, 0), (.13, 1), (.5, 0)], 1), -10), (.02, k.c("ice", only=("135446",), ev="r", d=.3, hp=700, lp=6000), -12)],
    "skate_spin": lambda k, c, d: [(0, k.n(d or 1, 900, 4200, [(0, 0), (.15, 1), ((d or 1) * .9, .8), (d or 1, 0)], 1), -11), (0, k.sw(d or 1, 700, 1500, 2), -7)],
    "skate_stop": lambda k, c, d: [(-.05, k.n(.4, 700, 4800, [(0, 0), (.05, 1), (.4, 0)], 1), -5), (0, k.grains(.4, lambda i, x: (filt(crunch(k, .06, 7), None, 6000), k.r.uniform(-12, 0)), 30, [(0, 1), (1, 0)]), -7)],
    "hum_proud": lambda k, c, d: [(j * .15, trill(k, (0, 2, 4, 7, 4, 7)[j % 6], .17, 1), -4 - .5 * abs(j - 3)) for j in range(6)],          # he hums to himself, eyes shut, until the foot leaves
    "paw_slip": lambda k, c, d: [(0, k.c("154381", ev=0, d=.3, st=-3, hp=600, lp=6000, bend=4), -7), (0, k.n(.25, 900, 4500, [(0, 0), (.03, 1), (.25, 0)]), -8), (.01, ice_sings(k), -13)],
    "ice_scrabble": lambda k, c, d: [(j * .055 + k.r.uniform(0, .015), k.c("405633" if j % 2 else "405634", ev="r", d=.06, st=k.r.uniform(5, 10), hp=900), -8 - 5 * k.r.random()) for j in range(int((d or .9) / .055))],
    "cat_wobble": lambda k, c, d: [(0, mew(k, 1, .7, bend=-1, wob=1.8), -8)],
    "cloth_grab": lambda k, c, d: [(0, cloth(k, .25, -1), -7)],
    "whimper": lambda k, c, d: [(0, mew(k, 4, .35, bend=-3), -7)],
    "body_bump": lambda k, c, d: [(0, cloth(k, .22, -2), -9), (0, k.boom(.16, 90, 30, .1), -12)],
    "scoop": lambda k, c, d: [(-.05, whoosh(k, .5, 1, ("402194", "402196")), -5), (0, k.n(.4, 1800, 8000, [(0, 0), (.08, 1), (.4, 0)]), -9)],
    "kick_swish": lambda k, c, d: [(0, k.n(.3, 800, 4200, [(0, 0), (.06, 1), (.3, 0)], 1), -3), (0, k.c("405632", ev="r", d=.2, st=4, hp=500, lp=6500), -3)],
    "tail_tug": lambda k, c, d: [(0, mew(k, 5, .22, bend=6), -2)],
    "applause_small": lambda k, c, d: [(0, k.c("241985", at=.4, d=2.4, st=3, lp=6500, a=.15, r=1), -5)],
    "body_flop": lambda k, c, d: [(0, k.c("346692", ev=0, d=.45), 0), (0, flump(k, .8), -2), (.03, ice_sings(k, 1900, 260, .5), -12)],
    "penguin_honk": lambda k, c, d: [(0, k.c("405500", ev=0, d=.5, st=4, hp=250), -5)],
    "breath_awe": lambda k, c, d: [(0, k.c("65620", ev=0, d=.55, st=HERO - 1, hp=350, lp=5000, a=.22, r=.12), -4), (.62, breath(k, .9, HERO - 1), -9)],          # one cat, not a crowd: in, forgets to go on, out
    "tree_glints": lambda k, c, d: [(0, k.grains(d, lambda i, x: (pan(k.ring(float(k.r.choice((2349.3, 2637, 2960, 3520, 3951, 4698.6, 5274))), .7, ((1, 1), (2.76, .2)), .45), k.r.uniform(-1, 1)), k.r.uniform(-7, 0)), 5, [(0, .5), (.6, 1), (.9, .8), (1, 0)]), -11)],          # glass balls turn in the wind while the lens climbs past them
    "star_hum": lambda k, c, d: [(0, alive(k, d, [(0, 0), (1.6, .5), (3.1, 1), (3.2, .15), (3.28, .9), (3.36, .3), (3.5, .85), (3.95, .7), (4., .1), (4.12, .6), (4.62, .5), (4.68, .05), (4.75, .4), (4.95, .05), (5.05, .35), (5.4, .3), (d, .6)]), -15)],          # falters with the light: f1137, then with every sputter
    "hat_catch": lambda k, c, d: [(0, cloth(k, .3, 2), -2), (.05, cloth(k, .2, -2), -6)],
    "baton_tap": lambda k, c, d: [(0, k.c("13837", ev="r", d=.09, st=7, hp=900), -5)],
    "choir_breath": lambda k, c, d: [(j * .02, k.c("65620", ev=0, d=.6, st=s, hp=500, a=.1, r=.15), -9) for j, s in enumerate((2, 5, 7))],
    "star_flicker": lambda k, c, d: [(0, buzz(k, d or .4), 1)],
    "star_sputter": lambda k, c, d: [(0, buzz(k, .2, 117 - 8 * k.r.random()), 1 + 4 * c["strength"]), (0, crackle(k, .25, 50, 900, 5000), -7)],
    "star_flare": lambda k, c, d: (lambda e: [(0, hum(k, e, 176, [(0, 0), (e * .8, 1), (e, 1)]), 3), (0, buzz(k, e, 125, [(0, .3), (e * .8, 1), (e, 1)]), 2)])((d or .33) + .12),          # runs into the cut
    "star_dies": lambda k, c, d: [(.0, k.n(.10, 1500, 10000, [(0, 1), (.10, 0)]), -9), (0, k.tone(2.4, [(294, 1), (441, .5), (588, .25)], [(0, 1), (.5, .4), (2.4, 0)], glide=-26), -7)],
    "glass_crack": lambda k, c, d: [(0, k.c("263931", ev=0, d=.4, st=5, hp=1200), -5), (.05, k.ring(3100, .5, dec=.2), -13)],
    "ember_falls": lambda k, c, d: [(0, crackle(k, d or 2, 7, 2500, 9000, [(0, 1), (1, .1)]), -14)],
    "flame_duck": lambda k, c, d: [(0, k.n(.3, 200, 1500, [(0, 0), (.05, 1), (.3, 0)]), -13)],
    "darkness_sweep": lambda k, c, d: [(0, k.sw(1.3, 1100, 170, 1, [(0, 0), (.3, .35), (.95, 1), (1.3, 0)]), -4), (1.05, filt(k.sw(1.6, 260, 80, .8, [(0, 0), (.25, 1), (1.6, 0)]), None, 420), -5)],          # needles let go of their light from the top to the foot (f1206-1233), then it rolls out through the streets
    "lamp_out": lambda k, c, d: (lambda i: [(i * .012, filt(k.n(.10, 300, 2600, [(0, 0), (.006, 1), (.10, 0)]), None, 2800 - 170 * i), -8 - .5 * i + LAMPS[i]), (i * .012, k.ring(1174.7 * 2 ** (-i / 12), .3, dec=.12), -13 - .8 * i + LAMPS[i])])(min(10, max(0, round((c["frame"] - 1238.1) / .68)))),          # one pair after the other, each lower and further off: the sound of the far ones takes its time. v9: LAMPS, sad, no blow
    "breath_shaky": lambda k, c, d: [(j * .13, k.c("65620", ev=0, d=.15, st=HERO + j, hp=500, a=.04, r=.05), -10 - j) for j in range(3)] + [(.5, breath(k, .6), -15)],
    "lantern_creak": lambda k, c, d: [(0, creak(k, .45, 9, 1), -13), (.02, k.ring(1900, .2, dec=.08), -22)],
    "crowd_gasp": lambda k, c, d: [(0, k.c("264376", ev=0, d=1.5, st=3, lp=6000, a=.05, r=.6, pre=.15), 0), (.05, k.c("363586", ev=0, d=.6, st=2), -10)],
    "crowd_relief": lambda k, c, d: [(0, k.c("324890", ev=1, d=1.6, st=2, lp=5000, a=.2, r=.8), -4)],
    "crowd_ooh": lambda k, c, d: [(0, k.c("324890", ev=0, d=2.4, st=3 + k.r.uniform(-1.5, 1.5), lp=7000, a=.2, r=.8), -2)],
    "crowd_laugh": lambda k, c, d: [(0, k.c("346682", ev=0, d=3.2, st=3, a=.1, r=1.2), 0), (.4, k.c("416703", ev=1, d=2.0, st=2, a=.1, r=.8), -7)],
    # ---- SH070-090
    "breath_tremble": lambda k, c, d: [(j / 6, k.c("398944", ev=0, d=.13, st=HERO + j, hp=500, lp=3600, a=.04, r=.06, pre=.03), -13 - 1.5 * j) for j in range(3)],          # f1317, 1321, 1325: the mouth trembles, no sob
    "breath_nose": lambda k, c, d: [(0, k.c("65620", ev=0, d=.32, st=HERO - 1, hp=700, lp=2400, a=.12, r=.05), -11)],
    "lantern_tick": lambda k, c, d: [(0, k.ring(1900, .09, ((1, 1), (2.31, .5), (3.9, .2)), .03), -12)],          # tin that cools
    "tear_drop": lambda k, c, d: [(0, k.ring(2637, .3, ((1, 1), (2.1, .2)), .12), -17)],
    "ear_flick": lambda k, c, d: [(0, k.c("402657", d=.12, st=8, hp=900), -15)],
    "flame_flare": lambda k, c, d: [(0, k.c("386385", ev=0, d=.5, st=4, a=.02, r=.3), -10)],
    "flame_shrink": lambda k, c, d: [(0, k.n(.25, 250, 1800, [(0, 0), (.04, 1), (.25, 0)]), -14)],
    "gulp": lambda k, c, d: [(0, k.tone(.10, [(300, 1), (600, .3)], [(0, 0), (.02, 1), (.10, 0)], glide=-9), -9), (.09, k.tone(.07, [(240, 1), (480, .3)], [(0, 0), (.01, 1), (.07, 0)], glide=8), -12)],
    "hat_pull": lambda k, c, d: [(0, cloth(k, .3, 1), -8)],
    "breath_in_brave": lambda k, c, d: [(0, k.c("65620", ev=0, d=.6, st=HERO, hp=400, a=.12, r=.06), -6)],
    "breath_in_small": lambda k, c, d: [(0, breath(k, .35, HERO + 1, False), -10)],
    "bough_grab": lambda k, c, d: [(0, k.c("231852", ev="r", d=.2, st=2, hp=600), -7), (0, k.n(.3, 1500, 7000, [(0, 0), (.02, 1), (.3, 0)]), -10)],
    "bough_rustle": lambda k, c, d: [(0, k.grains(.45, lambda i, x: (k.n(.05, 1800, 9000), k.r.uniform(-12, 0)), 28, [(0, .3), (.4, 1), (1, 0)]), -10)],
    "bough_land": lambda k, c, d: [(0, k.c("231852", ev="r", d=.24, st=-1, hp=200), -5), (0, k.n(.35, 900, 6500, [(0, 0), (.01, 1), (.35, 0)]), -8), (.02, creak(k, .35, 4), -13)],
    "garland_boing": lambda k, c, d: [(0, k.tone(.5, [(220, 1), (440, .5), (663, .2)], [(0, 0), (.01, 1), (.5, 0)], glide=5), -9), (0, tinkle(k, .5, 20, 2900, 5300), -13)],
    "bough_crack": lambda k, c, d: [(0, k.c("263925", ev="r", d=.2, st=-2, hp=150, a=.001), 4), (0, k.n(.07, 500, 6000, [(0, 1), (.07, 0)]), 3), (0, k.boom(.2, 90, 60, .1), -2)],
    "branch_creak": lambda k, c, d: [(-.12, creak(k, .5, 2, -2), -2)],
    "branch_snow": lambda k, c, d: [(0, flump(k, 1.2), -3), (.1, crackle(k, 1.2, 50, 1200, 7000, [(0, 1), (1, 0)]), -9)],
    "cat_gasp": lambda k, c, d: [(0, mew(k, 6, .4, bend=5), -3), (0, gasp(k), -4)],
    "cane_catch": lambda k, c, d: [(-.004, k.c("13837", ev=0, d=.2, st=-2, hp=200), 3), (0, k.ring(784, .7, ((1, 1), (2.4, .4), (4.1, .2)), .4), -6), (0, k.c("334214", ev="r", d=.15, hp=400), -5), (0, k.boom(.2, 110, 40, .12), -3)],
    "cane_creak": lambda k, c, d: [(0, creak(k, .5, 6, 2), -8)],
    "whoosh": lambda k, c, d: [(-.15, whoosh(k, .7), -3)],
    "ornament_land": lambda k, c, d: [(0, k.ring(1568, .9, dec=.5), -8), (0, step(k, c), -8)],
    "pant": lambda k, c, d: [(j * .19, breath(k, .17, HERO + (1 if j % 2 else 0), bool(j % 2)), -9) for j in range(max(2, int((d or .55) / .19) + 1))],
    "lantern_door": lambda k, c, d: ([] if c["module"] == "fx" else [(0, creak(k, .6, 12, 2), -11), (.62, k.ring(2400, .25, dec=.1), -16)]),
    "breath_blow": lambda k, c, d: [(0, k.c("340985", ev=0, d=.6, st=HERO, hp=500, a=.05, r=.25), -8)],
    "flame_whoosh": lambda k, c, d: [(0, k.sw((d or .66), 300, 1100, 1.4, [(0, 0), ((d or .66) * .9, 1), (d or .66, 0)]), -8), (0, tinkle(k, d or .66, 12, 2900, 6000), -15)],
    "star_receives_flame": lambda k, c, d: [(0, k.sw(.6, 1700, 300, 1.4, [(0, 0), (.006, 1), (.6, 0)]), 0), (0, k.ring(1174.7, 1.6, ((1, 1), (2.0, .4), (3.01, .2)), 1.0), -7)],
    "forehead_glass": lambda k, c, d: [(0, k.ring(880, .25, ((1, 1), (2.7, .3)), .08), -17)],
    "star_pulse": lambda k, c, d: [(-.02, thump(k, 52, .30), -8 + 5 * (c["frame"] > 1810))] + ([] if c["frame"] > 1810 else [(.17, thump(k, 46, .26), -12), (0, hum(k, .7, 73.4, [(0, 0), (.2, 1), (.7, 0)]), -20)]),          # the second beat stays half: f1825 is its answer
    "sigh_sad": lambda k, c, d: [(0, k.c("318089", ev=0, d=.8, st=HERO - 1, hp=350, a=.05, r=.35), -13)],
    # ---- SH100-160
    "star_ignites": lambda k, c, d: [(0, k.boom(3.2, 38, 95, 1.9), 6), (0, k.n(.25, 600, 14000, [(0, 1), (.05, .5), (.25, 0)]), 6), (0, k.sw(3.4, 6500, 700, .7, [(0, 1), (.4, .5), (3.4, 0)]), 5), (0, k.c("386385", ev=0, d=.75, st=-7, a=.002, r=.3), 2), (.05, tinkle(k, 2.6, 30, 2300, 7100, [(0, 1), (1, 0)]), -4)],
    "comet_spiral": lambda k, c, d: [(0, spiral_air(k, d or 2.6), 0)],
    "wind_hit": lambda k, c, d: [(0, k.c("402238", ev=0, d=1.8, a=.04, r=.8), 1)],
    "cloth_flap": lambda k, c, d: [(j * .085, k.c("280205", ev="r", d=.10, st=5, hp=120), -5 - 8 * j / 17 + k.r.uniform(-2, 1)) for j in range(max(2, int((d or 1.4) / .085)))],
    "bulbs_wake": lambda k, c, d: (lambda i, a: [(0, pan(k.ring(SPIRAL[min(10, i * 10 // 23 + (0, 2, 1, 3, 0)[i % 5] // 2)], .55, ((1, 1), (2.0, .25), (2.76, .2)), .26), .85 * np.sin(a)), -4 - .24 * i), (.005, pan(crackle(k, .10, 90, 4000, 12000, [(0, 1), (1, 0)]), .85 * np.sin(a)), -12 - .28 * i)])(int(c.get("step", 0)), np.arctan2(c["pos"][0], -c["pos"][1])),
    "cat_oh": lambda k, c, d: [(0, bright(mew(k, 6, .19, bend=5)), 0)],          # f1839, one eye is open: "oh?", tiny, done before he laughs
    "cat_laugh": lambda k, c, d: [(j * .19, bright(trill(k, (3, 4, 6, 7, 5)[j], .2, 1)), (-4, 1, 6, 5, 1)[j]) for j in range(5)] if c["shot"] == "SH100" else [(j * .19, trill(k, (4, 6, 5, 7)[j % 4], .2, 1), -2 - j) for j in range(max(3, min(5, int((d or .8) / .19))))],
    "wave_hits_ground": lambda k, c, d: [(0, k.boom(1.3, 40, 55, .9), 0), (0, k.n(.9, 250, 3800, [(0, 0), (.015, 1), (.2, .35), (.9, 0)]), -4), (.01, flump(k, 1.4), -1)],
    "street_lamp": lambda k, c, d: (lambda i, s: [(0, pan(k.ring(STREET[i] * (1 if s < 0 else 1.0035), .8, ((1, 1), (2.0, .3), (2.76, .25)), .4), s * (.85 - .05 * i)), -.75 * i), (-.01, pan(k.n(.09, 350, 1700, [(0, 0), (.012, 1), (.09, 0)]), s * (.85 - .05 * i)), -9 - .8 * i)])(int(np.clip(round((-c["pos"][1] - 28) / 6), 0, 10)), -1. if c["pos"][0] < 0 else 1.),
    "wave_rush": lambda k, c, d: [(0, k.sw(1.75, 480, 1900, .8, [(0, 0), (.22, 1), (1.1, .7), (1.75, 0)]), 0), (.05, k.grains(1.5, lambda i, x: (crunch(k, .07, 8), k.r.uniform(-12, 0)), 34, [(0, 1), (1, .2)]), -9),          # up the streets, f1890-1930
                                  (1.55, filt(k.sw(2.7, 950, 230, .8, [(0, 0), (.6, 1), (1.6, .5), (2.7, 0)]), None, 1500), -4), (1.75, forest(k, 2.1), -7), (1.8, filt(tinkle(k, 2.4, 26, 3500, 7100, [(0, .2), (.25, 1), (1, .05)]), None, 6000), -12)],          # into the forest, f1930-1985
    "aurora_erupts": lambda k, c, d: (lambda v: [(0, v * env(v.shape[1], [(0, .10), (1.2, .22), (2.8, .5), (3.9, 1), (4.9, 1), (5.7, .45), (6.7, 0)]), 0), (0, curtains(k, 6.4, [(0, 0), (1.2, .2), (2.6, .55), (3.9, 1), (5.0, .9), (6.4, 0)]), -13)])(
        nrm(sky_voices(k, [(0, (52, 59, 64, 68, 71)), (28 / 24, (49, 56, 64, 68, 73, 76)), (76 / 24, (47, 54, 59, 63, 66, 71, 75))], 5.2))),          # E, C sharp minor, B: the chords of bars 40 to 42; strongest when the picture hangs still under the burning sky
    "crowd_cheer": lambda k, c, d: [(at, y * env(y.shape[1], [(0, 1), (2.3 - at, 1), (3.7 - at, .3), (9, .2)]) if c["shot"] == "SH100" else y, g) for at, y, g in ((0, k.c("264377", at=.5, d=6.5, st=2, a=.25, r=3), 5), (.2, k.c("267248", ev=0, d=3.5, st=4, a=.1, r=1.5), 2), (.35, k.c("403057", ev=0, d=3, st=3, a=.1, r=1), 0), (.8, k.c("139972", at=.3, d=5, st=2, a=.5, r=2.5), 0))],          # f1897: the sky gets the last word
    "slide_garland": lambda k, c, d: [(0, k.sw(d or 4.6, 650, 1500, 1.4, [(0, 0), (.4, .7), ((d or 4.6) * .95, 1), (d or 4.6, 0)]), -1), (0, k.c("392055", at=1, d=d or 4.6, st=-9, hp=300, lp=6000, a=.3, r=.2), -10)],
    "stardust_tail": lambda k, c, d: [(0, tinkle(k, d or 4.6, 22, 2300, 7100), -9)],
    "cat_whoop": whee,
    "whoop_small": whee,
    "body_roll": lambda k, c, d: [(0, whoosh(k, .6, 2), -7)],
    "paws_on_garland": lambda k, c, d: [(0, k.c("334214", ev="r", d=.15, hp=300), -9), (0, tinkle(k, .3, 20), -14)],
    "uh_oh": lambda k, c, d: [(0, mew(k, 3, .16), -7), (.2, mew(k, 0, .22, bend=-2), -8)],
    "kicker": lambda k, c, d: [(0, k.tone(.35, [(196, 1), (392, .5), (590, .3)], [(0, 0), (.006, 1), (.35, 0)], glide=9), -3), (0, k.c("402238", ev=0, d=1.0, st=2, a=.02, r=.5), -4)],
    "whoosh_arms": lambda k, c, d: [(-.1, k.c("402196", d=.5, st=-3), -3)],
    "snow_impact": lambda k, c, d: [(0, flump(k, 1.4), 9), (0, k.c("405705", ev=0, d=.6, a=.001), 5), (0, k.c("94347", ev="r", d=.4, st=-2), 3)],
    "snow_burst": lambda k, c, d: [(.02, k.n(.45, 400, 6500, [(0, 0), (.02, 1), (.15, .3), (.45, 0)]), -2), (.1, crackle(k, .4, 55, 1200, 7000, [(0, 1), (1, 0)]), -8)],
    "snow_flop": lambda k, c, d: [(0, flump(k, .8), -4)],
    "ear_pop": lambda k, c, d: [(0, k.tone(.055, [(520, 1), (1040, .3)], [(0, 0), (.003, 1), (.055, 0)], glide=10), -7)],          # dry as a cork, nothing around it
    "thumb_pop": lambda k, c, d: [(0, k.tone(.06, [(700, 1), (1400, .3)], [(0, 0), (.003, 1), (.06, 0)], glide=11), -6)],          # higher than the ear: here I am
    "pile_on": lambda k, c, d: [(j * .2, y, g) for j in range(4) for y, g in ((flump(k, .7), -3 - j), (k.c("children", only=("184616", "365632"), ev="r", d=.5, st=3), -10))],
    "dance_steps": lambda k, c, d: [(0, k.grains(.10, lambda i, x: (step(k, c, k.r.uniform(-3, 4)), k.r.uniform(-8, 0)), 40), -10)],
    "waltz_floor": lambda k, c, d: [(q * 2 / 3 + .01, k.grains(.13 if q else .16, lambda i, x: (step(k, c, k.r.uniform(-5, 4)), k.r.uniform(-9, 0)), 75 if q else 130), -7 * (q > 0)) for q in range(3)] + [(0, k.boom(.3, 48, 26, .22), -5),
                                    (.12, k.grains(1.0, lambda i, x: (cloth(k, .3, k.r.uniform(0, 6)), k.r.uniform(-10, 0)), 16, [(0, .3), (.35, 1), (1, .15)]), -4)],          # bars 47-52, all of them dance: boots on ONE, tiptoe on two and three, skirts swing through; sounds from every side
    "waltz_laugh": lambda k, c, d: [(0, k.c("crowd_laugh", only=("242232", "242240"), ev="r", d=1.3, st=k.r.uniform(2, 6), hp=300, a=.06, r=.6), 0), (.35, k.c("children", only=("184616", "416703", "365632"), ev="r", d=.9, st=k.r.uniform(2, 5), hp=350, a=.04, r=.4), -5)],
    "skirt_swish": lambda k, c, d: [(-.1, cloth(k, .6), -11)],
    "baton_clatter": lambda k, c, d: [(j * w, k.c("13837", ev="r", d=.12, st=6, hp=700), -5 - 3 * j) for j, w in enumerate((0, .11, .10, .09))],
    "firework_launch": lambda k, c, d: [(0, k.c("fireworks", only=("140721", "140723"), ev=0, d=1.05, st=-2, a=.05, r=.15), 1)],
    "firework_burst": lambda k, c, d: [(0, k.boom(1.6, 46, 80, 1.0), 14), (-.002, (lambda y: y * env(y.shape[1], [(0, 1), (.28, .6), (.36, .22), (.85, .08), (1.1, 0), (3, 0)]))(k.c("fireworks", only=("335983", "349820"), ev=0, d=1.4, st=-3, a=.001, r=.2)), 12)] + {          # the recordings go on banging: one picture, one bang
        "paw": lambda: [(.12, crackle(k, 1.4, 40, 1800, 9000, [(0, .3), (.3, 1), (1, 0)]), 3), *((.12 + .085 * j, pan(layers((0, k.boom(.10, 130, 150, .05), -3), (0, k.n(.05, 600, 5000, [(0, 1), (.05, 0)]), 0))[1], -.6 + .4 * j), 4) for j in range(4))],          # the pad, then four toes
        "snowflake": lambda: [(.08, tinkle(k, 1.9, 42, 2900, 7100, [(0, 1), (.3, .7), (1, 0)], .4), 6), (.12, crackle(k, 1.6, 40, 3000, 9000, [(0, .3), (.3, 1), (1, 0)]), 0)],          # rains ice
        "star": lambda: [(.05, k.boom(2.2, 34, 40, 1.6), 9), (.10, k.sw(2.4, 5200, 800, .9, [(0, 0), (.15, 1), (2.4, 0)]), 4), (.15, crackle(k, 2.2, 60, 1800, 9000, [(0, .3), (.25, 1), (1, 0)]), 5)]}.get(c.get("shape"), lambda: [(.12, crackle(k, 1.6, 45, 2200, 11000, [(0, .3), (.3, 1), (1, 0)]), 4)])(),
    "cat_ha": lambda k, c, d: [(0, trill(k, 7, .17, 1), 0), (.15, trill(k, 4, .30, 1), -2)],          # the voice of cat_laugh, thrown up once
    "hop_land": lambda k, c, d: [(0, cloth(k, .18, 4), -10), (0, k.tone(.10, [(150, 1), (300, .4)], [(0, 0), (.004, 1), (.10, 0)], glide=-4), -8)],
    "scarf_paw": lambda k, c, d: [(-.05, filt(cloth(k, .55, -3), None, 2800), -12)],
    "sleigh_bells": lambda k, c, d: [(0, k.c("bells", only=("369506", "261006", "235465"), ev="r", d=.35, hp=1500), -8)],
    "hoof_air": lambda k, c, d: [(0, k.n(.10, 120, 900, [(0, 0), (.01, 1), (.10, 0)]), -11)],
    "yawn_small": lambda k, c, d: [(-.04, k.c("422653", ev=0, d=1.14, st=HERO + 3, hp=250, a=.12, r=.10, pre=.25), -9), (1.12, k.tone(.05, [(330, 1), (660, .3)], [(0, 0), (.006, 1), (.05, 0)], glide=-5), -24)],          # f2805 to 2832, far too big for him, shut with a little smack
    "pip_shiver": lambda k, c, d: [(j / 8, k.c("65620", ev=0, d=.10, st=11 + j, hp=900, a=.03, r=.04), -14 - 2 * (j != 1)) for j in range(3)],
    "pip_sigh": lambda k, c, d: [(0, k.c("398944", ev=0, d=.7, st=10, hp=500, lp=3200, a=.12, r=.35, pre=.05), -15)],
    "pip_hm": lambda k, c, d: [(0, k.tone(.16, [(620, 1), (1240, .35), (1860, .12)], [(0, 0), (.03, 1), (.10, .7), (.16, 0)], glide=4), -20)],
    "pip_start": lambda k, c, d: [(0, k.c("65620", ev=0, d=.16, st=11, hp=700, a=.03, r=.05), -13)],
    "lean_in": lambda k, c, d: [(-.35, cloth(k, .5, 1), -14), (0, k.tone(.16, [(88, 1), (176, .3)], [(0, 0), (.02, 1), (.16, 0)], glide=-2), -15)],
    "cloth_soft": lambda k, c, d: [(-.05, filt(cloth(k, .8, -2), None, 3500), -12)],
    "breath_sleep": lambda k, c, d: [(0, k.c("65620", ev=0, d=1.15, st=7, hp=500, lp=4500, a=.5, r=.3), -16), (1.45, k.c("398944", ev=0, d=1.35, st=9, hp=450, lp=3200, a=.15, r=.8, pre=.05), -15)],          # Pip: in, a rest, out
    "purr": lambda k, c, d: [(0, k.loop("126151", d or 4, st=1, lp=5000, a=.6, r=1), -11)],
    "snow_hush": lambda k, c, d: [(0, k.grains(d or 12, lambda i, x: (k.n(.018, 1800, 7500, [(0, 0), (.003, 1), (.018, 0)]), k.r.uniform(-14, 0)), 7), -21), (0, k.n(d or 12, 900, 5000, [(0, 0), (1.5, 1), ((d or 12) - 1.5, 1), (d or 12, 0)], 1), -25)],          # flakes on wool and on tiles, one by one
    "globe_swirl": lambda k, c, d: [(0, k.sw(2.1, 350, 1500, 1, [(0, 0), (1.55, 1), (2.1, 0)]), -2), (1.45, pan(k.sw(1.9, 1800, 5200, 1.2, [(0, 0), (.4, 1), (1.9, 0)]), 0), -9)],          # snow round the listener becomes snow in a ball of glass: f3073 lies in the middle of the change
    "glass_gleam": lambda k, c, d: [(-.45, k.tone(2.2, [(1174.7, 1), (2349.3, .35), (3524, .08)], [(0, 0), (.45, 1), (.8, .7), (2.2, 0)], spread=1.2), -14)],          # a wet finger on a glass, begins before the join and ends after it
    "toy_chuff": lambda k, c, d: [(0, k.n(.05, 2200, 8000, [(0, 0), (.006, 1), (.05, 0)]), -31 + 6 * (3128 < c["frame"] < 3156))],          # the same train, as long as a finger
    "globe_shimmer": lambda k, c, d: [(0, tinkle(k, d or 2.4, 9, 2900, 7100, [(0, .1), (.2, 1), (1, 0)]), -20)],
    "wink": lambda k, c, d: [(0, k.c("402657", d=.1, st=9, hp=1000), -20)],
    "cat_hum": lambda k, c, d: [(j * .22, trill(k, (0, 4, 2, 5)[j % 4], .24, 1), -11) for j in range(max(2, min(8, int((d or .9) / .22))))],
    "purr_question": lambda k, c, d: [(0, trill(k, 2, .4, 0), -7), (.15, mew(k, 2, .25, bend=5), -12)],
    "cat_wow": lambda k, c, d: [(0, gasp(k, HERO, .4), -7), (.08, mew(k, 1, .5, bend=-2, wob=.3), -9)],
    "seat_thump": lambda k, c, d: [(0, k.c("389999", ev=0, d=.3, lp=2500), -7), (0, creak(k, .3, 3), -14)],
    "footstep_wood": lambda k, c, d: [(0, k.c("13837", ev="r", d=.12, st=2, hp=120, lp=3500), -11), (0, k.boom(.12, 120, 30, .06), -17)],
    "paw_on_wood": lambda k, c, d: [(0, k.c("13837", ev="r", d=.10, st=4, hp=250, lp=5000), -11)],
    "title_stroke": lambda k, c, d: [(0, k.sw(.5, 2200, 5000, 2), 3), (0, tinkle(k, .5, 26), 3)],
    "title_write": lambda k, c, d: [(0, tinkle(k, d or 2, 45, 2300, 7100), 9), (0, k.n(d or 2, 3000, 12000, [(0, 0), (.1, 1), (d or 2, .5)]), -2)],
    "title_done": lambda k, c, d: [(0, tinkle(k, 1.6, 30, 2900, 7100, [(0, 1), (1, 0)]), 7), (0, k.ring(2349.3, 1.8, ((1, 1), (2.0, .4), (3.0, .2)), 1.2), 3)],
}
PIP = (-12.4, -26.8, 7.9)
# planned by 10 and 09 but perhaps not registered yet: they sound unless a cue of the same name lies within 20 frames
FIXED = [(1139, "crowd_gasp", (-4, -9, 1), .3, None), (1236, "crowd_gasp", (0, -8, 1), .6, None), (1587, "crowd_gasp", (0, -12, 1), .5, None), (1624, "crowd_relief", (0, -12, 1), .4, None), (1897, "crowd_cheer", (0, -14, 1), 1., None),
         (1910, "laugh_child", (-5, -16, 1), .4, None), (1938, "laugh_child", (4, -17, 1), .4, None), (2062, "crowd_ooh", (0, -10, 1), .6, None), (2179, "crowd_laugh", (3, -15, 1), .7, None), (2806, "yawn_small", (-12, -27, 8.5), .5, None),
         (2930, "breath_sleep", (-12, -27, 8.5), .4, None), (643, "children_cheer", (-6, -46, 1), .35, None), (691, "children_cheer", (5, -42, 1), .4, None), (739, "children_cheer", (-5, -36, 1), .45, None),
         (787, "children_cheer", (5, -31, 1), .5, None), (915, "applause_small", (-4, -120, 0), .5, None), (3169, "wink", (0, -60, 60), .4, None),
         (2733, "pip_shiver", PIP, .5, None), (2781, "pip_sigh", PIP, .5, None), (2837, "pip_hm", PIP, .5, None), (2860, "pip_start", PIP, .5, None), (2914, "lean_in", PIP, .5, None), (3073, "glass_gleam", (0, 0, .2), .5, None),
         # the last flame: trembling breath, three ticks of the lantern, each later than the last, snow until f1408; then nothing at all until the idea
         (1317, "breath_tremble", (0, -14.4, .78), .5, None), (1414, "breath_nose", (0, -14.4, .85), .5, None), (1299, "snow_hush", (0, 0, 0), .5, 1408), *((f, "lantern_tick", (.33, -14.25, .25), .5, None) for f in (1306, 1340, 1402)),
         (1839, "cat_oh", (1.35, 0, 24.55), .5, None), (2403, "cat_ha", (.57, 9.67, .9), .5, None), (2577, "hop_land", (37.9, 8.6, 18), .5, None), (2905, "scarf_paw", (-12.1, -27, 8.1), .5, None),
         (1036, "tree_glints", (0, -4, 14), .5, 1136), (1062, "star_hum", (0, 0, 20), .5, 1202),
         *((2209 + 48 * i, "waltz_floor", (0, 0, 0), (.25, .35, .45, .5, .6, .65)[i], None) for i in range(6)), *((f, "waltz_laugh", p, s, None) for f, p, s in ((2246, (-7, 6, 1), .35), (2283, (7, 4, 1), .4), (2338, (-8, 2, 1), .45), (2372, (8, 8, 1), .5), (2425, (-6, 10, 1), .5), (2455, (7, 0, 1), .55), (2474, (-8, 5, 1), .55))),
         # set by hand to the acting of SH010 and SH020
         (205, "tender_pass", (-3, -181, 7), .5, None), (281, "gate_whoosh", (0, -95, 3), .5, None), (291, "sledge_whee", (-2.4, -79.8, .8), .5, None), (305, "shop_bell", (4.2, -75.2, 2.2), .5, None), (314, "old_couple", (-2, -69.4, .9), .5, None),
         (345, "owl_snort", (-4.2, -59, 1), .5, None), (357, "stove_pass", (-3, -48.3, 1.1), .5, 380), *((257 + 16 * i, "street_pulse", (0, 0, 0), s, None) for i, s in enumerate((.2, .3, .38, .45, .5, .5, .5, .45, .4, .32, .22))),
         (531, "blink_soft", (0, -15, .7), .4, None), (537, "tail_wind", (0, -14.5, .5), .35, None), (546, "tail_wind", (0, -14.5, .5), .42, None), (554, "tail_wind", (0, -14.5, .5), .5, None), (562, "tail_horn", (.2, -14.3, .5), .5, None),
         (608, "paw_wave", (0, -14.9, .6), .5, None), (617, "tail_flick", (.2, -14.3, .5), .5, None)]
# heard in the way of something more important: a breath into the flake, one doubled by a sigh, one into the beat of nothing after the sneeze
HUSH = {("breath_shaky", 1259), ("breath_out", 1260), ("breath_out", 1290), ("breath_tremble", 1317), ("breath_shaky", 1360), ("breath_nose", 1414), ("breath_out", 1658), ("breath_shaky", 1745), ("sigh_sad", 1803),          # v9, in the dark: only the breaths one also sees and that can only be his (f1433, 1630, 1699, 1757)
        ("breath_out", 1316), ("breath_out", 1346), ("breath_out", 1380), ("breath_out", 1438), ("ear_flick", 1409), ("ear_flick", 1413), ("breath_in_small", 1415),          # SH070: less
        ("breath_out", 1700), ("breath_out", 1705), ("breath_out", 1710), ("breath_out", 1747), ("breath_out", 1758), ("breath_out", 1804),          # SH090: doubled by a pant, a blow, a sigh; from f1763 he holds his breath
        ("breath_out", 441), ("breath_out", 530), ("breath_out", 574), ("footstep_wood", 3073)}
FAMILY = [("cat_", "cat_laugh"), ("breath", "breath_out"), ("crowd", "crowd_ooh"), ("step", "footstep_snow"), ("whoosh", "whoosh"), ("cloth", "cloth_swish"), ("land", "land"), ("creak", "cane_creak"), ("gasp", "gasp_small"), ("snow", "snow_trickle")]


def recipe(name):
    """The recipe of a name, or that of its family, or nothing."""
    return R.get(name) or next((R[v] for k, v in FAMILY if k in name), None)


# the smallest sound of the film: from f435 on everything else goes back to a tenth, and returns with the crossed eyes
ASIDE = {"SH010": ([435, 446, 464, 480], [1, .1, .1, .7], {"flake_lands", "breath_held", "eyes_cross"}),
         "SH050": ([1020, 1050, 1066, 1137], [1, .7, .5, .4], {"star_hum", "tree_glints", "star_flicker", "crowd_gasp", "choir_breath", "breath_awe", "hat_catch"}),          # they have arrived and sing: the snow under them is quiet
         "SH110": ([2176.5, 2177, 2180, 2181.5, 2186, 2191], [1, .03, .03, 1, 1, .6], {"ear_pop", "thumb_pop", "cat_laugh"}),          # the thumb is alone; they laugh when he jumps; the heap of friends may not be as loud as the star
         "SH090": ([1766, 1774, 1776.8, 1777], [1, .35, .35, 1], {"star_receives_flame"}),          # his breath ends before the flame goes in: heard by the gap, not by loudness
         "SH130": ([2648, 2690], [1, .12], set()),
         "SH150": ([2985, 3040, 3070, 3080], [1, .5, .12, 0], {"globe_swirl", "glass_gleam"})}          # twelve puffs a second: the train flies off, the lullaby must find quiet
CLOSE = {"cloud_rush", "steam_wipe", "reveal", "flake_shimmer", "cookie_whoosh", "globe_swirl", "title_stroke", "title_write", "title_done", "wave_rush", "darkness_sweep", "aurora_erupts", "star_ignites", "street_pulse", "waltz_floor", "bulbs_wake", "comet_spiral", "street_lamp", "wave_hits_ground", "toy_chuff", "glass_gleam", "snow_hush", "tree_glints", "star_hum", "gate_whoosh", "ear_pop", "thumb_pop"}
# how much room such a sound brings along (the others .12): the further the light has run
WET = {"ear_pop": .01, "thumb_pop": .01, "wave_hits_ground": .35, "street_lamp": .4, "wave_rush": .5, "aurora_erupts": .7, "comet_spiral": .2, "bulbs_wake": .3}          # around the listener, distance does not count
SKIP_WITH = {"snow_plop": "hat_snow_drop"}


# cues that 00 has moved before their owner has: (name, old frame): new frame. Has no effect any more as soon as the owner's list follows
MOVE = {}
# cues that got the same slice of a recording as the one just before them: another throw of the dice
REROLL = {("footstep_snow", 664): 1, ("footstep_snow", 748): 1, ("footstep_snow", 790): 1, ("footstep_snow", 809): 1, ("jump", 1509): 1, ("bough_land", 1531): 1, ("heavy_step", 2110): 2, ("giggle", 2349): 1}
# beds whose recording fades out at its end: seconds to leave out there (number of the bed)
FADES = {14: 1.6}


def dice(name, frame, q):
    n = REROLL.get((name, round(frame)), 0); return [sum(map(ord, name)), int(frame * 10), q] + ([n] if n else [])


def cues():
    cs = json.loads((ROOT / "build" / "cues.json").read_text())
    for c in cs:
        c["frame"] = MOVE.get((c["name"], round(c["frame"])), c["frame"])
    real = [(c["name"], c["frame"]) for c in cs]
    for f, name, pos, strength, until in FIXED:
        if not any(n == name and abs(g - f) < (7 if name in ("street_pulse", "tail_wind", "waltz_floor", "waltz_laugh") else 20) for n, g in real):
            cs.append(dict(frame=float(f), name=name, pos=pos, strength=strength, shot=next(s for s, a, b in SHOTS if a <= f <= b), module="fixed", **({"until": until} if until else {})))
    return cs


# ------------------------------------------------------------------ one shot
def shot_bus(shot):
    """Events of one shot -> (first sample, dry, wet, wheels report)."""
    cs = [c for c in cues() if c["shot"] == shot]; a0 = max(0, int((f2t(next(a for s, a, b in SHOTS if s == shot[:5])) - .6) * SR)); b0 = min(N, int((f2t(next(b for s, a, b in SHOTS if s == shot[:5])) + 7) * SR)); n = b0 - a0
    dry, wet = np.zeros((2, n), np.float32), np.zeros((2, n), np.float32); ear = Ear(shot); unknown = {}

    def put(at, y, db, pos, near):
        s = f2t(at[0]) + at[1]
        for f, fade in STOPS:
            m = int((f2t(f) - s) * SR)
            if at[0] < f and 0 < m < y.shape[1]:
                j = min(m, int(fade * SR)); y = y[:, :m + j].copy(); e = y.shape[1] - m; y[:, m:] *= np.linspace(1, 0, e, dtype=np.float32) if e else 1
        if s < 0:                                      # the film begins inside the sound
            y = y[:, int(-s * SR):]; s = 0.
            if y.shape[1] < 64:
                return -99.
        if shot in ASIDE and now[0] not in ASIDE[shot][2]:
            y = y * np.interp(s + np.arange(y.shape[1]) / SR, f2t(np.array(ASIDE[shot][0], float)), ASIDE[shot][1]).astype(np.float32)
        d, w = (y, y * WET.get(now[0], .12)) if near else place(y, s, ear, pos); i = int(round(s * SR)) - a0; j = max(0, -i); m = min(d.shape[1], n - i)
        for f0, f1, top in CEIL:
            if f0 <= at[0] <= f1:
                e = np.convolve((d ** 2).mean(0), np.ones(2400) / 2400, "same")[::480]; db = min(db, top - float(10 * np.log10(e.max() + 1e-10)))
        if m > j:
            g = np.float32(10 ** (db / 20)); dry[:, i + j:i + m] += d[:, j:m] * g; wet[:, i + j:i + m] += w[:, j:m] * g
        e = np.convolve((d ** 2).mean(0), np.ones(2400) / 2400, "same")[::480]; return float(10 * np.log10(e.max() + 1e-10) + db)

    seen = {}; level = []; now = [""]
    for q, c in enumerate(cs):
        name = now[0] = "street_lamp" if c["name"] == "lamp_lit" and c.get("wave") else "toy_chuff" if shot == "SH150B" and c["name"] == "train_chuff" else c["name"]
        if name == "train_wheels" or (name, round(c["frame"])) in HUSH or name in SKIP_WITH and any(o["name"] == SKIP_WITH[name] and abs(o["frame"] - c["frame"]) < 3 for o in cs):
            continue
        if name not in R:
            unknown[name] = unknown.get(name, 0) + 1
            if not recipe(name):
                continue
        k = Kit(dice(name, c["frame"], q)); d = (c["until"] - c["frame"]) / 24 if c.get("until") else None
        same = seen.get((name, round(c["frame"])), 0); seen[(name, round(c["frame"]))] = same + 1          # many at once: a crowd, not a louder one
        soft = name in BREATHS and 1201 <= c["frame"] < 1800          # in the dark his breath sits in the wind: 4 dB softer, no hiss
        db = 14 * np.log10(max(c["strength"], .05) / .5) - (3 * same) - 4 * soft + LIFT.get((name, round(c["frame"])), 0)
        if same < 4:
            top = max([put((c["frame"], at), filt(y, None, 2200) if soft else y, g + db + TRIM.get(name, 0), c["pos"], name in CLOSE) for at, y, g in recipe(name)(k, c, d)] or [-99]); level.append((c["frame"], name, top))
    w = sorted((c for c in cs if c["name"] == "train_wheels"), key=lambda c: c["frame"])
    if w and shot != "SH150B":                         # rails: one recording in one piece, its place and loudness follow the cues
        from fx_kit import filt as F
        k = Kit(77); T0 = f2t(w[0]["frame"]); T1 = f2t(w[-1]["frame"]) + 1.2; y = k.loop("402074", T1 - T0, st=-1, hp=90, a=.02, r=1); z = k.loop("199828", T1 - T0, a=.02, r=1); t = np.arange(y.shape[1]) / SR + T0; fr = np.array([c["frame"] for c in w])
        pan, dist = zip(*[(float(p[0]), float(e[0])) for p, e in (ear.at([c["frame"]], c["pos"]) for c in w)]); g = np.clip(-15 * np.log10(np.array(dist) / 6), -34, 3) + 14 * np.log10(np.array([c["strength"] for c in w]) / .5)
        G = 10 ** (np.interp(t, f2t(fr), g) / 20); P = (np.interp(t, f2t(fr), pan) * .8 + 1) * np.pi / 4; m = (F(y + .8 * z, lp=6500)).mean(0) * G * (np.interp(t, f2t(np.array(ASIDE[shot][0], float)), ASIDE[shot][1]) if shot in ASIDE else 1); i = int(T0 * SR) - a0; q = min(len(m), n - i); out = np.stack([m * np.cos(P), m * np.sin(P)])[:, :q].astype(np.float32) * 1.2
        dry[:, i:i + q] += out * 10 ** (-3 / 20); wet[:, i:i + q] += out * .2
    return a0, dry, wet, shot, ear.how, unknown, level


# ------------------------------------------------------------------ backgrounds: they run across the cuts
def bed(jobs):
    """(clip or 'wind:lo:hi', [(frame, dB), ...], semitones, highpass, lowpass) -> (first sample, sound)."""
    cid, pts, st, hp, lp, seed = jobs; k = Kit(seed); t0, t1 = f2t(pts[0][0]), f2t(pts[-1][0]); d = t1 - t0; n = int(d * SR)
    if cid.startswith("wind"):
        _, lo, hi = cid.split(":"); y = k.n(d, float(lo), float(hi), [(0, 1), (d, 1)], 2); x = np.arange(0, d + 2, 1.3); y = y * np.interp(np.arange(n) / SR, x, k.r.uniform(.4, 1, len(x))).astype(np.float32)
    else:
        y = k.loop(cid, d, st, hp, lp, .02, .02, cut=FADES.get(seed, 0.))
    rms = np.sqrt((y ** 2).mean()) + 1e-9; g = 10 ** (np.interp(np.arange(y.shape[1]) / SR, [f2t(p[0]) - t0 for p in pts], [p[1] for p in pts]) / 20); y = y * (g * .1 / rms)             # dB here: mean level against -20 dBFS
    return int(t0 * SR), edge(y.astype(np.float32), .004, .02)


OFF = -60
BEDS = [
    # clip, [(frame, dB)], semitones, hp, lp
    ("400992", [(1, -18), (40, -15), (90, -9), (95, OFF)], 0, 150, 6000),                                          # high in the cloud
    ("wind:200:900", [(1, -16), (90, -6), (95, OFF)], 0, None, None),
    ("407013", [(97, -20), (140, -17), (230, -19), (258, -21), (274, -18), (283, -19), (292, -27), (303, -34), (384, -33), (400, -35), (430, -38), (444, -48), (464, -48), (480, -34)], 0, 120, 3500),              # air of the flight: as loud as the lens is fast (40 m/s before the gate, 11 in the street)
    ("wind:300:1500", [(97, -17), (130, -14), (200, -16), (240, -19), (258, -20), (275, -16), (283, -17), (292, -26), (303, -34), (384, -32), (400, -37), (440, OFF)], 0, None, None),
    ("340928", [(225, OFF), (249, -26), (273, -18), (297, -23), (321, -14), (345, -21), (369, -15), (393, -23), (415, -21), (432, -34), (445, -52), (464, -52), (480, -40)], 3, 250, 5000),            # Main Street breathes: in on two, out on one, once a bar
    ("416703", [(120, OFF), (200, -25), (240, -28), (262, OFF)], 3, 300, 4500),                                   # children on the lake
    ("360702", [(400, OFF), (430, -40), (444, -52), (464, -52), (486, -36), (552, -38), (555, OFF)], 2, 200, 3500), ("360702", [(579, OFF), (600, -36), (624, -30), (700, -24), (816, -26), (830, OFF)], 2, 200, 4500),
    ("422864", [(462, OFF), (486, -30), (552, -31), (556, OFF)], 0, None, None), ("422863", [(580, OFF), (610, -33), (680, OFF)], 0, None, None),
    ("416703", [(800, OFF), (830, -26), (1000, -27), (1015, OFF)], 3, 300, 4500), ("wind:200:900", [(800, OFF), (830, -27), (1008, -27), (1040, OFF)], 0, None, None),
    ("340928", [(990, OFF), (1015, -24), (1130, -24), (1150, -26), (1200.9, -25), (1201, OFF)], 2, 250, 4500),
    ("wind:500:4200", [(1020, OFF), (1050, -24), (1100, -17), (1134, -16), (1152, -22), (1200.9, -24), (1201, OFF)], 0, None, None),          # the boughs, higher and higher up the tree
    ("407013", [(1140, OFF), (1175, -30), (1201, -28), (1260, -26), (1296, -27), (1390, -33), (1440, -27), (1560, -21), (1585, -18), (1601, -25), (1680, -21), (1740, -25), (1776, -32), (1800, -40), (1823, -46), (1824, OFF)], 0, 100, 3200),
    ("422864", [(1210, OFF), (1250, -31), (1400, -34), (1440, OFF)], -2, None, None), ("400992", [(1430, OFF), (1500, -27), (1680, -23), (1756, -29), (1777, OFF)], 0, 150, 3500),
    ("346689", [(1893, OFF), (1905, -17), (1960, -19), (2016, -24), (2080, OFF)], 2, 200, 7000),
    ("wind:250:1700", [(2010, OFF), (2030, -19), (2125, -14), (2150, -14), (2160, -17), (2161, OFF)], 0, None, None), ("340928", [(2176, OFF), (2190, -22), (2209, -24), (2490, -25), (2497, OFF)], 2, 250, 5000),
    ("wind:250:1500", [(2480, OFF), (2500, -18), (2680, -18), (2700, OFF)], 0, None, None), ("360702", [(2497, OFF), (2540, -26), (2660, -26), (2690, OFF)], 2, 200, 4000),
    ("wind:150:700", [(2660, OFF), (2700, -31), (2900, -33), (2990, -32), (3045, -36), (3074, -46), (3088, OFF)], 0, None, None),
    ("329047", [(3040, OFF), (3074, -48), (3092, -44), (3216, -45), (3240, OFF)], 0, 60, 400), ("418274", [(3044, OFF), (3076, -40), (3100, -31), (3216, -31), (3262, OFF)], -2, 120, 4500), ("wind:200:1400", [(3205, OFF), (3225, -27), (3290, -24), (3336, -26), (3359, OFF)], 0, None, None),          # the warm room comes up under the wind; a fire somewhere
]
TICKS = [3081 + i * 16 for i in range(9)]                # a clock in the warm room: on the beat, frames 3073 + 8 + 16 i


def ticks():
    k = Kit(9); out = np.zeros((2, int(8 * SR)), np.float32); a = int(f2t(3073) * SR)
    for i, f in enumerate(TICKS):
        y = k.c("256544", ev=i, d=.12, st=-1 if i % 2 else 1, hp=300); j = int(f2t(f) * SR) - a; out[:, j:j + y.shape[1]] += y * 10 ** ((-16 - {3081: 12, 3097: 7, 3113: 3, 3161: 4, 3177: 4}.get(f, 0)) / 20)          # one notices it when it has been there for a while
    return a, out


def far_waltz():
    """The party goes on down in the square while two sit on the roof: bass, plucked chords and a clarinet on the harmonies of bars 57 to 64, as the wind brings them round the corner. A sound of the place, not of the score."""
    s = score.Score(); s.dyn("tuba pzl pzh cl", (57, 1, .6), (65, 1, .6))
    for b, bass, ch in zip(range(57, 65), ("D2", "A1", "B1", "D2", "D2", "A1", "D2", "A1"), ("F#4+A4", "F#4+D5", "F#4+B4", "F#4+A4", "F#4+D5", "G4+C#5", "F#4+A4", "F#4+D5")):
        s.n("tuba", b, 1, bass, .5, 1, "stac"); s.n("pzl", b, 1, bass, .5, 1, "pizz"); s.n("pzh", b, 2, ch, .4, .8, "pizz"); s.n("pzh", b, 3, "E4+A4" if b == 60 else ch, .4, .7, "pizz")
    s.line("cl", 58, "R:1 F#5:.5 A5:.5 F#5:.5 D5:.5"); s.line("cl", 60, "R:1 D5:.5 F#5:.5 E5:.5 C#5:.5"); s.line("cl", 62, "R:1 G5:.5 E5:.5 C#5:.5 A4:.5"); s.line("cl", 64, "R:1 F#5:.5 A5:.5 F#5:1")
    a, n = f2t(2689), int(16.6 * SR); near = np.zeros((2, n), np.float32); far = near.copy()
    for tr in ("tuba", "pzl", "pzh", "cl"):
        d, w = sampler.hall_track(sampler.render_track(s, tr, a, a + n / SR, 5), tr); near += d[:, :n]; far += w[:, :n]
    y = filt(near * .5 + hall.convolve(far, sampler.tail_ir())[:, :n], 110, 1300); y = filt(y, None, 1800); k = Kit(5); m = y.mean(0); y = pan(y, .35) * .6 + .4 * y; y *= slow(k, n, .45, 1, 1.1); y /= np.sqrt((y ** 2).mean()) + 1e-9
    g = np.interp(np.arange(n) / SR, [f2t(f) - a for f in (2689, 2712, 2800, 2925, 2990, 3060, 3080)], [-58, -37, -38, -41, -46, -64, -90]); return int(a * SR), (y * 10 ** (g / 20)).astype(np.float32)


LEVELS = []
# the mix of the effects, dB, set by ear of the table (python fx.py --table): foley 4-12 under the music, story sounds level with it or above
TRIM = {"globe_swirl": -8, "garland_boing": 7, "scarf_paw": -6, "lantern_tick": -11, "breath_tremble": -5, "breath_nose": -5, "cat_ha": 4, "ear_pop": -4, "thumb_pop": -1, "sledge_whee": -5, "old_couple": -5, "shop_bell": 8, "gate_whoosh": 1, "title_write": -19, "title_stroke": -8, "title_done": -12, "crowd_cheer": 15, "aurora_erupts": 0, "wave_rush": -2, "wave_hits_ground": -1, "street_lamp": 4, "bulbs_wake": 3, "crowd_gasp": 6, "comet_spiral": 1, "firework_burst": 13, "firework_launch": 12,
        "star_dies": -13, "lamp_out": 17, "steam_wipe": -3, "tender_pass": -3, "street_pulse": -15, "tail_wind": -16, "tail_horn": -2, "paw_wave": -15, "tail_flick": -14, "blink_soft": -20, "flake_lands": -5, "waltz_floor": -4, "waltz_laugh": -5, "bough_snow": -4, "laugh_far": -4, "eyes_cross": -3, "heavy_step": -3, "heavy_run": -5, "star_receives_flame": -7, "purr": -6, "bough_grab": -4, "bough_rustle": -4, "bough_land": -3, "jump": -4, "branch_snow": -3, "bough_crack": -2, "darkness_sweep": -11, "star_ignites": -5, "sneeze_ah": -4, "glass_crack": -8, "hat_snow_drop": -7, "cloud_rush": -5, "snow_impact": -5, "sneeze": -7, "star_pulse": -10, "sigh_sad": -5, "body_bump": -2, "star_flicker": -2, "cat_wow": -7, "tickle_in": -3, "crowd_ooh": 8, "children_cheer": -4, "pole_tap": -3, "footstep_snow": -2, "lamp_lit": 3, "cat_whoop": -3, "cat_laugh": 3, "kicker": 3, "crowd_laugh": -4, "laugh_child": 10, "train_chuff": 2,
        "train_whistle": 7, "breath_awe": -2}


def cotton(x, amount=1.):
    """f64-82 the lens is inside a cloud: high tones and width go, and come back with the light until the reveal on f97."""
    a, b = (int(f2t(f) * SR) for f in (56, 100)); t = np.arange(a, b) / SR; w = (amount * np.interp(t, [f2t(f) for f in (61, 66, 81, 94)], [0, 1, 1, 0])).astype(np.float32); y = x[:, a:b]
    z = signal.sosfiltfilt(signal.butter(1, 600, "low", fs=SR, output="sos"), y, axis=1).astype(np.float32); z = .85 * z.mean(0) + .15 * z; x = x.copy(); x[:, a:b] = y * (1 - w) + z * w; return x


def dusk(x):
    """Bars 28-37, he is alone in the dark: breath, needles and flames lose their hiss (the music there has nothing above 4 kHz). The crack and the catch stay sharp."""
    a, b = (int(f2t(f) * SR) for f in (1280, 1830)); t = np.arange(a, b) / SR; w = np.interp(t, [f2t(f) for f in (1288, 1300, 1580, 1584, 1604, 1612, 1770, 1822)], [0, .82, .82, .2, .2, .82, .82, 0]).astype(np.float32)
    z = signal.sosfilt(signal.butter(1, 2600, "low", fs=SR, output="sos"), x[:, a:b], axis=1).astype(np.float32); x = x.copy(); x[:, a:b] = x[:, a:b] * (1 - w) + z * w; return x


# the music leans back by hand, dB: for the light on the ground, the streets, the forest and the sky (added to the automatic 3 dB of master.duck)
LEAN = [(1880, 0), (1888, -2.5), (1896, -1.5), (1905, -2.5), (1930, -2.5), (1950, -2.5), (1975, -3.5), (2008, -3.5), (2016, 0),
        (3164, 0), (3168, -5), (3190, -5), (3205, 0)]          # and the wink stays small
# single cues, dB
LAMPS = (-5, -2.5, .5, 3, 4.5, 6, 6.5, 6.5, 6, 5.5, 5)          # dB per pair going out, f1238-1245: the first 5 dB softer, then the row rises gently and goes on (measured: -27 up to -25 dBFS; in v8 it fell from -22 to -33)
BREATHS = {"breath_out", "breath_shaky", "breath_tremble", "breath_nose", "breath_in_brave", "breath_in_small", "breath_blow", "pant", "sigh_sad"}
LIFT = {**{("street_lamp", f): -5 for f in (1907, 1910, 1912, 1914, 1916, 1919, 1921)},          # bar 40, third beat: their chimes lay on the tune's A6
        ("cat_laugh", 2193): -2, ("land", 2360): 5, ("cat_laugh", 1844): 9, ("cat_oh", 1839): 0, ("cheer_small", 259): 7, ("snow_hush", 1299): -5, ("sniff_small", 1353): -3, ("breath_shaky", 1360): -6, ("tear_drop", 1389): 3, ("lantern_creak", 1392): -4, ("flame_flare", 1409): -7, ("gulp", 1421): -7, ("hat_pull", 1428): -4,
        ("cat_gasp", 1587): 3, ("gulp", 1609): 2, ("seat_thump", 2625): 7, ("heavy_step", 390): -5, ("breath_awe", 3130): -9, ("footstep_wood", 3085): -8, ("footstep_wood", 3097): -5, ("footstep_wood", 3109): -2}


def table(music):
    """Every kind of effect against the music at its moment: dBFS of its loudest 50 ms, of the music there (0.4 s), and the difference."""
    m = np.sqrt(np.maximum(0, ndimage.uniform_filter1d((music.astype(np.float64) ** 2).mean(0), 19200, mode="constant"))); g = {}
    for s, f, n, v in LEVELS:
        g.setdefault((s, n), []).append((f, v, 20 * np.log10(m[min(N - 1, int((f2t(f) + .1) * SR))] + 1e-6)))
    now = ""
    for (s, n), v in sorted(g.items(), key=lambda x: (x[0][0], x[1][0][0])):
        i = int(np.argmax([x[1] for x in v])); f, a, b = v[i]; now += f"{n} {len(v)}x f{f:.0f} {a:.0f}/{b:.0f} {a - b:+.0f} | "
        if len(now) > 150:
            print(s, now); now = ""
    print(now)


def opening(x, last=624):
    """The opening goes out with its pictures (gate B3): f1-624 keeps the effects of v6 to the sample, whatever list comes. One cue more or less in SH010 rolls other recordings for everything behind it.
    To build it fresh again: move final/opening_fx.wav away and set LOCK in master.py to None. Only when 00 opens the opening again."""
    p = AUDIO / "final" / "opening_fx.wav"
    if not p.exists():
        return x
    o = sf.read(p, dtype="float32", always_2d=True)[0].T; n = last * SR // 24; m = o.shape[1]; w = np.linspace(1, 0, m - n, dtype=np.float32); d = np.abs(o[:, n:] - x[:, n:m]).max(); x = x.copy(); x[:, :n] = o[:, :n]; x[:, n:m] = o[:, n:] * w + x[:, n:m] * (1 - w)
    print(f"opening: effects of f1-{last} from {p.name}, step at the seam {20 * np.log10(d + 1e-9):.0f} dB"); return x


def build(only=None):
    T = time.time(); shots = sorted({c["shot"] for c in cues()}); shots = [s for s in shots if not only or s in only]
    dry, wet, amb = (np.zeros((2, N), np.float32) for _ in range(3)); jobs = [(c, p, st, hp, lp, i) for i, (c, p, st, hp, lp) in enumerate(BEDS)]
    ev = pool.run(shot_bus, sorted(shots, key=lambda s: s != "SH010")); bd = pool.run(bed, jobs)
    LEVELS.clear()
    home = np.zeros((2, N), np.float32)          # SH150B plays in a small room with curtains and a carpet
    for a, d, w, s, how, unk, lev in ev:
        LEVELS.extend((s, *x) for x in lev)
        dry[:, a:a + d.shape[1]] += d; (home if s == "SH150B" else wet)[:, a:a + w.shape[1]] += w
        if unk or not how.startswith(("path", "shotdata")):
            print(f"  {s}: camera {how}, no recipe for {unk}")
    for a, y in [*bd, ticks(), *([far_waltz()] if not only or any(s[:5] in ("SH140", "SH150") for s in shots) else [])]:
        m = min(y.shape[1], N - a); amb[:, a:a + m] += y[:, :m]
    air = hall.tail(1.5, seed=9, scale=.8); air = np.concatenate([np.zeros((2, int(.03 * SR)), np.float32), air], 1)
    rev = hall.convolve(wet, air) + 1.4 * hall.convolve(home, hall.tail(.5, seed=4, scale=.17)); tt = np.arange(N) / SR; rev *= 1 - .93 * np.clip(np.minimum((tt - f2t(2165)) / .1, (f2t(2177) - tt) / .004), 0, 1).astype(np.float32)          # snow over the ears: no room either
    # silences the story owns: before the sneeze, the first moment after the star dies, before the ignition
    q = np.ones(N, np.float32); t = np.arange(N) / SR
    q *= 1 - .97 * np.clip(np.minimum((t - f2t(557.5)) / .03, (f2t(561) - .006 - t) / .003), 0, 1); q *= 1 - .8 * np.clip(np.minimum((t - f2t(1819.8)) / .06, (f2t(1825) - .004 - t) / .003), 0, 1)
    print(f"effects: {len(cues())} cues, {time.time() - T:.0f} s")
    have = {("street_lamp" if c["name"] == "lamp_lit" and c.get("wave") else c["name"], round(c["frame"])) for c in cues()}; dead = [k for k in (*LIFT, *HUSH, *REROLL) if k not in have]          # a cue has moved away from under its correction
    if dead:
        print("  LIFT, HUSH or REROLL hits nothing, set the new frame:", dead)
    x = dusk(cotton(((dry + rev) * q).astype(np.float32))); return x if only else opening(x), cotton((amb * q).astype(np.float32))


if __name__ == "__main__":
    if "--list" in sys.argv:
        have = {c["name"] for c in cues()}; print("cues without a recipe:", sorted(have - set(R) - {"train_wheels"})); print("recipes nobody uses yet:", sorted(set(R) - have)); sys.exit()
    fx, amb = build(sys.argv[sys.argv.index("--shots") + 1].split(",") if "--shots" in sys.argv else None)
    if "--table" in sys.argv:
        table(sf.read(AUDIO / "final" / "music.wav", dtype="float32", always_2d=True)[0].T)
    for n, x in (("fx", fx), ("ambience", amb)):
        sf.write(AUDIO / "final" / f"{n}.wav", x.T, SR, subtype="FLOAT"); print(n, f"peak {20 * np.log10(np.abs(x).max() + 1e-9):.1f} dB")
