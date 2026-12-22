"""Soundtrack: 24.0 s, 48 kHz stereo, about -16 LUFS.   ../land/.venv/Scripts/python mix.py  ->  soundtrack.wav
Real recordings only (CREDITS.md).  Every sound belongs to something on screen; far things are quieter and duller."""
import json, os, re, subprocess, sys
import numpy as np
from scipy import signal as sg, ndimage as ndi
from scipy.io import wavfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); D = os.path.join(ROOT, "downloads", "sound")
for p in ("shared", "life", "land"): sys.path.insert(0, os.path.join(ROOT, p))
import timeline as T, choreo as C
SR = 48000; N = 24 * SR; tt = np.arange(N) / SR
FILES = dict(surf="surf_crush.ogg", roar="nps_blackgrowler_yell-NorrisBlackGrowler.mp3", fount="k_fiss20.webm", fount2="k_fiss6.webm", spatter="k_spatter.webm",
             thunder="nps_thunder_nri-Thunder.mp3", storm="nps_thunder_yell-Thunderandbirds140704.mp3", steam="nps_fumaroles_yell-NorrisPorcelainBasinFumerole.mp3",
             growl="nps_blackgrowler_yell-050301NorrisGeyserBasinBlackGrowlerSteamVentBinaural0101.mp3", wind="nps_soundscapes_yell-040201LowerGeyserBasinWindInTreesBinaural01011.mp3",
             rain="rain_light.wav", rocks="nps_rockslide.mp3", fall="fall.wav", birds="birds.wav")
USED = {}
_raw = {}


def clip(name, ss, dur, rate=1.0):
    """seconds ss .. ss+dur of a recording as (n, 2) float, levelled to -20 dB RMS; rate < 1 plays it slower and lower"""
    if name not in _raw:
        r = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(D, FILES[name]), "-vn", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
        _raw[name] = np.frombuffer(r, np.float32).reshape(-1, 2).astype(np.float64)
    USED[name] = USED.get(name, 0) + 1
    x = _raw[name]; a = int(ss * SR); n = int(dur * SR); m = int(n * rate) + 2
    x = x[a:a + m]
    if len(x) < m: x = np.concatenate([x, np.zeros((m - len(x), 2))])
    if rate != 1: q = np.arange(n) * rate; x = np.stack([np.interp(q, np.arange(m), x[:, c]) for c in (0, 1)], 1)
    x = x[:n] - x[:n].mean(0)
    return x / (np.sqrt((x ** 2).mean()) + 1e-9) * .1


def lp(x, f, o=2): return sg.sosfilt(sg.butter(o, f, "low", fs=SR, output="sos"), x, axis=0)
def hp(x, f, o=2): return sg.sosfilt(sg.butter(o, f, "high", fs=SR, output="sos"), x, axis=0)
def db(v): return 10 ** (np.asarray(v, float) / 20)


def env(*k):
    """gain curve from (time, dB) keys; straight lines in dB, softened a little"""
    t, g = zip(*k); e = np.interp(tt, t, g); w = int(.12 * SR); e = sg.fftconvolve(np.pad(e, w, "edge"), np.hanning(2 * w + 1) / np.hanning(2 * w + 1).sum(), "valid")
    return db(e) * (e > -79)


mix = np.zeros((N, 2)); stems = {}


def put(tag, x, at=0.0, gain=0.0, pan=0.0, fade=(.02, .3), e=None):
    a = int(at * SR); x = x.copy(); n = len(x)
    fi, fo = int(fade[0] * SR), int(fade[1] * SR)
    if fi: x[:fi] *= (np.sin(np.linspace(0, np.pi / 2, fi)) ** 2)[:, None]
    if fo: x[-fo:] *= (np.cos(np.linspace(0, np.pi / 2, fo)) ** 2)[:, None]
    x[:, 0] *= np.sqrt(1 - pan) ; x[:, 1] *= np.sqrt(1 + pan)
    if a < 0: x = x[-a:]; a = 0
    x = x[:N - a]; y = np.zeros((N, 2)); y[a:a + len(x)] = x * db(gain)
    if e is not None: y *= e[:, None] / (np.sqrt((x ** 2).mean()) + 1e-9)          # a bed: its envelope is the level heard, dB RMS
    stems[tag] = stems.get(tag, 0) + y; mix[:] += y


