"""Theatrical procedural orchestral & aquatic instruments for ABYSSAL EXPRESS."""

from __future__ import annotations

import math
import numpy as np

from .dsp import (
    SR,
    biquad_bp_q,
    bp,
    env_smooth,
    equal_power_pan,
    fast_polyblep_saw,
    hp,
    lp,
    note_hz,
    sos_filter,
    tube_warm,
)


def _vibrato(n: int, rng: np.random.Generator, rate_hz: float = 5.2, depth_cents: float = 8.0, delay_s: float = 0.25) -> np.ndarray:
    t = np.arange(n, dtype=np.float64) / SR
    phase = rng.uniform(0.0, 2.0 * math.pi)
    fade = np.clip((t - delay_s) / max(0.08, delay_s * 1.2), 0.0, 1.0)
    fade = fade * fade * (3.0 - 2.0 * fade)
    cents = depth_cents * fade * np.sin(2.0 * math.pi * (rate_hz + rng.uniform(-0.35, 0.35)) * t + phase)
    # Slow organic drift
    drift_pts = max(4, int(n / (SR * 0.45)))
    drift = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, drift_pts), rng.normal(0.0, 1.8, drift_pts))
    return 2.0 ** ((cents + drift) / 1200.0)


def synth_pad_note(
    rng: np.random.Generator,
    freq: float,
    dur_s: float,
    amp: float = 0.25,
    attack_s: float = 0.9,
    release_s: float = 1.4,
    cutoff_hz: float = 1800.0,
    voices: int = 5,
    detune_cents: float = 9.0,
    pan_spread: float = 0.85,
) -> np.ndarray:
    """Lush wide drifting aquatic pad voice."""
    n = int(round(dur_s * SR))
    out = np.zeros((n, 2), dtype=np.float64)
    t = np.arange(n, dtype=np.float64) / SR
    for i in range(voices):
        frac = (i / max(1, voices - 1)) * 2.0 - 1.0 if voices > 1 else 0.0
        dt_c = frac * detune_cents + rng.uniform(-1.5, 1.5)
        f0 = freq * (2.0 ** (dt_c / 1200.0))
        f_arr = f0 * _vibrato(n, rng, rate_hz=rng.uniform(0.18, 0.45), depth_cents=4.5, delay_s=0.1)
        ph = rng.uniform(0.0, 1.0)
        wave = fast_polyblep_saw(f_arr, ph) * 0.6 + np.sin(2.0 * math.pi * (ph + np.cumsum(f_arr / SR))) * 0.45
        # Subtle breathing per voice
        lfo = 0.85 + 0.15 * np.sin(2.0 * math.pi * rng.uniform(0.11, 0.27) * t + rng.uniform(0.0, 6.28))
        pan = frac * pan_spread
        out += equal_power_pan(wave * lfo, pan)
    out /= math.sqrt(voices)
    out = lp(out, cutoff_hz, order=2)
    out = lp(out, cutoff_hz * 1.45, order=1)
    env = env_smooth(n, attack_s, release_s)
    return out * (env[:, None] * amp)


def synth_chord_pad(
    rng: np.random.Generator,
    notes: list[str],
    dur_s: float,
    amp: float = 0.28,
    attack_s: float = 1.0,
    release_s: float = 1.6,
    cutoff_hz: float = 1900.0,
    voices: int = 5,
    detune_cents: float = 9.0,
) -> np.ndarray:
    n = int(round(dur_s * SR))
    buf = np.zeros((n, 2), dtype=np.float64)
    scale = amp / math.sqrt(max(1, len(notes)))
    for nm in notes:
        buf += synth_pad_note(
            rng, note_hz(nm), dur_s, amp=scale, attack_s=attack_s,
            release_s=release_s, cutoff_hz=cutoff_hz, voices=voices, detune_cents=detune_cents
        )
    return buf


