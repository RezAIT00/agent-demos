"""Soundtrack for ICHIGEKI. Every sound is synthesised here; no samples are loaded.

    python tools/audio.py            -> out/soundtrack.wav
"""
import os
import wave
import numpy as np

SR = 48000
FPS = 24
TOTAL_FRAMES = 952
DUR = TOTAL_FRAMES / FPS
N = int(DUR * SR)
RNG = np.random.default_rng(20261130)

# first frame of every shot, same table as the picture
SHOT = dict(establish=0, colossus=108, eye=168, clench=226, descent=268, launch=320, charge=354,
            split=392, breath=420, touch=460, frames=464, hitstop=486, bite=540, scream=572,
            breakthrough=600, release=618, dome=670, shatter=748, morning=824)


def at(shot, local=0.0):
    return (SHOT[shot] + local) / FPS


# ------------------------------------------------------------------ buses
class Bus:
    def __init__(self):
        self.dry = np.zeros((2, N))
        self.send = {'room': np.zeros((2, N)), 'huge': np.zeros((2, N))}

    def add(self, sig, t, gain=1.0, pan=0.0, room=0.0, huge=0.0):
        if sig.ndim == 1:
            l = np.cos((pan + 1) * np.pi / 4) * 1.414
            r = np.sin((pan + 1) * np.pi / 4) * 1.414
            sig = np.stack([sig * l, sig * r])
        i = int(round(t * SR))
        if i < 0:
            sig = sig[:, -i:]
            i = 0
        n = min(sig.shape[1], N - i)
        if n <= 0:
            return
        part = sig[:, :n] * gain
        self.dry[:, i:i + n] += part
        if room:
            self.send['room'][:, i:i + n] += part * room
        if huge:
            self.send['huge'][:, i:i + n] += part * huge


MAIN = Bus()    # gets cut dead by the silences
INTIMATE = Bus()  # the sounds that live inside the silences


# ------------------------------------------------------------------ building blocks
def tt(d):
    return np.arange(int(d * SR)) / SR


def white(d):
    return RNG.standard_normal(int(d * SR))


def filt(x, lo=None, hi=None, order=4):
    """zero-phase band shaping in the frequency domain"""
    n = len(x)
    size = 1 << int(np.ceil(np.log2(n + 2048)))
    X = np.fft.rfft(x, size)
    f = np.fft.rfftfreq(size, 1 / SR)
    f[0] = 1e-3
    H = np.ones_like(f)
    if lo:
        H *= 1 / np.sqrt(1 + (lo / f) ** (2 * order))
    if hi:
        H *= 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    return np.fft.irfft(X * H, size)[:n]


def pink(d):
    x = white(d)
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    X /= np.sqrt(np.maximum(f, 20))
    y = np.fft.irfft(X, n)
    return y / (np.abs(y).max() + 1e-9)


def norm(x, peak=1.0):
    return x / (np.abs(x).max() + 1e-9) * peak


def drive(x, k):
    return np.tanh(x * k) / np.tanh(k)


def fade(x, a=.004, r=.01):
    n = x.shape[-1]
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    e = np.ones(n)
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return x * e


def decay(d, tau, attack=.002):
    t = tt(d)
    return np.minimum(1, t / max(attack, 1e-5)) * np.exp(-t / tau)


def osc(freq):
    return np.sin(2 * np.pi * np.cumsum(freq) / SR)


def saw(freq):
    ph = np.cumsum(freq) / SR
    return 2 * (ph - np.floor(ph + .5))


def svf(x, cutoff, q=1.2, mode='bp'):
    """time-varying state variable filter"""
    out = np.empty_like(x)
    low = band = 0.0
    f = 2 * np.sin(np.pi * np.clip(cutoff, 20, SR / 6.5) / SR)
    damp = 1.0 / q
    pick = {'lp': 0, 'bp': 1, 'hp': 2}[mode]
    for i, (s, k) in enumerate(zip(x.tolist(), f.tolist())):
        low += k * band
        high = s - low - damp * band
        band += k * high
        out[i] = (low, band, high)[pick]
    return out


def stereo_noise(d, lo, hi):
    return np.stack([filt(white(d), lo, hi), filt(white(d), lo, hi)])


# ------------------------------------------------------------------ instruments
def sub_drop(d=2.4, f0=92, f1=27, tau=.75, grit=2.6):
    t = tt(d)
    f = f1 + (f0 - f1) * np.exp(-t / .16)
    body = osc(f) * decay(d, tau, .003)
    harm = osc(f * 2.01) * decay(d, tau * .5, .003) * .3
    return fade(drive(body + harm, grit), .002, .15)


