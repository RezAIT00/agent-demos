"""Core deterministic DSP utilities for ABYSSAL EXPRESS (48 kHz stereo)."""

from __future__ import annotations

import math
import numpy as np
from scipy import signal

SR = 48000
DURATION = 45.0
N_SAMPLES = int(round(SR * DURATION))  # 2,160,000 exact
BREACH_TIME = 37.5

# Normalized note helpers (A4 = 440 Hz)
NOTE_OFFSETS = {
    "C": -9, "C#": -8, "Db": -8, "D": -7, "D#": -6, "Eb": -6,
    "E": -5, "F": -4, "F#": -3, "Gb": -3, "G": -2, "G#": -1,
    "Ab": -1, "A": 0, "A#": 1, "Bb": 1, "B": 2,
}


def note_hz(name: str) -> float:
    """Convert scientific pitch name like 'D2' or 'F#4' to Hz."""
    if len(name) >= 2 and name[1] in ("#", "b"):
        pitch, octave = name[:2], int(name[2:])
    else:
        pitch, octave = name[0], int(name[1:])
    midi = 12 * (octave + 1) + (NOTE_OFFSETS[pitch] + 9)
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def time_axis(n: int = N_SAMPLES) -> np.ndarray:
    return np.arange(n, dtype=np.float64) / SR


def clamp_db(val: float, floor_db: float = -120.0) -> float:
    return 20.0 * math.log10(max(val, 10.0 ** (floor_db / 20.0)))


def db_to_lin(db: float) -> float:
    return 10.0 ** (db / 20.0)