def synth_string_note(
    rng: np.random.Generator,
    freq: float,
    dur_s: float,
    amp: float = 0.30,
    attack_s: float = 0.35,
    release_s: float = 0.65,
    brightness: float = 0.72,
    voices: int = 6,
    detune_cents: float = 11.0,
    pan_center: float = 0.0,
    pan_width: float = 0.55,
    bow_noise: float = 0.06,
) -> np.ndarray:
    """Rich bowed orchestral string ensemble note with wood-body formants."""
    n = int(round(dur_s * SR))
    out = np.zeros((n, 2), dtype=np.float64)
    for i in range(voices):
        frac = (i / max(1, voices - 1)) * 2.0 - 1.0 if voices > 1 else 0.0
        dt_c = frac * detune_cents + rng.uniform(-2.0, 2.0)
        f0 = freq * (2.0 ** (dt_c / 1200.0))
        vib = _vibrato(n, rng, rate_hz=rng.uniform(5.0, 5.9), depth_cents=rng.uniform(7.0, 12.0), delay_s=0.18)
        f_arr = f0 * vib
        # Sawtooth + subtle double-phase richness
        w = fast_polyblep_saw(f_arr, rng.uniform(0.0, 1.0))
        if bow_noise > 0.0:
            rosin = bp(rng.standard_normal(n), max(400.0, freq * 2.0), min(SR * 0.42, max(1600.0, freq * 7.5)), order=1)
            w = w + rosin * (bow_noise * np.linspace(1.3, 0.45, n))
        pan = float(np.clip(pan_center + frac * pan_width, -0.98, 0.98))
        out += equal_power_pan(w, pan)
    out /= math.sqrt(voices)

    # Warm wooden body formants tailored to register
    fc_top = min(SR * 0.44, max(520.0, freq * (4.0 + 7.0 * brightness)))
    body = lp(out, fc_top, order=2)
    if freq < 180:
        # Cello/Contrabass chest resonance
        body = body + sos_filter(out, biquad_bp_q(210.0, 2.2)) * 0.25 + sos_filter(out, biquad_bp_q(480.0, 2.6)) * 0.14
    else:
        # Viola/Violin air & bridge warmth
        body = body + sos_filter(out, biquad_bp_q(480.0, 2.4)) * 0.16 + sos_filter(out, biquad_bp_q(1180.0, 2.6)) * 0.10
    body = hp(body, max(28.0, freq * 0.65), order=2)

    env = env_smooth(n, attack_s, release_s)
    return body * (env[:, None] * amp)


def synth_brass_note(
    rng: np.random.Generator,
    freq: float,
    dur_s: float,
    amp: float = 0.36,
    attack_s: float = 0.16,
    release_s: float = 0.55,
    voices: int = 5,
    detune_cents: float = 9.0,
    flare_hz: float = 3400.0,
    pan_center: float = 0.0,
    pan_width: float = 0.65,
    scoop_cents: float = -16.0,
    drive: float = 1.45,
) -> np.ndarray:
    """Heroic cinematic brass (French horns / trombones / sunset brass)."""
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    out = np.zeros((n, 2), dtype=np.float64)
    # Initial lip pitch scoop settling smoothly into true pitch
    scoop_env = np.exp(-t / 0.065)
    pitch_scoop = 2.0 ** ((scoop_cents * scoop_env) / 1200.0)

    for i in range(voices):
        frac = (i / max(1, voices - 1)) * 2.0 - 1.0 if voices > 1 else 0.0
        dt_c = frac * detune_cents + rng.uniform(-1.5, 1.5)
        f0 = freq * (2.0 ** (dt_c / 1200.0))
        vib = _vibrato(n, rng, rate_hz=rng.uniform(4.7, 5.4), depth_cents=4.0, delay_s=0.35)
        f_arr = f0 * pitch_scoop * vib
        saw = fast_polyblep_saw(f_arr, rng.uniform(0.0, 1.0))
        # Add breathy lip chiff transient
        chiff_env = np.exp(-t / 0.045) * (1.0 - np.exp(-t / 0.004))
        chiff = bp(rng.standard_normal(n), max(250.0, freq * 1.4), min(SR * 0.42, freq * 6.0), order=1) * chiff_env * 0.35
        pan = float(np.clip(pan_center + frac * pan_width, -0.98, 0.98))
        out += equal_power_pan(saw + chiff, pan)
    out /= math.sqrt(voices)

    # Dynamic brass lip-flare filter: starts warm/round, blooms bright & golden!
    env_amp = env_smooth(n, attack_s, release_s)
    # Blend dark & bright filtered copies using smooth velocity envelope for zero-artifact lip flare
    warm_lp = lp(out, max(240.0, min(flare_hz * 0.32, freq * 3.0)), order=2)
    bright_lp = lp(out, min(SR * 0.44, flare_hz), order=2)
    flare = np.clip((t / max(0.04, attack_s * 1.15)), 0.0, 1.0) ** 0.7
    flare *= 0.45 + 0.55 * env_amp
    sig = warm_lp * (1.0 - flare[:, None]) + bright_lp * flare[:, None]

    # Subtle bell harmonic warmth & tube saturation
    sig = tube_warm(sig, drive=drive, bias=0.06)
    sig = hp(sig, max(26.0, freq * 0.55), order=2)
    return sig * (env_amp[:, None] * amp)