def thump(d=.5, f=70, tau=.12):
    t = tt(d)
    return fade(drive(osc(f * (1 + 1.6 * np.exp(-t / .018))) * decay(d, tau), 2.0), .001, .03)


def taiko(f=64, d=1.1, tau=.27):
    t = tt(d)
    body = osc(f * (1 + .9 * np.exp(-t / .022))) * decay(d, tau)
    body += .35 * osc(f * 1.58 * (1 + .5 * np.exp(-t / .03))) * decay(d, tau * .55)
    skin = norm(filt(white(d), 120, 1900)) * decay(d, .028) * .75
    return fade(drive(body + skin, 1.7), .001, .08)


def crunch(d=1.2, tau=.22, lo=90, hi=4200, grit=5.0):
    x = norm(filt(white(d), lo, hi))
    grain = norm(filt(white(d), None, 70))
    x *= (0.5 + 0.8 * np.abs(grain)) * decay(d, tau, .001)
    return fade(drive(x, grit), .001, .05)


def click(d=.04, lo=2400, tau=.006):
    return norm(filt(white(d), lo, 15000)) * decay(d, tau, .0004)


def whoosh(d, f0, f1, peak=.5, q=1.6, sharp=2.0):
    t = tt(d)
    u = t / d
    cut = f0 * (f1 / f0) ** u
    y = svf(white(d), cut, q, 'bp')
    env = np.where(u < peak, (u / max(peak, 1e-3)) ** sharp, ((1 - u) / max(1 - peak, 1e-3)) ** sharp)
    return norm(y * env)


def rumble(d, hi=110, wob=6.0, attack=.3, release=.6):
    x = norm(filt(white(d), 22, hi, 3))
    lfo = .62 + .38 * norm(filt(white(d), None, wob))
    return fade(drive(x * lfo * 1.6, 1.5), attack, release)


def grains(d, n, flo, fhi, glen=(.006, .05), bias=1.0, tone=False):
    """a cloud of tiny impacts: gravel, splinters, glass"""
    out = np.zeros((2, int(d * SR)))
    for _ in range(n):
        start = (RNG.random() ** bias) * max(.001, d - glen[1] - .005)
        ln = RNG.uniform(*glen)
        f = np.exp(RNG.uniform(np.log(flo), np.log(fhi)))
        if tone:
            g = osc(np.full(int(ln * SR), f)) + .5 * osc(np.full(int(ln * SR), f * 2.76))
        else:
            g = norm(filt(white(ln), f * .72, f * 1.4, 3))
        g = g * decay(ln, ln * .24, .0006) * RNG.uniform(.2, 1.0)
        i = int(start * SR)
        p = RNG.uniform(0, 1)
        out[0, i:i + len(g)] += g * (1 - p)
        out[1, i:i + len(g)] += g * p
    return norm(out)


def metal(d, partials, tau, beat=1.7):
    t = tt(d)
    y = np.zeros_like(t)
    for k, (f, a) in enumerate(partials):
        y += a * np.sin(2 * np.pi * f * t + k) * np.exp(-t / (tau / (1 + k * .22)))
        y += a * .6 * np.sin(2 * np.pi * (f + beat * (1 + k * .3)) * t) * np.exp(-t / (tau / (1 + k * .22)))
    return fade(norm(y), .002, .2)


def shing(d=1.1, base=2350):
    y = metal(d, [(base, 1), (base * 1.504, .7), (base * 2.137, .5), (base * 2.89, .32), (base * 3.61, .2)], .32, 5)
    swish = whoosh(.18, 1800, 9000, .75, 1.4)
    y[:len(swish)] += swish * .7
    return y


def gong(f=82, d=4.2):
    return metal(d, [(f, 1), (f * 1.19, .65), (f * 1.52, .55), (f * 2.0, .5), (f * 2.74, .36),
                     (f * 3.0, .26), (f * 3.76, .2), (f * 4.9, .14), (f * 6.2, .08)], 1.35, .8)


def electric(d, rate=34, level=1.0):
    n = int(d * SR)
    gate = np.zeros(n)
    i = 0
    while i < n:
        ln = int(RNG.uniform(.004, .035) * SR)
        if RNG.random() < .6:
            gate[i:i + ln] = RNG.uniform(.3, 1.0)
        i += ln + int(RNG.exponential(1 / rate) * SR)
    buzz = np.sign(osc(np.full(n, 97.0) + 40 * filt(white(d), None, 30)))
    y = filt(white(d), 1700, 9500) * (.55 + .45 * buzz) * gate
    return norm(y) * level