pw = np.array([C.power(t) for t in tt[::480]]); pw = np.interp(tt, tt[::480], pw)
# ---- the sea: always there underneath.  Dull while far off, clear when the reef's surf line comes near (11..15 s), soft at the end
s1, s2 = clip("surf", 6, 24), clip("surf", 62, 24); s1 = np.stack([s1[:, 0], s2[:, 1]], 1)
put("surf", lp(s1, 700), e=env((0, -34), (3, -34), (6, -30), (9, -27), (11, -26), (15, -27), (18, -26), (21, -25), (24, -27)))
put("surf", hp(lp(clip("surf", 84, 24), 5200), 300), e=env((0, -60), (6, -42), (9, -32), (11, -25), (14.2, -25), (16.5, -31), (20, -26), (22, -25), (24, -26)))
# ---- the eruption: gas roar, fountain rumble and crackle, following the strength of the eruption on screen
fl = np.array([C.flicker(t) for t in tt[::240]]); fl = np.interp(tt, tt[::240], fl); body = (pw ** .8 * np.clip(fl, .6, 1.5) ** 2 * (1 - T.smoothstep(5.6, 7.3, tt)))[:, None]
put("roar", lp(hp(clip("roar", 3, 24), 35), 1500) * body, gain=2.0)
put("roar", lp(clip("growl", 40, 24), 260) * body, gain=4.0)
f = clip("fount", 0, 24); f = np.tanh(f * 3) / 3
put("fountain", lp(hp(f, 28), 3000) * body, gain=8.0)
put("fountain", lp(hp(clip("spatter", 4.2, 16), 250), 3200, 6), at=0, e=env((0, -23), (2.3, -24), (4.5, -30), (6.5, -46), (7.5, -80), (24, -80)))
for i, (t0, k) in enumerate(((0.0, .9), (.35, 1), (.95, .95), (1.7, .8), (2.2, .75), (3.0, .6), (3.7, .5))):       # the big bursts
    tf = float(C.filmclock(t0)) if t0 else 0.0
    b = lp(clip("thunder", 4.0 + (i % 3) * 1.1, 2.6, .8 - .05 * (i % 2)), 420 if k > .7 else 260); put("bursts", b, at=max(tf - .03, 0), gain=20 * np.log10(k) + 3, pan=(-.25, .2, -.2, .25, .15, -.1, .1)[i], fade=(.006, 1.7))
for i, (t0, *_, s) in enumerate(C.FLASH):                                                                          # thunder in the ash
    x = clip("thunder", 3.7 + .35 * (i % 2), 4.0, 1.12 - .06 * (i % 3)); put("thunder", hp(lp(x, 3400 if s > .7 else 1500), 60), at=max(t0, 0) + .16, gain=20 * np.log10(s) + 2, pan=(.2, -.15, .1, -.1, .15, .1)[i], fade=(.012, 2.6))