def synth_choir_chord(
    rng: np.random.Generator,
    notes: list[str],
    dur_s: float,
    amp: float = 0.24,
    attack_s: float = 0.85,
    release_s: float = 1.4,
    vowel: str = "aah",
) -> np.ndarray:
    """Airy Hollywood vowel-formant choir chord ('ooh' or 'aah' or 'ooh_to_aah')."""
    n = int(round(dur_s * SR))
    raw = np.zeros((n, 2), dtype=np.float64)
    scale = 1.0 / math.sqrt(max(1, len(notes)))
    for nm in notes:
        f0 = note_hz(nm)
        for i in range(4):
            frac = (i / 3.0) * 2.0 - 1.0
            dt = frac * 10.0 + rng.uniform(-2.0, 2.0)
            f = f0 * (2.0 ** (dt / 1200.0)) * _vibrato(n, rng, rate_hz=rng.uniform(4.8, 5.7), depth_cents=8.0, delay_s=0.15)
            w = fast_polyblep_saw(f, rng.uniform(0.0, 1.0)) * 0.75
            breath = bp(rng.standard_normal(n), 900.0, 4200.0, order=1) * 0.08
            raw += equal_power_pan((w + breath) * scale, frac * 0.82)
    raw *= 0.5

    def _vowel_filter(sig: np.ndarray, formants: list[tuple[float, float, float]]) -> np.ndarray:
        res = np.zeros_like(sig)
        for fc, q, g in formants:
            res += sos_filter(sig, biquad_bp_q(fc, q)) * g
        return res

    ooh = [(320.0, 5.0, 1.0), (740.0, 6.0, 0.52), (2400.0, 8.0, 0.20)]
    aah = [(700.0, 4.5, 1.0), (1180.0, 5.5, 0.65), (2650.0, 7.5, 0.30)]

    if vowel == "ooh":
        sig = _vowel_filter(raw, ooh)
    elif vowel == "aah":
        sig = _vowel_filter(raw, aah)
    else:
        y0 = _vowel_filter(raw, ooh)
        y1 = _vowel_filter(raw, aah)
        m = np.linspace(0.0, 1.0, n)
        m = m * m * (3.0 - 2.0 * m)
        sig = y0 * (1.0 - m[:, None]) + y1 * m[:, None]

    sig = hp(sig, 110.0, order=2)
    env = env_smooth(n, attack_s, release_s)
    return sig * (env[:, None] * amp)


