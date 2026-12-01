"""The whole soundtrack, synthesised from code and timed from the animation and the physics bake.

run with Blender's Python:  blender -b --factory-startup --python sound.py
writes audio/mix_raw.wav, audio/stems/*.wav and audio/events.json
"""
import os, sys, math, json, wave, pickle, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import motion as MO
import cameras as CAM

SR = 48000
N = int(VIDEO_LEN * SR)
T = np.arange(N) / SR
RNG = np.random.default_rng(1234)


# ---------------------------------------------------------------- DSP helpers
def fftconv(x, h):
    n = len(x) + len(h) - 1
    m = 1 << int(math.ceil(math.log2(n)))
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(h, m), m)[:n]


def resonator(freq, decay, gain=1.0):
    n = int(min(decay * 7, 1.5) * SR)
    t = np.arange(n) / SR
    h = np.exp(-t / decay) * np.sin(2 * np.pi * freq * t)
    return h * gain / (np.abs(np.fft.rfft(h, max(4096, n))).max() + 1e-9)


def shape_spectrum(x, pts):
    """Static EQ: pts = [(freq, gain_db), ...] interpolated on a log axis."""
    m = 1 << int(math.ceil(math.log2(len(x) + 1024)))
    X = np.fft.rfft(x, m)
    f = np.fft.rfftfreq(m, 1 / SR)
    lf = np.log10(np.maximum(f, 5))
    g = np.interp(lf, [math.log10(a) for a, _ in pts], [b for _, b in pts])
    return np.fft.irfft(X * 10 ** (g / 20), m)[:len(x)]


def band(x, lo, hi, soft=1.4):
    pts = [(max(5, lo / soft / soft), -70), (lo / soft, -18), (lo, 0), (hi, 0), (hi * soft, -18), (min(23000, hi * soft * soft), -70)]
    return shape_spectrum(x, pts)


def noise_(n):
    return RNG.standard_normal(n)


def env_points(pts, t=T):
    return np.interp(t, [a for a, _ in pts], [b for _, b in pts])


