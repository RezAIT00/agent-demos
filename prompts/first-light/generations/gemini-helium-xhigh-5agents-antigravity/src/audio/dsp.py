"""Core procedural DSP primitives for FIRST LIGHT (48 kHz stereo, deterministic).

All functions operate on float64 numpy arrays with explicit seeded RNGs.
"""
from __future__ import annotations

import numpy as np
from scipy import ndimage, signal

SR = 48000
DURATION = 40.0
N_SAMPLES = int(round(SR * DURATION))  # 1,920,000 exact samples


def make_time(n: int = N_SAMPLES, sr: int = SR) -> np.ndarray:
    """Sample-center time axis in seconds."""
    return np.arange(n, dtype=np.float64) / sr


def db_to_lin(db: float | np.ndarray) -> float | np.ndarray:
    return np.power(10.0, np.asarray(db, dtype=np.float64) / 20.0)


def lin_to_db(x: float | np.ndarray, eps: float = 1e-12) -> float | np.ndarray:
    return 20.0 * np.log10(np.maximum(np.abs(x), eps))


def midi_to_hz(midi: float | np.ndarray) -> float | np.ndarray:
    return 440.0 * np.power(2.0, (np.asarray(midi, dtype=np.float64) - 69.0) / 12.0)


def clamp01(x: np.ndarray) -> np.ndarray:
    return np.clip(x, 0.0, 1.0)


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = clamp01((x - edge0) / max(edge1 - edge0, 1e-9))
    return t * t * (3.0 - 2.0 * t)


def smootherstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = clamp01((x - edge0) / max(edge1 - edge0, 1e-9))
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


def env_window(
    t: np.ndarray,
    start: float,
    end: float,
    fade_in: float = 0.05,
    fade_out: float = 0.05,
    curve: float = 1.0,
) -> np.ndarray:
    """Smooth cosine-shaped active window [start, end]."""
    out = np.zeros_like(t, dtype=np.float64)
    active = (t >= start) & (t <= end)
    if not np.any(active):
        return out
    ta = t[active]
    e = np.ones_like(ta)
    if fade_in > 0:
        fi = clamp01((ta - start) / fade_in)
        e *= 0.5 - 0.5 * np.cos(np.pi * np.power(fi, curve))
    if fade_out > 0:
        fo = clamp01((end - ta) / fade_out)
        e *= 0.5 - 0.5 * np.cos(np.pi * np.power(fo, curve))
    out[active] = e
    return out


def env_adsr(
    n: int,
    attack: float = 0.01,
    decay: float = 0.1,
    sustain: float = 0.7,
    release: float = 0.2,
    sr: int = SR,
    exp_release: bool = True,
) -> np.ndarray:
    """Simple fixed-length ADSR envelope over n samples."""
    if n <= 0:
        return np.zeros(0, dtype=np.float64)
    na = min(max(1, int(round(attack * sr))), n)
    nd = min(max(0, int(round(decay * sr))), max(0, n - na))
    nr = min(max(1, int(round(release * sr))), max(0, n - na))
    ns = max(0, n - na - nd - nr)
    parts = []
    if na > 0:
        parts.append(0.5 - 0.5 * np.cos(np.linspace(0.0, np.pi, na, endpoint=False)))
    if nd > 0:
        u = np.linspace(0.0, 1.0, nd, endpoint=False)
        parts.append(sustain + (1.0 - sustain) * np.exp(-4.5 * u))
    if ns > 0:
        parts.append(np.full(ns, sustain, dtype=np.float64))
    if nr > 0:
        u = np.linspace(0.0, 1.0, nr, endpoint=True)
        if exp_release:
            rel = sustain * np.exp(-5.0 * u) * (1.0 - u**4)
        else:
            rel = sustain * (0.5 + 0.5 * np.cos(np.pi * u))
        parts.append(rel)
    env = np.concatenate(parts) if parts else np.zeros(n, dtype=np.float64)
    if len(env) < n:
        env = np.pad(env, (0, n - len(env)))
    return env[:n]


def piecewise_curve(
    t: np.ndarray,
    points: list[tuple[float, float]],
    log_space: bool = False,
) -> np.ndarray:
    """Smooth piecewise interpolation through (time, value) keyframes."""
    pts = sorted(points, key=lambda p: p[0])
    xs = np.array([p[0] for p in pts], dtype=np.float64)
    ys = np.array([p[1] for p in pts], dtype=np.float64)
    if log_space:
        ys = np.log(np.maximum(ys, 1e-6))
    y = np.interp(t, xs, ys)
    # Apply gentle raised-cosine smoothing per segment for organic feel
    out = y.copy()
    for i in range(len(xs) - 1):
        m = (t >= xs[i]) & (t < xs[i + 1])
        if np.any(m):
            u = (t[m] - xs[i]) / max(xs[i + 1] - xs[i], 1e-9)
            s = 0.5 - 0.5 * np.cos(np.pi * u)
            out[m] = ys[i] + (ys[i + 1] - ys[i]) * s
    out[t >= xs[-1]] = ys[-1]
    out[t <= xs[0]] = ys[0]
    return np.exp(out) if log_space else out