def synth_glass_harp(
    rng: np.random.Generator,
    freq: float,
    dur_s: float = 2.6,
    amp: float = 0.16,
    pan: float = 0.0,
) -> np.ndarray:
    """Eerie crystalline bioluminescent glass-harp / bowed-crystal ping."""
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    vib = 1.0 + 0.0022 * np.sin(2.0 * math.pi * rng.uniform(3.8, 5.1) * t + rng.uniform(0, 6.28))
    ph = np.cumsum(freq * vib / SR) * 2.0 * math.pi
    att = 1.0 - np.exp(-t / rng.uniform(0.014, 0.032))
    # Authentic glass harmonic overtones (1.0, ~2.756, ~5.404 slight beat pair)
    y = (
        np.sin(ph) * np.exp(-t / (dur_s * 0.42))
        + 0.24 * np.sin(ph * 1.0021) * np.exp(-t / (dur_s * 0.36))
        + 0.18 * np.sin(ph * 2.756) * np.exp(-t / (dur_s * 0.16))
        + 0.07 * np.sin(ph * 5.404) * np.exp(-t / (dur_s * 0.08))
    )
    # Soft bowed shimmer breath
    shimmer = bp(rng.standard_normal(n), max(800.0, freq * 0.9), min(SR * 0.42, freq * 1.25), order=2) * np.exp(-t / 0.25) * 0.08
    sig = (y + shimmer) * att * amp
    return equal_power_pan(sig, pan)


def synth_spiccato_hit(
    rng: np.random.Generator,
    freq: float,
    dur_s: float = 0.22,
    amp: float = 0.30,
    brightness: float = 1.0,
    pan: float = 0.0,
) -> np.ndarray:
    """Crisp driving Zimmer-style spiccato string + low synth pulse note."""
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    out = np.zeros(n, dtype=np.float64)
    for det in (-7.0, 0.0, 7.0):
        f = freq * (2.0 ** (det / 1200.0))
        out += fast_polyblep_saw(np.full(n, f), rng.uniform(0.0, 1.0))
    out /= 3.0
    # Add woody pluck transient
    pluck = bp(rng.standard_normal(n), max(280.0, freq * 2.0), min(SR * 0.40, 4800.0), order=1) * np.exp(-t / 0.018) * 0.32
    env = (1.0 - np.exp(-t / 0.008)) * np.exp(-t / max(0.05, dur_s * 0.38))
    # Bright bite decaying rapidly
    lo = lp(out + pluck, max(250.0, freq * 2.4), order=2)
    hi = lp(out + pluck, min(SR * 0.44, max(1200.0, freq * 8.0 * brightness)), order=2)
    mix_hi = np.exp(-t / 0.055)
    sig = (lo * (1.0 - mix_hi) + hi * mix_hi) * env * amp
    return equal_power_pan(sig, pan)


def synth_sub_drop(
    rng: np.random.Generator,
    f_start: float = 128.0,
    f_end: float = 32.0,
    dur_s: float = 2.2,
    amp: float = 0.65,
    punch: float = 0.28,
) -> np.ndarray:
    """Massive theatrical sub-bass boom / impact drop."""
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    f = f_end + (f_start - f_end) * np.exp(-t / 0.085)
    ph = 2.0 * math.pi * np.cumsum(f / SR)
    sub = np.sin(ph) * (1.0 - np.exp(-t / 0.004)) * np.exp(-t / (dur_s * 0.44))
    sub = tube_warm(sub, drive=1.45, bias=0.03)
    # Initial membrane thump
    click = lp(rng.standard_normal(n), 320.0, order=2) * np.exp(-t / 0.032) * punch
    sig = (sub + click) * amp
    return equal_power_pan(sig, 0.0)


