"""Original theatrical sci-fi synthesized score for FIRST LIGHT.

Harmonic arc (D minor -> Bb Lydian sunrise -> kinetic assembly -> rising
power-up tension -> monumental launch -> radiant D major add9 Picardy lift).
All voices are procedurally synthesized in 48 kHz stereo float64.
"""
from __future__ import annotations

import numpy as np

from dsp import (
    N_SAMPLES,
    SR,
    add_stereo,
    apply_eq,
    clamp01,
    env_adsr,
    env_window,
    fdn_reverb,
    make_time,
    midi_to_hz,
    mono_sub_crossover,
    morph_filter,
    osc_pulse,
    osc_saw,
    osc_sine,
    osc_tri,
    piecewise_curve,
    pink_noise,
    smoothstep,
    soft_clip,
    sos_bandpass,
    sos_highpass,
    sos_lowpass,
    stereo_width_ms,
    supersaw_stereo,
    to_stereo_pan,
)


def _synth_choir_formant(
    sig: np.ndarray,
    t_local: np.ndarray,
    vowel_open: np.ndarray,
    sr: int = SR,
) -> np.ndarray:
    """Morph stereo pad between dark 'ooh' and luminous 'aah' vocal formants."""
    # 'ooh' formants (Hz) vs 'aah' formants (Hz)
    f1 = 340.0 + (730.0 - 340.0) * vowel_open
    f2 = 720.0 + (1220.0 - 720.0) * vowel_open
    f3 = 2320.0 + (2680.0 - 2320.0) * vowel_open

    b1 = morph_filter(sig, f1, ftype="bp", q=4.0, n_bands=16, sr=sr) * 1.25
    b2 = morph_filter(sig, f2, ftype="bp", q=4.5, n_bands=16, sr=sr) * 1.15
    b3 = morph_filter(sig, f3, ftype="bp", q=4.8, n_bands=14, sr=sr) * 0.72
    # Add gentle airy breath shimmer layer
    air = sos_bandpass(sig, 1800.0, 6800.0, order=2, sr=sr) * 0.24
    return b1 + b2 + b3 + air


def _synth_brass_chord(
    midis: list[int],
    dur: float,
    rng: np.random.Generator,
    cutoff_pts: list[tuple[float, float]],
    amp: float = 0.25,
    attack: float = 0.6,
    release: float = 1.4,
    detune_cents: float = 14.0,
    q: float = 1.15,
    scoop_cents: float = 0.0,
    sub_bass_mix: float = 0.28,
    sr: int = SR,
) -> np.ndarray:
    """Rich CS-80 / Hans Zimmer style stereo brass/synth chord with sweeping filter."""
    n = max(16, int(round(dur * sr)))
    tl = np.arange(n, dtype=np.float64) / sr
    mix = np.zeros((n, 2), dtype=np.float64)
    norm = np.sqrt(max(len(midis), 1))

    # Voice lower notes slightly narrower and tighter for cinematic clarity
    for i, m in enumerate(midis):
        hz = float(midi_to_hz(m))
        if scoop_cents != 0.0:
            scoop = scoop_cents * np.exp(-tl / 0.18)
            f_arr = hz * np.power(2.0, scoop / 1200.0)
        else:
            f_arr = hz
        spread = 0.50 if m < 45 else (0.76 if m < 60 else 0.92)
        voices = 5 if m < 45 else 7
        sub_m = (sub_bass_mix * 0.35) if i == 0 else 0.0
        v = supersaw_stereo(
            f_arr,
            n,
            rng,
            voices=voices,
            detune_cents=detune_cents * (0.75 if m < 45 else 1.0),
            spread=spread,
            drift_hz=0.21 + 0.03 * i,
            drift_cents=2.8,
            sub_mix=sub_m,
            sr=sr,
        )
        # Sculpt upward toward mid/high brass sheen so chords cut through on phone & studio speakers!
        weight = 0.72 if i == 0 else (0.85 if m < 52 else (1.12 if m < 67 else 0.96))
        mix += v * (weight / norm)

    fc = piecewise_curve(tl, cutoff_pts, log_space=True)
    filtered = morph_filter(mix, fc, ftype="lp", q=q, stages=2, n_bands=20, sr=sr)
    # Gentle harmonic warmth + presence shelf so brass gleams with upper harmonics
    filtered = sos_highpass(filtered, 65.0, order=2, sr=sr)
    filtered = soft_clip(filtered * 1.18, drive=1.18)
    env = env_window(tl, 0.0, dur, fade_in=attack, fade_out=release, curve=1.08)
    return filtered * (env[:, None] * amp)


def _synth_choir_chord(
    midis: list[int],
    dur: float,
    rng: np.random.Generator,
    vowel_pts: list[tuple[float, float]],
    amp: float = 0.20,
    attack: float = 0.9,
    release: float = 1.6,
    sr: int = SR,
) -> np.ndarray:
    """Luminous orchestral choir-formant pad."""
    n = max(16, int(round(dur * sr)))
    tl = np.arange(n, dtype=np.float64) / sr
    mix = np.zeros((n, 2), dtype=np.float64)
    norm = np.sqrt(max(len(midis), 1))
    for i, m in enumerate(midis):
        hz = float(midi_to_hz(m))
        v = supersaw_stereo(
            hz,
            n,
            rng,
            voices=5,
            detune_cents=16.5,
            spread=0.92,
            drift_hz=0.31 + 0.04 * i,
            drift_cents=4.5,
            sr=sr,
        )
        # Subtle pulse blend enriches hollow vowel body
        p = osc_pulse(hz * (1.0 + 0.0018 * (i - 1)), pw=0.42 + 0.06 * np.sin(2.0 * np.pi * 0.24 * tl), n=n, sr=sr)
        v += to_stereo_pan(p * 0.22, -0.35 if i % 2 == 0 else 0.35)
        mix += v / norm

    vowel = np.clip(piecewise_curve(tl, vowel_pts, log_space=False), 0.0, 1.0)
    voiced = _synth_choir_formant(mix, tl, vowel, sr=sr)
    voiced = sos_highpass(voiced, 155.0, order=2, sr=sr)
    voiced = sos_lowpass(voiced, 5400.0, order=2, sr=sr)
    env = env_window(tl, 0.0, dur, fade_in=attack, fade_out=release)
    return voiced * (env[:, None] * amp)