def _poly_blep(ph: np.ndarray, dt: np.ndarray) -> np.ndarray:
    """Vectorized 2-sample PolyBLEP residual for band-limited oscillators."""
    blep = np.zeros_like(ph)
    dt_safe = np.maximum(dt, 1e-7)
    m1 = ph < dt_safe
    if np.any(m1):
        u = ph[m1] / dt_safe[m1]
        blep[m1] = u + u - u * u - 1.0
    m2 = ph > (1.0 - dt_safe)
    if np.any(m2):
        u = (ph[m2] - 1.0) / dt_safe[m2]
        blep[m2] = u * u + u + u + 1.0
    return blep


def osc_saw(freq: float | np.ndarray, n: int | None = None, phase0: float = 0.0, sr: int = SR) -> np.ndarray:
    """Anti-aliased PolyBLEP sawtooth [-1, 1]."""
    if np.ndim(freq) == 0:
        assert n is not None
        f = np.full(n, float(freq), dtype=np.float64)
    else:
        f = np.asarray(freq, dtype=np.float64)
    dt = np.clip(f / sr, 1e-7, 0.45)
    ph = (phase0 + np.cumsum(dt)) % 1.0
    y = 2.0 * ph - 1.0 - _poly_blep(ph, dt)
    return y


def osc_pulse(
    freq: float | np.ndarray,
    pw: float | np.ndarray = 0.5,
    n: int | None = None,
    phase0: float = 0.0,
    sr: int = SR,
) -> np.ndarray:
    """Anti-aliased PolyBLEP pulse/square wave [-1, 1]."""
    if np.ndim(freq) == 0:
        assert n is not None
        f = np.full(n, float(freq), dtype=np.float64)
    else:
        f = np.asarray(freq, dtype=np.float64)
    dt = np.clip(f / sr, 1e-7, 0.45)
    ph = (phase0 + np.cumsum(dt)) % 1.0
    pw_arr = np.clip(pw, 0.05, 0.95)
    y = np.where(ph < pw_arr, 1.0, -1.0)
    y += _poly_blep(ph, dt)
    ph2 = (ph - pw_arr) % 1.0
    y -= _poly_blep(ph2, dt)
    return y


def osc_tri(freq: float | np.ndarray, n: int | None = None, phase0: float = 0.0, sr: int = SR) -> np.ndarray:
    """Smooth triangle wave [-1, 1]."""
    if np.ndim(freq) == 0:
        assert n is not None
        f = np.full(n, float(freq), dtype=np.float64)
    else:
        f = np.asarray(freq, dtype=np.float64)
    ph = (phase0 + np.cumsum(np.clip(f / sr, 1e-7, 0.45))) % 1.0
    return 2.0 * np.abs(2.0 * ph - 1.0) - 1.0


def osc_sine(freq: float | np.ndarray, n: int | None = None, phase0: float = 0.0, sr: int = SR) -> np.ndarray:
    if np.ndim(freq) == 0:
        assert n is not None
        ph = phase0 + (float(freq) / sr) * np.arange(n, dtype=np.float64)
    else:
        f = np.asarray(freq, dtype=np.float64)
        ph = phase0 + np.cumsum(f / sr)
    return np.sin(2.0 * np.pi * ph)