def roar(d=1.7):
    t = tt(d)
    wob = norm(filt(white(d), None, 14))
    f0 = 58 + 24 * np.sin(np.pi * np.clip(t / d, 0, 1)) + 5.5 * wob
    src = saw(f0) + .7 * saw(f0 * 1.007 + 1.1) + .5 * saw(f0 * .502) + .55 * norm(filt(white(d), 200, 3500))
    src *= .62 + .38 * np.abs(np.sin(2 * np.pi * np.cumsum(24 + 7 * wob) / SR))
    sweep = np.sin(np.pi * np.clip(t / (d * 1.05), 0, 1)) ** .7
    y = (svf(src, 240 + 470 * sweep, 3.4) * 1.0 + svf(src, 720 + 820 * sweep, 4.2) * .65
         + svf(src, 2100 + 500 * sweep, 5.0) * .24 + filt(src, 30, 170) * .55)
    env = np.minimum(1, t / .11) * np.clip((d - t) / .55, 0, 1)
    return norm(drive(norm(y) * env, 3.2))


def braam(f=41.2, d=2.4):
    t = tt(d)
    y = sum(saw(np.full(len(t), f * m * det)) * a
            for m, a in ((1, 1), (2, .72), (3, .34), (1.5, .3))
            for det in (.994, 1.0, 1.0071))
    cut = 150 + 1700 * np.exp(-((t - .22) / .42) ** 2)
    y = svf(y, cut, .9, 'lp')
    env = np.minimum(1, t / .07) * np.clip((d - t) / (d * .65), 0, 1)
    return norm(drive(norm(y) * env, 2.2))


def riser(d, f0, f1, noise_mix=.6, curve=2.4):
    t = tt(d)
    u = t / d
    f = f0 * (f1 / f0) ** u
    y = saw(f) + saw(f * 1.012) + saw(f * .498)
    y = svf(y, 300 + 5200 * u ** 2, 1.1, 'lp')
    air = svf(white(d), 400 * (16 ** u), 1.3, 'bp')
    mix = norm(y) * (1 - noise_mix) + norm(air) * noise_mix
    return fade(mix * u ** curve, .01, .006)


def pad(freqs, d, attack=1.2, release=1.4, bright=2400):
    t = tt(d)
    out = np.zeros((2, len(t)))
    for ch in range(2):
        for i, f in enumerate(freqs):
            vib = 1 + .0026 * np.sin(2 * np.pi * (4.6 + .31 * i + ch * .4) * t + i)
            y = saw(f * vib * (1 + (ch - .5) * .004)) + saw(f * vib * 1.0057) + 1.6 * osc(f * vib)
            out[ch] += y / (1 + i * .12)
        out[ch] = filt(out[ch], 90, bright, 2)
    return fade(norm(out), attack, release)


def drip():
    d = .16
    t = tt(d)
    f = 820 + 1500 * np.clip(t / .035, 0, 1) ** 1.6
    return fade(osc(f) * decay(d, .034, .001), .001, .02)


def heartbeat():
    out = np.zeros(int(.62 * SR))
    a, b = thump(.34, 48, .075), thump(.3, 42, .06) * .72
    out[:len(a)] += a
    i = int(.2 * SR)
    out[i:i + len(b)] += b
    return out


def explosion(d=3.6, tau=.95, bright=5200):
    t = tt(d)
    body = np.stack([norm(filt(pink(d), 28, 700)), norm(filt(pink(d), 28, 700))])
    hiss = stereo_noise(d, 500, bright)
    hiss = hiss / np.abs(hiss).max()
    env = decay(d, tau, .004)
    y = body * env * 1.5 + hiss * decay(d, tau * .34, .002) * 1.2
    flutter = .75 + .25 * norm(filt(white(d), None, 18))
    return fade(drive(y * flutter, 2.4), .001, .5)


def wind(d, lo=180, hi=900, speed=.7):
    out = np.stack([filt(pink(d), lo, hi, 2), filt(pink(d), lo, hi, 2)])
    for ch in range(2):
        out[ch] *= .55 + .45 * norm(filt(white(d), None, speed))
    return fade(norm(out), .4, .4)


def rainfall(d):
    out = stereo_noise(d, 1400, 9000)
    out = norm(out) * .8
    out += grains(d, int(d * 90), 1800, 7000, (.003, .012)) * .65
    return fade(norm(out), .3, .3)


# ------------------------------------------------------------------ the score
M, Q = MAIN, INTIMATE


