"""Procedural theatrical sci-fi sound design & foley for FIRST LIGHT.

100% synthesized in code (48 kHz stereo float64, deterministic seeded RNG).
Covers welding arc crackle, hull resonance, sunrise orbital bloom, heavy
servos, hydraulic/magnetic plate locks, Doppler gantry passbys, bow-to-stern
breaker ripples, reactor/turbine spool-up, pneumatic clamp releases, massive
sub-bass fusion ignition with crackling plasma thrust, shipyard shudder, and
deep-space departure fade.
"""
from __future__ import annotations

import numpy as np

from dsp import (
    N_SAMPLES,
    SR,
    add_stereo,
    apply_eq,
    asym_saturate,
    brown_noise,
    clamp01,
    convolve_stereo,
    env_window,
    fdn_reverb,
    make_metallic_ir,
    make_time,
    midi_to_hz,
    modal_ring,
    mono_sub_crossover,
    morph_filter,
    osc_saw,
    osc_sine,
    osc_tri,
    pan_gains,
    piecewise_curve,
    pink_noise,
    smoothstep,
    soft_clip,
    sos_bandpass,
    sos_highpass,
    sos_lowpass,
    stereo_width_ms,
    to_stereo_pan,
    white_noise,
)


def _poisson_spark_train(
    n: int,
    rate_hz: np.ndarray,
    rng: np.random.Generator,
    sr: int = SR,
) -> np.ndarray:
    """Stereo-uncorrelated micro-spark crackle impulse train with varied decay/tone."""
    probs = np.clip(rate_hz / sr, 0.0, 0.25)
    hits = rng.random(n) < probs
    idx = np.flatnonzero(hits)
    out = np.zeros(n, dtype=np.float64)
    if len(idx) == 0:
        return out
    amps = rng.lognormal(mean=-0.6, sigma=0.65, size=len(idx))
    amps = np.clip(amps, 0.12, 3.8)
    for k, pos in enumerate(idx):
        # Micro pop with tiny damped ring (0.3..3.2 ms)
        ln = min(n - pos, int(rng.integers(14, 155)))
        if ln <= 2:
            continue
        tl = np.arange(ln, dtype=np.float64)
        dec = rng.uniform(0.08, 0.35) * ln
        f_ring = rng.uniform(2800.0, 12800.0) / sr
        # Micro pop with smooth 2-sample onset and tiny damped ring (no harsh 1-sample spike!)
        pop = np.exp(-tl / max(dec, 1.8)) * np.minimum(1.0, tl / 2.5) * (
            0.48 * rng.uniform(-1.0, 1.0)
            + 0.62 * np.sin(2.0 * np.pi * f_ring * tl)
        )
        out[pos : pos + ln] += pop * (amps[k] * 0.72)
    return out