def supersaw_stereo(
    freq: float | np.ndarray,
    n: int,
    rng: np.random.Generator,
    voices: int = 7,
    detune_cents: float = 14.0,
    spread: float = 0.85,
    drift_hz: float = 0.23,
    drift_cents: float = 3.0,
    sub_mix: float = 0.0,
    sr: int = SR,
) -> np.ndarray:
    """Lush detuned stereo supersaw with slow analog pitch drift."""
    out = np.zeros((n, 2), dtype=np.float64)
    t_arr = np.arange(n, dtype=np.float64) / sr
    if np.ndim(freq) == 0:
        base_f = np.full(n, float(freq), dtype=np.float64)
    else:
        base_f = np.asarray(freq, dtype=np.float64)

    offsets = np.linspace(-1.0, 1.0, voices) if voices > 1 else np.array([0.0])
    # Slightly nonlinear spacing so outer voices shimmer without hollow beating
    offsets_shaped = np.sign(offsets) * np.power(np.abs(offsets), 1.15)
    norm = np.sqrt(voices)
    for i, off in enumerate(offsets_shaped):
        ph0 = float(rng.uniform(0.0, 1.0))
        d_rate = drift_hz * float(rng.uniform(0.7, 1.45))
        d_ph = float(rng.uniform(0.0, 2.0 * np.pi))
        cents = off * detune_cents + drift_cents * np.sin(2.0 * np.pi * d_rate * t_arr + d_ph)
        v_freq = base_f * np.power(2.0, cents / 1200.0)
        sig = osc_saw(v_freq, phase0=ph0, sr=sr)
        pan = float(off * spread) if i % 2 == 0 else float(-off * spread)
        # Keep center voice dead center
        if voices % 2 == 1 and i == voices // 2:
            pan = 0.0
            gain = 1.15 / norm
        else:
            gain = 0.92 / norm
        gl, gr = pan_gains(pan)
        out[:, 0] += sig * (gain * gl)
        out[:, 1] += sig * (gain * gr)

    if sub_mix > 0.0:
        sub = osc_sine(0.5 * base_f, phase0=float(rng.uniform(0.0, 1.0)), sr=sr)
        out[:, 0] += sub * (sub_mix * 0.7071)
        out[:, 1] += sub * (sub_mix * 0.7071)
    return out


def pan_gains(pan: float | np.ndarray) -> tuple[np.ndarray | float, np.ndarray | float]:
    """Constant-power pan law for pan in [-1, 1]."""
    p = np.clip(pan, -1.0, 1.0)
    ang = (p + 1.0) * (np.pi * 0.25)
    return np.cos(ang), np.sin(ang)


def to_stereo_pan(mono: np.ndarray, pan: float | np.ndarray) -> np.ndarray:
    gl, gr = pan_gains(pan)
    out = np.empty((len(mono), 2), dtype=np.float64)
    out[:, 0] = mono * gl
    out[:, 1] = mono * gr
    return out


def add_stereo(
    buf: np.ndarray,
    sig: np.ndarray,
    start_sec: float,
    gain: float = 1.0,
    sr: int = SR,
) -> None:
    """Safely accumulate stereo or mono-expanded signal into buf at start_sec."""
    if sig.ndim == 1:
        sig = np.column_stack((sig * 0.7071, sig * 0.7071))
    i0 = int(round(start_sec * sr))
    s0 = 0
    if i0 < 0:
        s0 = -i0
        i0 = 0
    if i0 >= len(buf) or s0 >= len(sig):
        return
    m = min(len(buf) - i0, len(sig) - s0)
    if m > 0:
        buf[i0 : i0 + m] += sig[s0 : s0 + m] * gain


def white_noise(n: int, rng: np.random.Generator) -> np.ndarray:
    return rng.standard_normal(n)


def pink_noise(n: int, rng: np.random.Generator) -> np.ndarray:
    """Spectral-shaped 1/f pink noise, unit-RMS normalized."""
    # FFT shaping is fast, exact, and completely deterministic
    w = rng.standard_normal(n)
    spec = np.fft.rfft(w)
    freqs = np.fft.rfftfreq(n, d=1.0 / SR)
    scale = 1.0 / np.sqrt(np.maximum(freqs, 12.0))
    scale[0] = 0.0
    y = np.fft.irfft(spec * scale, n=n)
    rms = np.sqrt(np.mean(y * y)) + 1e-12
    return y / rms


def brown_noise(n: int, rng: np.random.Generator) -> np.ndarray:
    """Spectral-shaped 1/f^2 brown noise with subsonic roll-off, unit-RMS."""
    w = rng.standard_normal(n)
    spec = np.fft.rfft(w)
    freqs = np.fft.rfftfreq(n, d=1.0 / SR)
    scale = 1.0 / np.maximum(freqs, 18.0)
    # Gentle subsonic rolloff below 20 Hz
    scale *= np.where(freqs < 20.0, (freqs / 20.0) ** 2, 1.0)
    scale[0] = 0.0
    y = np.fft.irfft(spec * scale, n=n)
    rms = np.sqrt(np.mean(y * y)) + 1e-12
    return y / rms


def sos_lowpass(x: np.ndarray, cutoff: float, order: int = 4, sr: int = SR, zero_phase: bool = False) -> np.ndarray:
    fc = float(np.clip(cutoff, 12.0, sr * 0.47))
    sos = signal.butter(order, fc, btype="lowpass", fs=sr, output="sos")
    if zero_phase and len(x) > 3 * (order + 2):
        return signal.sosfiltfilt(sos, x, axis=0)
    return signal.sosfilt(sos, x, axis=0)


def sos_highpass(x: np.ndarray, cutoff: float, order: int = 4, sr: int = SR, zero_phase: bool = False) -> np.ndarray:
    fc = float(np.clip(cutoff, 10.0, sr * 0.47))
    sos = signal.butter(order, fc, btype="highpass", fs=sr, output="sos")
    if zero_phase and len(x) > 3 * (order + 2):
        return signal.sosfiltfilt(sos, x, axis=0)
    return signal.sosfilt(sos, x, axis=0)