# ---- lava runs into the sea: steam
put("steam", hp(lp(clip("steam", 6, 9), 6500), 900), at=.8, e=env((0, -50), (2.2, -38), (4, -28), (6, -27), (7.4, -38), (8.6, -80), (24, -80)), fade=(1.2, 1.5))
# ---- cooling slopes fall apart, rain and wind carve them
put("rocks", lp(clip("rocks", 0, 9.8), 1800), at=6.3, e=env((6, -40), (7.4, -24), (9.3, -26), (11, -45), (12, -80), (24, -80)), fade=(.8, 2.0))
put("wind", lp(clip("wind", 232, 24), 900), e=env((0, -40), (4, -36), (6.5, -27), (9.5, -25), (11, -33), (14, -34), (15.8, -25), (18.5, -26), (20.5, -32), (24, -34)))
put("rain", hp(lp(clip("rain", 96, 7), 7500), 250), at=6.3, e=env((6.2, -45), (7.4, -26), (9.2, -23), (10.4, -31), (11.8, -45), (13, -80), (24, -80)), fade=(1.0, 1.8))
put("rain", lp(clip("rain", 36, 8), 600), at=6.6, gain=-6, fade=(1.0, 2.5))                                          # its own far thunder
# ---- the breath: a waterfall and forest birds
if os.path.exists(os.path.join(D, FILES["fall"])):
    put("fall", hp(lp(clip("fall", 1, 8), 5000), 200), at=9.6, e=env((9.6, -50), (11, -29), (12.2, -26), (14.2, -27), (15.4, -40), (16.5, -80), (24, -80)), pan=-.25, fade=(.8, 1.2))
if os.path.exists(os.path.join(D, FILES["birds"])):
    put("birds", hp(clip("birds", 0, 9), 900), at=9.9, e=env((9.9, -45), (11, -27), (14.4, -26), (16, -35), (18, -50), (19, -80), (24, -80)), fade=(1.0, 2.0))
# ---- afterwards: water and palms, and one very low, distant rumble from the next island (it lights up at 21.3 s)
put("palms", hp(lp(clip("wind", 170, 9.5), 7000), 1400), at=14.5, e=env((14.5, -50), (17, -36), (20, -30), (22, -29), (24, -31)), fade=(1.5, .3))
put("next", lp(clip("thunder", 4.2, 3.2, .62), 110, 3), at=21.75, gain=-3.0, pan=.1, fade=(.5, 1.2))
put("next", lp(clip("fount", 6, 3.2, .7), 90, 3), at=21.4, gain=-5.0, pan=.1, fade=(1.2, .5))
# ---- ends: starts at once (it is already erupting), last moment dies away
mix[: int(.012 * SR)] *= np.linspace(0, 1, int(.012 * SR))[:, None]; mix[-int(.35 * SR):] *= (np.cos(np.linspace(0, np.pi / 2, int(.35 * SR))) ** 2)[:, None]


def lufs(x):
    wavfile.write(os.path.join(HERE, "tmp.wav"), SR, x.astype(np.float32))
    o = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", os.path.join(HERE, "tmp.wav"), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr.split("Summary:")[-1]
    return [float(re.search(k + r":\s+(-?[\d.]+)", o).group(1)) for k in ("I", "LRA", "Peak")]


def limit(x, c=.785):
    """look-ahead peak limiter: the gain is already down when a peak arrives"""
    w = int(.006 * SR); g = np.minimum(1, c / np.maximum(np.abs(x).max(1), 1e-9)); g = ndi.minimum_filter1d(g, 2 * w + 1)
    k = np.hanning(2 * w + 1); k /= k.sum(); return x * sg.fftconvolve(np.pad(g, w, "edge"), k, "valid")[:, None]


g = 1.0
for _ in range(5): I, L, P = lufs(limit(mix * g)); g *= db(-16 - I)
out = limit(mix * g); I, L, P = lufs(out); print(f"{I} LUFS, range {L} LU, peak {P} dB, gain {20 * np.log10(g):.1f}")
r = np.random.default_rng(1); wavfile.write(os.path.join(HERE, "soundtrack.wav"), SR, np.clip(out * 32767 + r.random(out.shape) - r.random(out.shape), -32768, 32767).astype(np.int16)); os.remove(os.path.join(HERE, "tmp.wav"))
w = SR // 2
print("dB RMS every half second"); print("        " + " ".join(f"{k / 2:5.1f}" for k in range(0, 48, 3)))
for k, v in {**stems, "MIX": mix}.items(): print(f"{k:8s}" + " ".join(f"{20 * np.log10(np.sqrt((v[j * w:(j + 1) * w] ** 2).mean()) * g + 1e-5):5.0f}" for j in range(0, 48, 3)))
json.dump(sorted(USED), open(os.path.join(HERE, "used.json"), "w"))