def build():
    # 1. establish: rain, wind, something enormous waking
    M.add(rainfall(at('descent')), 0, .085, room=.15)
    M.add(wind(at('eye')), 0, .12)
    M.add(fade(osc(np.full(int(4.8 * SR), 36.7)) * .8 + norm(filt(saw(np.full(int(4.8 * SR), 73.4)), 40, 300)) * .35, 2.5, .6), 0, .2, huge=.2)
    t = at('establish', 47)
    M.add(crunch(.5, .07, 700, 11000, 4), t, .34, pan=-.55, huge=.5)
    M.add(rumble(2.6, 190, 9, .02, 1.6) * decay(2.6, .9, .01), t + .04, .55, pan=-.35, huge=.45)
    M.add(rumble(3.0, 75, 4, 1.8, .5), at('establish', 38), .5, huge=.2)
    M.add(braam(36.7, 2.1), at('establish', 87), .36, huge=.55)
    M.add(taiko(48, 1.6, .5), at('establish', 87), .55, huge=.4)

    # 2. the colossus
    M.add(thump(.8, 52, .25), at('colossus', 3), .55, huge=.4)
    M.add(shing(.9, 1180), at('colossus', 3), .09, huge=.5)
    M.add(thump(.6, 66, .18), at('colossus', 11), .34, huge=.4)
    M.add(whoosh(.8, 200, 900, .85), at('colossus', 6), .17)
    M.add(roar(1.62), at('colossus', 24), .74, huge=.5)
    M.add(sub_drop(1.7, 68, 33, .8, 2.0), at('colossus', 25), .46)
    M.add(taiko(52, 1.5, .45), at('colossus', 25), .5, huge=.3)
    M.add(wind(1.5, 250, 2200, 8), at('colossus', 26), .26)

    # 3. the eye: the world drops away
    for off in (3, 19):
        Q.add(heartbeat(), at('eye', off), .52, room=.25)
    Q.add(wind(2.3, 120, 420, .5), at('eye'), .045)
    Q.add(drip(), at('eye', 12), .05, pan=.35, huge=.8)
    Q.add(whoosh(.46, 300, 3800, .97, 2.2, 3), at('eye', 24), .14)
    t = at('eye', 35)
    M.add(shing(1.2, 2480), t, .3, huge=.45)
    M.add(thump(.7, 58, .2), t, .72, room=.3)
    M.add(electric(.35, 60), t, .12)

    # 4. the fist
    for i, off in enumerate((5, 8, 11, 13, 15)):
        M.add(grains(.2, 26, 240, 1500, (.008, .03)), at('clench', off), .09 + i * .02, room=.2)
    M.add(riser(at('clench', 17) - at('clench', 5), 55, 150, .35), at('clench', 5), .2)
    t = at('clench', 17)
    M.add(sub_drop(1.5, 105, 34, .4), t, .66)
    M.add(crunch(.55, .09, 300, 7000, 3), t, .3, huge=.35)
    M.add(electric(1.05, 46) * decay(1.05, .6), t, .24, room=.2)
    M.add(whoosh(.7, 4200, 260, .1), t, .34)
    M.add(taiko(58), t, .55, huge=.25)

    # 5. the mountain comes down
    M.add(rumble(2.15, 130, 7, .5, .02), at('descent'), .55, huge=.2)
    M.add(braam(32.7, 1.7), at('descent', 6), .34, huge=.4)
    for off, g in ((0, .42), (12, .46), (22, .5), (30, .55), (36, .6), (41, .66), (45, .72), (48, .8)):
        M.add(taiko(54 + off * .25, .7, .2), at('descent', off), g, huge=.22)
    M.add(whoosh(at('descent', 50) - at('descent', 24), 90, 2600, .985, 1.1, 2.6), at('descent', 24), .72)
    M.add(riser(at('descent', 50) - at('descent', 28), 34, 120, .5), at('descent', 28), .46)

    # 6. take-off
    Q.add(riser(at('launch', 17) - at('launch', 1), 90, 620, .25, 1.8), at('launch', 1), .15, room=.2)
    Q.add(grains(.68, 60, 500, 3000, (.006, .02), .6), at('launch', 2), .1)
    t = at('launch', 17)
    M.add(click(.06, 1500, .012), t, .7)
    M.add(sub_drop(1.5, 120, 33, .38), t, .78)
    M.add(crunch(1.0, .17, 80, 5200, 5), t, .55, huge=.3)
    M.add(grains(1.5, 240, 220, 2600, (.01, .06), 1.9), t + .03, .34, room=.4)
    M.add(whoosh(.8, 280, 5200, .22), t, .52)
    M.add(taiko(56), t, .62, huge=.25)

    # 7. flight
    M.add(wind(at('split') - at('charge'), 420, 3800, 11), at('charge'), .32)
    M.add(electric(at('split') - at('charge'), 30), at('charge'), .1)
    M.add(riser(at('split') - at('charge'), 62, 190, .5, 1.2), at('charge'), .24)
    M.add(whoosh(.5, 500, 5200, .55), at('charge'), .36)
    M.add(whoosh(.42, 3600, 300, .12), at('charge', 21), .45)
    k, step = 0.0, 6.0
    while k < 36:
        M.add(taiko(66 + k * .4, .45, .11), at('charge', k), .3 + k * .006, pan=-.2 if int(k) % 2 else .2, room=.3)
        k += step
        step = max(2.6, step * .86)

    # 8. split screen
    for off, pan in ((6, -.7), (10, .7)):
        M.add(whoosh(.34, 600, 6400, .72), at('split', off - 6), .4, pan=pan)
        M.add(taiko(60 if pan < 0 else 46, 1.0, .25), at('split', off), .7, pan=pan * .5, huge=.25)
        M.add(shing(.6, 1900 if pan < 0 else 940), at('split', off), .13, pan=pan, room=.3)
    M.add(riser(at('breath') - at('split', 10), 120, 880, .55, 2.2), at('split', 10), .46)
    for i in range(7):
        M.add(taiko(70 + i * 5, .3, .07), at('split', 15 + i * 1.75), .2 + i * .065, room=.25)

    # 9. the held breath
    Q.add(fade(osc(np.full(int(1.55 * SR), 6180.0)) + .4 * osc(np.full(int(1.55 * SR), 8240.0)), .7, .03), at('breath', 1), .0085, huge=.5)
    Q.add(drip(), at('breath', 7), .3, pan=.05, huge=1.0)
    Q.add(heartbeat(), at('breath', 11), .34, room=.2)
    suck = explosion(1.0, .34, 7000)[:, ::-1]
    Q.add(fade(suck, .5, .004), at('breath', 37) - 1.0, .3)
    Q.add(fade(osc(np.linspace(30, 150, int(.8 * SR))) * np.linspace(0, 1, int(.8 * SR)) ** 3, .05, .004), at('breath', 37) - .8, .34)

    # 10. first touch: a tiny glass note
    Q.add(shing(.5, 4200), at('touch'), .17, huge=.7)
    Q.add(click(.02, 5000, .003), at('touch'), .5)

    # THE HIT
    t = at('touch', 2)
    M.add(click(.08, 900, .02), t, 1.0)
    M.add(sub_drop(3.2, 130, 25, 1.05, 3.4), t, 1.35, huge=.1)
    M.add(crunch(1.6, .26, 60, 6500, 7), t, .95, huge=.45)
    M.add(explosion(3.0, .62), t, .66, huge=.35)
    M.add(taiko(43, 2.0, .62), t, 1.0, huge=.5)
    M.add(gong(61, 3.4), t, .22, huge=.5)

    # 11. one blow for each drawing
    beats = [(0, 52, 2200), (2, 70, 5200), (4, 46, 1700), (6, 88, 8200), (8, 40, 1200),
             (10, 75, 6400), (12, 58, 3000), (14, 96, 9000), (16, 44, 1400)]
    for i, (off, f, bright) in enumerate(beats):
        tb = at('frames', off)
        M.add(taiko(f, .55, .13), tb, .72, pan=(-1) ** i * .35, room=.3)
        M.add(crunch(.16, .032, 200 + i * 60, bright, 6), tb, .44, pan=(-1) ** (i + 1) * .5)
        M.add(click(.03, 3000, .004), tb, .45)
        if i % 2:
            M.add(shing(.35, 1500 + 230 * i), tb, .12, pan=.4, room=.3)
    M.add(electric(.9, 70), at('frames'), .26)
    M.add(whoosh(.42, 700, 9000, .96, 1.5, 3), at('frames', 12), .5)

    # 12. everything stops: pressure, ringing, space cracking
    t0, d = at('hitstop'), at('bite') - at('hitstop')
    t = tt(d)
    u = t / d
    drone = saw(36.7 + 5 * u ** 2) + saw(37.15 + 5.4 * u ** 2) + .8 * saw(55 + 7 * u ** 2) + 1.2 * osc(36.7 + 5 * u ** 2)
    drone = filt(drone, 24, 210, 3)
    drone = norm(drone) * (.72 + .28 * np.sin(2 * np.pi * np.cumsum(7 + 13 * u) / SR)) * (.55 + .45 * u ** 1.5)
    M.add(fade(drive(drone, 2.0), .03, .02), t0, .52, huge=.1)
    ring = (osc(np.full(len(t), 3320.0)) + .6 * osc(3341 + 120 * u ** 3)) * (.35 + .65 * np.exp(-t / .7))
    M.add(fade(ring, .02, .05), t0, .045, huge=.5)
    M.add(grains(.75, 330, 2200, 9800, (.004, .03), 1.7, tone=True), t0 + .03, .34, huge=.35)
    M.add(grains(.75, 130, 700, 4200, (.005, .03), 1.6), t0 + .03, .3, room=.35)
    M.add(grains(d - .7, 90, 1800, 8000, (.003, .02), .7, tone=True), t0 + .7, .17, huge=.4)
    M.add(electric(d, 24) * (.45 + .55 * u), t0, .17, room=.2)
    for off, g in ((0, .0), (13, .86), (26, .74), (38, .92), (46, .86)):
        if g:
            M.add(sub_drop(.95, 76, 31, .24, 2.4), at('hitstop', off), g * .74)
            M.add(taiko(40, 1.0, .3), at('hitstop', off), g * .58, huge=.45)
            M.add(whoosh(.5, 2400, 160, .08), at('hitstop', off), g * .26)
    M.add(riser(1.05, 70, 520, .55, 2.6), at('bite') - 1.05, .42)

    # 13. stone giving way
    t0 = at('bite')
    M.add(rumble(1.38, 320, 28, .02, .03), t0, .42)
    for off, g in ((0, .95), (11, .72), (20, .86), (27, .98)):
        tb = at('bite', off)
        M.add(thump(.55, 54, .15), tb, g * .82, room=.2)
        M.add(crunch(.6, .1, 110, 3800, 6), tb, g * .56, huge=.3)
        M.add(grains(.5, 90, 300, 3200, (.008, .05), 1.8), tb, g * .34, room=.35)
    M.add(grains(1.3, 260, 150, 1700, (.012, .07), .62), t0, .42, room=.25)
    M.add(electric(1.32, 44), t0, .15)
    creak = svf(saw(38 + 24 * tt(1.3) + 9 * norm(filt(white(1.3), None, 22))), 380 + 700 * tt(1.3), 7)
    M.add(fade(norm(creak), .05, .02), t0, .17, room=.3)

    # 14. everything he has
    t0, d = at('scream'), at('breakthrough') - at('scream')
    M.add(wind(d, 300, 3200, 13), t0, .42)
    M.add(rumble(d, 150, 11, .02, .01), t0, .42)
    chord = sum(riser(d, f, f * 2.05, .12, .9) for f in (73.4, 110, 146.8, 220))
    M.add(norm(chord), t0, .46, huge=.35)
    for i in range(10):
        M.add(taiko(52 + i * 3.5, .4, .09), t0 + d * (1 - (1 - i / 10) ** 1.35), .26 + i * .045, room=.25)
    M.add(shing(.5, 2900), at('scream', 20), .32, huge=.4)
    M.add(thump(.4, 64, .12), at('scream', 20), .66)

    # 15. black lightning
    for i, off in enumerate((0, 4, 8)):
        tb = at('breakthrough', off)
        M.add(electric(.17, 140), tb, .62, pan=(-.4, .4, 0)[i])
        M.add(crunch(.24, .05, 70, 8800, 9), tb, .72 + i * .08, huge=.25)
        M.add(sub_drop(.4, 120 + i * 18, 38, .12, 3.2), tb, .84 + i * .1)
        M.add(click(.05, 1800, .008), tb, .8)
    M.add(electric(.2, 120), at('breakthrough', 10), .3)
    Q.add(fade(osc(np.full(int(.24 * SR), 1760.0)) * np.linspace(.2, 1, int(.24 * SR)), .01, .004), at('breakthrough', 12), .045)

    # 16. RELEASE, the biggest sound in the piece
    t = at('release')
    M.add(click(.1, 700, .03), t, 1.0)
    M.add(sub_drop(3.4, 150, 22, 1.45, 3.8), t, 1.55)
    M.add(explosion(4.0, 1.15, 7800), t, 1.18, huge=.4)
    M.add(crunch(2.1, .42, 50, 5400, 8), t, .8, huge=.4)
    M.add(taiko(38, 2.4, .8), t, 1.1, huge=.55)
    M.add(gong(55, 4.4), t, .3, huge=.45)
    for off, g in ((7, .76), (16, .62), (29, .5)):
        tb = at('release', off)
        M.add(sub_drop(1.2, 84, 28, .34, 2.8), tb, g * .78)
        M.add(whoosh(.85, 3400, 140, .12), tb, g * .6)
    M.add(grains(2.1, 420, 140, 2400, (.014, .09), 1.35), t + .08, .38, room=.4)
    sweep = whoosh(1.2, 260, 8600, .84, 1.9, 1.7)
    M.add(sweep, at('release', 4), .36, huge=.35)
    M.add(pad([146.8, 220, 293.7, 370, 440], 2.1, .75, .4, 5200), at('release', 5), .17, huge=.5)

    # 17. seen from afar: the light first ...
    Q.add(fade(osc(np.full(int(1.0 * SR), 1174.7)) + .5 * osc(np.full(int(1.0 * SR), 1760.0)) + .3 * osc(np.full(int(1.0 * SR), 2349.3)), .12, .35), at('dome'), .035, huge=.9)
    Q.add(wind(.95, 800, 5200, 3), at('dome'), .05)
    # ... and then the sound arrives
    t = at('dome', 22)
    M.add(click(.07, 400, .025), t, .6, huge=.6)
    M.add(sub_drop(3.0, 100, 23, 1.2, 3.0), t, 1.34, huge=.15)
    M.add(explosion(3.5, 1.05, 2600), t, 1.05, huge=.55)
    M.add(taiko(36, 2.2, .75), t, .92, huge=.6)
    M.add(rumble(2.9, 160, 7, .02, .8), t, .62, huge=.25)
    M.add(grains(2.4, 520, 110, 1500, (.018, .11), 1.2), t + .15, .35, huge=.35)
    M.add(sub_drop(1.5, 74, 28, .5, 2.4), at('dome', 44), .7)
    M.add(explosion(1.8, .45, 1700), at('dome', 45), .46, huge=.45)

    # 18. the god comes apart
    t0 = at('shatter')
    M.add(roar(1.35)[::1], t0 + .02, .4, huge=.65)
    M.add(rumble(1.45, 120, 9, .1, .02), t0, .46)
    d = at('shatter', 32) - t0
    M.add(grains(d, 480, 600, 6800, (.004, .035), .42), t0, .46, room=.3)
    M.add(grains(d, 220, 2400, 10000, (.004, .028), .36, tone=True), t0, .24, huge=.4)
    M.add(riser(d, 55, 640, .5, 2.2), t0, .42, huge=.2)
    for i, off in enumerate((6, 14, 20, 24, 27, 29, 31)):
        M.add(crunch(.18, .03, 600, 6000, 5), at('shatter', off), .2 + i * .045, pan=(-1) ** i * .5, room=.4)
    t = at('shatter', 34)
    M.add(click(.08, 1100, .022), t, .9)
    M.add(sub_drop(3.0, 118, 25, 1.05, 3.0), t, 1.28)
    M.add(explosion(3.2, .8, 6200), t, .8, huge=.5)
    M.add(grains(2.0, 620, 1900, 10500, (.008, .08), 1.5, tone=True), t, .36, huge=.55)
    M.add(grains(2.2, 300, 160, 1800, (.02, .1), 1.3), t + .05, .36, huge=.3)
    M.add(taiko(40, 2.2, .7), t, .95, huge=.55)

    # 19. morning
    M.add(pad([73.4, 146.8, 220, 293.7, 370, 440], 4.4, 1.7, 1.2, 2600), at('shatter', 40), .25, huge=.5)
    M.add(pad([98, 196, 246.9, 293.7, 392], 3.0, 1.0, 1.4, 3000), at('morning', 52), .2, huge=.5)
    M.add(wind(DUR - at('morning'), 200, 1100, .6), at('morning'), .075)
    for f, off in ((587.3, 4), (880, 14), (740, 30), (1174.7, 44)):
        M.add(metal(1.8, [(f, 1), (f * 2.0, .25), (f * 3.01, .1)], .6, .7), at('morning', off), .052, pan=RNG.uniform(-.5, .5), huge=.8)
    t = at('morning', 20)
    M.add(whoosh(.62, 2400, 240, .94, 1.4, 2.4), t - .6, .3)
    M.add(sub_drop(1.7, 96, 31, .42, 2.8), t, .88)
    M.add(crunch(.7, .12, 90, 2800, 5), t, .46, huge=.3)
    M.add(grains(1.0, 130, 400, 3600, (.008, .04), 2.0), t + .02, .22, room=.5)
    M.add(taiko(46, 1.5, .4), t, .66, huge=.4)
    t = at('morning', 66)
    M.add(whoosh(.36, 300, 5200, .96, 1.6, 2.6), t - .35, .26)
    M.add(taiko(42, 2.4, .72), t, 1.0, huge=.6)
    M.add(sub_drop(2.4, 82, 29, .75, 2.4), t, .66)
    M.add(gong(73.4, 3.6), t, .32, huge=.6)
    M.add(click(.05, 1600, .01), t, .5)
    M.add(taiko(96, .5, .08), at('morning', 76), .34, pan=.35, room=.5)