def _synth_sub_note(
    midi: float,
    dur: float,
    amp: float = 0.28,
    attack: float = 0.35,
    release: float = 0.9,
    harmonic_mix: float = 0.22,
    glide_to_midi: float | None = None,
    sr: int = SR,
) -> np.ndarray:
    """Deep chest-weight mono sub bass with subtle 2nd harmonic phone-speaker translation."""
    n = max(16, int(round(dur * sr)))
    tl = np.arange(n, dtype=np.float64) / sr
    if glide_to_midi is not None:
        m_arr = midi + (glide_to_midi - midi) * smoothstep(0.0, dur, tl)
        hz = midi_to_hz(m_arr)
    else:
        hz = float(midi_to_hz(midi))
    s1 = osc_sine(hz, n=n, sr=sr) * 0.78
    s2 = osc_sine(hz * 2.0, n=n, sr=sr) * max(harmonic_mix, 0.36)
    s3 = osc_tri(hz * 2.0, n=n, sr=sr) * (max(harmonic_mix, 0.32) * 0.42)
    y = soft_clip((s1 + s2 + s3) * 1.12, drive=1.12)
    y = sos_lowpass(y, 260.0, order=3, sr=sr)
    env = env_window(tl, 0.0, dur, fade_in=attack, fade_out=release)
    return to_stereo_pan(y * env * (amp * 0.56), 0.0)


def _synth_celesta_ping(
    midi: float,
    dur: float,
    amp: float,
    pan: float,
    rng: np.random.Generator,
    brightness: float = 1.0,
    sr: int = SR,
) -> np.ndarray:
    """Crystalline glass/celesta bell ping using harmonic additive synthesis."""
    n = max(16, int(round(dur * sr)))
    tl = np.arange(n, dtype=np.float64) / sr
    f = float(midi_to_hz(midi))
    partials = [
        (1.0, 1.0, 1.45),
        (2.0, 0.42 * brightness, 0.92),
        (3.004, 0.22 * brightness, 0.55),
        (4.009, 0.11 * brightness, 0.34),
        (5.42, 0.055 * brightness, 0.16),
    ]
    y = np.zeros(n, dtype=np.float64)
    for ratio, pamp, dec in partials:
        if f * ratio >= sr * 0.44:
            continue
        ph = float(rng.uniform(0.0, 2.0 * np.pi))
        y += pamp * np.sin(2.0 * np.pi * f * ratio * tl + ph) * np.exp(-tl / dec)
    # Soft mallet attack transient
    att = np.minimum(1.0, tl / 0.0045)
    y *= att * (amp * 1.65)
    return to_stereo_pan(y, pan)


def _synth_horn_note(
    midi: float,
    dur: float,
    amp: float,
    rng: np.random.Generator,
    pan: float = 0.0,
    brightness: float = 1.0,
    vibrato_depth_cents: float = 7.0,
    attack: float = 0.18,
    release: float = 0.55,
    sr: int = SR,
) -> np.ndarray:
    """Warm lyrical French-horn-like solo synth voice."""
    n = max(16, int(round(dur * sr)))
    tl = np.arange(n, dtype=np.float64) / sr
    hz = float(midi_to_hz(midi))
    vib_env = smoothstep(0.18, 0.65, tl)
    scoop = -14.0 * np.exp(-tl / 0.085)
    vib = vibrato_depth_cents * vib_env * np.sin(2.0 * np.pi * 4.85 * tl + float(rng.uniform(0.0, 6.28)))
    f_arr = hz * np.power(2.0, (scoop + vib) / 1200.0)

    saw1 = osc_saw(f_arr, phase0=float(rng.uniform(0, 1)), sr=sr)
    saw2 = osc_saw(f_arr * np.power(2.0, 5.5 / 1200.0), phase0=float(rng.uniform(0, 1)), sr=sr)
    tri1 = osc_tri(f_arr * 0.5, phase0=float(rng.uniform(0, 1)), sr=sr) * 0.36
    mono = (saw1 * 0.52 + saw2 * 0.38 + tri1)
    # Dynamic horn bell opening
    fc = (560.0 + 3400.0 * brightness * smoothstep(0.0, min(0.42, dur * 0.42), tl)) * (
        0.78 + 0.22 * np.exp(-np.maximum(0.0, tl - dur * 0.55) / 0.9)
    )
    filtered = morph_filter(mono, fc, ftype="lp", q=1.08, stages=2, n_bands=16, sr=sr)
    filtered = soft_clip(filtered * 1.18, drive=1.12)
    env = env_adsr(n, attack=attack, decay=0.22, sustain=0.80, release=release, sr=sr)
    return to_stereo_pan(filtered * env * (amp * 1.48), pan)


def _synth_ostinato_pulse(
    midi: float,
    dur: float,
    amp: float,
    cutoff_hz: float,
    pan: float,
    rng: np.random.Generator,
    sr: int = SR,
) -> np.ndarray:
    """Tight pulsing cinematic analog bass/synth ostinato note."""
    n = max(16, int(round(dur * sr)))
    tl = np.arange(n, dtype=np.float64) / sr
    hz = float(midi_to_hz(midi))
    s1 = osc_saw(hz, n=n, phase0=float(rng.uniform(0, 1)), sr=sr)
    s2 = osc_saw(hz * np.power(2.0, 6.0 / 1200.0), n=n, phase0=float(rng.uniform(0, 1)), sr=sr)
    sub = osc_sine(hz * 0.5, n=n, phase0=0.0, sr=sr) * 0.35
    sig = 0.55 * s1 + 0.45 * s2 + sub
    fc = cutoff_hz * (0.28 + 1.15 * np.exp(-tl / 0.085))
    filt = morph_filter(sig, fc, ftype="lp", q=1.3, stages=2, n_bands=12, sr=sr)
    env = env_adsr(n, attack=0.008, decay=0.11, sustain=0.18, release=max(0.05, dur * 0.35), sr=sr)
    y = soft_clip(filt * 1.1, drive=1.1) * env * amp
    return to_stereo_pan(y, pan)