def smooth(x, ms):
    k = max(1, int(SR * ms / 1000))
    c = np.cumsum(np.concatenate([[0], x]))
    y = (c[k:] - c[:-k]) / k
    return np.concatenate([np.full(k // 2, y[0]), y, np.full(len(x) - len(y) - k // 2, y[-1])])[:len(x)]


def sweep_noise(n, f0, f1, q=0.5, curve=1.0):
    """Noise whose pass band glides from f0 to f1 (block-wise overlap-add)."""
    out = np.zeros(n)
    hop = 1024
    win = np.hanning(hop * 2)
    for s in range(-hop, n, hop):
        k = min(1.0, max(0.0, (s + hop) / n)) ** curve
        f = f0 * (f1 / f0) ** k
        seg = noise_(hop * 2)
        X = np.fft.rfft(seg)
        fr = np.fft.rfftfreq(hop * 2, 1 / SR)
        X *= np.exp(-0.5 * ((np.log(np.maximum(fr, 1) / f)) / q) ** 2)
        y = np.fft.irfft(X) * win
        a, b = max(0, s), min(n, s + hop * 2)
        out[a:b] += y[a - s:b - s]
    return out / (np.abs(out).max() + 1e-9)


class Bus:
    def __init__(self):
        self.x = np.zeros((2, N))

    def add(self, sig, at=0.0, gain=1.0, pan=0.0):
        s = int(round(at * SR))
        if s >= N:
            return
        if s < 0:
            sig = sig[-s:]
            s = 0
        sig = sig[: N - s]
        a = (pan + 1) * math.pi / 4
        self.x[0, s:s + len(sig)] += sig * gain * math.cos(a) * 1.414
        self.x[1, s:s + len(sig)] += sig * gain * math.sin(a) * 1.414

    def add_st(self, sig, gain=1.0, pan=None):
        if pan is None:
            self.x += sig[None, :] * gain
        else:
            a = (np.clip(pan, -1, 1) + 1) * math.pi / 4
            self.x[0] += sig * gain * np.cos(a) * 1.414
            self.x[1] += sig * gain * np.sin(a) * 1.414


# ---------------------------------------------------------------- timeline helpers
VT = np.linspace(0, VIDEO_LEN, 3401)
WT = world_time(VT)
RATE = time_rate(VT)


def video_of_world(w):
    """Video time at which world time w is on screen (None if it is skipped by the cut)."""
    a = VT < V_JUMP - 1e-6
    if w <= WT[a].max():
        return float(np.interp(w, WT[a], VT[a]))
    b = ~a
    if w < WT[b].min() or w > WT[b].max():
        return None
    return float(np.interp(w, WT[b], VT[b]))


def rate_at(v):
    return float(time_rate(v))


def stretch(v):
    """Playback factor for one-shot sounds: <1 means lower and longer (slow motion)."""
    r = min(1.0, max(0.05, rate_at(v)))
    return float(r ** 0.34)


def resample_by(x, factor):
    n = int(len(x) / factor)
    return np.interp(np.arange(n) * factor, np.arange(len(x)), x)


_CAM = {}


def screen_info(v, p):
    """Stereo pan and distance gain of a world position as seen by the camera at video time v."""
    k = int(v * 30)
    if k not in _CAM:
        pos, aim, lens, *_ = CAM.camera(k / 30)
        f = aim - pos
        f = f / np.linalg.norm(f)
        r = np.cross(f, (0, 0, 1.0))
        r /= np.linalg.norm(r)
        _CAM[k] = (pos, f, r, lens)
    pos, f, r, lens = _CAM[k]
    d = p - pos
    dist = float(np.linalg.norm(d))
    pan = float(np.dot(d, r) / (dist + 1e-6)) * 1.5
    behind = 0.65 if np.dot(d, f) < 0 else 1.0
    return max(-0.85, min(0.85, pan)), behind * 3.2 / (3.2 + max(0.0, dist - 1.5))


def object_track(fn_pos):
    """(pan, gain) curves sampled at 30 Hz and interpolated to audio rate."""
    tv = np.arange(0, VIDEO_LEN + 0.05, 1 / 30)
    info = np.array([screen_info(min(v, VIDEO_LEN - 0.01), fn_pos(min(v, VIDEO_LEN - 0.01))) for v in tv])
    cut = [c for c in CAM.CUTS[1:-1]]
    pan = np.interp(T, tv, info[:, 0])
    gain = np.interp(T, tv, info[:, 1])
    return smooth(pan, 25), smooth(gain, 25)


# ---------------------------------------------------------------- engines
def rpm_curve(veh):
    p = MO.VEH[veh]
    rpm = np.zeros(N)
    load = np.zeros(N)
    w = world_time(T)
    sp = (sedan_speed(w) if veh == "sedan" else truck_speed(w)) / p["vmax"]
    if veh == "sedan":
        idle, gears = 760.0, [(0.0, 0.40, 3300, 6500), (0.40, 0.70, 4300, 6500), (0.70, 1.001, 4600, 6300)]
    else:
        idle, gears = 690.0, [(0.0, 0.20, 1200, 2900), (0.20, 0.45, 1650, 2950), (0.45, 0.72, 1800, 2900), (0.72, 1.001, 1900, 2750)]
    moving = (w >= p["launch"]) & (w < p["hit"])
    for lo, hi, r0, r1 in gears:
        m = moving & (sp >= lo) & (sp < hi)
        rpm[m] = r0 + (r1 - r0) * (sp[m] - lo) / (hi - lo)
    tau = w - p["launch"]
    flare = (tau >= 0) & (tau < 1.0)
    if veh == "sedan":
        rpm[flare] = np.maximum(rpm[flare], 4700 * np.minimum(1, tau[flare] / 0.16) * np.exp(-np.maximum(0, tau[flare] - 0.5) * 0.7) + 900)
    else:
        rpm[flare] = np.maximum(rpm[flare], 1900 * np.minimum(1, tau[flare] / 0.3) + 600)
    load[moving] = 1.0
    still = w < p["launch"]
    rpm[still] = idle
    load[still] = 0.16
    for t0 in MO.REV_TIMES[veh]:
        d = w - t0 + 0.05
        m = still & (d > 0) & (d < 1.0)
        peak = 3900 if veh == "sedan" else 1950
        bump = (1 - np.exp(-d[m] / 0.07)) * np.exp(-np.maximum(0, d[m] - 0.17) / 0.2)
        rpm[m] += (peak - idle) * bump
        load[m] = np.maximum(load[m], 0.16 + 0.8 * np.exp(-np.maximum(0, d[m] - 0.2) / 0.1))
    after = w >= p["hit"]
    rpm[after] = idle
    # flywheel inertia: revs cannot jump
    rpm = smooth(rpm, 70 if veh == "sedan" else 130)
    load = smooth(load, 40)
    return rpm, load


def engine_v8():
    rpm, load = rpm_curve("sedan")
    f_fire = rpm / 60 * 4
    ph = np.cumsum(f_fire) / SR
    idx = np.nonzero(np.diff(np.floor(ph)) > 0)[0]
    order = np.floor(ph[idx]).astype(int)
    pattern = np.array([1.0, 0.62, 0.86, 1.0, 0.55, 0.93, 0.70, 0.96])        # cross-plane bank sequence
    lag = np.array([0.0, 0.11, -0.05, 0.02, 0.13, -0.04, 0.07, 0.0])
    train = np.zeros(N)
    rasp = np.zeros(N)
    for i, o in zip(idx, order):
        j = int(i + lag[o % 8] / max(f_fire[i], 1) * SR * 0.8 + RNG.integers(-12, 12))
        if 0 <= j < N:
            a = pattern[o % 8] * (0.9 + 0.2 * RNG.random()) * (0.45 + 0.55 * load[i])
            train[j] += a
            m = min(N - j, 260)
            rasp[j:j + m] += a * noise_(m) * np.exp(-np.arange(m) / 55)
    body = sum(fftconv(train, resonator(f, d, g))[:N] for f, d, g in ((62, 0.030, 1.0), (104, 0.022, 1.2), (196, 0.012, 0.9), (330, 0.008, 0.55), (610, 0.004, 0.33), (1180, 0.0025, 0.16)))
    bright = band(rasp, 700, 4200) * (0.25 + 0.75 * load ** 2)
    sub = np.sin(2 * np.pi * np.cumsum(rpm / 60 * 2) / SR) * (0.25 + 0.3 * load)
    intake = band(noise_(N), 180, 1500) * load ** 2 * np.clip((rpm - 1500) / 4500, 0, 1) * (0.7 + 0.3 * np.sin(2 * np.pi * ph))
    x = body * 0.80 + bright * 0.055 + sub * 0.16 + intake * 0.09
    x = np.tanh(x * (1.4 + 1.3 * load)) * 0.62
    return x, rpm, load


def engine_diesel():
    rpm, load = rpm_curve("truck")
    f_fire = rpm / 60 * 3
    ph = np.cumsum(f_fire) / SR
    idx = np.nonzero(np.diff(np.floor(ph)) > 0)[0]
    order = np.floor(ph[idx]).astype(int)
    pattern = np.array([1.0, 0.86, 0.94, 0.80, 0.98, 0.88])
    train = np.zeros(N)
    knock = np.zeros(N)
    for i, o in zip(idx, order):
        j = int(i + RNG.integers(-18, 18))
        if 0 <= j < N:
            a = pattern[o % 6] * (0.86 + 0.28 * RNG.random())
            train[j] += a * (0.55 + 0.45 * load[i])
            m = min(N - j, 190)
            knock[j:j + m] += a * noise_(m) * np.exp(-np.arange(m) / 26) * (1.25 - 0.55 * load[i])
    body = sum(fftconv(train, resonator(f, d, g))[:N] for f, d, g in ((38, 0.060, 1.2), (66, 0.040, 1.3), (118, 0.024, 0.9), (205, 0.013, 0.6), (420, 0.006, 0.35), (880, 0.003, 0.18)))
    clatter = band(knock, 1300, 4600) + band(knock, 520, 900) * 0.7
    sub = np.sin(2 * np.pi * np.cumsum(rpm / 60 * 1.5) / SR) * (0.3 + 0.35 * load)
    # turbo: boost lags behind load and dumps at every shift
    boost = np.clip((rpm - 800) / 1900, 0, 1) * load
    drop = np.maximum(0, -np.gradient(smooth(rpm, 60)) * SR / 5000)
    boost = smooth(boost * (1 - np.clip(drop, 0, 0.9)), 380)
    fw = 1700 + 5300 * boost
    whistle = np.sin(2 * np.pi * np.cumsum(fw) / SR) + 0.35 * np.sin(2 * np.pi * np.cumsum(fw * 1.51) / SR)
    whistle = whistle * boost ** 1.6 * (0.85 + 0.15 * smooth(noise_(N), 8) * 12)
    hiss = band(noise_(N), 2500, 9000) * boost ** 2
    psh = band(noise_(N), 900, 6500) * smooth(np.clip(drop - 0.08, 0, 1), 70)
    x = body * 0.86 + clatter * 0.082 + sub * 0.22 + whistle * 0.050 + hiss * 0.026 + psh * 0.46
    x = np.tanh(x * (1.35 + load)) * 0.66
    return x, rpm, load


# ---------------------------------------------------------------- one-shot sounds
def tnoise(dur, tau, lo, hi):
    n = int(dur * SR)
    return band(noise_(n), lo, hi) * np.exp(-np.arange(n) / SR / tau)


def modal(freqs, taus, amps, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for f, tau, a in zip(freqs, taus, amps):
        x += a * np.sin(2 * np.pi * f * t + RNG.uniform(0, 6.28)) * np.exp(-t / tau)
    x[:48] *= np.linspace(0, 1, 48)
    return x


def clang(size=1.0, bright=1.0):
    base = RNG.uniform(180, 620) / size
    ratios = np.array([1.0, 1.47, 2.09, 2.56, 3.41, 4.23, 5.77]) * RNG.uniform(0.96, 1.04, 7)
    taus = RNG.uniform(0.025, 0.16, 7) * size / (1 + ratios * 0.18)
    amps = RNG.uniform(0.3, 1.0, 7) / (1 + ratios * (0.45 / bright))
    x = modal(base * ratios, taus, amps, 0.45 * size + 0.1)
    hit = tnoise(0.05, 0.008, 1200, 9000)
    x[: len(hit)] += hit * 0.9
    return x / (np.abs(x).max() + 1e-9)


def tink():
    f = RNG.uniform(2600, 6800)
    x = modal([f, f * 1.59, f * 2.31], [0.05, 0.03, 0.018], [1.0, 0.55, 0.3], 0.22)
    return x / 1.6


def glass_ping():
    f = RNG.uniform(3200, 10500)
    x = modal([f, f * RNG.uniform(1.22, 1.38), f * RNG.uniform(1.7, 2.1)], RNG.uniform(0.012, 0.07, 3), [1.0, 0.6, 0.35], 0.2)
    c = tnoise(0.012, 0.002, 5000, 15000)
    x[: len(c)] += c * 0.8
    return x / 2.0


def clack():
    x = modal(RNG.uniform(300, 1500, 3), RNG.uniform(0.008, 0.03, 3), [1, 0.7, 0.4], 0.12)
    c = tnoise(0.04, 0.006, 600, 5000)
    x[: len(c)] += c
    return x / 2.2


def thud(size=1.0):
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    f = RNG.uniform(48, 95) / math.sqrt(size)
    x = np.sin(2 * np.pi * f * t * (1 - 0.35 * t)) * np.exp(-t / (0.06 * size))
    c = tnoise(0.12, 0.025, 90, 900)
    x[: len(c)] += c * 0.45
    x[:96] *= np.linspace(0, 1, 96)
    return x / 1.3


def concrete_hit(size=1.0):
    x = thud(size) * 0.8
    g = tnoise(0.22, 0.05, 700, 5200) * (np.abs(noise_(int(0.22 * SR))) ** 1.6) * 0.5
    x[: len(g)] += g
    return x / 1.4


def sheet_wobble(dur=0.9):
    n = int(dur * SR)
    t = np.arange(n) / SR
    wob = 1 + 0.35 * np.sin(2 * np.pi * (9 - 4 * t) * t) * np.exp(-t / 0.5)
    x = np.zeros(n)
    for f, a, tau in ((92, 1.0, 0.35), (151, 0.8, 0.3), (263, 0.6, 0.22), (415, 0.4, 0.16), (760, 0.25, 0.1)):
        x += a * np.sin(2 * np.pi * np.cumsum(f * wob) / SR) * np.exp(-t / tau)
    c = tnoise(0.18, 0.035, 500, 6000)
    x[: len(c)] += c * 1.2
    return x / (np.abs(x).max() + 1e-9)


def tear(dur=0.5):
    n = int(dur * SR)
    grain = np.zeros(n)
    pos = 0
    while pos < n:
        grain[pos:pos + 40] += RNG.uniform(0.2, 1.0) * np.hanning(40)[: max(0, min(40, n - pos))]
        pos += int(RNG.exponential(SR / 260)) + 20
    x = noise_(n) * smooth(grain, 2)
    x = sum(fftconv(x, resonator(f, 0.006, 1.0))[:n] for f in RNG.uniform(500, 4200, 5))
    e = np.interp(np.arange(n) / n, [0, 0.06, 0.4, 1.0], [0, 1, 0.55, 0])
    x *= e
    return x / (np.abs(x).max() + 1e-9)


def groan(dur, f0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    fm = f0 * (1 + 0.10 * np.sin(2 * np.pi * 1.7 * t + RNG.uniform(0, 6)) + 0.05 * smooth(noise_(n), 30) * 8)
    ph = 2 * np.pi * np.cumsum(fm) / SR
    x = np.sin(ph + 2.4 * np.sin(ph * 2.01)) * 0.6 + np.sin(ph * 3.02 + 1.1 * np.sin(ph)) * 0.25
    stick = np.clip(smooth(np.abs(noise_(n)), 14) * 2.2 - 1.15, 0, 1)
    x *= (0.25 + stick) * np.hanning(n)
    return x / (np.abs(x).max() + 1e-9)


def impact_boom(sfx, v, power):
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    f = 30 + 75 * np.exp(-t / 0.16)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.62)
    sub[:64] *= np.linspace(0, 1, 64)
    thump = band(noise_(n), 35, 260) * np.exp(-t / 0.20)
    crack = band(noise_(n), 900, 11000) * (np.exp(-t / 0.035) + 0.22 * np.exp(-t / 0.22))
    slam = np.tanh((sub * 1.5 + thump * 1.0 + crack * 0.72) * 1.5) * 0.9
    sfx.add(slam, v, 0.92 * power, 0.0)
    # the nose folding: a dense burst of buckling metal
    for k in range(int(90 * power)):
        dt = RNG.exponential(0.14)
        s = clang(RNG.uniform(0.6, 2.2), RNG.uniform(0.8, 1.6))
        s = resample_by(s, max(0.35, stretch(v + dt)))
        sfx.add(s, v + dt, 0.20 * power * math.exp(-dt / 0.5) * RNG.uniform(0.4, 1.0), RNG.uniform(-0.6, 0.6))
    for dt, dur, g in ((0.01, 0.55, 0.5), (0.09, 0.8, 0.4), (0.26, 0.9, 0.26), (0.55, 1.1, 0.16)):
        sfx.add(resample_by(tear(dur * 0.6), stretch(v + dt)), v + dt, g * power, RNG.uniform(-0.4, 0.4))
    # glass: windscreen and lamps
    for k in range(int(330 * power)):
        dt = 0.025 + abs(RNG.normal(0, 0.09)) + (RNG.exponential(0.35) if k % 3 == 0 else 0)
        s = resample_by(glass_ping(), max(0.45, stretch(v + dt)))
        sfx.add(s, v + dt, 0.085 * RNG.uniform(0.3, 1.0), RNG.uniform(-0.75, 0.75))
    shat = tnoise(0.7, 0.14, 3200, 14000)
    sfx.add(shat, v + 0.11, 0.30 * power)


def main():
    t0 = time.time()
    engines = Bus()
    sfx = Bus()
    debris = Bus()
    amb = Bus()
    send = Bus()

    # ------------------------------------------------ engines, placed where the vehicles appear
    def veh_pos(veh, v):
        w = float(world_time(v))
        return np.array((float(MO.root_x(veh, w)) + (1.4 if veh == "sedan" else 2.0), MO.lane_y(veh, w), 0.8))

    v8, rpm_s, load_s = engine_v8()
    dz, rpm_t, load_t = engine_diesel()
    print("engines synthesised", round(time.time() - t0, 1), flush=True)
    pan_s, g_s = object_track(lambda v: veh_pos("sedan", v))
    pan_t, g_t = object_track(lambda v: veh_pos("truck", v))
    mix_s = env_points([(0, 0.80), (2.9, 0.80), (3.1, 1.0), (10.0, 1.0), (10.05, 0.55), (10.42, 0.0), (34, 0.0)])
    mix_t = env_points([(0, 0.78), (2.9, 0.78), (3.3, 0.42), (5.0, 0.10), (7.0, 0.04), (10.0, 0.02), (16.9, 0.02), (17.0, 1.0), (23.0, 1.0), (23.05, 0.55), (23.45, 0.0), (34, 0.0)])
    # doppler as the truck sweeps past the wreck camera
    dop = env_points([(0, 1), (22.12, 1.0), (22.22, 1.075), (22.52, 1.05), (22.66, 0.93), (22.74, 0.9), (22.75, 1.0), (34, 1.0)])
    pos_ = np.cumsum(dop)
    pos_ -= pos_[0]
    base_idx = np.arange(N, dtype=float)
    warp = np.where((T > 22.12) & (T < 22.74), base_idx[int(22.12 * SR)] + (pos_ - pos_[int(22.12 * SR)]), base_idx)
    dz = np.interp(warp, base_idx, dz)
    ig = np.where(T < 3.0, 1.0, 0)
    engines.add_st(v8 * mix_s * (0.35 + 0.65 * np.maximum(g_s, 0.35 * (T < 10))), 0.78, np.where(T < 3.0, 0.38, pan_s * 0.7))
    engines.add_st(dz * mix_t * (0.35 + 0.65 * np.maximum(g_t, 0.35 * (T < 23))), 0.86, np.where(T < 3.0, -0.38, pan_t * 0.7))

    # ------------------------------------------------ tyres, wind and road
    sq = np.zeros(N)
    nz = noise_(N)
    for f, g, q in ((760, 1.0, 0.010), (1130, 0.75, 0.007), (1720, 0.35, 0.005)):
        sq += fftconv(nz, resonator(f, q * 2.2, g))[:N]
    vib = 1 + 0.25 * np.sin(2 * np.pi * 23 * T) + 0.35 * smooth(noise_(N), 20) * 10
    squeal_env = env_points([(0, 0), (3.02, 0), (3.12, 0.95), (3.55, 0.8), (4.1, 0.34), (4.55, 0.0), (34, 0)])
    engines.add_st(np.tanh(sq * vib * 0.9) * squeal_env, 0.20, pan_s * 0.6)
    scrub = band(noise_(N), 140, 1400) * env_points([(0, 0), (3.0, 0), (3.1, 1), (4.2, 0.35), (4.8, 0), (34, 0)])
    engines.add_st(scrub, 0.05, pan_s * 0.6)
    # the truck's launch: the clutch drops at 17.10, the duals spin and scrub
    chirp = env_points([(0, 0), (17.08, 0), (17.16, 0.95), (17.55, 0.62), (18.05, 0.26), (18.45, 0.0), (34, 0)])
    engines.add_st(np.tanh(sq * vib * 0.8) * chirp, 0.14, pan_t * 0.6)
    scrub_t = band(noise_(N), 90, 950) * env_points([(0, 0), (17.08, 0), (17.18, 1), (18.0, 0.45), (18.7, 0), (34, 0)])
    engines.add_st(scrub_t, 0.07, pan_t * 0.6)
    w_all = world_time(T)
    spd = np.where(T < V_JUMP, np.where(T < V_SEDAN_HIT, sedan_speed(w_all) / SEDAN_VMAX, 0), np.where(T < V_TRUCK_HIT, truck_speed(w_all) / TRUCK_VMAX, 0))
    spd = smooth(spd, 30)
    wind = band(noise_(N), 220, 2400) * spd ** 2
    road = band(noise_(N), 35, 320) * spd ** 1.4 * (1 + 0.35 * np.sin(2 * np.pi * np.cumsum(spd * 13.0) / SR))
    amb.add_st(wind, 0.085)
    amb.add_st(road, 0.12)
    # passing-by whoosh, and track posts flicking past the side-on shots
    wh = sweep_noise(int(0.9 * SR), 1900, 260, 0.55) * np.interp(np.linspace(0, 1, int(0.9 * SR)), [0, 0.42, 0.52, 1], [0, 0.55, 1, 0]) ** 1.6
    sfx.add(wh, 22.42, 0.42, -0.2)
    for veh, a, b in (("sedan", 7.25, 8.75), ("truck", 20.5, 22.12)):
        last = None
        for v in np.arange(a, b, 0.004):
            x = float(MO.root_x(veh, float(world_time(v))))
            k = math.floor(x / 5.0)
            if last is not None and k != last:
                s = sweep_noise(int(0.12 * SR), 1500, 500, 0.5) * np.hanning(int(0.12 * SR))
                sfx.add(s, v - 0.05, 0.10 * float(np.interp(v, [a, b], [0.7, 1.0])), RNG.uniform(-0.3, 0.3))
            last = k
    # ------------------------------------------------ room tone
    room = band(noise_(N), 40, 520) * 0.010 + np.sin(2 * np.pi * 100 * T) * 0.0018 + np.sin(2 * np.pi * 200.3 * T) * 0.0009
    amb.add_st(room * env_points([(0, 0.4), (0.25, 1.0), (33.4, 1.0), (34, 0.25)]), 1.0)

    # ------------------------------------------------ the two crashes
    impact_boom(sfx, V_SEDAN_HIT, 1.0)
    impact_boom(sfx, V_TRUCK_HIT, 1.28)
    # concrete giving way
    for k in range(120):
        dt = abs(RNG.normal(0.02, 0.16))
        sfx.add(resample_by(concrete_hit(RNG.uniform(0.6, 2.4)), max(0.45, stretch(23.0 + dt))), 23.0 + dt, 0.20 * math.exp(-dt / 0.4), RNG.uniform(-0.2, 0.7))
    rum = band(noise_(int(2.2 * SR)), 28, 190) * np.exp(-np.arange(int(2.2 * SR)) / SR / 0.7)
    sfx.add(rum, 23.01, 0.55)
    # coolant bursting out of the split radiators, then dripping
    for v0, g in ((10.46, 0.55), (23.66, 0.7), (23.50, 0.4)):
        n = int(3.4 * SR)
        hiss = band(noise_(n), 1400, 9500) * np.interp(np.arange(n) / SR, [0, 0.05, 0.5, 1.6, 3.4], [0, 1, 0.45, 0.12, 0])
        gurgle = band(noise_(n), 180, 900) * np.clip(smooth(np.abs(noise_(n)), 22) * 3 - 1.9, 0, 1) * np.interp(np.arange(n) / SR, [0, 0.1, 1.5, 3.4], [0, 1, 0.5, 0])
        sfx.add(hiss, v0, 0.060 * g, 0.15)
        sfx.add(gurgle, v0, 0.20 * g, -0.1)
    for veh_v in ((12.0, 16.9), (25.0, 33.6)):
        for k in range(46):
            v = RNG.uniform(*veh_v)
            f = RNG.uniform(500, 1500)
            n = int(0.05 * SR)
            t = np.arange(n) / SR
            drip = np.sin(2 * np.pi * np.cumsum(f * (1 + 9 * t)) / SR) * np.exp(-t / 0.010)
            sfx.add(resample_by(drip, stretch(v)), v, 0.030, RNG.uniform(-0.5, 0.5))
    # ------------------------------------------------ time-bending transitions and the slow-motion bed
    for v, f0, f1, g, dur in ((10.12, 2600, 90, 0.34, 1.0), (23.12, 2600, 80, 0.38, 1.0), (15.55, 110, 2300, 0.24, 0.62), (28.55, 100, 2300, 0.26, 0.62)):
        n = int(dur * SR)
        e = np.interp(np.linspace(0, 1, n), [0, 0.15, 0.7, 1.0], [0, 1, 0.6, 0]) if f1 < f0 else np.interp(np.linspace(0, 1, n), [0, 0.82, 1.0], [0, 1, 0]) ** 1.7
        sfx.add(sweep_noise(n, f0, f1, 0.6) * e, v, g)
    for a, b in ((10.55, 15.95), (23.55, 28.95)):
        n = int((b - a) * SR)
        t = np.arange(n) / SR
        e = np.minimum(1, t / 0.7) * np.minimum(1, (t[-1] - t) / 0.4)
        drone = (np.sin(2 * np.pi * 36.7 * t) + 0.7 * np.sin(2 * np.pi * 55.4 * t + 0.5 * np.sin(2 * np.pi * 0.23 * t)) + 0.25 * np.sin(2 * np.pi * 110.9 * t)) * e
        air = band(noise_(n), 150, 700) * e * (0.7 + 0.3 * np.sin(2 * np.pi * 0.31 * t))
        amb.add(drone, a, 0.052)
        amb.add(air, a, 0.014)
        for k in range(15):
            v = RNG.uniform(a + 0.1, b - 1.0)
            sfx.add(groan(RNG.uniform(0.45, 1.3), RNG.uniform(42, 170)), v, RNG.uniform(0.07, 0.16), RNG.uniform(-0.6, 0.6))
    # ------------------------------------------------ every part letting go, in sync with the picture
    with open(os.path.join(BUILD, "plan.pkl"), "rb") as fh:
        plan = pickle.load(fh)
    heavy = {"hood": "sheet", "fender_f_l": "sheet", "fender_f_r": "sheet"}
    last_by_cell = {}
    count = 0
    for veh in ("sedan", "truck"):
        for b in sorted(plan[veh], key=lambda q: q["t"]):
            v = b["t"]
            hit = V_SEDAN_HIT if veh == "sedan" else V_TRUCK_HIT
            if b["kind"] == "shard" or v >= VIDEO_LEN:
                continue
            m = b["mass"]
            if m < 0.12 and RNG.random() < 0.65:
                continue
            key = int(v * 26)
            last_by_cell[key] = last_by_cell.get(key, 0) + 1
            if last_by_cell[key] > 3 and m < 3:
                continue
            pan, dg = screen_info(v, np.array(b["p0"]))
            s_ = max(0.34, stretch(v))
            g = min(0.32, 0.045 + 0.05 * math.log1p(m)) * dg * (0.55 if v < hit + 0.3 else 1.0)
            grp = b["group"]
            if grp in heavy:
                snd, g = sheet_wobble(1.1), 0.42 * dg
            elif grp == "bolt" or m < 0.12:
                snd, g = tink(), 0.055 * dg
            elif grp in ("hose", "belt", "wire", "duct", "airbox", "fanshroud", "fanblade", "airfilter") or b["kind"] in ("piece", "plastic"):
                snd = clack()
                if m > 0.6:
                    sfx.add(resample_by(tear(0.22), s_), v - 0.01, g * 0.55, pan)
            elif grp in ("block", "head"):
                snd, g = clang(2.4, 0.8), 0.34 * dg
                sfx.add(resample_by(concrete_hit(2.0), s_), v, 0.28 * dg, pan)
            else:
                snd = clang(max(0.6, min(2.2, 0.55 + m ** 0.5 * 0.35)), 1.1)
                if m > 3:
                    sfx.add(resample_by(tear(0.28), s_), v - 0.02, g * 0.6, pan)
            sfx.add(resample_by(snd, s_), v, g, pan)
            count += 1
    # the turbo loses its bearings: a whine that winds down while it comes apart
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    f = 240 + 3100 * np.exp(-t / 0.75)
    wind_down = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(2 * np.pi * np.cumsum(f * 2.03) / SR)) * np.exp(-t / 0.9) * np.minimum(1, t / 0.03)
    sfx.add(wind_down, 24.57, 0.12, -0.2)
    for dt, g_ in ((0.0, 0.30), (0.05, 0.18)):
        sfx.add(resample_by(clang(1.7, 1.1), 0.55), 24.55 + dt, g_, -0.2)
    sfx.add(resample_by(tear(0.4), 0.5), 24.54, 0.34, -0.2)
    for v_, f0_, f1_, dur_ in ((25.12, 1500, 70, 0.75), (26.20, 80, 1500, 0.45)):
        n_ = int(dur_ * SR)
        e_ = np.interp(np.linspace(0, 1, n_), [0, 0.2, 0.7, 1.0], [0, 1, 0.55, 0]) if f1_ < f0_ else np.interp(np.linspace(0, 1, n_), [0, 0.85, 1.0], [0, 1, 0]) ** 1.6
        sfx.add(sweep_noise(n_, f0_, f1_, 0.6) * e_, v_, 0.17)
    # parts of the turbo ringing, stretched right out
    for k_, v_ in enumerate((25.45, 25.68, 25.97)):
        sfx.add(resample_by(clang(0.85, 1.5), 0.36), v_, 0.085, -0.15 + 0.1 * k_)
    print("release sounds:", count, flush=True)
    # ------------------------------------------------ debris clatter from the physics bake itself
    events = []
    z_s = np.load(os.path.join(BUILD, "sim_sedan.npz"))
    z_t = np.load(os.path.join(BUILD, "sim_truck.npz"))
    FS = float(z_s["FS"])
    info = {b["name"]: b for veh in ("sedan", "truck") for b in plan[veh]}
    cellinfo = {b["name"]: b for b in plan["cells"]}
    sources = [(z_s["rec"], z_s["names"], float(z_s["W0"]), V_JUMP - 0.001, 0.0), (z_t["rec"], z_t["names"], float(z_t["W0"]), VIDEO_LEN, V_JUMP),
               (z_t["prior"], z_t["prior_names"] if "prior_names" in z_t.files else [b["name"] for b in plan["sedan"]], float(z_t["W0"]), VIDEO_LEN, V_JUMP)]
    for rec, names, W0, vmax, vmin in sources:
        P = rec[:, :, :3]
        vel = (P[4:] - P[:-4]) * (FS / 4)
        dv = np.linalg.norm(vel[4:] - vel[:-4] - np.array((0, 0, -9.81 * 4 / FS)), axis=2)
        dv = np.nan_to_num(dv)
        for i in range(P.shape[1]):
            col = dv[:, i]
            cand = np.nonzero(col > 0.55)[0]
            last_k = -999
            for k in cand:
                if k - last_k < 34:
                    continue
                j = k + int(np.argmax(col[k:k + 10]))
                last_k = j
                w = W0 + (j + 4) / FS
                v = video_of_world(w)
                if v is None or v >= vmax or v < vmin:
                    continue
                name = str(names[i])
                b = info.get(name) or cellinfo.get(name)
                if b is None or w < b["w_r"] + 0.05:
                    continue
                events.append((v, float(col[j]), name, P[j + 4, i].astype(float), b.get("kind", "concrete"), b.get("group", "cell"), b["mass"]))
    events.sort(key=lambda e: e[0])
    print("collision events from the bake:", len(events), flush=True)
    bank = dict(glass=[glass_ping() for _ in range(40)], tink=[tink() for _ in range(30)], clack=[clack() for _ in range(30)],
                metal=[clang(0.8, 1.2) for _ in range(30)], metal_big=[clang(1.8, 0.8) for _ in range(20)], concrete=[concrete_hit(RNG.uniform(0.7, 2.0)) for _ in range(24)],
                thud=[thud(1.4) for _ in range(10)], sheet=[sheet_wobble(0.55) for _ in range(8)])
    slots = {}
    used = 0
    for v, dvm, name, pos, kind, group, mass in events:
        if kind == "concrete":
            cls, g = "concrete", 0.07 + 0.04 * math.log1p(mass)
        elif kind == "shard":
            cls, g = "glass", 0.022
        elif group == "bolt" or mass < 0.12:
            cls, g = "tink", 0.026
        elif kind == "wheelpart" and name.endswith("_tire"):
            cls, g = "thud", 0.30
        elif kind == "panel":
            cls, g = "sheet", 0.16
        elif kind in ("piece", "plastic") or group in ("hose", "belt", "wire", "duct", "airbox", "fanblade", "fanshroud"):
            cls, g = "clack", 0.045 + 0.015 * math.log1p(mass)
        else:
            cls = "metal_big" if mass > 6 else "metal"
            g = 0.045 + 0.042 * math.log1p(mass)
        g *= min(1.0, (dvm - 0.4) / 2.6)
        pan, dg = screen_info(v, pos)
        g *= dg
        if g < 0.004:
            continue
        key = (int(v * 40), cls)
        slots[key] = slots.get(key, 0) + 1
        if slots[key] > 3:
            continue
        snd = bank[cls][int(RNG.integers(len(bank[cls])))]
        s_ = max(0.34, stretch(v)) * RNG.uniform(0.92, 1.09)
        debris.add(resample_by(snd, s_), v, g, pan)
        used += 1
        if cls == "thud" or (cls == "metal_big" and dvm > 2.0):
            debris.add(resample_by(thud(1.8), s_), v, g * 0.8, pan)
    print("clatter sounds placed:", used, flush=True)
    # a wheel rolling past
    for veh, tvid in (("truck", 29.0),):
        nm = [b["name"] for b in plan[veh] if b["kind"] == "wheelpart" and b["name"].endswith("_tire")]
        if nm:
            i = list(z_t["names"]).index(nm[0])
            rec = z_t["rec"][:, i, :3]
            tv = np.arange(29.0, 33.6, 1 / 60)
            spd_w, pn, gn = [], [], []
            for v in tv:
                j = int((float(world_time(v)) - float(z_t["W0"])) * FS)
                j = min(max(j, 2), len(rec) - 3)
                sp_ = float(np.linalg.norm(np.nan_to_num(rec[j + 2] - rec[j - 2])) * FS / 4)
                pa, ga = screen_info(v, np.nan_to_num(rec[j]))
                spd_w.append(min(sp_, 6.0) if rec[j][2] < 0.75 else 0.0)
                pn.append(pa)
                gn.append(ga)
            sp_a = np.interp(T, tv, spd_w) * ((T >= 29.0) & (T < 33.6))
            roll = band(noise_(N), 45, 420) * (1 + 0.5 * np.sin(2 * np.pi * np.cumsum(sp_a / 2.7) / SR))
            debris.add_st(roll * smooth(sp_a / 6.0, 60) * np.interp(T, tv, gn), 0.34, np.interp(T, tv, pn))
    # ------------------------------------------------ hall reverb
    n_ir = int(2.3 * SR)
    tt = np.arange(n_ir) / SR
    ir = []
    for ch in range(2):
        h = noise_(n_ir) * np.exp(-tt / 0.40)
        h = shape_spectrum(h, [(20, -20), (90, 0), (900, 0), (3200, -6), (9000, -17), (20000, -36)])
        h[: int(0.024 * SR)] *= np.linspace(0, 0.1, int(0.024 * SR))
        for d, a in ((0.031, 0.7), (0.047, 0.55), (0.068, 0.45), (0.097, 0.33)):
            h[int((d + ch * 0.004) * SR)] += a * 14
        ir.append(h / np.sqrt(np.sum(h ** 2)))
    slow = smooth(1.0 - np.clip(time_rate(T), 0, 1), 250)
    dry = engines.x * 0.14 + sfx.x * (0.30 + 0.42 * slow) + debris.x * (0.34 + 0.40 * slow)
    wet = np.stack([fftconv(dry[ch], ir[ch])[:N] for ch in range(2)])
    # in slow motion the highs fall away, the way a slowed recording would sound
    def darken(x, amount):
        lp = np.stack([shape_spectrum(x[ch], [(20, 0), (1600, 0), (3600, -9), (8000, -20), (20000, -34)]) for ch in range(2)])
        return x * (1 - amount[None, :]) + lp * amount[None, :]

    sfx_d = darken(sfx.x, slow * 0.55)
    # the last act is quiet by nature: bring the clatter, drips and hall forward so it does not feel empty
    tail = env_points([(0, 1.0), (28.9, 1.0), (29.6, 1.75), (31.5, 2.1), (34, 2.1)])
    debris.x *= tail[None, :]
    amb.x *= (1.0 + (tail - 1.0) * 1.3)[None, :]
    wet *= (1.0 + (tail - 1.0) * 0.5)[None, :]
    debris_d = darken(debris.x, slow * 0.55)
    mix = engines.x * 0.92 + sfx_d * 1.0 + debris_d * 1.05 + amb.x + wet * 0.42
    # a short breath of near-silence right before each hit makes it land harder
    duck = env_points([(0, 1), (9.86, 1), (9.975, 0.45), (9.999, 1.0), (22.86, 1), (22.975, 0.45), (22.999, 1.0), (34, 1)])
    mix *= duck[None, :]
    mix = np.stack([shape_spectrum(mix[ch], [(5, -60), (24, -8), (34, 0), (15000, 0), (20000, -6)]) for ch in range(2)])
    # glue: gentle programme compression, then a soft ceiling
    level = np.sqrt(smooth(np.mean(mix ** 2, axis=0), 90) + 1e-9)
    thr = np.percentile(level, 72)
    gain = np.where(level > thr, (level / thr) ** (-0.42), 1.0)
    mix *= smooth(gain, 40)[None, :]
    mix /= np.percentile(np.abs(mix), 99.85) / 0.72
    mix = np.tanh(mix * 1.05) / np.tanh(1.05)
    mix *= 0.89 / max(0.89, np.abs(mix).max())
    fade = env_points([(0, 0.0), (0.03, 1.0), (33.55, 1.0), (34.0, 0.0)])
    mix *= fade[None, :]
    os.makedirs(os.path.join(AUDIO, "stems"), exist_ok=True)

    def write(path, x):
        y = (np.clip(x.T, -1, 1) * 32767 + RNG.uniform(-0.5, 0.5, x.T.shape)).astype(np.int16)
        with wave.open(path, "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(y.tobytes())

    write(os.path.join(AUDIO, "mix_raw.wav"), mix)
    for nm, bus in (("engines", engines), ("impacts_and_breakage", sfx), ("debris_from_physics", debris), ("ambience", amb)):
        x = bus.x / max(1.0, np.abs(bus.x).max() / 0.95)
        write(os.path.join(AUDIO, "stems", nm + ".wav"), x)
    with open(os.path.join(AUDIO, "events.json"), "w") as fh:
        json.dump(dict(collisions=[[round(e[0], 3), round(e[1], 2), e[2]] for e in events], engine_rpm_samples=[[round(float(v), 2), int(rpm_s[int(v * SR)]), int(rpm_t[int(v * SR)])] for v in np.arange(0, 34, 0.25)]), fh)
    print("SOUND DONE", round(time.time() - t0, 1), "s")


main()