# ------------------------------------------------------------------ mixdown
def impulse(d, tau, hi, lo=90, pre=.012):
    out = []
    for _ in range(2):
        x = filt(white(d), lo, hi, 2) * np.exp(-tt(d) / tau)
        x[:int(pre * SR)] = 0
        out.append(x / np.sqrt(np.sum(x ** 2)))
    return np.stack(out)


def convolve(x, ir):
    size = 1 << int(np.ceil(np.log2(len(x) + len(ir))))
    return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[:len(x)]


def render_bus(bus, irs):
    out = bus.dry.copy()
    for name, level in (('room', .34), ('huge', .46)):
        for ch in range(2):
            if np.any(bus.send[name][ch]):
                out[ch] += convolve(bus.send[name][ch], irs[name][ch]) * level
    return out


def automation(points):
    t = np.arange(N) / SR
    return np.interp(t, [p[0] for p in points], [p[1] for p in points])


def limit(x, ceiling=.89, look=.004, release=.11):
    peak = np.max(np.abs(x), axis=0)
    block = 48
    nb = int(np.ceil(len(peak) / block))
    pk = np.pad(peak, (0, nb * block - len(peak))).reshape(nb, block).max(axis=1)
    need = np.minimum(1.0, ceiling / np.maximum(pk, 1e-9))
    ahead = max(1, int(look * SR / block))
    need = np.array([need[i:i + ahead + 1].min() for i in range(nb)])
    g = np.empty(nb)
    cur = 1.0
    rel = np.exp(-block / (release * SR))
    for i in range(nb):
        cur = need[i] if need[i] < cur else need[i] + (cur - need[i]) * rel
        g[i] = cur
    gain = np.interp(np.arange(len(peak)), np.arange(nb) * block + block / 2, g)
    return np.clip(x * gain, -ceiling, ceiling)