def _synth_taiko_boom(
    dur: float,
    amp: float,
    rng: np.random.Generator,
    f_hi: float = 112.0,
    f_lo: float = 38.0,
    tightness: float = 1.0,
    sr: int = SR,
) -> np.ndarray:
    """Massive orchestral timpani / cinematic taiko boom."""
    n = max(16, int(round(dur * sr)))
    tl = np.arange(n, dtype=np.float64) / sr
    freq = f_lo + (f_hi - f_lo) * np.exp(-tl / (0.068 / tightness))
    body = osc_sine(freq, sr=sr) * np.exp(-tl / (0.68 / tightness))
    # Secondary woody skin tone
    skin = osc_tri(freq * 1.52, sr=sr) * 0.28 * np.exp(-tl / (0.22 / tightness))
    # Crisp transient beater crack
    crack = sos_bandpass(rng.standard_normal(n), 180.0, 2200.0, order=2, sr=sr) * 0.55 * np.exp(-tl / 0.032)
    low_rumble = sos_lowpass(rng.standard_normal(n), 130.0, order=2, sr=sr) * 0.32 * np.exp(-tl / 0.42)
    mono = soft_clip((body + skin + crack + low_rumble) * 1.3, drive=1.35)
    mono *= np.minimum(1.0, tl / 0.0035)
    # Slight stereo ambient spread on crack/rumble while keeping punch centered
    wide = to_stereo_pan(mono, 0.0)
    tail_s = sos_bandpass(np.column_stack((rng.standard_normal(n), rng.standard_normal(n))), 120.0, 850.0, order=2, sr=sr)
    wide += tail_s * (0.065 * np.exp(-tl / 0.38))[:, None]
    return wide * amp


def _synth_clock_tick(
    amp: float,
    pan: float,
    rng: np.random.Generator,
    pitch_hz: float = 2800.0,
    sr: int = SR,
) -> np.ndarray:
    """Delicate high-tech metallic tick percussion."""
    n = int(round(0.065 * sr))
    tl = np.arange(n, dtype=np.float64) / sr
    tone = (
        np.sin(2.0 * np.pi * pitch_hz * tl) * 0.6
        + np.sin(2.0 * np.pi * pitch_hz * 1.63 * tl) * 0.32
    ) * np.exp(-tl / 0.011)
    nz = sos_bandpass(rng.standard_normal(n), 2200.0, 9500.0, order=2, sr=sr) * 0.38 * np.exp(-tl / 0.006)
    mono = (tone + nz) * np.minimum(1.0, tl / 0.0008) * amp
    return to_stereo_pan(mono, pan)


def _synth_string_drone(
    midis: list[int],
    dur: float,
    amp: float,
    rng: np.random.Generator,
    attack: float = 1.0,
    release: float = 1.5,
    brightness: float = 0.7,
    sr: int = SR,
) -> np.ndarray:
    """Silky bowed-string / glassy harmonic shimmer layer."""
    n = max(16, int(round(dur * sr)))
    tl = np.arange(n, dtype=np.float64) / sr
    mix = np.zeros((n, 2), dtype=np.float64)
    norm = np.sqrt(max(len(midis), 1))
    for i, m in enumerate(midis):
        hz = float(midi_to_hz(m))
        vib = 4.5 * np.sin(2.0 * np.pi * (4.4 + 0.35 * i) * tl + float(rng.uniform(0, 6.28)))
        f_arr = hz * np.power(2.0, vib / 1200.0)
        v = supersaw_stereo(
            f_arr,
            n,
            rng,
            voices=4,
            detune_cents=9.0,
            spread=0.95,
            drift_hz=0.18 + 0.05 * i,
            drift_cents=2.0,
            sr=sr,
        )
        # Soft triangle core adds velvety string bow
        bow = osc_tri(f_arr, phase0=float(rng.uniform(0, 1)), sr=sr) * 0.25
        v += to_stereo_pan(bow, -0.45 if i % 2 == 0 else 0.45)
        mix += v / norm
    lp = 2200.0 + 6200.0 * brightness
    mix = sos_highpass(mix, 320.0, order=2, sr=sr)
    mix = sos_lowpass(mix, lp, order=3, sr=sr)
    env = env_window(tl, 0.0, dur, fade_in=attack, fade_out=release)
    return mix * (env[:, None] * amp * 1.35)