def sos_bandpass(x: np.ndarray, f_lo: float, f_hi: float, order: int = 3, sr: int = SR) -> np.ndarray:
    lo = float(np.clip(f_lo, 12.0, sr * 0.45))
    hi = float(np.clip(f_hi, lo * 1.08, sr * 0.48))
    sos = signal.butter(order, [lo, hi], btype="bandpass", fs=sr, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def biquad_sos(
    ftype: str,
    freq: float,
    q: float = 0.707,
    gain_db: float = 0.0,
    sr: int = SR,
) -> np.ndarray:
    """RBJ Audio EQ Cookbook biquad returned as single (1, 6) SOS row."""
    f0 = float(np.clip(freq, 12.0, sr * 0.46))
    q = float(max(q, 0.1))
    w0 = 2.0 * np.pi * f0 / sr
    cos_w = np.cos(w0)
    sin_w = np.sin(w0)
    alpha = sin_w / (2.0 * q)
    a_lin = 10.0 ** (gain_db / 40.0)

    if ftype == "lp":
        b0 = (1.0 - cos_w) * 0.5
        b1 = 1.0 - cos_w
        b2 = (1.0 - cos_w) * 0.5
        a0 = 1.0 + alpha
        a1 = -2.0 * cos_w
        a2 = 1.0 - alpha
    elif ftype == "hp":
        b0 = (1.0 + cos_w) * 0.5
        b1 = -(1.0 + cos_w)
        b2 = (1.0 + cos_w) * 0.5
        a0 = 1.0 + alpha
        a1 = -2.0 * cos_w
        a2 = 1.0 - alpha
    elif ftype == "bp":
        b0 = alpha
        b1 = 0.0
        b2 = -alpha
        a0 = 1.0 + alpha
        a1 = -2.0 * cos_w
        a2 = 1.0 - alpha
    elif ftype == "peak":
        b0 = 1.0 + alpha * a_lin
        b1 = -2.0 * cos_w
        b2 = 1.0 - alpha * a_lin
        a0 = 1.0 + alpha / a_lin
        a1 = -2.0 * cos_w
        a2 = 1.0 - alpha / a_lin
    elif ftype == "lowshelf":
        s_alpha = 2.0 * np.sqrt(a_lin) * alpha
        b0 = a_lin * ((a_lin + 1.0) - (a_lin - 1.0) * cos_w + s_alpha)
        b1 = 2.0 * a_lin * ((a_lin - 1.0) - (a_lin + 1.0) * cos_w)
        b2 = a_lin * ((a_lin + 1.0) - (a_lin - 1.0) * cos_w - s_alpha)
        a0 = (a_lin + 1.0) + (a_lin - 1.0) * cos_w + s_alpha
        a1 = -2.0 * ((a_lin - 1.0) + (a_lin + 1.0) * cos_w)
        a2 = (a_lin + 1.0) + (a_lin - 1.0) * cos_w - s_alpha
    elif ftype == "highshelf":
        s_alpha = 2.0 * np.sqrt(a_lin) * alpha
        b0 = a_lin * ((a_lin + 1.0) + (a_lin - 1.0) * cos_w + s_alpha)
        b1 = -2.0 * a_lin * ((a_lin - 1.0) + (a_lin + 1.0) * cos_w)
        b2 = a_lin * ((a_lin + 1.0) + (a_lin - 1.0) * cos_w - s_alpha)
        a0 = (a_lin + 1.0) - (a_lin - 1.0) * cos_w + s_alpha
        a1 = 2.0 * ((a_lin - 1.0) - (a_lin + 1.0) * cos_w)
        a2 = (a_lin + 1.0) - (a_lin - 1.0) * cos_w - s_alpha
    elif ftype == "notch":
        b0 = 1.0
        b1 = -2.0 * cos_w
        b2 = 1.0
        a0 = 1.0 + alpha
        a1 = -2.0 * cos_w
        a2 = 1.0 - alpha
    else:
        raise ValueError(f"Unknown biquad type: {ftype}")

    return np.array([[b0 / a0, b1 / a0, b2 / a0, 1.0, a1 / a0, a2 / a0]], dtype=np.float64)


def apply_eq(x: np.ndarray, bands: list[tuple[str, float, float, float]], sr: int = SR) -> np.ndarray:
    """Apply list of (ftype, freq, q, gain_db) RBJ biquads in series."""
    if not bands:
        return x
    sos = np.vstack([biquad_sos(ft, f, q, g, sr=sr) for (ft, f, q, g) in bands])
    return signal.sosfilt(sos, x, axis=0)


def morph_filter(
    x: np.ndarray,
    cutoff_hz: np.ndarray,
    ftype: str = "lp",
    q: float = 1.0,
    n_bands: int = 20,
    stages: int = 1,
    sr: int = SR,
) -> np.ndarray:
    """Click-free, vectorized time-varying resonant filter via log-cutoff bank morphing.

    Works for both mono (N,) and stereo (N, 2) inputs with zero zipper noise.
    """
    fc = np.clip(cutoff_hz, 20.0, sr * 0.44)
    f_min = float(np.min(fc))
    f_max = float(np.max(fc))
    if f_max <= f_min * 1.02:
        sos = np.vstack([biquad_sos(ftype, f_min, q=q, sr=sr) for _ in range(stages)])
        return signal.sosfilt(sos, x, axis=0)

    # Expand band count automatically for wide resonant sweeps
    octaves = np.log2(f_max / f_min)
    k = max(n_bands, int(np.ceil(octaves * (4.0 if q > 2.2 else 2.8))) + 2)
    k = min(k, 40)

    grid = np.geomspace(f_min, f_max, k)
    log_min = np.log(f_min)
    log_max = np.log(f_max)
    pos = np.clip((np.log(fc) - log_min) / (log_max - log_min) * (k - 1), 0.0, k - 1.0 - 1e-9)
    idx = pos.astype(np.int32)
    frac = pos - idx

    out = np.zeros_like(x, dtype=np.float64)
    is_stereo = x.ndim == 2
    for b in range(k):
        # Compute only bands that contribute to at least one sample
        w = np.zeros(len(fc), dtype=np.float64)
        m_hi = idx == b
        m_lo = idx == (b - 1)
        if not (np.any(m_hi) or np.any(m_lo)):
            continue
        sos = np.vstack([biquad_sos(ftype, float(grid[b]), q=q, sr=sr) for _ in range(stages)])
        yb = signal.sosfilt(sos, x, axis=0)
        if np.any(m_hi):
            w[m_hi] = 1.0 - frac[m_hi]
        if np.any(m_lo):
            w[m_lo] = frac[m_lo]
        if is_stereo:
            out += yb * w[:, None]
        else:
            out += yb * w
    return out


def soft_clip(x: np.ndarray, drive: float = 1.0) -> np.ndarray:
    """Normalized tanh soft saturation preserving low-level unity gain."""
    if drive <= 1e-6:
        return x
    return np.tanh(x * drive) / np.tanh(drive)


def asym_saturate(x: np.ndarray, drive: float = 1.5, bias: float = 0.08) -> np.ndarray:
    """Warm tube-like asymmetric saturation with DC blocker."""
    y = np.tanh(x * drive + bias) - np.tanh(bias)
    y = y / (drive * (1.0 - np.tanh(bias) ** 2))
    return sos_highpass(y, 16.0, order=1)


def mono_sub_crossover(x_stereo: np.ndarray, split_hz: float = 110.0, sr: int = SR) -> np.ndarray:
    """Keep frequencies below split_hz strictly mono for club/phone/headphone punch."""
    low = sos_lowpass(x_stereo, split_hz, order=4, sr=sr, zero_phase=True)
    high = x_stereo - low
    low_mono = 0.5 * (low[:, 0] + low[:, 1])
    out = high.copy()
    out[:, 0] += low_mono
    out[:, 1] += low_mono
    return out


def stereo_width_ms(x_stereo: np.ndarray, width: float | np.ndarray) -> np.ndarray:
    """Mid/Side stereo width adjustment (1.0 = original, 0 = mono, >1 = wider)."""
    mid = 0.5 * (x_stereo[:, 0] + x_stereo[:, 1])
    side = 0.5 * (x_stereo[:, 0] - x_stereo[:, 1]) * width
    return np.column_stack((mid + side, mid - side))


def haas_widen(mono: np.ndarray, delay_ms: float = 11.0, side_gain: float = 0.35, sr: int = SR) -> np.ndarray:
    """Subtle mono-compatible micro-delay stereo widener (cancels cleanly in L+R if balanced)."""
    d = max(1, int(round(delay_ms * 0.001 * sr)))
    delayed = np.zeros_like(mono)
    delayed[d:] = mono[:-d]
    # Complementary comb-free decorrelation: add opposite-polarity highpassed delayed copy to L/R
    diff = sos_highpass(delayed, 260.0, order=2, sr=sr) * side_gain
    return np.column_stack((mono * 0.7071 + diff, mono * 0.7071 - diff))


def make_metallic_ir(
    duration_s: float = 0.55,
    rng: np.random.Generator | None = None,
    density: float = 1.0,
    bright_hz: float = 4200.0,
    sr: int = SR,
) -> np.ndarray:
    """Short stereo early-reflection impulse response mimicking colossal metal hull chambers."""
    if rng is None:
        rng = np.random.default_rng(771)
    n = int(round(duration_s * sr))
    ir = np.zeros((n, 2), dtype=np.float64)
    # Direct reflection taps (positive mono-coherent core, gentle stereo offset — never anti-phase!)
    taps = [
        (0.0048, 0.55, -0.38),
        (0.0089, 0.44, 0.42),
        (0.0137, 0.38, -0.25),
        (0.0193, 0.31, 0.52),
        (0.0265, 0.25, -0.54),
        (0.0351, 0.21, 0.30),
        (0.0448, 0.17, -0.42),
    ]
    for delay_s, amp, pan in taps:
        i = int(round(delay_s * sr))
        if i < n:
            gl, gr = pan_gains(pan)
            ir[i, 0] += amp * gl
            ir[i, 1] += amp * gr

    # Exponentially decaying dense noise tail with coherent metallic modal shimmer
    t = np.arange(n, dtype=np.float64) / sr
    env = np.exp(-t * (6.2 / max(duration_s, 0.15))) * np.minimum(1.0, t / 0.012)
    t_common = rng.standard_normal(n)
    tail = np.column_stack((0.76 * t_common + 0.24 * rng.standard_normal(n), 0.76 * t_common + 0.24 * rng.standard_normal(n))) * (0.15 * density)
    tail = sos_bandpass(tail, 160.0, bright_hz, order=2, sr=sr)
    # Coherent modes with tiny frequency/phase offset for spaciousness without L/R cancellation
    modes_l = np.zeros(n, dtype=np.float64)
    modes_r = np.zeros(n, dtype=np.float64)
    for mf, mdecay, mamp in [(142.0, 9.0, 0.08), (237.0, 11.5, 0.06), (389.0, 14.0, 0.04), (618.0, 17.0, 0.025)]:
        ph0 = float(rng.uniform(0, 6.28))
        e = np.exp(-t * mdecay)
        modes_l += mamp * np.sin(2.0 * np.pi * mf * t + ph0) * e
        modes_r += mamp * np.sin(2.0 * np.pi * (mf * 1.007) * t + ph0 + 0.35) * e
    ir[:, 0] += tail[:, 0] * env + modes_l * 0.38
    ir[:, 1] += tail[:, 1] * env + modes_r * 0.38
    rms = np.sqrt(np.mean(ir * ir)) + 1e-12
    return ir / (rms * 14.0)


def convolve_stereo(x: np.ndarray, ir: np.ndarray) -> np.ndarray:
    """Fast FFT stereo convolution returning same length as x."""
    n = len(x)
    out = np.empty((n, 2), dtype=np.float64)
    if x.ndim == 1:
        out[:, 0] = signal.fftconvolve(x, ir[:, 0], mode="full")[:n]
        out[:, 1] = signal.fftconvolve(x, ir[:, 1], mode="full")[:n]
    else:
        out[:, 0] = signal.fftconvolve(x[:, 0], ir[:, 0], mode="full")[:n]
        out[:, 1] = signal.fftconvolve(x[:, 1], ir[:, 1], mode="full")[:n]
    return out


def fdn_reverb(
    x_stereo: np.ndarray,
    rt60: float = 3.8,
    damp_hz: float = 4200.0,
    hp_hz: float = 110.0,
    predelay_ms: float = 32.0,
    sr: int = SR,
) -> np.ndarray:
    """Lush 8-channel Householder Feedback Delay Network stereo reverb.

    Vectorized block-based execution (block <= min delay length) with per-line
    1-pole damping for massive orbital hall/cathedral tails with zero metallic buzz.
    """
    n = len(x_stereo)
    pre = max(0, int(round(predelay_ms * 0.001 * sr)))
    xin = sos_highpass(x_stereo, hp_hz, order=2, sr=sr)
    if pre > 0:
        padded = np.zeros_like(xin)
        padded[pre:] = xin[:-pre]
        xin = padded

    # Mutually prime-ish delay lengths in samples (~31 ms to ~97 ms @ 48 kHz)
    delays = np.array([1489, 1747, 2081, 2417, 2833, 3299, 3853, 4567], dtype=np.int32)
    m = len(delays)
    max_d = int(np.max(delays))
    blk = 1024  # strictly < min(delays) = 1489

    # Feedback gain per line from target RT60
    g = np.power(10.0, -3.0 * (delays / sr) / max(rt60, 0.25))
    # 1-pole lowpass damping coefficient per line
    d_alpha = float(np.clip(1.0 - np.exp(-2.0 * np.pi * damp_hz / sr), 0.04, 0.92))

    # Build circular delay buffers with enough headroom
    buf_len = max_d + blk + 16
    lines = np.zeros((m, buf_len), dtype=np.float64)
    lp_state = np.zeros(m, dtype=np.float64)
    wpos = 0

    # Input/output distribution preserving warm stereo decorrelation without anti-phase cancellation
    in_l = np.array([0.55, 0.42, 0.50, -0.32, 0.46, 0.38, -0.35, 0.44]) / np.sqrt(m * 0.5)
    in_r = np.array([0.42, 0.54, -0.34, 0.48, 0.44, -0.32, 0.50, 0.38]) / np.sqrt(m * 0.5)
    out_l = np.array([0.92, 0.78, 0.85, -0.52, 0.88, 0.72, -0.48, 0.82]) / np.sqrt(m)
    out_r = np.array([0.74, 0.90, -0.48, 0.86, 0.70, -0.50, 0.88, 0.80]) / np.sqrt(m)

    out = np.zeros((n, 2), dtype=np.float64)
    read_mat = np.empty((m, blk), dtype=np.float64)

    for start in range(0, n, blk):
        end = min(start + blk, n)
        k = end - start
        # Vectorized read from each delay line
        if k == blk:
            rm = read_mat
        else:
            rm = np.empty((m, k), dtype=np.float64)
        idx_base = wpos + np.arange(k, dtype=np.int32)
        for ch in range(m):
            ridx = (idx_base - delays[ch]) % buf_len
            rm[ch] = lines[ch, ridx]

        # Decorrelated stereo tap output
        out[start:end, 0] = out_l @ rm
        out[start:end, 1] = out_r @ rm

        # 1-pole lowpass damping (fast per-block filter using scipy lfilter with state)
        damped = np.empty_like(rm)
        b_lp = np.array([d_alpha], dtype=np.float64)
        a_lp = np.array([1.0, -(1.0 - d_alpha)], dtype=np.float64)
        for ch in range(m):
            damped[ch], zf = signal.lfilter(b_lp, a_lp, rm[ch], zi=np.array([lp_state[ch] * (1.0 - d_alpha)]))
            lp_state[ch] = float(damped[ch, -1])

        # Householder orthogonal feedback matrix: H*v = v - (2/m)*sum(v)
        mean2 = (2.0 / m) * np.sum(damped, axis=0)
        mixed = damped - mean2[None, :]

        # Add stereo input and write back
        xl = xin[start:end, 0]
        xr = xin[start:end, 1]
        widx = idx_base % buf_len
        for ch in range(m):
            lines[ch, widx] = g[ch] * mixed[ch] + in_l[ch] * xl + in_r[ch] * xr

        wpos = (wpos + k) % buf_len

    # Soft air sheen cleanup & subtle warmth
    out = sos_lowpass(out, min(damp_hz * 1.9, 13000.0), order=2, sr=sr)
    return out


def modal_ring(
    n: int,
    modes_hz: list[float],
    decays_s: list[float],
    amps: list[float],
    rng: np.random.Generator,
    detune_spread: float = 0.008,
    pan: float = 0.0,
    sr: int = SR,
) -> np.ndarray:
    """Inharmonic metallic modal resonator impulse response (titanium/steel plates & beams)."""
    t = np.arange(n, dtype=np.float64) / sr
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)
    attack = np.minimum(1.0, t / 0.0018)
    for f, dec, amp in zip(modes_hz, decays_s, amps):
        if f >= sr * 0.45:
            continue
        ph_l = float(rng.uniform(0.0, 2.0 * np.pi))
        # Subtle L/R frequency split gives massive metallic 3D body
        df = f * float(rng.uniform(-detune_spread, detune_spread))
        env = attack * np.exp(-t / max(dec, 0.003))
        sl = amp * np.sin(2.0 * np.pi * f * t + ph_l) * env
        sr_sig = amp * np.sin(2.0 * np.pi * (f + df) * t + ph_l + 0.35) * env
        left += sl
        right += sr_sig
    gl, gr = pan_gains(pan)
    # Blend mono-panned core with subtle stereo modal width (never anti-phase!)
    mono_part = 0.5 * (left + right)
    diff = 0.5 * (left - right) * 0.38
    return np.column_stack((mono_part * gl + diff, mono_part * gr - diff))