def main():
    build()
    irs = {'room': impulse(.9, .2, 6500), 'huge': impulse(3.4, .82, 4200, 70, .028)}
    main_mix = render_bus(MAIN, irs)
    quiet_mix = render_bus(INTIMATE, irs)

    cut = .012
    pts = [(0, 1)]

    def hole(a, b, floor=0.0, out=cut, back=.003):
        pts.extend([(a - out, 1), (a, floor), (b - back, floor), (b, 1)])

    hole(at('eye', 0) + .18, at('eye', 35), .07, .2, .004)       # the eye: hush
    hole(at('descent', 50), at('launch', 17), .0, .006, .004)      # cut to black, then tension
    hole(at('breath'), at('touch', 2), .0, .035, .002)             # the held breath
    hole(at('breakthrough', 12), at('release'), .0, .02, .002)     # the instant before release
    hole(at('dome') - .01, at('dome', 22), .055, .09, .004)        # light outruns sound
    hole(at('shatter', 32), at('shatter', 34), .04, .012, .002)
    pts.append((DUR, 1))
    main_mix *= automation(pts)

    mix = main_mix + quiet_mix
    mix = np.stack([filt(mix[0], 21, 17500, 2), filt(mix[1], 21, 17500, 2)])
    # gain staging: a gentle saturator glues the hits, the limiter catches the peaks
    ref = np.percentile(np.abs(mix), 99.6)
    mix = mix / ref * .62
    mix = np.tanh(mix * .92) / .92
    mix = limit(mix * 1.34, .86)
    mix *= automation([(0, 0), (.35, 1), (at('morning', 100), 1), (at('morning', 126), 0), (DUR, 0)])

    os.makedirs('out', exist_ok=True)
    pcm = (np.clip(mix.T, -1, 1) * 32767).astype('<i2')
    with wave.open('out/soundtrack.wav', 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())

    print(f'wrote out/soundtrack.wav  {DUR:.3f}s  peak {np.abs(mix).max():.3f}')
    for name in ('establish', 'colossus', 'eye', 'descent', 'breath', 'frames', 'hitstop', 'bite',
                 'breakthrough', 'release', 'dome', 'shatter', 'morning'):
        i = int(at(name) * SR)
        seg = mix[:, i:i + SR]
        print(f'  {name:13s} t={at(name):6.2f}s  first-second rms {20 * np.log10(np.sqrt(np.mean(seg ** 2)) + 1e-9):6.1f} dB')


if __name__ == '__main__':
    main()