def train_speed_profile(t: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Return normalized (speed_01, depth_meters) matching src/shared/track.js."""
    # Compute smooth control curve at 200 Hz (9,001 pts) then linearly interpolate (ultra fast!).
    t_ctl = np.linspace(0.0, DURATION, 9001, dtype=np.float64)
    tk = np.array([0.0, 8.5, 16.5, 25.0, 33.5, 37.5, 40.5, 45.0], dtype=np.float64)
    sk = np.array([0.020, 0.190, 0.370, 0.560, 0.735, 0.825, 0.895, 0.975], dtype=np.float64)
    yk = np.array([-26.0, -98.0, -205.0, -330.0, -285.0, 0.0, 42.0, 54.0], dtype=np.float64)

    ds_dt_k = np.diff(sk) / np.diff(tk)
    raw_speed = np.empty_like(t_ctl, dtype=np.float64)
    for i in range(len(ds_dt_k)):
        mask = (t_ctl >= tk[i]) & (t_ctl <= tk[i + 1] if i == len(ds_dt_k) - 1 else t_ctl < tk[i + 1])
        raw_speed[mask] = ds_dt_k[i]
    win = 131  # ~0.65 s at 200 Hz
    kernel = np.hanning(win)
    kernel /= kernel.sum()
    padded = np.pad(raw_speed, win // 2, mode="edge")
    speed_ctl = np.convolve(padded, kernel, mode="same")[win // 2: win // 2 + len(t_ctl)]
    speed_01_ctl = np.clip((speed_ctl - 0.017) / (0.025 - 0.017), 0.1, 1.0)
    surge_ctl = np.interp(t_ctl, [32.5, 36.8, 37.5, 38.8, 45.0], [0.0, 0.38, 0.44, 0.12, -0.15])
    speed_01_ctl = np.clip(0.55 + 0.35 * speed_01_ctl + surge_ctl, 0.25, 1.15)

    elev = np.interp(t_ctl, tk, yk)
    win_e = 71  # ~0.35 s at 200 Hz
    ke = np.hanning(win_e)
    ke /= ke.sum()
    pe = np.pad(elev, win_e // 2, mode="edge")
    elev_ctl = np.convolve(pe, ke, mode="same")[win_e // 2: win_e // 2 + len(t_ctl)]
    depth_ctl = np.maximum(0.0, -elev_ctl)

    return np.interp(t, t_ctl, speed_01_ctl), np.interp(t, t_ctl, depth_ctl)


def smooth_curve(t: np.ndarray, points: list[tuple[float, float]]) -> np.ndarray:
    """Smooth monotone-ish piecewise Hermite/cosine interpolation across (t, val) knots."""
    pts = sorted(points, key=lambda p: p[0])
    xs = np.array([p[0] for p in pts], dtype=np.float64)
    ys = np.array([p[1] for p in pts], dtype=np.float64)
    out = np.empty_like(t, dtype=np.float64)
    out[t <= xs[0]] = ys[0]
    out[t >= xs[-1]] = ys[-1]
    for i in range(len(xs) - 1):
        m = (t > xs[i]) & (t < xs[i + 1])
        if np.any(m):
            u = (t[m] - xs[i]) / max(1e-9, xs[i + 1] - xs[i])
            s = u * u * (3.0 - 2.0 * u)
            out[m] = ys[i] + (ys[i + 1] - ys[i]) * s
    return out


def env_smooth(n: int, attack_s: float, release_s: float, sustain_s: float | None = None) -> np.ndarray:
    """Smooth raised-cosine attack and exponential/cosine release envelope."""
    env = np.ones(n, dtype=np.float64)
    na = max(1, min(n, int(attack_s * SR)))
    nr = max(1, min(n, int(release_s * SR)))
    if sustain_s is not None:
        ns = min(n, na + int(sustain_s * SR))
        nr = max(1, n - ns)
    env[:na] = 0.5 - 0.5 * np.cos(np.linspace(0.0, math.pi, na))
    if na + nr <= n:
        env[-nr:] *= 0.5 + 0.5 * np.cos(np.linspace(0.0, math.pi, nr))
    else:
        tail = np.linspace(0.0, math.pi, n - na)
        if len(tail) > 0:
            env[na:] *= 0.5 + 0.5 * np.cos(tail)
    return env


def equal_power_pan(mono: np.ndarray, pan: float | np.ndarray) -> np.ndarray:
    """Convert mono array to (N, 2) stereo using equal-power law. pan in [-1, 1]."""
    p = np.clip(pan, -1.0, 1.0)
    angle = (p + 1.0) * (math.pi * 0.25)
    left = mono * np.cos(angle)
    right = mono * np.sin(angle)
    return np.stack([left, right], axis=1)


def stereo_balance(st: np.ndarray, pan: float) -> np.ndarray:
    """Shift stereo image slightly left/right while keeping width."""
    g = math.pi * 0.25 * (max(-1.0, min(1.0, pan)) + 1.0)
    l_g = min(1.4, math.cos(g) * 1.41421356)
    r_g = min(1.4, math.sin(g) * 1.41421356)
    out = st.copy()
    out[:, 0] *= l_g
    out[:, 1] *= r_g
    return out


def mix_add(buf: np.ndarray, clip: np.ndarray, start_s: float, gain: float = 1.0) -> None:
    """Add stereo (M, 2) clip into stereo (N, 2) buffer at start_s safely."""
    if gain == 0.0 or clip.size == 0:
        return
    i0 = int(round(start_s * SR))
    if i0 >= buf.shape[0]:
        return
    c0 = 0
    if i0 < 0:
        c0 = -i0
        i0 = 0
    length = min(buf.shape[0] - i0, clip.shape[0] - c0)
    if length <= 0:
        return
    buf[i0: i0 + length] += clip[c0: c0 + length] * gain


def soft_sat(x: np.ndarray, drive: float = 1.0) -> np.ndarray:
    """Warm odd-harmonic tanh saturation normalized to unity small-signal gain."""
    if drive <= 0.0:
        return x
    return np.tanh(x * drive) / math.tanh(drive)


def tube_warm(x: np.ndarray, drive: float = 1.2, bias: float = 0.08) -> np.ndarray:
    """Subtle asymmetric tube saturation for rich brass/sub warmth (DC removed)."""
    y = np.tanh((x + bias) * drive) - math.tanh(bias * drive)
    return y / max(1e-6, math.tanh(drive))


def sos_filter(x: np.ndarray, sos: np.ndarray) -> np.ndarray:
    if x.ndim == 1:
        return signal.sosfilt(sos, x)
    return signal.sosfilt(sos, x, axis=0)


def lp(x: np.ndarray, cutoff_hz: float, order: int = 2) -> np.ndarray:
    fc = min(SR * 0.48, max(12.0, cutoff_hz))
    sos = signal.butter(order, fc / (SR * 0.5), btype="lowpass", output="sos")
    return sos_filter(x, sos)


def hp(x: np.ndarray, cutoff_hz: float, order: int = 2) -> np.ndarray:
    fc = min(SR * 0.46, max(8.0, cutoff_hz))
    sos = signal.butter(order, fc / (SR * 0.5), btype="highpass", output="sos")
    return sos_filter(x, sos)


def bp(x: np.ndarray, low_hz: float, high_hz: float, order: int = 2) -> np.ndarray:
    lo = max(12.0, min(SR * 0.44, low_hz))
    hi = max(lo + 10.0, min(SR * 0.48, high_hz))
    sos = signal.butter(order, [lo / (SR * 0.5), hi / (SR * 0.5)], btype="bandpass", output="sos")
    return sos_filter(x, sos)


def biquad_peaking(freq: float, gain_db: float, q: float = 1.2) -> np.ndarray:
    """RBJ peaking EQ biquad returned as SOS row."""
    a = 10.0 ** (gain_db / 40.0)
    w0 = 2.0 * math.pi * max(15.0, min(SR * 0.46, freq)) / SR
    alpha = math.sin(w0) / (2.0 * max(0.05, q))
    b0 = 1.0 + alpha * a
    b1 = -2.0 * math.cos(w0)
    b2 = 1.0 - alpha * a
    a0 = 1.0 + alpha / a
    a1 = -2.0 * math.cos(w0)
    a2 = 1.0 - alpha / a
    return np.array([[b0 / a0, b1 / a0, b2 / a0, 1.0, a1 / a0, a2 / a0]], dtype=np.float64)


def biquad_lowshelf(freq: float, gain_db: float, q: float = 0.707) -> np.ndarray:
    a = 10.0 ** (gain_db / 40.0)
    w0 = 2.0 * math.pi * max(15.0, min(SR * 0.45, freq)) / SR
    cw = math.cos(w0)
    sw = math.sin(w0)
    alpha = sw / (2.0 * max(0.05, q))
    sa2 = 2.0 * math.sqrt(a) * alpha
    b0 = a * ((a + 1) - (a - 1) * cw + sa2)
    b1 = 2 * a * ((a - 1) - (a + 1) * cw)
    b2 = a * ((a + 1) - (a - 1) * cw - sa2)
    a0 = (a + 1) + (a - 1) * cw + sa2
    a1 = -2 * ((a - 1) + (a + 1) * cw)
    a2 = (a + 1) + (a - 1) * cw - sa2
    return np.array([[b0 / a0, b1 / a0, b2 / a0, 1.0, a1 / a0, a2 / a0]], dtype=np.float64)


def biquad_highshelf(freq: float, gain_db: float, q: float = 0.707) -> np.ndarray:
    a = 10.0 ** (gain_db / 40.0)
    w0 = 2.0 * math.pi * max(40.0, min(SR * 0.46, freq)) / SR
    cw = math.cos(w0)
    sw = math.sin(w0)
    alpha = sw / (2.0 * max(0.05, q))
    sa2 = 2.0 * math.sqrt(a) * alpha
    b0 = a * ((a + 1) + (a - 1) * cw + sa2)
    b1 = -2 * a * ((a - 1) + (a + 1) * cw)
    b2 = a * ((a + 1) + (a - 1) * cw - sa2)
    a0 = (a + 1) - (a - 1) * cw + sa2
    a1 = 2 * ((a - 1) - (a + 1) * cw)
    a2 = (a + 1) - (a - 1) * cw - sa2
    return np.array([[b0 / a0, b1 / a0, b2 / a0, 1.0, a1 / a0, a2 / a0]], dtype=np.float64)


def biquad_bp_q(freq: float, q: float = 6.0) -> np.ndarray:
    w0 = 2.0 * math.pi * max(20.0, min(SR * 0.46, freq)) / SR
    alpha = math.sin(w0) / (2.0 * max(0.1, q))
    b0 = alpha
    b1 = 0.0
    b2 = -alpha
    a0 = 1.0 + alpha
    a1 = -2.0 * math.cos(w0)
    a2 = 1.0 - alpha
    return np.array([[b0 / a0, b1 / a0, b2 / a0, 1.0, a1 / a0, a2 / a0]], dtype=np.float64)


def dynamic_lp(x: np.ndarray, cutoff_arr: np.ndarray, block: int = 1024, order: int = 2) -> np.ndarray:
    """Fast zero-zipper time-varying Butterworth low-pass filter with SOS cache."""
    n = x.shape[0]
    is_stereo = x.ndim == 2
    out_buf = np.zeros_like(x, dtype=np.float64)
    n_ch = x.shape[1] if is_stereo else 1
    arr = x if is_stereo else x[:, None]
    out_2d = out_buf if is_stereo else out_buf[:, None]
    hop = block // 2

    sos_cache: dict[int, np.ndarray] = {}

    def _get_sos(fc: float) -> np.ndarray:
        key = int(round(math.log2(fc) * 24.0))  # 1/24-octave quantization (inaudible, super fast!)
        sos_val = sos_cache.get(key)
        if sos_val is None:
            fq = float(np.clip(2.0 ** (key / 24.0), 45.0, SR * 0.46))
            sos_val = signal.butter(order, fq / (SR * 0.5), btype="lowpass", output="sos")
            sos_cache[key] = sos_val
        return sos_val

    prev_sos = None
    zi_prev = None
    for i0 in range(0, n, hop):
        i1 = min(n, i0 + hop)
        fc = float(np.clip(np.mean(cutoff_arr[i0:i1]), 45.0, SR * 0.47))
        seg = arr[i0:i1]
        if fc >= SR * 0.455:
            cur_y = seg
            sos = None
            zi = None
        else:
            sos = _get_sos(fc)
            if zi_prev is not None and zi_prev.shape == (sos.shape[0], 2, n_ch):
                zi = zi_prev
            else:
                zi = np.zeros((sos.shape[0], 2, n_ch), dtype=np.float64)
            cur_y, zi = signal.sosfilt(sos, seg, axis=0, zi=zi)

        if i0 > 0 and prev_sos is not sos:
            if prev_sos is None:
                prev_y = seg
            else:
                prev_y, _ = signal.sosfilt(prev_sos, seg, axis=0, zi=zi_prev)
            fade = np.linspace(0.0, 1.0, i1 - i0)[:, None]
            out_2d[i0:i1] = prev_y * (1.0 - fade) + cur_y * fade
        else:
            out_2d[i0:i1] = cur_y

        prev_sos = sos
        zi_prev = zi

    return out_buf


def noise_white(rng: np.random.Generator, n: int) -> np.ndarray:
    return rng.standard_normal(n).astype(np.float64)


def noise_pink(rng: np.random.Generator, n: int) -> np.ndarray:
    """Spectral 1/sqrt(f) pink noise normalized to unit RMS."""
    w = rng.standard_normal(n)
    spec = np.fft.rfft(w)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    scale = 1.0 / np.maximum(freqs, 20.0) ** 0.5
    scale[0] = 0.0
    y = np.fft.irfft(spec * scale, n=n)
    rms = np.sqrt(np.mean(y * y)) + 1e-12
    return y / rms


def noise_brown(rng: np.random.Generator, n: int) -> np.ndarray:
    """Warm 1/f brownian noise with 14 Hz HPF to avoid DC drift."""
    w = rng.standard_normal(n)
    spec = np.fft.rfft(w)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    scale = 1.0 / np.maximum(freqs, 16.0)
    scale[0] = 0.0
    y = np.fft.irfft(spec * scale, n=n)
    y = hp(y, 16.0, order=2)
    rms = np.sqrt(np.mean(y * y)) + 1e-12
    return y / rms


def bandlimited_saw(freq_arr: np.ndarray, phase0: float = 0.0, n_harmonics: int | None = None,
                    rolloff_exp: float = 1.0) -> np.ndarray:
    """Alias-free additive/harmonic saw wave with optional spectral brightness tilt."""
    n = len(freq_arr)
    phase = phase0 + np.cumsum(freq_arr / SR)
    two_pi = 2.0 * math.pi
    f_ref = float(np.max(freq_arr))
    max_h = max(1, int((SR * 0.43) / max(15.0, f_ref)))
    if n_harmonics is not None:
        max_h = min(max_h, n_harmonics)
    y = np.zeros(n, dtype=np.float64)
    for k in range(1, max_h + 1):
        amp = 1.0 / (k ** rolloff_exp)
        y += amp * np.sin(two_pi * k * phase)
    # Normalize RMS roughly consistent across harmonic counts
    return y * 0.52


def fast_polyblep_saw(freq_arr: np.ndarray, phase0: float = 0.0) -> np.ndarray:
    """Ultra-fast anti-aliased polyBLEP sawtooth wave for ensembles."""
    dt = np.clip(freq_arr / SR, 1e-6, 0.45)
    t = (phase0 + np.cumsum(dt)) % 1.0
    y = 2.0 * t - 1.0
    # PolyBLEP correction around phase wrap (0 / 1)
    m1 = t < dt
    u1 = t[m1] / dt[m1]
    y[m1] -= u1 + u1 - u1 * u1 - 1.0
    m2 = t > 1.0 - dt
    u2 = (t[m2] - 1.0) / dt[m2]
    y[m2] -= u2 * u2 + u2 + u2 + 1.0
    return y


def make_reverb_ir(
    rng: np.random.Generator,
    rt60_s: float,
    predelay_ms: float = 18.0,
    damp_hz: float = 3800.0,
    hp_hz: float = 95.0,
    early_reflections: list[tuple[float, float, float]] | None = None,
    density_fade_ms: float = 35.0,
) -> np.ndarray:
    """Synthesize lush decorrelated stereo algorithmic IR (M, 2)."""
    n = int((rt60_s * 1.15 + predelay_ms * 0.001) * SR)
    ir = np.zeros((n, 2), dtype=np.float64)
    pd = int(predelay_ms * 0.001 * SR)

    # Exponential decay with slight dual-stage damping (brighter early, warmer late)
    t = np.arange(max(1, n - pd), dtype=np.float64) / SR
    tau_fast = rt60_s / 6.907755  # ln(1000)
    tau_body = tau_fast * 1.08
    tail_env = np.exp(-t / tau_fast)
    n_fade = min(len(tail_env), max(1, int(density_fade_ms * 0.001 * SR)))
    tail_env[:n_fade] *= np.linspace(0.0, 1.0, n_fade) ** 1.5

    for ch in range(2):
        # Air-damped early/mid band + darker long tail for organic hall depth
        w_hi = lp(rng.standard_normal(len(t)), damp_hz, order=2)
        w_lo = lp(rng.standard_normal(len(t)), min(damp_hz * 0.42, 1100.0), order=2)
        sig = w_hi * np.exp(-t / (tau_fast * 0.65)) * 0.65 + w_lo * np.exp(-t / tau_body) * 0.55
        sig *= np.linspace(0.0, 1.0, len(t)) if False else 1.0
        sig[:n_fade] *= np.linspace(0.0, 1.0, n_fade) ** 1.4
        ir[pd:, ch] += sig

    # Discrete early reflections (time_ms, gain, pan)
    if early_reflections:
        for ms, g, pan in early_reflections:
            idx = int(ms * 0.001 * SR)
            if 0 <= idx < n:
                ang = (pan + 1.0) * math.pi * 0.25
                ir[idx, 0] += g * math.cos(ang) * 4.5
                ir[idx, 1] += g * math.sin(ang) * 4.5

    ir = hp(ir, hp_hz, order=2)
    # Normalize total energy per channel so send gains are predictable
    energy = np.sqrt(np.mean(np.sum(ir * ir, axis=0))) + 1e-12
    ir /= energy
    return ir


def convolve_stereo(sig: np.ndarray, ir: np.ndarray) -> np.ndarray:
    """Fast FFT stereo convolution returning exact same length as sig."""
    n = sig.shape[0]
    out = np.zeros((n, 2), dtype=np.float64)
    for ch in range(2):
        out[:, ch] = signal.fftconvolve(sig[:, ch], ir[:, ch], mode="full")[:n]
    return out


def true_peak_limiter(
    st: np.ndarray,
    ceiling_db: float = -1.8,
    attack_ms: float = 1.5,
    release_ms: float = 110.0,
) -> tuple[np.ndarray, float]:
    """4x oversampled lookahead brickwall true-peak limiter."""
    ceil_lin = db_to_lin(ceiling_db)
    # Oversample 4x for accurate inter-sample peak envelope
    os_l = signal.resample_poly(st[:, 0], 4, 1)
    os_r = signal.resample_poly(st[:, 1], 4, 1)
    tp_os = np.maximum(np.abs(os_l), np.abs(os_r))
    raw_tp_db = clamp_db(float(np.max(tp_os)))

    if raw_tp_db <= ceiling_db:
        return st.copy(), raw_tp_db

    # Downsample peak envelope by taking max per 4-sample group
    pad = (-len(tp_os)) % 4
    if pad:
        tp_os = np.pad(tp_os, (0, pad))
    pk = np.max(tp_os.reshape(-1, 4), axis=1)[: st.shape[0]]

    # Lookahead window max so gain dips smoothly BEFORE the transient
    la = max(1, int(attack_ms * 0.001 * SR))
    from scipy.ndimage import maximum_filter1d
    pk_la = maximum_filter1d(pk, size=la * 2 + 1, mode="nearest")

    # Target gain
    gain_tgt = np.minimum(1.0, (ceil_lin * 0.992) / np.maximum(pk_la, 1e-12))

    # Smooth release using fast forward pass on gain reduction in dB?
    # Better: exponential release using scipy maximum/moving filter? Simple loop at block rate (1 ms)!
    blk = max(1, int(0.0005 * SR))  # 24 samples = 0.5 ms
    n_blk = (len(gain_tgt) + blk - 1) // blk
    g_blk = np.empty(n_blk, dtype=np.float64)
    for i in range(n_blk):
        seg = gain_tgt[i * blk: min(len(gain_tgt), (i + 1) * blk)]
        g_blk[i] = float(np.min(seg))

    rel_coeff = math.exp(-blk / max(1.0, release_ms * 0.001 * SR))
    att_coeff = math.exp(-blk / max(1.0, attack_ms * 0.0005 * SR))
    g_sm = np.empty(n_blk, dtype=np.float64)
    cur = 1.0
    for i in range(n_blk):
        t_val = g_blk[i]
        if t_val < cur:
            cur = t_val + att_coeff * (cur - t_val)
        else:
            cur = t_val + rel_coeff * (cur - t_val)
        g_sm[i] = cur

    # Upsample smooth gain curve back to sample rate with linear interp
    idx_blk = np.arange(n_blk, dtype=np.float64) * blk + blk * 0.5
    idx_smp = np.arange(st.shape[0], dtype=np.float64)
    g_curve = np.interp(idx_smp, idx_blk, g_sm)
    # Never allow instantaneous gain above raw target
    g_curve = np.minimum(g_curve, gain_tgt)

    out = st * g_curve[:, None]
    # Final hard safety clamp at 4x ceiling verification
    for _ in range(2):
        os_l2 = signal.resample_poly(out[:, 0], 4, 1)
        os_r2 = signal.resample_poly(out[:, 1], 4, 1)
        tp2 = float(np.max(np.maximum(np.abs(os_l2), np.abs(os_r2))))
        if tp2 > ceil_lin:
            out *= (ceil_lin * 0.996) / tp2
        else:
            break

    os_lf = signal.resample_poly(out[:, 0], 4, 1)
    os_rf = signal.resample_poly(out[:, 1], 4, 1)
    final_tp_db = clamp_db(float(np.max(np.maximum(np.abs(os_lf), np.abs(os_rf)))))
    return out, final_tp_db