def render_score(anchors: dict[str, float], seed: int = 2026) -> tuple[np.ndarray, np.ndarray]:
    """Render full 40.0 s original score into (dry_bus, reverb_send_bus) stereo float64."""
    rng = np.random.default_rng(seed)
    t = make_time(N_SAMPLES, SR)
    dry = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    send = np.zeros((N_SAMPLES, 2), dtype=np.float64)

    # Extract adaptive timing anchors from Film's cues (with beat-sheet defaults)
    t_rev = float(anchors.get("reveal", 5.0))
    t_asm = float(anchors.get("assembly", 13.0))
    t_pow = float(anchors.get("power", 23.0))
    t_ign = float(anchors.get("ignition", 30.0))
    t_breath = float(anchors.get("breath", t_ign - 0.28))
    t_wide = float(anchors.get("wide", 35.0))
    t_title = float(anchors.get("title", max(t_wide + 0.55, 35.5)))
    t_tail = float(anchors.get("tail", 39.05))

    # =========================================================================
    # ACT I (0 .. ~5 s): INTIMATE ORBITAL DRONE & ANTICIPATION
    # =========================================================================
    # Deep D1/A1 breathing orbital keel pad (pure warm mystery under welding arc)
    dur1 = max(1.5, t_rev + 1.4)
    sub1 = _synth_sub_note(26, dur1, amp=0.19, attack=0.9, release=1.4, harmonic_mix=0.18)
    add_stereo(dry, sub1, 0.0)

    # Bowed glass fifth shimmer (D4, A4, E5) — barely audible, luminous anticipation
    glass1 = _synth_string_drone([62, 69, 76], dur1, amp=0.075, rng=rng, attack=1.6, release=1.8, brightness=0.45)
    add_stereo(dry, glass1, 0.25, gain=0.65)
    add_stereo(send, glass1, 0.25, gain=0.95)

    # Subtle suspended rising brass breath leading right into the sunrise reveal
    swell_dur = 2.6
    swell_t0 = max(1.5, t_rev - 1.35)
    b_intro = _synth_brass_chord(
        [38, 45, 50, 57],  # D2 A2 D3 A3
        dur=swell_dur,
        rng=rng,
        cutoff_pts=[(0.0, 110.0), (1.35, 360.0), (2.6, 160.0)],
        amp=0.15,
        attack=1.25,
        release=1.1,
        q=1.1,
        detune_cents=12.0,
    )
    add_stereo(dry, b_intro, swell_t0, gain=0.72)
    add_stereo(send, b_intro, swell_t0, gain=0.80)

    # =========================================================================
    # ACT II (~5 .. ~13 s): SUNRISE REVEAL (Dmin9 -> Bbmaj7#11 -> Csus2)
    # =========================================================================
    rev_len = max(4.0, t_asm - t_rev)
    c1_dur = rev_len * 0.46 + 1.1
    c2_t0 = t_rev + rev_len * 0.42
    c2_dur = rev_len * 0.42 + 1.1
    c3_t0 = t_rev + rev_len * 0.80
    c3_dur = max(2.2, t_asm - c3_t0 + 0.9)

    # Chord 1: Luminous Dm9 (D2 A2 F3 C4 E4)
    br_r1 = _synth_brass_chord(
        [38, 45, 53, 60, 64],
        dur=c1_dur,
        rng=rng,
        cutoff_pts=[(0.0, 260.0), (c1_dur * 0.58, 3600.0), (c1_dur, 1050.0)],
        amp=0.25,
        attack=1.05,
        release=1.35,
        q=1.22,
        scoop_cents=-6.0,
    )
    ch_r1 = _synth_choir_chord(
        [50, 57, 60, 64, 65],
        dur=c1_dur,
        rng=rng,
        vowel_pts=[(0.0, 0.05), (c1_dur * 0.6, 0.72), (c1_dur, 0.35)],
        amp=0.17,
        attack=1.2,
        release=1.4,
    )
    add_stereo(dry, br_r1, t_rev - 0.15, gain=0.85)
    add_stereo(send, br_r1, t_rev - 0.15, gain=0.68)
    add_stereo(dry, ch_r1, t_rev + 0.05, gain=0.68)
    add_stereo(send, ch_r1, t_rev + 0.05, gain=0.95)
    add_stereo(dry, _synth_sub_note(26, c1_dur, amp=0.24, attack=0.65, release=1.1), t_rev - 0.15)
    add_stereo(dry, _synth_taiko_boom(2.4, amp=0.26, rng=rng, f_hi=96.0, f_lo=36.0), t_rev - 0.04)
    add_stereo(send, _synth_taiko_boom(2.4, amp=0.14, rng=rng, f_hi=96.0, f_lo=36.0), t_rev - 0.04)

    # Chord 2: Wonderous Lydian Sunrise Bbmaj7(#11) (Bb1 F2 D3 A3 C4 E4)
    br_r2 = _synth_brass_chord(
        [34, 41, 50, 57, 60, 64],
        dur=c2_dur,
        rng=rng,
        cutoff_pts=[(0.0, 480.0), (c2_dur * 0.55, 5800.0), (c2_dur, 1800.0)],
        amp=0.28,
        attack=0.9,
        release=1.25,
        q=1.25,
        detune_cents=15.0,
    )
    ch_r2 = _synth_choir_chord(
        [46, 53, 62, 64, 69],
        dur=c2_dur,
        rng=rng,
        vowel_pts=[(0.0, 0.28), (c2_dur * 0.52, 0.95), (c2_dur, 0.55)],
        amp=0.20,
        attack=0.95,
        release=1.35,
    )
    st_r2 = _synth_string_drone([62, 69, 76, 81], c2_dur + 0.6, amp=0.11, rng=rng, attack=0.9, release=1.5, brightness=0.82)
    add_stereo(dry, br_r2, c2_t0, gain=0.86)
    add_stereo(send, br_r2, c2_t0, gain=0.72)
    add_stereo(dry, ch_r2, c2_t0, gain=0.74)
    add_stereo(send, ch_r2, c2_t0, gain=0.95)
    add_stereo(dry, st_r2, c2_t0 + 0.1, gain=0.65)
    add_stereo(send, st_r2, c2_t0 + 0.1, gain=0.95)
    add_stereo(dry, _synth_sub_note(34, c2_dur, amp=0.26, attack=0.55, release=1.0), c2_t0)

    # Chord 3: Bridging lift C(add9) -> into assembly momentum
    br_r3 = _synth_brass_chord(
        [36, 43, 50, 55, 62],
        dur=c3_dur,
        rng=rng,
        cutoff_pts=[(0.0, 420.0), (c3_dur * 0.72, 2200.0), (c3_dur, 720.0)],
        amp=0.22,
        attack=0.55,
        release=1.1,
        q=1.12,
    )
    add_stereo(dry, br_r3, c3_t0, gain=0.76)
    add_stereo(send, br_r3, c3_t0, gain=0.62)
    add_stereo(dry, _synth_sub_note(36, c3_dur, amp=0.22, attack=0.35, release=0.85), c3_t0)

    # Solar glint crystalline celesta echoes across the lit planet limb
    glint_notes = [74, 81, 84, 88, 79, 86, 81]  # D5 A5 C6 E6 G5 D6 A5
    for idx, gm in enumerate(glint_notes):
        gt = t_rev + 1.0 + idx * (rev_len * 0.105)
        if gt < t_asm - 0.35:
            pan = -0.68 + 1.36 * ((idx % 4) / 3.0)
            p = _synth_celesta_ping(gm, 2.2, amp=0.068, pan=pan, rng=rng, brightness=0.9)
            add_stereo(dry, p, gt, gain=0.55)
            add_stereo(send, p, gt, gain=1.05)

    # Awestruck solo horn echo on the reveal crest
    reveal_melody = [
        (c2_t0 + 0.15, 69, 1.15, 0.12, 0.78),  # A4
        (c2_t0 + 1.25, 67, 0.90, 0.11, 0.72),  # G4
        (c2_t0 + 2.10, 65, 1.25, 0.10, 0.65),  # F4
        (c3_t0 + 0.15, 64, 1.10, 0.10, 0.68),  # E4
        (c3_t0 + 1.05, 62, 0.95, 0.09, 0.60),  # D4
    ]
    for mt, mm, md, ma, mb in reveal_melody:
        if mt < t_asm:
            hn = _synth_horn_note(mm, md, amp=ma, rng=rng, pan=-0.12, brightness=mb)
            add_stereo(dry, hn, mt, gain=0.72)
            add_stereo(send, hn, mt, gain=0.92)

    # =========================================================================
    # ACT III (~13 .. ~23 s): ASSEMBLY — KINETIC INDUSTRIAL NOBILITY
    # =========================================================================
    asm_len = max(5.0, t_pow - t_asm)
    asm_chords = [
        (0.00, 0.27, [31, 43, 50, 58, 62], 31),       # Gm9
        (0.25, 0.27, [38, 45, 50, 53, 64], 38),       # Dm(add9)
        (0.50, 0.27, [34, 41, 46, 53, 62], 34),       # Bbmaj7
        (0.75, 0.28, [33, 40, 45, 52, 59], 33),       # Asus2 -> tension
    ]
    for f0, fdur, midis, sub_m in asm_chords:
        ct0 = t_asm + asm_len * f0
        cd = asm_len * fdur + 0.55
        br = _synth_brass_chord(
            midis,
            dur=cd,
            rng=rng,
            cutoff_pts=[(0.0, 720.0), (cd * 0.45, 3200.0 + f0 * 1400.0), (cd, 1150.0)],
            amp=0.19,
            attack=0.35,
            release=0.85,
            q=1.18,
            detune_cents=13.0,
        )
        add_stereo(dry, br, ct0, gain=0.72)
        add_stereo(send, br, ct0, gain=0.58)
        st = _synth_string_drone([m + 12 for m in midis[2:]], cd, amp=0.09, rng=rng, attack=0.45, release=0.95, brightness=0.68)
        add_stereo(dry, st, ct0, gain=0.62)
        add_stereo(send, st, ct0, gain=0.78)
        add_stereo(dry, _synth_sub_note(sub_m, cd, amp=0.22, attack=0.18, release=0.55), ct0)

    # Opening impact hit into assembly
    add_stereo(dry, _synth_taiko_boom(1.8, amp=0.24, rng=rng, f_hi=108.0, f_lo=40.0, tightness=1.25), t_asm)

    # Driving 8th-note analog bass ostinato (72 BPM -> 0.4167 s 8th note? Actually ~0.357 s ~ 84 BPM 8ths feels crisp!)
    step_asm = 0.3125  # 96 BPM 8th-notes — crisp kinetic momentum
    ost_roots = [43, 43, 50, 43, 43, 46, 43, 50]  # Gm riff
    n_steps = int(asm_len / step_asm)
    for k in range(n_steps):
        tk = t_asm + k * step_asm
        if tk >= t_pow - 0.08:
            break
        frac = (tk - t_asm) / asm_len
        if frac < 0.25:
            root = 43  # G2
            alt = 50
        elif frac < 0.50:
            root = 38  # D2
            alt = 45
        elif frac < 0.75:
            root = 34  # Bb1
            alt = 41
        else:
            root = 33  # A1
            alt = 40
        note = alt if (k % 4 == 3) else (root + 12 if (k % 8 == 6) else root)
        accent = 1.0 if (k % 4 == 0) else (0.72 if k % 2 == 0 else 0.52)
        cutoff = 820.0 + 1350.0 * frac + (450.0 if k % 4 == 0 else 0.0)
        pan = -0.28 if (k % 2 == 0) else 0.28
        pulse = _synth_ostinato_pulse(note, step_asm * 0.92, amp=0.145 * accent, cutoff_hz=cutoff, pan=pan, rng=rng)
        add_stereo(dry, pulse, tk, gain=0.88)
        add_stereo(send, pulse, tk, gain=0.18)

    # Delicate clockwork metallic tick on offbeats + accents (gives crisp assembly sparkle!)
        if k % 2 == 1 or (frac > 0.35 and k % 1 == 0):
            tick_p = 0.40 if (k % 2 == 0) else -0.40
            tick_hz = 3800.0 if (k % 4 == 0) else 2950.0
            tick = _synth_clock_tick(amp=0.115 * (0.68 + 0.32 * frac), pan=tick_p, rng=rng, pitch_hz=tick_hz)
            add_stereo(dry, tick, tk, gain=0.92)
            add_stereo(send, tick, tk, gain=0.45)

        # Subtle taiko pulse on bar downbeats
        if k % 8 == 0 and k > 0:
            add_stereo(dry, _synth_taiko_boom(1.1, amp=0.14 + 0.05 * frac, rng=rng, f_hi=102.0, f_lo=42.0, tightness=1.45), tk)

    # Heroic rising French-horn assembly motif
    asm_melody = [
        (0.14, 62, 0.72, 0.13, 0.78),  # D4
        (0.22, 65, 0.65, 0.14, 0.85),  # F4
        (0.30, 69, 0.95, 0.15, 0.92),  # A4
        (0.41, 67, 0.80, 0.14, 0.85),  # G4
        (0.51, 65, 0.65, 0.13, 0.82),  # F4
        (0.58, 69, 0.65, 0.14, 0.90),  # A4
        (0.66, 70, 0.85, 0.15, 0.96),  # Bb4
        (0.76, 69, 0.85, 0.16, 1.00),  # A4
        (0.86, 72, 1.15, 0.16, 1.06),  # C5 leading upward!
    ]
    for mf, mm, md, ma, mb in asm_melody:
        mt = t_asm + asm_len * mf
        if mt < t_pow - 0.15:
            hn = _synth_horn_note(mm, md, amp=ma, rng=rng, pan=0.10, brightness=mb)
            add_stereo(dry, hn, mt, gain=0.72)
            add_stereo(send, hn, mt, gain=0.76)

    # =========================================================================
    # ACT IV (~23 .. ~30 s): POWER UP — ACCELERATING ASCENT & PRE-IGNITION BREATH
    # =========================================================================
    pow_len = max(4.0, t_ign - t_pow)
    breath_dur = max(0.18, min(0.45, t_ign - t_breath))
    pow_end = t_ign - breath_dur

    # Harmonic climb: Bb1 -> C2 -> Dsus4 -> intense A/D high-tension stack
    pow_chords = [
        (0.00, 0.36, [34, 41, 46, 53, 62], 34, 0.30),  # Bbmaj9
        (0.33, 0.36, [36, 43, 48, 55, 62], 36, 0.56),  # Cadd9
        (0.66, 0.34, [38, 45, 50, 55, 64], 38, 0.88),  # Dsus4/9 tension!
    ]
    for f0, fdur, midis, sub_m, bright in pow_chords:
        ct0 = t_pow + pow_len * f0
        cd = max(0.8, min(pow_end - ct0, pow_len * fdur) + 0.18)
        br = _synth_brass_chord(
            midis,
            dur=cd,
            rng=rng,
            cutoff_pts=[(0.0, 920.0 + bright * 1200.0), (cd, 3400.0 + bright * 3600.0)],
            amp=0.19 + 0.08 * bright,
            attack=0.35,
            release=0.22,
            q=1.3,
            detune_cents=15.0 + 3.0 * bright,
        )
        add_stereo(dry, br, ct0, gain=0.72)
        add_stereo(send, br, ct0, gain=0.68)
        ch = _synth_choir_chord(
            [m + 12 for m in midis[1:4]] + [midis[-1] + 12],
            dur=cd,
            rng=rng,
            vowel_pts=[(0.0, 0.35 + 0.25 * bright), (cd, 0.95)],
            amp=0.13 + 0.06 * bright,
            attack=0.45,
            release=0.22,
        )
        add_stereo(dry, ch, ct0, gain=0.58)
        add_stereo(send, ch, ct0, gain=0.88)
        add_stereo(dry, _synth_sub_note(sub_m, cd, amp=0.24 + 0.04 * bright, attack=0.22, release=0.20), ct0)

    # Accelerating 16th-note electric arpeggio ripple climbing bow -> stern
    arp_scale = [50, 53, 57, 62, 65, 69, 74, 77, 81, 86]  # Dm climbing octaves
    cur_t = t_pow
    idx_a = 0
    while cur_t < pow_end - 0.04:
        prog = clamp01((cur_t - t_pow) / max(pow_end - t_pow, 0.1))
        # Subdivision speeds up organically from 0.22 s -> 0.095 s
        dt_step = 0.22 - 0.125 * (prog**1.25)
        m_idx = min(len(arp_scale) - 1, int((idx_a % 6) + prog * 4.5))
        note = arp_scale[m_idx]
        if prog > 0.35 and prog <= 0.68:
            note += 2  # Lift through C/F tonal color
        pan = np.sin(idx_a * 0.85) * 0.78
        # Crystalline ping + tight analog ostinato bite
        p = _synth_celesta_ping(note, 0.55, amp=0.055 + 0.045 * prog, pan=pan, rng=rng, brightness=0.85 + 0.5 * prog)
        add_stereo(dry, p, cur_t, gain=0.58)
        add_stereo(send, p, cur_t, gain=0.68)

        # Accelerating driving bass/heartbeat pulse
        if idx_a % 2 == 0 or prog > 0.65:
            root = 34 if prog < 0.35 else (36 if prog < 0.68 else 38)
            ost = _synth_ostinato_pulse(root + 12, dt_step * 0.85, amp=0.11 + 0.09 * prog, cutoff_hz=1100 + 2800 * prog, pan=-0.22 * np.sign(pan), rng=rng)
            add_stereo(dry, ost, cur_t, gain=0.82)

        if idx_a % 4 == 0:
            tk_a = 0.11 + 0.12 * prog
            add_stereo(dry, _synth_taiko_boom(0.85, amp=tk_a, rng=rng, f_hi=106.0 + 24 * prog, f_lo=42.0, tightness=1.55), cur_t)
        cur_t += dt_step
        idx_a += 1

    # Orchestral pitch-glissando tension riser leading cleanly into pre-ignition breath
    riser_dur = max(1.5, pow_end - (t_pow + 0.4))
    nr = int(round(riser_dur * SR))
    tr = np.arange(nr, dtype=np.float64) / SR
    prog_r = tr / max(riser_dur, 1e-6)
    f_riser = 146.83 * np.power(2.0, 2.0 * (prog_r**1.55))  # D3 -> D5 two-octave climb
    r1 = supersaw_stereo(f_riser, nr, rng, voices=5, detune_cents=18.0, spread=0.88, drift_hz=0.45, drift_cents=6.0)
    r2 = supersaw_stereo(f_riser * 1.498, nr, rng, voices=4, detune_cents=16.0, spread=0.92, drift_hz=0.52, drift_cents=5.0)
    r_nz = np.column_stack((pink_noise(nr, rng), pink_noise(nr, rng)))
    r_nz = morph_filter(r_nz, 420.0 * np.power(18.0, prog_r**1.3), ftype="bp", q=2.2, n_bands=20)
    r_mix = morph_filter(r1 * 0.52 + r2 * 0.40, 320.0 * np.power(16.0, prog_r**1.4), ftype="lp", q=1.5, stages=2, n_bands=20)
    r_env = np.power(prog_r, 1.8) * np.minimum(1.0, (riser_dur - tr) / 0.09)
    riser_sig = (r_mix * 0.14 + r_nz * 0.12) * r_env[:, None]
    add_stereo(dry, riser_sig, t_pow + 0.4, gain=0.92)
    add_stereo(send, riser_sig, t_pow + 0.4, gain=0.65)

    # Apply graceful pre-ignition vacuum breath gate anchored to Film's breath cue
    g0 = int(round((t_breath - 0.06) * SR))
    g1 = int(round((t_ign - 0.01) * SR))
    g0 = max(0, min(g0, N_SAMPLES))
    g1 = max(g0 + 2, min(g1, N_SAMPLES))
    gate_env = np.ones(N_SAMPLES, dtype=np.float64)
    u = np.linspace(0.0, 1.0, g1 - g0)
    dip = 0.5 - 0.5 * np.cos(np.pi * np.minimum(1.0, u / 0.65))
    # Smoothly duck down to 0.03 and remain tucked cleanly right to ignition for IMAX breath contrast!
    gate_env[g0:g1] = 1.0 - 0.97 * dip
    # Smoothly restore over 24 ms on post-ignition boundary (Act IV tails fade cleanly into Act V)
    g2 = min(N_SAMPLES, g1 + int(round(0.024 * SR)))
    if g2 > g1:
        gate_env[g1:g2] = np.linspace(gate_env[g1 - 1], 0.0, g2 - g1)
    gate_env[g2:min(N_SAMPLES, g2 + int(round(0.25 * SR)))] = 0.0
    dry *= gate_env[:, None]
    send *= (0.14 + 0.86 * gate_env)[:, None]

    # =========================================================================
    # ACT V (~30 .. ~35 s): LAUNCH — MONUMENTAL FUSION CLIMAX
    # =========================================================================
    l_len = max(3.0, t_wide - t_ign)
    # Opening colossal D5 power brass stab (slightly delayed ~0.18 s so raw ignition BOOM slams first!)
    l_chords = [
        (0.00, 0.46, [38, 45, 50, 57, 62, 69], 26, 0.90),  # D5 monumental wall
        (0.42, 0.34, [34, 41, 46, 53, 62, 69], 34, 0.96),  # Bbmaj7 power surge
        (0.72, 0.32, [36, 43, 48, 55, 62, 67], 36, 1.02),  # C(add9) triumphant lift into D major!
    ]
    for f0, fdur, midis, sub_m, bright in l_chords:
        ct0 = t_ign + l_len * f0 + (0.14 if f0 == 0.0 else 0.0)
        cd = l_len * fdur + 0.75
        br = _synth_brass_chord(
            midis,
            dur=cd,
            rng=rng,
            cutoff_pts=[(0.0, 1100.0 + bright * 900.0), (0.35, 4200.0 * bright), (cd, 1900.0)],
            amp=0.29,
            attack=0.14 if f0 == 0.0 else 0.24,
            release=0.85,
            q=1.18,
            detune_cents=17.0,
            scoop_cents=9.0 if f0 == 0.0 else 0.0,
        )
        ch = _synth_choir_chord(
            [m + 12 for m in midis[1:5]],
            dur=cd,
            rng=rng,
            vowel_pts=[(0.0, 0.75), (cd * 0.45, 1.0), (cd, 0.85)],
            amp=0.22,
            attack=0.22,
            release=0.95,
        )
        st = _synth_string_drone([m + 12 for m in midis[2:]], cd, amp=0.14, rng=rng, attack=0.25, release=0.95, brightness=1.0)
        add_stereo(dry, br, ct0, gain=0.84)
        add_stereo(send, br, ct0, gain=0.72)
        add_stereo(dry, ch, ct0, gain=0.74)
        add_stereo(send, ch, ct0, gain=0.95)
        add_stereo(dry, st, ct0, gain=0.68)
        add_stereo(send, st, ct0, gain=0.95)
        add_stereo(dry, _synth_sub_note(sub_m, cd, amp=0.26, attack=0.12, release=0.65), ct0)

    # Colossal launch timpani downbeat accents
    for frac, a_tk in [(0.0, 0.34), (0.42, 0.26), (0.72, 0.24)]:
        tt = t_ign + l_len * frac
        add_stereo(dry, _synth_taiko_boom(2.2, amp=a_tk, rng=rng, f_hi=125.0, f_lo=34.0, tightness=0.92), tt)
        add_stereo(send, _synth_taiko_boom(2.2, amp=a_tk * 0.48, rng=rng, f_hi=125.0, f_lo=34.0), tt)

    # Soaring heroic climax horn melody pushing toward the Picardy sunrise F#5!
    launch_melody = [
        (0.14, 69, 0.90, 0.17, 1.10),  # A4
        (0.32, 72, 0.72, 0.18, 1.15),  # C5
        (0.46, 74, 0.95, 0.19, 1.22),  # D5
        (0.66, 76, 0.82, 0.19, 1.28),  # E5
        (0.84, 74, 0.75, 0.18, 1.20),  # D5
    ]
    for mf, mm, md, ma, mb in launch_melody:
        mt = t_ign + l_len * mf
        hn = _synth_horn_note(mm, md, amp=ma, rng=rng, pan=-0.05, brightness=mb, attack=0.11, release=0.45)
        add_stereo(dry, hn, mt, gain=0.78)
        add_stereo(send, hn, mt, gain=0.88)

    # =========================================================================
    # ACT VI (~35 .. 40 s): WIDE DEPARTURE & "FIRST LIGHT" (D MAJOR ADD9 LIFT!)
    # =========================================================================
    fin_dur = max(2.0, 40.0 - t_wide)
    # Blazing transcendent Picardy Sunrise chord: D2 A2 D3 F#3 A3 E4 F#4 A4
    br_fin = _synth_brass_chord(
        [38, 45, 50, 54, 57, 64, 66],
        dur=fin_dur,
        rng=rng,
        cutoff_pts=[
            (0.0, 2600.0),
            (0.55, 7600.0),
            (1.65, 5200.0),
            (fin_dur, 900.0),
        ],
        amp=0.31,
        attack=0.22,
        release=2.45,
        q=1.18,
        detune_cents=16.0,
    )
    ch_fin = _synth_choir_chord(
        [50, 54, 57, 64, 66, 74],  # Radiant D major add9 choir halo
        dur=fin_dur,
        rng=rng,
        vowel_pts=[(0.0, 0.90), (1.3, 1.0), (fin_dur, 0.40)],
        amp=0.23,
        attack=0.38,
        release=2.65,
    )
    st_fin = _synth_string_drone([66, 69, 74, 76, 81], fin_dur, amp=0.14, rng=rng, attack=0.35, release=2.7, brightness=1.0)
    sub_fin = _synth_sub_note(26, fin_dur, amp=0.28, attack=0.20, release=2.25, harmonic_mix=0.20)

    add_stereo(dry, br_fin, t_wide - 0.05, gain=0.86)
    add_stereo(send, br_fin, t_wide - 0.05, gain=0.85)
    add_stereo(dry, ch_fin, t_wide, gain=0.76)
    add_stereo(send, ch_fin, t_wide, gain=1.05)
    add_stereo(dry, st_fin, t_wide, gain=0.68)
    add_stereo(send, st_fin, t_wide, gain=1.10)
    add_stereo(dry, sub_fin, t_wide - 0.05)
    add_stereo(dry, _synth_taiko_boom(3.0, amp=0.30, rng=rng, f_hi=102.0, f_lo=36.0, tightness=0.80), t_wide)
    add_stereo(send, _synth_taiko_boom(3.0, amp=0.16, rng=rng, f_hi=102.0, f_lo=36.0), t_wide)

    # Final glowing major-third horn resolution (F#5 -> E5 -> D5)
    final_melody = [
        (t_wide + 0.08, 78, 1.45, 0.16, 1.25),  # F#5 blazing first light!
        (t_wide + 1.40, 76, 1.15, 0.11, 0.90),  # E5
        (t_wide + 2.35, 74, 2.00, 0.09, 0.65),  # D5 fading into stars
    ]
    for mt, mm, md, ma, mb in final_melody:
        if mt < 39.4:
            md_clamped = min(md, 39.95 - mt)
            hn = _synth_horn_note(mm, md_clamped, amp=ma, rng=rng, pan=0.04, brightness=mb, attack=0.16, release=min(1.2, md_clamped * 0.6))
            add_stereo(dry, hn, mt, gain=0.72)
            add_stereo(send, hn, mt, gain=1.05)

    # Starry D major 9 crystalline sparkle cascading across title reveal `FIRST LIGHT`
    title_sparkle = [74, 78, 81, 86, 88, 90, 93]  # D5 F#5 A5 D6 E6 F#6 A6
    for i, sm in enumerate(title_sparkle):
        st0 = t_title + i * 0.075
        if st0 < 39.1:
            pan = -0.65 + 1.30 * (i / max(len(title_sparkle) - 1, 1))
            sp = _synth_celesta_ping(sm, min(3.2, 39.95 - st0), amp=0.085 * (0.94**i), pan=pan, rng=rng, brightness=1.15)
            add_stereo(dry, sp, st0, gain=0.60)
            add_stereo(send, sp, st0, gain=1.20)

    # Render massive orbital FDN reverb on the score send bus (luminous golden shimmer!)
    wet = fdn_reverb(send, rt60=4.2, damp_hz=6800.0, hp_hz=150.0, predelay_ms=34.0, sr=SR)
    # Widen wet reverb slightly for cinema dimensionality while preserving phase coherence
    wet = stereo_width_ms(wet, 1.15)

    score_mix = dry * 1.18 + wet * 0.68

    # Score bus polish: warm chest weight + luminous midrange & sunrise air sheen
    score_mix = apply_eq(
        score_mix,
        [
            ("hp", 30.0, 0.707, 0.0),
            ("lowshelf", 95.0, 0.72, -1.6),
            ("peak", 260.0, 1.1, -2.2),
            ("peak", 1850.0, 0.9, 2.0),
            ("highshelf", 4600.0, 0.72, 4.6),
        ],
        sr=SR,
    )
    score_mix = mono_sub_crossover(score_mix, split_hz=110.0, sr=SR)

    # Clean final cosmic silence fade (starting softly near tail cue) preserving cathedral warmth
    fade_start = min(39.05, max(38.4, t_tail - 0.25))
    fade_out = 1.0 - smoothstep(fade_start, 39.96, t)
    fade_out *= smoothstep(0.0, 0.03, t)
    score_mix *= fade_out[:, None]
    return score_mix, wet