def _synth_welding_arc(
    t: np.ndarray,
    t_start: float,
    t_end: float,
    weld_cues: list[dict],
    rng: np.random.Generator,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Macro high-voltage welding arc crackle, plasma sizzle & intimate titanium hum.

    Returns (dry_stereo, close_chamber_send, orbital_send).
    """
    n = len(t)
    dry = np.zeros((n, 2), dtype=np.float64)
    chamber = np.zeros((n, 2), dtype=np.float64)
    orbital = np.zeros((n, 2), dtype=np.float64)

    # Active arc duty envelope: intense macro close-up 0.0 .. ~3.57 s, fading as camera pulls back
    active_at_zero = t_start <= 0.02
    fade_out_start = max(t_start + 1.8, t_end - 1.9)
    base_env = env_window(t, t_start, t_end + 0.6, fade_in=0.025 if active_at_zero else 0.14, fade_out=1.65)
    # Build welding bursts (sputtering arc strikes + pauses for hyper-realism)
    burst_pts = [
        (0.0, 0.88 if active_at_zero else 0.35),
        (0.22, 1.00),
        (0.95, 0.88),
        (1.06, 0.18),  # micro arc re-strike pause!
        (1.22, 1.05),
        (2.05, 0.96),
        (2.14, 0.28),
        (2.26, 1.02),
        (3.15, 0.78),
        (max(3.6, fade_out_start + 0.4), 0.36),
        (t_end + 0.4, 0.0),
    ]
    if weld_cues:
        # Boost intensity around actual Film weld cues
        cue_env = np.zeros(n, dtype=np.float64)
        for c in weld_cues:
            ct = float(c.get("t", 0.0))
            cs = float(c.get("strength", 1.0))
            cue_env += cs * np.exp(-0.5 * ((t - ct) / 0.65) ** 2)
        cue_env = np.clip(cue_env, 0.0, 1.25)
        burst = np.clip(0.58 * piecewise_curve(t, burst_pts) + 0.55 * cue_env, 0.0, 1.25)
    else:
        burst = piecewise_curve(t, burst_pts)

    env = base_env * burst
    active = t <= (t_end + 1.0)
    na = int(np.count_nonzero(active))
    if na == 0:
        return dry, chamber, orbital
    ta = t[:na]
    ea = env[:na]

    # 1. Inverter AC / plasma arc buzz (jittered 120/240/360 Hz saw-FM grit)
    jitter = sos_lowpass(white_noise(na, rng), 42.0, order=2) * 14.0
    f_arc = 120.0 + jitter * 0.65
    buzz = (
        0.55 * osc_saw(f_arc, sr=SR)
        + 0.35 * osc_saw(f_arc * 2.01, sr=SR)
        + 0.25 * np.sin(2.0 * np.pi * (120.0 * 3.0 * ta + 0.4 * np.cumsum(jitter / SR)))
    )
    buzz = asym_saturate(buzz * 1.4, drive=2.6, bias=0.14)
    # Sputtery amplitude modulation mimicking plasma arc jumping across molten seam
    am_mod = 0.55 + 0.45 * np.tanh(sos_bandpass(white_noise(na, rng), 18.0, 165.0, order=2) * 3.2)
    buzz_bp = sos_bandpass(buzz * am_mod, 380.0, 4800.0, order=2) * 0.22

    # 2. High-voltage Poisson spark crackle (shared core + stereo scatter for solid phase correlation!)
    spark_rate = 145.0 * np.power(np.clip(ea, 0.0, 1.3), 1.3) + 22.0 * (ea > 0.08)
    sp_c = _poisson_spark_train(na, spark_rate * 0.75, rng)
    sp_l = _poisson_spark_train(na, spark_rate * 0.55, rng)
    sp_r = _poisson_spark_train(na, spark_rate * 0.55, rng)
    sparks = np.column_stack((0.68 * sp_c + 0.42 * sp_l, 0.68 * sp_c + 0.42 * sp_r))
    sparks = sos_bandpass(sparks, 1200.0, 8200.0, order=2) * 0.20

    # 3. Shielding gas / white-hot plasma sizzle (warmed & balanced, never harsh!)
    sizz_c = white_noise(na, rng)
    sizz = np.column_stack((0.72 * sizz_c + 0.28 * white_noise(na, rng), 0.72 * sizz_c + 0.28 * white_noise(na, rng)))
    sizz_fc = 2400.0 + 1650.0 * np.clip(ea, 0.0, 1.1) + 550.0 * np.sin(2.0 * np.pi * 2.3 * ta)
    sizz = morph_filter(sizz, sizz_fc, ftype="bp", q=1.55, n_bands=14) * 0.14 * (0.45 + 0.55 * am_mod[:, None])

    # 4. Macro distance pull-back: camera drifts back 2.8..5.2 s -> gentle LPF & reverb bloom
    pull = smoothstep(max(2.0, t_end - 2.3), t_end + 0.4, ta)
    arc_core = to_stereo_pan(buzz_bp * 1.15, 0.06) + sparks + sizz
    arc_core *= (ea * 0.72)[:, None]
    # Close-up weld slightly off-center (drone torch moving smoothly along seam!)
    arc_pan = 0.14 * np.sin(2.0 * np.pi * 0.37 * ta)
    gl, gr = pan_gains(arc_pan)
    arc_core[:, 0] *= gl * 1.15
    arc_core[:, 1] *= gr * 1.15
    lp_fc = 14500.0 * np.power(0.16, pull)  # 14.5 kHz close -> ~2.3 kHz pulled back
    arc_core = morph_filter(arc_core, lp_fc, ftype="lp", q=0.75, n_bands=14)

    # 5. Intimate titanium hull thermal resonance & micro ticks
    hull_thrum = (
        0.16 * osc_sine(73.42, n=na)  # D2 tuned to score!
        + 0.09 * osc_sine(110.0, n=na)  # A2
        + 0.05 * osc_tri(146.83, n=na)
    ) * (0.65 + 0.35 * np.sin(2.0 * np.pi * 0.42 * ta))
    hull_env = env_window(ta, 0.0, t_end + 0.8, fade_in=0.05 if active_at_zero else 0.35, fade_out=1.5)
    hull_res = to_stereo_pan(hull_thrum * hull_env, 0.0)

    # Occasional tiny hot-metal cooling ping after arc bursts
    for pt in [1.10, 2.18, 3.05, 3.72, 4.35]:
        if pt < t_end + 0.5:
            ping = modal_ring(
                int(0.42 * SR),
                modes_hz=[rng.uniform(1180, 1650), rng.uniform(2250, 2900), rng.uniform(3800, 4900)],
                decays_s=[0.18, 0.11, 0.06],
                amps=[0.045, 0.028, 0.015],
                rng=rng,
                pan=float(rng.uniform(-0.35, 0.35)),
            )
            add_stereo(chamber, ping, pt, gain=1.0)
            add_stereo(dry, ping, pt, gain=0.65)

    # Ignition arc strike micro-snap at start
    strike = modal_ring(
        int(0.35 * SR),
        modes_hz=[420.0, 890.0, 1920.0, 3400.0],
        decays_s=[0.14, 0.09, 0.06, 0.04],
        amps=[0.10, 0.08, 0.06, 0.04],
        rng=rng,
        pan=0.06,
    )
    add_stereo(dry, strike, max(0.05, t_start + 0.08), gain=0.8)

    # Macro welding arc slightly softer & intimately centered so reveal blooms bigger!
    dry[:na] += arc_core * (0.72 * (1.0 - 0.50 * pull[:, None])) + hull_res * 0.85
    chamber[:na] += arc_core * (0.42 * (1.0 - 0.55 * pull[:, None])) + hull_res * 0.25
    orbital[:na] += arc_core * (0.10 + 0.45 * pull[:, None])
    return dry, chamber, orbital


def _synth_hull_lock(
    rng: np.random.Generator,
    strength: float = 1.0,
    pan: float = 0.0,
    size: float = 1.0,
) -> np.ndarray:
    """Colossal hydraulic/magnetic hull-plate lock thud (5 layered physical components)."""
    dur = 1.45
    n = int(round(dur * SR))
    tl = np.arange(n, dtype=np.float64) / SR
    out = np.zeros((n, 2), dtype=np.float64)
    # Offset impact by 115 ms so pre-lock hydraulic hiss leads into the slam!
    t_hit = 0.115

    # 1. Pre-lock hydraulic hiss / actuator approach
    m_pre = tl < t_hit
    np_pre = int(np.count_nonzero(m_pre))
    hiss = sos_bandpass(white_noise(np_pre, rng), 900.0, 4200.0, order=2)
    hiss_env = np.power(np.linspace(0.0, 1.0, np_pre), 1.7) * np.minimum(1.0, (t_hit - tl[m_pre]) / 0.015)
    out[:np_pre] += to_stereo_pan(hiss * hiss_env * 0.16, pan)

    # 2. Sub-bass magnetic slam (118 -> 34 Hz rapid pitch punch)
    m_post = tl >= t_hit
    tp = tl[m_post] - t_hit
    np_post = len(tp)
    f_pitch = (34.0 / size) + (96.0 / size) * np.exp(-tp / 0.036)
    slam_sub = osc_sine(f_pitch, sr=SR) * np.exp(-tp / (0.28 * size))
    slam_sub = soft_clip(slam_sub * 1.45, drive=1.55) * np.minimum(1.0, tp / 0.0025)
    out[m_post] += to_stereo_pan(slam_sub * 0.62, pan * 0.45)

    # 3. Solid titanium armor plate modal clang (shifted uniquely per lock!)
    base = rng.uniform(165.0, 235.0) / (size**0.5)
    ratios = [1.0, 1.62, 2.57, 3.89, 5.41, 7.20]
    plate = modal_ring(
        np_post,
        modes_hz=[base * r for r in ratios],
        decays_s=[0.52, 0.36, 0.24, 0.16, 0.10, 0.06],
        amps=[0.30, 0.24, 0.18, 0.14, 0.09, 0.055],
        rng=rng,
        detune_spread=0.012,
        pan=pan,
    )
    # Initial sharp contact crunch (crisp titanium snap!)
    crunch = sos_bandpass(white_noise(np_post, rng), 700.0, 7500.0, order=2) * np.exp(-tp / 0.024)
    out[m_post] += plate * 0.68 + to_stereo_pan(crunch * 0.64, pan)

    # 4. Secondary locking bolt *ka-CHUNNK* (+68 ms)
    t_latch = t_hit + 0.068
    i_lat = int(round(t_latch * SR))
    ln = min(n - i_lat, int(round(0.28 * SR)))
    if ln > 8:
        latch = modal_ring(
            ln,
            modes_hz=[480.0 * rng.uniform(0.9, 1.15), 1120.0 * rng.uniform(0.9, 1.15), 2480.0],
            decays_s=[0.08, 0.045, 0.028],
            amps=[0.24, 0.18, 0.12],
            rng=rng,
            pan=pan,
        )
        t_lat_arr = np.arange(ln, dtype=np.float64) / SR
        pop_lat = sos_bandpass(white_noise(ln, rng), 800.0, 5200.0, order=2) * np.exp(-t_lat_arr / 0.008) * 0.28
        out[i_lat : i_lat + ln] += latch * 0.55 + to_stereo_pan(pop_lat, pan)

    return out * strength


def _synth_servo_sweep(
    dur: float,
    rng: np.random.Generator,
    strength: float = 0.8,
    pan_start: float = -0.6,
    pan_end: float = 0.6,
    f_lo: float = 110.0,
    f_hi: float = 285.0,
) -> np.ndarray:
    """Heavy industrial orbital crane/gantry servo sweep (planetary gear + torque growl)."""
    n = max(64, int(round(dur * SR)))
    tl = np.arange(n, dtype=np.float64) / SR
    u = tl / max(dur, 1e-6)
    # Smooth accelerate -> cruise -> decelerate profile
    speed = np.sin(np.pi * np.clip(u, 0.0, 1.0)) ** 0.72
    freq = f_lo + (f_hi - f_lo) * speed
    gear1 = osc_tri(freq, sr=SR) * 0.42
    gear2 = osc_saw(freq * 1.997, sr=SR) * 0.28
    # Torque growl (subharmonic motor hum)
    growl = osc_saw(freq * 0.5, sr=SR) * 0.34
    whine = sos_bandpass(gear1 + gear2, 260.0, 1950.0, order=2)
    body = sos_lowpass(growl, 320.0, order=2)
    # Subtle mechanical ratchet vibration
    rattle = sos_bandpass(white_noise(n, rng), 380.0, 2200.0, order=2) * (0.5 + 0.5 * np.sin(2.0 * np.pi * (14.0 + 22.0 * speed) * tl)) * 0.14
    mono = soft_clip((whine * 0.45 + body * 0.45 + rattle) * speed * 1.25, drive=1.15)
    mono *= env_window(tl, 0.0, dur, fade_in=0.14, fade_out=0.22) * strength * 0.36
    pan = pan_start + (pan_end - pan_start) * u
    return to_stereo_pan(mono, pan)


def _synth_doppler_whoosh(
    dur: float,
    rng: np.random.Generator,
    strength: float = 1.0,
    pan_start: float = -0.92,
    pan_end: float = 0.92,
    center_hz: float = 680.0,
    metallic: bool = True,
) -> np.ndarray:
    """Crisp Doppler gantry passby whoosh with true pitch warp & stereo sweep."""
    n = max(64, int(round(dur * SR)))
    tl = np.arange(n, dtype=np.float64) / SR
    u = np.linspace(-1.0, 1.0, n)  # 0 = closest approach
    # Classic Lorentzian proximity amplitude envelope
    prox = 1.0 / (1.0 + (u * 3.1) ** 2)
    prox *= env_window(tl, 0.0, dur, fade_in=0.06, fade_out=0.10)
    # Physical Doppler pitch ratio: approaches sharp (+28%), departs flat (-28%)
    doppler = 1.0 - 0.30 * np.tanh(u * 2.6)

    nz = pink_noise(n, rng)
    fc = center_hz * doppler * (0.55 + 1.35 * prox)
    air = morph_filter(nz, fc, ftype="bp", q=1.55, n_bands=18)
    sub_rush = sos_lowpass(brown_noise(n, rng), 210.0, order=2) * 0.55

    sig = air * 0.85 + sub_rush * 0.45
    if metallic:
        # Gantry lattice beam flutter (comb-like fast AM + Doppler-shifted turbine tone)
        f_beam = 165.0 * doppler
        hum = (osc_saw(f_beam, sr=SR) * 0.35 + osc_sine(f_beam * 2.5, sr=SR) * 0.25)
        hum = sos_bandpass(hum, 160.0, 2200.0, order=2)
        flutter = 0.65 + 0.35 * np.sin(2.0 * np.pi * (9.0 + 18.0 * prox) * tl)
        sig += hum * flutter * 0.30

    sig = soft_clip(sig * prox * 1.35, drive=1.15) * (0.48 * strength)
    # Smooth S-curve stereo pan crossing center precisely at closest approach
    pan = pan_start + (pan_end - pan_start) * (0.5 + 0.5 * np.tanh(u * 2.2))
    return to_stereo_pan(sig, pan)


def _synth_breaker_relay(
    rng: np.random.Generator,
    idx: int,
    total: int,
    pan: float,
    strength: float = 1.0,
) -> np.ndarray:
    """Crisp high-voltage electrical breaker / contactor relay snap with ascending hum."""
    dur = 0.52
    n = int(round(dur * SR))
    tl = np.arange(n, dtype=np.float64) / SR
    prog = idx / max(total - 1, 1)
    # 1. Sharp mechanical contactor click
    click = sos_bandpass(white_noise(n, rng), 1800.0, 12500.0, order=2) * np.exp(-tl / 0.0048) * 0.92
    # 2. High-voltage arc snap
    zap = modal_ring(
        n,
        modes_hz=[620.0 + 680.0 * prog, 1850.0 + 1400.0 * prog, 4200.0],
        decays_s=[0.042, 0.025, 0.014],
        amps=[0.28, 0.20, 0.14],
        rng=rng,
        pan=pan,
    )
    # 3. Musical power-bus transformer ping (climbs D4 -> A4 -> D5 -> F#5/E5 harmonically!)
    scale_m = [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74, 76]
    midi = scale_m[min(len(scale_m) - 1, int(round(prog * (len(scale_m) - 1))))]
    f_tx = float(midi_to_hz(midi))
    hum = (
        osc_sine(f_tx, n=n) * 0.45
        + osc_tri(f_tx * 2.0, n=n) * 0.16
        + osc_sine(120.0, n=n) * 0.22
    ) * np.exp(-tl / 0.24) * np.minimum(1.0, tl / 0.002)

    out = zap * 0.65 + to_stereo_pan((click + hum * 0.45) * 0.68, pan)
    return out * strength * (0.65 + 0.35 * prog)


def _synth_clamp_release(
    rng: np.random.Generator,
    pan: float = 0.0,
    strength: float = 1.0,
) -> np.ndarray:
    """Heavy pneumatic clamp release clunk (pressurized hiss + giant iron unlatch)."""
    dur = 1.35
    n = int(round(dur * SR))
    tl = np.arange(n, dtype=np.float64) / SR
    out = np.zeros((n, 2), dtype=np.float64)

    # 1. Pressurized pneumatic vent burst right at release
    hiss_n = white_noise(n, rng)
    hiss = morph_filter(hiss_n, 4800.0 * np.exp(-tl / 0.42) + 950.0, ftype="bp", q=1.25, n_bands=12)
    hiss_env = np.minimum(1.0, tl / 0.008) * np.exp(-tl / 0.26)
    out += to_stereo_pan(hiss * hiss_env * 0.32, pan)

    # 2. Giant deadbolt shear clunk at +22 ms
    i0 = int(round(0.022 * SR))
    tp = tl[i0:] - 0.022
    f_sub = 42.0 + 108.0 * np.exp(-tp / 0.032)
    sub = osc_sine(f_sub, sr=SR) * np.exp(-tp / 0.24) * 0.56
    clang = modal_ring(
        len(tp),
        modes_hz=[rng.uniform(135.0, 175.0), rng.uniform(290.0, 350.0), 590.0, 1080.0, 2140.0],
        decays_s=[0.48, 0.30, 0.18, 0.11, 0.06],
        amps=[0.32, 0.26, 0.18, 0.12, 0.07],
        rng=rng,
        pan=pan,
    )
    out[i0:] += to_stereo_pan(soft_clip(sub * 1.3, drive=1.4), pan * 0.5) + clang * 0.65

    # 3. Heavy mechanical recoil / retract rumble (+160 ms)
    i1 = int(round(0.16 * SR))
    tr = tl[i1:] - 0.16
    retract = sos_bandpass(brown_noise(len(tr), rng), 75.0, 360.0, order=2) * np.exp(-tr / 0.45) * np.minimum(1.0, tr / 0.04)
    out[i1:] += to_stereo_pan(retract * 0.48, pan)
    return out * strength


def _synth_turbine_spool(
    t: np.ndarray,
    t_start: float,
    t_peak: float,
    rng: np.random.Generator,
) -> np.ndarray:
    """Colossal rising fusion reactor & multi-engine turbine spool-up."""
    n = len(t)
    dur = max(1.0, t_peak - t_start)
    out = np.zeros((n, 2), dtype=np.float64)
    mask = (t >= t_start) & (t <= t_peak + 0.15)
    if not np.any(mask):
        return out
    i0 = int(np.argmax(mask))
    i1 = i0 + int(np.count_nonzero(mask))
    tl = t[i0:i1] - t_start
    m = len(tl)
    u = np.clip(tl / dur, 0.0, 1.0)

    # Accelerating exponential shaft RPM curve (42 Hz -> 340 Hz)
    f_shaft = 42.0 * np.power(8.1, u**1.45)
    # 7 slightly detuned fusion bell shafts matching Starship's real engine cluster (3 main + 4 secondary)!
    turb = np.zeros((m, 2), dtype=np.float64)
    engine_spec = [
        (0.989, -0.58, 0.34),  # main port
        (1.000,  0.00, 0.42),  # main center
        (1.012,  0.58, 0.34),  # main stbd
        (1.186, -0.36, 0.16),  # secondary upper port (minor 3rd harmonic offset!)
        (1.201,  0.36, 0.16),  # secondary upper stbd
        (1.494, -0.44, 0.15),  # secondary lower port (5th harmonic shimmer)
        (1.506,  0.44, 0.15),  # secondary lower stbd
    ]
    for dt_ratio, pan, w in engine_spec:
        fk = f_shaft * dt_ratio
        core = (
            osc_saw(fk, sr=SR) * 0.40
            + osc_sine(fk * 2.0, sr=SR) * 0.30
            + osc_sine(fk * 4.5, sr=SR) * 0.10  # silky turbine blade whine
        )
        turb += to_stereo_pan(core * (w * 0.56), pan)

    # Magnetic containment throb (accelerating pulse rate 2.5 -> 25 Hz)
    lfo_f = 2.5 + 22.5 * (u**1.8)
    lfo_ph = np.cumsum(lfo_f / SR)
    throb = 0.72 + 0.28 * np.sin(2.0 * np.pi * lfo_ph)
    # Filter sweeps wide open right toward ignition criticality (without harsh ear pierce)
    fc = 180.0 * np.power(15.5, u**1.25)
    turb = morph_filter(turb * throb[:, None], fc, ftype="lp", q=1.55, stages=2, n_bands=20)
    # Delicate pressurized air intake rush (brighter sheen toward criticality!)
    rush_c = pink_noise(m, rng)
    rush = np.column_stack((0.76 * rush_c + 0.24 * pink_noise(m, rng), 0.76 * rush_c + 0.24 * pink_noise(m, rng)))
    rush = morph_filter(rush, 520.0 * np.power(11.0, u**1.25), ftype="bp", q=1.25, n_bands=16) * 0.36

    env = np.power(u, 1.35) * np.minimum(1.0, tl / 0.35)
    # Quick clean choke right before ignition explosion (leaves breath drop dramatic!)
    end_cut = np.minimum(1.0, np.maximum(0.0, (t_peak + 0.04 - t[i0:i1]) / 0.08))
    out[i0:i1] = soft_clip((turb * 0.62 + rush * 0.45) * (env * end_cut)[:, None], drive=1.2) * 0.68
    return out


def _synth_fusion_ignition_and_thrust(
    t: np.ndarray,
    t_ign: float,
    t_wide: float,
    shudder_cues: list[dict],
    rng: np.random.Generator,
) -> tuple[np.ndarray, np.ndarray]:
    """Monumental sub-bass fusion ignition boom, crackling plasma thrust & receding Doppler wash."""
    n = len(t)
    dry = np.zeros((n, 2), dtype=np.float64)
    send = np.zeros((n, 2), dtype=np.float64)

    # 1. Pre-ignition plasma whip crack (-65 ms)
    t_pre = max(0.0, t_ign - 0.065)
    n_pre = int(round(0.075 * SR))
    t_pa = np.arange(n_pre, dtype=np.float64) / SR
    whip = morph_filter(white_noise(n_pre, rng), 800.0 + 9500.0 * (t_pa / 0.075) ** 2, ftype="bp", q=2.0, n_bands=10)
    whip *= np.power(t_pa / 0.075, 2.2) * 0.48
    add_stereo(dry, to_stereo_pan(whip, 0.0), t_pre)

    # 2. Ignition transient shockwave BOOM-CRACK at t_ign
    n_boom = int(round(3.8 * SR))
    tb = np.arange(n_boom, dtype=np.float64) / SR
    # Chest-compressing sub-drop: 142 Hz -> 25 Hz
    f_sub = 25.0 + 117.0 * np.exp(-tb / 0.095)
    sub_boom = osc_sine(f_sub, sr=SR) * np.exp(-tb / 1.35)
    sub_boom = soft_clip(sub_boom * 1.65, drive=1.6)
    # Initial sharp explosive plasma tear
    tear = np.column_stack((white_noise(n_boom, rng), white_noise(n_boom, rng)))
    fc_tear = 8200.0 * np.exp(-tb / 0.24) + 360.0
    tear = morph_filter(tear, fc_tear, ftype="lp", q=0.95, stages=2, n_bands=18)
    tear *= (np.minimum(1.0, tb / 0.003) * np.exp(-tb / 0.62))[:, None]
    # Deep resonant low shockwave rumble
    rumble = np.column_stack((brown_noise(n_boom, rng), brown_noise(n_boom, rng)))
    rumble = sos_lowpass(rumble, 220.0, order=3) * (np.exp(-tb / 1.9) * np.minimum(1.0, tb / 0.015))[:, None]

    boom_mix = (
        to_stereo_pan(sub_boom * 0.88, 0.0)
        + asym_saturate(tear * 0.92, drive=1.9, bias=0.10) * 0.62
        + rumble * 0.68
    )
    add_stereo(dry, boom_mix, t_ign, gain=0.92)
    add_stereo(send, boom_mix, t_ign, gain=0.38)

    # 3. Sustained multi-band fusion plasma thrust (t_ign .. 40.0 s with Doppler departure!)
    i0 = max(0, int(round(t_ign * SR)))
    m = n - i0
    if m > 64:
        tr = t[i0:] - t_ign
        # Energy rises fiercely through 30-35 s, then smoothly recedes across 35-40 s
        rec_start = max(t_ign + 2.5, t_wide - 0.55)
        thrust_pts = [
            (0.00, 0.35),
            (0.08, 1.15),
            (0.55, 1.00),
            (max(1.2, t_wide - t_ign - 0.6), 1.08),
            (max(2.0, t_wide - t_ign + 0.5), 0.72),
            (max(3.0, t_wide - t_ign + 2.2), 0.28),
            (40.0 - t_ign, 0.0),
        ]
        th_env = piecewise_curve(tr, thrust_pts)
        # Receding distance factor (0 close -> 1 far away in deep space)
        far = smoothstep(rec_start, 39.2, t[i0:])

        # Band A: colossal sub-rumble core (32..145 Hz, mono!)
        sub_n = brown_noise(m, rng)
        sub_core = sos_bandpass(sub_n, 32.0, 145.0, order=3) * 0.95
        # Subtle D1 fusion resonance underneath so thrust *sings* with the score!
        fusion_tone = (osc_sine(36.71, n=m) * 0.34 + osc_saw(73.42, n=m) * 0.14)
        fusion_tone = sos_lowpass(fusion_tone, 175.0, order=2)
        band_sub = to_stereo_pan((sub_core + fusion_tone) * 0.72, 0.0)

        # Band B: throaty jet roar (150..620 Hz, slow Doppler shift down!)
        throat_n = np.column_stack((brown_noise(m, rng), brown_noise(m, rng)))
        throat_fc = 520.0 * (1.0 - 0.45 * far) + 115.0 * np.sin(2.0 * np.pi * 1.1 * tr)
        band_throat = morph_filter(throat_n, throat_fc, ftype="bp", q=1.05, n_bands=14) * 0.72

        # Band C: supersonic rocket crackle (distinctive Falcon/Starship crackling jet!)
        crack_rate = (220.0 + 180.0 * (1.0 - far)) * th_env
        cr_c = _poisson_spark_train(m, crack_rate * 0.7, rng)
        cr_l = _poisson_spark_train(m, crack_rate * 0.5, rng)
        cr_r = _poisson_spark_train(m, crack_rate * 0.5, rng)
        crackle = np.column_stack((0.72 * cr_c + 0.35 * cr_l, 0.72 * cr_c + 0.35 * cr_r))
        crackle = sos_bandpass(crackle, 950.0, 9200.0, order=2) * 0.44

        # Band D: rushing broadband plasma hiss swept down by distance LPF
        jet_c = pink_noise(m, rng)
        jet_n = np.column_stack((0.72 * jet_c + 0.35 * pink_noise(m, rng), 0.72 * jet_c + 0.35 * pink_noise(m, rng)))
        # Asymmetric roar flutter
        flutter = 0.75 + 0.25 * np.tanh(sos_bandpass(white_noise(m, rng), 7.0, 48.0, order=2) * 2.8)
        band_jet = jet_n * flutter[:, None] * 0.62

        thrust_mix = band_sub * 0.58 + band_throat + crackle + band_jet
        # Smooth distance lowpass: roaring 9.2 kHz up close -> distant deep space 220 Hz
        dist_lp = 9200.0 * np.power(0.025, far**0.88)
        thrust_mix = morph_filter(thrust_mix, dist_lp, ftype="lp", q=0.72, n_bands=18)
        thrust_mix = soft_clip(thrust_mix * th_env[:, None] * 1.15, drive=1.22) * 0.44
        thrust_mix = stereo_width_ms(thrust_mix, 0.85 + 0.35 * far)
        dry[i0:] += thrust_mix
        send[i0:] += thrust_mix * (0.20 + 0.55 * far[:, None])

    # 4. Metallic shipyard shudder (organic launch rattling + explicit shudder cues)
    shud_events = list(shudder_cues) if shudder_cues else [
        {"t": t_ign + 0.25, "strength": 1.0},
        {"t": t_ign + 1.15, "strength": 0.85},
        {"t": t_ign + 2.25, "strength": 0.70},
        {"t": t_ign + 3.40, "strength": 0.50},
    ]
    for k, c in enumerate(shud_events):
        ct = float(c.get("t", t_ign + 0.4))
        cs = float(c.get("strength", 0.8))
        pan = float(c.get("pan", -0.55 if k % 2 == 0 else 0.55))
        ln = int(round(1.35 * SR))
        ts = np.arange(ln, dtype=np.float64) / SR
        # Rattling steel truss resonance modulated at 14..26 Hz
        rat = 0.5 + 0.5 * np.sin(2.0 * np.pi * rng.uniform(13.5, 25.0) * ts)
        steel = modal_ring(
            ln,
            modes_hz=[rng.uniform(82, 118), rng.uniform(155, 215), rng.uniform(280, 390), rng.uniform(540, 740)],
            decays_s=[0.65, 0.45, 0.30, 0.16],
            amps=[0.28, 0.22, 0.16, 0.08],
            rng=rng,
            detune_spread=0.015,
            pan=pan,
        )
        grate = sos_bandpass(brown_noise(ln, rng), 90.0, 520.0, order=2) * rat * np.exp(-ts / 0.52) * 0.35
        sh_sig = (steel * 0.52 + to_stereo_pan(grate, pan)) * np.minimum(1.0, ts / 0.04)[:, None] * (cs * 0.65)
        add_stereo(dry, sh_sig, ct)
        add_stereo(send, sh_sig, ct, gain=0.45)

    return dry, send


def _synth_orbital_bed(t: np.ndarray, t_ign: float, t_breath: float, t_wide: float, rng: np.random.Generator) -> np.ndarray:
    """Subtle D1-aligned deep orbital keel resonance tying the whole 40 s world together."""
    n = len(t)
    # Slow breathing station hum tuned softly to D1/A1 so it never clashes with the score
    hum = (
        0.52 * osc_sine(36.71, n=n)
        + 0.24 * osc_sine(55.00, n=n)
        + 0.14 * osc_sine(73.42, n=n)
    )
    drift = 0.78 + 0.22 * np.sin(2.0 * np.pi * 0.085 * t + 0.4)
    air = sos_bandpass(brown_noise(n, rng), 42.0, 260.0, order=2) * 0.38
    air_hi = np.column_stack((pink_noise(n, rng), pink_noise(n, rng)))
    air_hi = sos_bandpass(air_hi, 220.0, 900.0, order=2) * 0.06

    bed_pts = [
        (0.0, 0.85),
        (5.0, 0.58),
        (13.0, 0.72),
        (23.0, 0.80),
        (max(24.0, t_breath - 0.12), 0.90),
        (max(24.5, t_ign - 0.06), 0.10),  # vacuum breath dip!
        (t_ign + 0.1, 0.65),
        (t_wide, 0.45),
        (39.95, 0.0),
    ]
    env = piecewise_curve(t, bed_pts) * smoothstep(0.0, 0.35, t)
    bed = to_stereo_pan((hum * drift + air) * 0.075, 0.0) + air_hi * 0.055
    return bed * env[:, None]


def render_sfx(cues: list[dict], anchors: dict[str, float], seed: int = 4049) -> np.ndarray:
    """Render full 40.0 s procedural sci-fi sound design stem (stereo float64)."""
    rng = np.random.default_rng(seed)
    t = make_time(N_SAMPLES, SR)

    dry = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    chamber_send = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    orbital_send = np.zeros((N_SAMPLES, 2), dtype=np.float64)

    t_rev = float(anchors.get("reveal", 5.0))
    t_weld_end = float(anchors.get("weld_end", max(2.8, t_rev - 0.4)))
    t_asm = float(anchors.get("assembly", 13.0))
    t_pow = float(anchors.get("power", 23.0))
    t_spool = float(anchors.get("spool", t_pow + 2.2))
    t_ign = float(anchors.get("ignition", 30.0))
    t_breath = float(anchors.get("breath", t_ign - 0.28))
    t_wide = float(anchors.get("wide", 35.0))
    t_title = float(anchors.get("title", max(t_wide + 0.55, 35.5)))
    t_tail = float(anchors.get("tail", 39.05))

    # Group cues by normalized type
    def by_type(*names: str) -> list[dict]:
        s = set(names)
        return sorted([c for c in cues if str(c.get("type", "")).lower() in s], key=lambda c: float(c.get("t", 0.0)))

    def cue_pan(c: dict, default: float = 0.0) -> float:
        if "pan" in c and c["pan"] is not None:
            return float(np.clip(float(c["pan"]), -0.95, 0.95))
        if "x" in c and c["x"] is not None:
            return float(np.clip(float(c["x"]) / 320.0, -0.88, 0.88))
        return default

    # 1. Orbital ambient bed (continuous subtle glue)
    dry += _synth_orbital_bed(t, t_ign, t_breath, t_wide, rng)

    # 2. Macro welding arc (0 .. weld_end + short taper matching WD-07 lift-off!)
    weld_cues = by_type("weld", "spark", "arc")
    t_weld_start = 0.0 if (weld_cues and float(weld_cues[0].get("t", 0.05)) <= 0.03) else 0.05
    w_dry, w_ch, w_orb = _synth_welding_arc(t, t_weld_start, max(3.15, min(t_rev - 0.15, t_weld_end + 0.72)), weld_cues, rng)
    dry += w_dry
    chamber_send += w_ch
    orbital_send += w_orb

    # 3. Sunrise reveal atmosphere & massive yard structure groan (~5..13 s)
    rev_swell_n = int(round(max(3.5, t_asm - t_rev) * SR))
    tr_l = np.arange(rev_swell_n, dtype=np.float64) / SR
    rev_shimmer = np.column_stack((pink_noise(rev_swell_n, rng), pink_noise(rev_swell_n, rng)))
    fc_sh = 180.0 * np.power(14.0, smoothstep(0.0, rev_swell_n / SR * 0.65, tr_l))
    rev_shimmer = morph_filter(rev_shimmer, fc_sh, ftype="bp", q=1.5, n_bands=16)
    rev_env = env_window(tr_l, 0.0, rev_swell_n / SR, fade_in=1.35, fade_out=2.2)
    add_stereo(orbital_send, rev_shimmer * (rev_env[:, None] * 0.20), max(0.0, t_rev - 0.35))
    add_stereo(dry, rev_shimmer * (rev_env[:, None] * 0.09), max(0.0, t_rev - 0.35))

    # Distant giant shipyard hull groan for immense scale
    groan_dur = 4.6
    gn = int(round(groan_dur * SR))
    tg = np.arange(gn, dtype=np.float64) / SR
    fg = 58.0 + 9.0 * np.sin(2.0 * np.pi * 0.19 * tg)
    groan = (osc_saw(fg, sr=SR) * 0.4 + osc_saw(fg * 1.498, sr=SR) * 0.25)
    groan = morph_filter(groan, 120.0 + 180.0 * np.sin(np.pi * tg / groan_dur), ftype="bp", q=3.2, n_bands=12)
    groan *= env_window(tg, 0.0, groan_dur, fade_in=1.2, fade_out=1.8) * 0.26
    add_stereo(orbital_send, to_stereo_pan(groan, -0.32), t_rev + 1.8)
    add_stereo(dry, to_stereo_pan(groan, -0.32), t_rev + 1.8, gain=0.45)

    # 4. Assembly: heavy servo sweeps, hydraulic/magnetic plate locks, Doppler gantry passbys
    lock_cues = by_type("lock", "plate", "dock", "impact")
    if not lock_cues:
        # Sensible beat-sheet fallback
        lock_cues = [
            {"t": t_asm + 1.1, "strength": 0.9, "pan": -0.52},
            {"t": t_asm + 2.7, "strength": 1.0, "pan": 0.48},
            {"t": t_asm + 4.2, "strength": 0.95, "pan": -0.25},
            {"t": t_asm + 5.6, "strength": 1.05, "pan": 0.60},
            {"t": t_asm + 7.2, "strength": 1.10, "pan": 0.05},
            {"t": t_asm + 8.6, "strength": 1.0, "pan": -0.42},
        ]
    for k, c in enumerate(lock_cues):
        ct = float(c.get("t", t_asm + 1.0 + k))
        cs = float(c.get("strength", 0.95))
        pan = cue_pan(c, default=(-0.62 if k % 2 == 0 else 0.62))
        size = 0.88 + 0.12 * (k % 3)
        lk = _synth_hull_lock(rng, strength=cs * 0.56, pan=pan * 0.78, size=size)
        add_stereo(dry, lk, ct - 0.115, gain=0.88)
        add_stereo(chamber_send, lk, ct - 0.115, gain=0.38)
        add_stereo(orbital_send, lk, ct - 0.115, gain=0.42)

        # Pair each major plate lock with a subtle preceding servo sweep if Film didn't emit explicit servo cues
        if not by_type("servo", "crane"):
            sv_dur = float(rng.uniform(0.85, 1.35))
            sv = _synth_servo_sweep(
                sv_dur,
                rng,
                strength=0.72 * cs,
                pan_start=float(np.clip(pan * 1.25 - 0.25 * (-1 if pan > 0 else 1), -0.9, 0.9)),
                pan_end=pan,
                f_lo=float(rng.uniform(95.0, 145.0)),
                f_hi=float(rng.uniform(225.0, 315.0)),
            )
            add_stereo(dry, sv, max(t_asm - 0.4, ct - sv_dur - 0.08), gain=0.78)
            add_stereo(chamber_send, sv, max(t_asm - 0.4, ct - sv_dur - 0.08), gain=0.35)

    for k, c in enumerate(by_type("servo", "crane")):
        ct = float(c.get("t", t_asm + 0.5 + k))
        cs = float(c.get("strength", 0.85))
        dur = float(c.get("dur", 1.25))
        p0 = cue_pan(c, -0.55 if k % 2 == 0 else 0.55)
        p1 = float(c.get("pan_end", -p0))
        sv = _synth_servo_sweep(dur, rng, strength=cs, pan_start=p0, pan_end=p1)
        add_stereo(dry, sv, ct, gain=0.80)
        add_stereo(chamber_send, sv, ct, gain=0.35)

    pass_cues = by_type("passby", "whoosh", "gantry", "flyby")
    if not pass_cues:
        pass_cues = [
            {"t": t_asm + 2.1, "strength": 0.85, "pan": -0.9, "dir": 1},
            {"t": t_asm + 5.1, "strength": 1.0, "pan": 0.9, "dir": -1},
            {"t": t_asm + 8.0, "strength": 0.95, "pan": -0.85, "dir": 1},
        ]
    for k, c in enumerate(pass_cues):
        ct = float(c.get("t", t_asm + 2.0 + k * 2.5))
        cs = float(c.get("strength", 0.92))
        dur = float(c.get("dur", 1.15))
        direction = float(c.get("dir", 1 if k % 2 == 0 else -1))
        p_start = -0.92 * np.sign(direction) if direction != 0 else -0.9
        p_end = 0.92 * np.sign(direction) if direction != 0 else 0.9
        wh = _synth_doppler_whoosh(dur, rng, strength=cs, pan_start=p_start, pan_end=p_end, center_hz=float(rng.uniform(540, 860)))
        add_stereo(dry, wh, ct - dur * 0.5, gain=0.88)
        add_stereo(orbital_send, wh, ct - dur * 0.5, gain=0.45)

    # 5. Power up: bow-to-stern breaker ripples, turbine spool, pneumatic clamp releases
    pow_cues = by_type("power", "breaker", "relay", "lights")
    if len(pow_cues) >= 6:
        n_rip = len(pow_cues)
        for k, c in enumerate(pow_cues):
            ct = float(c.get("t", t_pow + k * 0.35))
            cs = float(c.get("strength", 0.9))
            pan = cue_pan(c, default=0.68 - 1.36 * (k / max(n_rip - 1, 1))) * 0.82
            rel = _synth_breaker_relay(rng, k, n_rip, pan=pan, strength=cs * 0.38)
            add_stereo(dry, rel, ct, gain=0.88)
            add_stereo(chamber_send, rel, ct, gain=0.40)
            add_stereo(orbital_send, rel, ct, gain=0.28)
    elif len(pow_cues) >= 1:
        # Film emitted wave-level power cues (e.g., 3 bow-to-stern waves): fan each into 4 crisp breakers!
        per_wave = 4
        total_rip = len(pow_cues) * per_wave
        idx_global = 0
        for wi, c in enumerate(pow_cues):
            wt = float(c.get("t", t_pow + wi * 1.1))
            ws = float(c.get("strength", 0.9))
            for bi in range(per_wave):
                prog = idx_global / max(total_rip - 1, 1)
                ct = wt + bi * 0.165
                pan = cue_pan(c, default=0.68 - 1.36 * prog) * 0.82
                rel = _synth_breaker_relay(rng, idx_global, total_rip, pan=pan, strength=ws * (0.34 + 0.14 * prog))
                add_stereo(dry, rel, ct, gain=0.88)
                add_stereo(chamber_send, rel, ct, gain=0.40)
                add_stereo(orbital_send, rel, ct, gain=0.28)
                idx_global += 1
    else:
        n_rip = 12
        rip_span = min(3.4, max(2.0, (t_ign - t_pow) * 0.52))
        for k in range(n_rip):
            prog = k / (n_rip - 1)
            ct = t_pow + prog * rip_span
            pan = 0.84 - 1.68 * prog  # bow (+X, right) -> stern (-X, left)
            rel = _synth_breaker_relay(rng, k, n_rip, pan=pan, strength=0.52 + 0.14 * prog)
            add_stereo(dry, rel, ct, gain=0.92)
            add_stereo(chamber_send, rel, ct, gain=0.48)
            add_stereo(orbital_send, rel, ct, gain=0.32)

    # Continuous reactor / turbine spool-up: gentle spin from power start, roaring surge from spool cue -> breath!
    spool_gentle = _synth_turbine_spool(t, t_pow + 0.25, t_breath + 0.02, rng)
    spool_surge = _synth_turbine_spool(t, max(t_pow + 0.6, t_spool - 0.55), t_breath + 0.06, rng)
    dry += spool_gentle * 0.28 + spool_surge * 0.30
    orbital_send += spool_gentle * 0.14 + spool_surge * 0.16

    # Heavy pneumatic clamp releases
    clamp_cues = by_type("clamp", "unclamp", "release")
    if not clamp_cues:
        c0 = max(t_pow + 2.2, t_ign - 2.6)
        clamp_cues = [
            {"t": c0, "strength": 0.92, "pan": -0.72},
            {"t": c0 + 0.58, "strength": 1.0, "pan": 0.72},
            {"t": c0 + 1.15, "strength": 1.05, "pan": -0.35},
            {"t": c0 + 1.65, "strength": 1.12, "pan": 0.32},
        ]
    for k, c in enumerate(clamp_cues):
        ct = float(c.get("t", t_ign - 1.8))
        cs = float(c.get("strength", 1.0))
        # Keep clamp pan theatrical but mono-cohesive so phase correlation stays solid
        pan = cue_pan(c, default=(-0.54 if k % 2 == 0 else 0.54)) * 0.78
        cl = _synth_clamp_release(rng, pan=pan, strength=cs * 0.48)
        add_stereo(dry, cl, ct, gain=0.92)
        add_stereo(chamber_send, cl, ct, gain=0.40)
        add_stereo(orbital_send, cl, ct, gain=0.46)

    # 6. Launch: ignition boom, crackling plasma thrust & shipyard shudder
    shudder_cues = by_type("shudder", "rumble", "shake")
    ln_dry, ln_send = _synth_fusion_ignition_and_thrust(t, t_ign, t_wide, shudder_cues, rng)
    dry += ln_dry
    orbital_send += ln_send

    # 7. Subtle radiant high air-shimmer bloom on `FIRST LIGHT` title
    n_tit = int(round(min(3.5, 39.95 - t_title) * SR))
    if n_tit > 128:
        tt = np.arange(n_tit, dtype=np.float64) / SR
        shim = np.column_stack((white_noise(n_tit, rng), white_noise(n_tit, rng)))
        shim = sos_bandpass(shim, 4800.0, 12500.0, order=2)
        sh_env = np.minimum(1.0, tt / 0.22) * np.exp(-tt / 1.15)
        add_stereo(orbital_send, shim * (sh_env[:, None] * 0.055), t_title)

    # Subtle pre-ignition breath choke on SFX (sucks air out right before fusion slam!)
    b0 = int(round((t_breath - 0.04) * SR))
    b1 = int(round((t_ign - 0.04) * SR))
    if 0 <= b0 < b1 < N_SAMPLES:
        u_b = np.linspace(0.0, 1.0, b1 - b0)
        dip_b = 1.0 - 0.88 * (0.5 - 0.5 * np.cos(np.pi * np.minimum(1.0, u_b * 1.35)))
        sfx_gate = np.ones(N_SAMPLES, dtype=np.float64)
        sfx_gate[b0:b1] = dip_b
        # Smooth release right back to 1.0 across the pre-ignition plasma whip
        r_len = min(N_SAMPLES - b1, int(round(0.025 * SR)))
        if r_len > 1:
            sfx_gate[b1 : b1 + r_len] = np.linspace(dip_b[-1], 1.0, r_len)
        dry *= sfx_gate[:, None]
        chamber_send *= (0.25 + 0.75 * sfx_gate)[:, None]
        orbital_send *= (0.28 + 0.72 * sfx_gate)[:, None]

    # Reverbs: tight metallic early-reflection chamber + vast orbital FDN tail
    ir_metal = make_metallic_ir(duration_s=0.58, rng=rng, density=1.0, bright_hz=5200.0, sr=SR)
    ch_wet = convolve_stereo(chamber_send, ir_metal)
    orb_wet = fdn_reverb(orbital_send, rt60=3.1, damp_hz=5200.0, hp_hz=120.0, predelay_ms=26.0, sr=SR)
    orb_wet = stereo_width_ms(orb_wet, 1.12)

    sfx_mix = dry + ch_wet * 0.34 + orb_wet * 0.44
    sfx_mix = apply_eq(
        sfx_mix,
        [
            ("hp", 26.0, 0.707, 0.0),
            ("lowshelf", 95.0, 0.72, -1.2),
            ("peak", 300.0, 1.2, -1.8),
            ("peak", 3200.0, 1.15, 2.0),
            ("highshelf", 7200.0, 0.8, 1.4),
        ],
        sr=SR,
    )
    sfx_mix = mono_sub_crossover(sfx_mix, split_hz=110.0, sr=SR)
    fade_start = min(39.15, max(38.5, t_tail - 0.20))
    fade_out = 1.0 - smoothstep(fade_start, 39.96, t)
    fade_out *= smoothstep(0.0, 0.02, t)
    sfx_mix *= fade_out[:, None]
    return sfx_mix