def synth_timpani_hit(
    rng: np.random.Generator,
    freq: float,
    dur_s: float = 1.9,
    amp: float = 0.48,
    pan: float = -0.15,
) -> np.ndarray:
    """Orchestral timpani / taiko drum hit with kettle pitch-bend."""
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    f = freq * (1.0 + 0.34 * np.exp(-t / 0.05))
    ph = 2.0 * math.pi * np.cumsum(f / SR)
    modes = (
        np.sin(ph) * np.exp(-t / (dur_s * 0.46))
        + 0.42 * np.sin(ph * 1.503) * np.exp(-t / (dur_s * 0.30))
        + 0.20 * np.sin(ph * 1.995) * np.exp(-t / (dur_s * 0.18))
        + 0.10 * np.sin(ph * 2.45) * np.exp(-t / (dur_s * 0.11))
    )
    mallet = lp(rng.standard_normal(n), 550.0, order=2) * np.exp(-t / 0.022) * 0.45
    att = 1.0 - np.exp(-t / 0.003)
    return equal_power_pan((modes + mallet) * att * amp, pan)


def synth_cymbal_swell(
    rng: np.random.Generator,
    dur_s: float = 2.4,
    amp: float = 0.22,
    reverse: bool = True,
    band_lo: float = 1800.0,
    band_hi: float = 12000.0,
) -> np.ndarray:
    """Shimmering suspended cymbal swell (or open crash when reverse=False)."""
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    st = np.zeros((n, 2), dtype=np.float64)
    for ch in range(2):
        w = bp(rng.standard_normal(n), band_lo, band_hi, order=2)
        # Subtle metallic shimmer resonances
        for fm in (2630.0, 3910.0, 5240.0, 7180.0):
            w += sos_filter(rng.standard_normal(n), biquad_bp_q(fm + rng.uniform(-120, 120), 14.0)) * 0.09
        st[:, ch] = w
    if reverse:
        env = (t / dur_s) ** 2.6
        # Crisp micro-tail off peak
        cut = max(1, int(0.015 * SR))
        env[-cut:] *= np.linspace(1.0, 0.0, cut)
    else:
        env = (1.0 - np.exp(-t / 0.010)) * np.exp(-t / (dur_s * 0.42))
    return st * (env[:, None] * amp)


def synth_sonar_chime(
    rng: np.random.Generator,
    freq: float,
    dur_s: float = 1.8,
    amp: float = 0.14,
    pan: float = 0.0,
) -> np.ndarray:
    """Sunlit harmonic sonar bell chime for coral reef & sunken hulls."""
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    att = 1.0 - np.exp(-t / 0.004)
    y = (
        np.sin(2.0 * math.pi * freq * t) * np.exp(-t / (dur_s * 0.48))
        + 0.30 * np.sin(2.0 * math.pi * freq * 2.002 * t) * np.exp(-t / (dur_s * 0.25))
        + 0.12 * np.sin(2.0 * math.pi * freq * 3.005 * t) * np.exp(-t / (dur_s * 0.14))
    )
    ping = bp(rng.standard_normal(n), freq * 1.4, min(SR * 0.42, freq * 2.5), order=1) * np.exp(-t / 0.008) * 0.15
    return equal_power_pan((y + ping) * att * amp, pan)


def synth_brass_braam(
    rng: np.random.Generator,
    root_hz: float,
    dur_s: float = 3.2,
    amp: float = 0.46,
    detune_scale: float = 1.0,
) -> np.ndarray:
    """Colossal Inception/Zimmer deep brass+sub horn hit."""
    n = int(round(dur_s * SR))
    buf = np.zeros((n, 2), dtype=np.float64)
    # Root + fifth + octave low brass cluster
    partials = [(root_hz, 1.0, 0.0), (root_hz * 1.498, 0.42, -0.45), (root_hz * 2.0, 0.65, 0.45), (root_hz * 0.5, 0.52, 0.0)]
    for f, g, p in partials:
        if f < 22.0:
            continue
        buf += synth_brass_note(
            rng, f, dur_s, amp=amp * g * 0.55,
            attack_s=0.12, release_s=max(0.8, dur_s * 0.42),
            voices=4, detune_cents=12.0 * detune_scale,
            flare_hz=1950.0, pan_center=p, pan_width=0.35, scoop_cents=-24.0, drive=1.9
        )
    return buf