def glue_compressor(
    x_stereo: np.ndarray,
    thresh_db: float = -12.0,
    ratio: float = 2.6,
    attack_ms: float = 18.0,
    release_ms: float = 180.0,
    makeup_db: float = 0.0,
    sr: int = SR,
) -> np.ndarray:
    """Smooth stereo-linked RMS/peak hybrid bus compressor (fast block envelope)."""
    blk = 64  # 1.33 ms control rate
    n = len(x_stereo)
    n_blk = (n + blk - 1) // blk
    pad = n_blk * blk - n
    xp = np.pad(x_stereo, ((0, pad), (0, 0))) if pad > 0 else x_stereo
    reshaped = xp.reshape(n_blk, blk, 2)
    # Linked peak + RMS detector blend
    pk = np.max(np.abs(reshaped), axis=(1, 2))
    rms = np.sqrt(np.mean(reshaped * reshaped, axis=(1, 2)))
    det = np.maximum(0.62 * pk + 0.55 * rms, 1e-9)
    det_db = 20.0 * np.log10(det)

    # Soft knee 4 dB
    knee = 4.0
    over = det_db - thresh_db
    gr_db = np.zeros_like(over)
    slope = 1.0 - 1.0 / ratio
    hi = over > knee * 0.5
    mid = (over >= -knee * 0.5) & ~hi
    gr_db[hi] = over[hi] * slope
    gr_db[mid] = ((over[mid] + knee * 0.5) ** 2) / (2.0 * knee) * slope

    # Smooth attack/release at block rate
    dt_blk = blk / sr
    a_att = float(np.exp(-dt_blk / max(attack_ms * 0.001, 1e-4)))
    a_rel = float(np.exp(-dt_blk / max(release_ms * 0.001, 1e-4)))
    sm = np.empty_like(gr_db)
    cur = 0.0
    for i, target in enumerate(gr_db):
        if target > cur:
            cur = a_att * cur + (1.0 - a_att) * target
        else:
            cur = a_rel * cur + (1.0 - a_rel) * target
        sm[i] = cur

    # Upsample gain smoothly to sample rate
    blk_centers = (np.arange(n_blk) + 0.5) * blk
    gain_db = -np.interp(np.arange(n), blk_centers, sm) + makeup_db
    gain = np.power(10.0, gain_db / 20.0)
    return x_stereo * gain[:, None]


def true_peak_limiter(
    x_stereo: np.ndarray,
    ceiling_db: float = -1.35,
    lookahead_ms: float = 4.0,
    release_ms: float = 85.0,
    sr: int = SR,
) -> np.ndarray:
    """4x oversampled lookahead brickwall true-peak limiter."""
    ceiling = float(db_to_lin(ceiling_db))
    n = len(x_stereo)

    # 4x oversampling to measure inter-sample true peaks accurately
    os_l = signal.resample_poly(x_stereo[:, 0], 4, 1)
    os_r = signal.resample_poly(x_stereo[:, 1], 4, 1)
    os_abs = np.maximum(np.abs(os_l), np.abs(os_r))
    # Max peak per original sample
    os_trim = os_abs[: n * 4].reshape(n, 4)
    tp = np.max(os_trim, axis=1)

    req_gain = np.where(tp > ceiling, ceiling / np.maximum(tp, 1e-12), 1.0)
    la = max(4, int(round(lookahead_ms * 0.001 * sr)))
    # Lookahead minimum window catches peaks cleanly before they hit
    min_g = ndimage.minimum_filter1d(req_gain, size=la * 2 + 1, mode="nearest")

    # Smooth release + fast attack via moving average on attack side
    # Use block-stepped release tracker at 8-sample stride for speed (0.16 ms resolution)
    stride = 8
    n_s = (n + stride - 1) // stride
    pad = n_s * stride - n
    gp = np.pad(min_g, (0, pad), constant_values=1.0)
    g_ds = np.min(gp.reshape(n_s, stride), axis=1)
    rel_c = float(np.exp(-(stride / sr) / max(release_ms * 0.001, 0.005)))
    env = np.empty_like(g_ds)
    cur = 1.0
    for i, target in enumerate(g_ds):
        if target < cur:
            cur = target
        else:
            cur = rel_c * cur + (1.0 - rel_c) * target
            if cur > target:
                cur = target
        env[i] = cur

    gain_full = np.interp(np.arange(n), np.arange(n_s) * stride, env)
    # Enforce hard safety cap using lookahead envelope (never exceed req_gain)
    gain_full = np.minimum(gain_full, req_gain)
    # Tiny zero-phase smoothing (<= lookahead/3) removes corners without overshooting peak
    win = max(3, la // 2)
    kernel = np.hanning(win * 2 + 1)
    kernel /= np.sum(kernel)
    gain_smooth = np.minimum(np.convolve(gain_full, kernel, mode="same"), req_gain)
    return x_stereo * gain_smooth[:, None]


def measure_true_peak_db(x_stereo: np.ndarray) -> float:
    os_l = signal.resample_poly(x_stereo[:, 0], 4, 1)
    os_r = signal.resample_poly(x_stereo[:, 1], 4, 1)
    tp = max(float(np.max(np.abs(os_l))), float(np.max(np.abs(os_r))))
    return float(lin_to_db(tp))
