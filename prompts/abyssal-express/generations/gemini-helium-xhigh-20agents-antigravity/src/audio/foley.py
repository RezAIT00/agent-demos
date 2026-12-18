"""Procedural hydrophone, maglev, creature & breach foley for ABYSSAL EXPRESS."""

from __future__ import annotations

import math
import numpy as np
from scipy.interpolate import CubicSpline

from .dsp import (
    BREACH_TIME,
    N_SAMPLES,
    SR,
    biquad_bp_q,
    bp,
    env_smooth,
    equal_power_pan,
    hp,
    lp,
    mix_add,
    noise_brown,
    noise_pink,
    smooth_curve,
    soft_sat,
    sos_filter,
    tube_warm,
)


def synth_maglev_system(
    rng: np.random.Generator,
    t: np.ndarray,
    speed_01: np.ndarray,
    depth_m: np.ndarray,
) -> np.ndarray:
    """Continuous high-speed glass maglev induction hum, rail vibration & turbine ascent whine."""
    n = len(t)
    # 1. Core electromagnetic induction hum tracks train speed smoothly
    base_f = 78.0 + 135.0 * speed_01
    # Dramatic spiral ascent turbine whine ramping smoothly from 33.5 -> 37.5 s
    ascent_ramp = smooth_curve(t, [
        (0.0, 0.0), (33.0, 0.0), (35.5, 0.45), (37.05, 1.0), (37.45, 0.72), (37.65, 0.25), (41.0, 0.08), (45.0, 0.0)
    ])
    turbine_f = 240.0 + 260.0 * speed_01 + 780.0 * (ascent_ramp ** 1.35)

    ph1 = 2.0 * math.pi * np.cumsum(base_f / SR)
    ph2 = 2.0 * math.pi * np.cumsum((base_f * 2.004) / SR)
    ph3 = 2.0 * math.pi * np.cumsum((base_f * 3.001) / SR)
    ph_t = 2.0 * math.pi * np.cumsum(turbine_f / SR)
    ph_t2 = 2.0 * math.pi * np.cumsum((turbine_f * 1.498) / SR)

    hum_l = 0.45 * np.sin(ph1) + 0.28 * np.sin(ph2 + 0.3) + 0.14 * np.sin(ph3 + 1.1)
    hum_r = 0.45 * np.sin(ph1 + 0.2) + 0.28 * np.sin(ph2 + 0.9) + 0.14 * np.sin(ph3 + 1.8)
    hum = np.stack([hum_l, hum_r], axis=1)
    hum = lp(hum, 900.0, order=2)

    # Turbine shimmer (smooth, sci-fi maglev rather than shrill dentist drill)
    turb_l = (0.55 * np.sin(ph_t) + 0.24 * np.sin(ph_t2)) * (0.14 + 0.62 * ascent_ramp)
    turb_r = (0.55 * np.sin(ph_t + 0.4) + 0.24 * np.sin(ph_t2 + 0.8)) * (0.14 + 0.62 * ascent_ramp)
    turb = np.stack([turb_l, turb_r], axis=1)
    turb = bp(turb, 180.0, 2200.0, order=2)

    # 2. Low magnetic rail rumble + subtle glass tube air rush
    rail_l = bp(noise_brown(rng, n), 38.0, 175.0, order=2)
    rail_r = bp(noise_brown(rng, n), 38.0, 175.0, order=2)
    rail = np.stack([rail_l, rail_r], axis=1) * (0.16 + 0.20 * speed_01[:, None])

    rush_l = bp(noise_pink(rng, n), 220.0, 2400.0, order=2)
    rush_r = bp(noise_pink(rng, n), 220.0, 2400.0, order=2)
    rush = np.stack([rush_l, rush_r], axis=1) * (0.045 + 0.085 * speed_01[:, None])

    # Dynamic level envelope: crisp from frame 0, hushed during Leviathan void, roaring into breach, graceful glide at end
    maglev_env = smooth_curve(t, [
        (0.0, 0.85), (0.28, 1.15), (8.2, 0.96),
        (11.6, 0.70), (12.2, 0.40), (15.2, 0.42), (15.65, 0.90),
        (24.6, 0.95), (26.9, 0.16), (27.35, 0.05), (28.35, 0.05), (31.8, 0.34), (32.6, 0.88),
        (36.98, 1.48), (37.14, 0.14), (37.44, 0.18), (37.55, 0.88), (39.5, 0.55), (43.5, 0.25), (45.0, 0.05),
    ])
    # Slightly quieter turbine whine above water (open sky takes over)
    out_air = np.clip(1.0 - depth_m / 25.0, 0.0, 1.0)
    turb_gain = 0.065 * (1.0 - 0.55 * out_air) + 0.13 * ascent_ramp
    sig = (hum * 0.085 + turb * turb_gain[:, None] + rail * 0.12 + rush * 0.16) * maglev_env[:, None]
    return sig


def synth_rib_whooshes(rng: np.random.Generator, t: np.ndarray, speed_01: np.ndarray) -> np.ndarray:
    """Crisp glass-rib Doppler whooshes sweeping smoothly around the train."""
    out = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    # Envelope keeps ribs thrilling early & during ascent, subtle/absent during whale POV, void, and sky-bridge
    env_curve = smooth_curve(t, [
        (0.0, 0.90), (1.0, 1.0), (8.2, 0.78), (11.5, 0.40), (12.2, 0.18), (15.3, 0.20),
        (15.7, 0.75), (24.5, 0.68), (26.5, 0.12), (27.1, 0.0), (32.3, 0.0),
        (32.8, 0.85), (36.85, 1.18), (37.15, 0.15), (37.5, 0.0), (45.0, 0.0),
    ])

    # Pre-generate short reusable rib whoosh texture template for speed
    cur_t = 0.08
    idx = 0
    while cur_t < 37.3:
        s_idx = min(N_SAMPLES - 1, int(cur_t * SR))
        g = float(env_curve[s_idx])
        spd = float(speed_01[s_idx])
        # Spacing shrinks as speed rises (3.5 - 5.5 ribs/sec in fast sections!)
        dt_rib = float(np.clip(0.32 / max(0.35, spd), 0.16, 0.42)) + float(rng.uniform(-0.012, 0.012))
        if g > 0.04:
            dur = float(np.clip(dt_rib * 0.82, 0.13, 0.26))
            m = int(dur * SR)
            tt = np.linspace(0.0, 1.0, m)
            # Doppler bell shape + subtle pitch drop on filtered noise
            bell = np.sin(math.pi * tt) ** 2.2
            pan_dir = 1.0 if (idx % 2 == 0) else -1.0
            pan = np.linspace(-0.72 * pan_dir, 0.72 * pan_dir, m)
            wn = noise_pink(rng, m)
            hi = bp(wn, 680.0, 2900.0, order=2)
            lo = bp(wn, 190.0, 820.0, order=2)
            # Smooth Doppler shift: bright approaching, warmer receding
            doppler = (1.0 - tt) ** 1.15
            mono = (hi * doppler + lo * (1.0 - doppler * 0.65)) * bell
            # Very soft glass ping harmonic on every 4th structural rib
            if idx % 4 == 0:
                f_glass = rng.uniform(520.0, 740.0) * (1.06 - 0.12 * tt)
                mono += np.sin(2.0 * math.pi * np.cumsum(f_glass / SR)) * bell * 0.065
            st = equal_power_pan(mono, pan)
            mix_add(out, st, cur_t - dur * 0.5, gain=0.145 * g)
        cur_t += dt_rib
        idx += 1
    return out


def synth_portal_whoosh(rng: np.random.Generator, dur_s: float = 0.95, amp: float = 0.36, metallic: float = 0.5, pan_dir: float = 1.0) -> np.ndarray:
    """Heavy glass/metallic bulkhead or sunken hull pass Doppler whoosh."""
    n = int(round(dur_s * SR))
    tt = np.linspace(0.0, 1.0, n)
    t = np.arange(n, dtype=np.float64) / SR
    env = (np.sin(math.pi * tt) ** 1.8)
    # Tight peak near center
    peak = np.exp(-((tt - 0.46) / 0.20) ** 2)
    env = 0.45 * env + 0.55 * peak

    wn = noise_pink(rng, n)
    br = noise_brown(rng, n)
    hi = bp(wn, 500.0, 3400.0, order=2)
    lo = bp(br, 65.0, 380.0, order=2)
    dop = np.clip(1.0 - tt * 1.15, 0.0, 1.0)
    sig = hi * (0.35 + 0.65 * dop) + lo * 1.25

    if metallic > 0.0:
        f_base = rng.uniform(165.0, 260.0) * (1.28 - 0.52 * tt)
        ring = np.sin(2.0 * math.pi * np.cumsum(f_base / SR)) * 0.45 + np.sin(2.0 * math.pi * np.cumsum(f_base * 2.41 / SR)) * 0.22
        sig += ring * metallic * 0.35 * np.exp(-((tt - 0.52) / 0.26) ** 2)

    pan = np.linspace(-0.85 * pan_dir, 0.85 * pan_dir, n)
    return equal_power_pan(soft_sat(sig, 1.15) * env * amp, pan)


def synth_ambient_ocean(rng: np.random.Generator, t: np.ndarray) -> np.ndarray:
    """Deep underwater hydrophone bed shifting naturally across depth biomes."""
    n = len(t)
    # Low warm ocean pressure drift
    lo_l = bp(noise_brown(rng, n), 24.0, 130.0, order=2)
    lo_r = bp(noise_brown(rng, n), 24.0, 130.0, order=2)
    low_bed = np.stack([lo_l, lo_r], axis=1)

    # Shimmering sunlit reef currents & gentle bubbles (0 - 16.5 s)
    cur_l = bp(noise_pink(rng, n), 280.0, 2200.0, order=2)
    cur_r = bp(noise_pink(rng, n), 280.0, 2200.0, order=2)
    currents = np.stack([cur_l, cur_r], axis=1)
    # Gentle undulating wave swell modulation
    sw = 0.72 + 0.28 * np.sin(2.0 * math.pi * 0.23 * t + 0.4)
    currents *= sw[:, None]

    env_low = smooth_curve(t, [
        (0.0, 0.14), (2.0, 0.18), (9.0, 0.24), (16.5, 0.28),
        (24.5, 0.26), (27.3, 0.08), (28.4, 0.07), (32.0, 0.22),
        (36.9, 0.24), (37.45, 0.18), (37.55, 0.0), (45.0, 0.0),
    ])
    env_cur = smooth_curve(t, [
        (0.0, 0.085), (7.5, 0.075), (12.0, 0.032), (16.5, 0.042),
        (25.0, 0.025), (27.2, 0.008), (33.5, 0.045), (37.45, 0.030), (37.55, 0.0), (45.0, 0.0),
    ])
    out = low_bed * env_low[:, None] + currents * env_cur[:, None]

    # Scattered subtle underwater micro-bubbles in Coral & Kelp (0 - 16 s)
    for _ in range(95):
        bt = float(rng.uniform(0.15, 16.0))
        f0 = float(rng.uniform(280.0, 1450.0))
        dur = float(rng.uniform(0.035, 0.095))
        m = int(dur * SR)
        tt = np.arange(m, dtype=np.float64) / SR
        f = f0 * (1.0 + 3.2 * (tt / dur))
        pop = np.sin(2.0 * math.pi * np.cumsum(f / SR)) * np.sin(math.pi * tt / dur) ** 1.4
        # Quieter during interior cabin POV (12 - 15.5)
        atten = 0.35 if 12.0 <= bt <= 15.5 else 1.0
        mix_add(out, equal_power_pan(pop, float(rng.uniform(-0.9, 0.9))), bt, gain=float(rng.uniform(0.015, 0.045)) * atten)
    return out


def synth_sonar_ping(
    rng: np.random.Generator,
    freq: float = 1480.0,
    dur_s: float = 3.2,
    amp: float = 0.22,
    pan: float = 0.0,
    echoes: int = 3,
) -> np.ndarray:
    """Authentic active submarine sonar ping with hydrophone click & canyon echoes."""
    n = int(round(dur_s * SR))
    out = np.zeros((n, 2), dtype=np.float64)

    def _one_ping(f0: float, length_s: float, g: float, p: float, bright: float) -> None:
        m = min(n, int(length_s * SR))
        tt = np.arange(m, dtype=np.float64) / SR
        att = 1.0 - np.exp(-tt / 0.0025)
        # Subtle glassy overtone + hydrophone transducer click
        tone = (
            np.sin(2.0 * math.pi * f0 * tt) * np.exp(-tt / (length_s * 0.34))
            + 0.16 * bright * np.sin(2.0 * math.pi * (f0 * 2.001) * tt) * np.exp(-tt / (length_s * 0.14))
        )
        click = bp(rng.standard_normal(m), f0 * 0.8, min(SR * 0.42, f0 * 2.8), order=1) * np.exp(-tt / 0.005) * 0.22 * bright
        mix_add(out, equal_power_pan((tone + click) * att * g, p), 0.0)

    _one_ping(freq, min(1.8, dur_s), amp, pan, 1.0)
    # Receding underwater canyon echoes
    delay = 0.48
    for i in range(echoes):
        d = delay * (i + 1) + float(rng.uniform(-0.04, 0.05))
        if d >= dur_s - 0.15:
            break
        ep = float(np.clip(-pan * (0.7 ** (i + 1)) + rng.uniform(-0.35, 0.35), -0.9, 0.9))
        ef = freq * (0.996 ** (i + 1))
        eg = amp * (0.38 ** (i + 1))
        m = min(n - int(d * SR), int(1.2 * SR))
        if m <= 10:
            break
        tt = np.arange(m, dtype=np.float64) / SR
        tone = np.sin(2.0 * math.pi * ef * tt) * (1.0 - np.exp(-tt / 0.008)) * np.exp(-tt / 0.42)
        mix_add(out, equal_power_pan(tone * eg, ep), d)
    return out


def _whale_phrase(
    rng: np.random.Generator,
    times: list[float],
    freqs: list[float],
    dur_s: float,
    amp: float,
    grit: float = 0.22,
    pan_start: float = -0.6,
    pan_end: float = 0.6,
    blue_mode: bool = False,
) -> np.ndarray:
    """Synthesize a single haunting humpback or blue whale vocal phrase."""
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    tn = t / dur_s
    cs = CubicSpline(np.array(times), np.array(freqs))
    f_curve = np.clip(cs(tn), 28.0, 2600.0)
    # Natural eerie slow modulation
    vib = 1.0 + (0.009 if not blue_mode else 0.004) * np.sin(2.0 * math.pi * rng.uniform(1.8, 3.1) * t)
    f_inst = f_curve * vib
    ph = 2.0 * math.pi * np.cumsum(f_inst / SR)

    if blue_mode:
        # Deep colossal infra-moan: fundamental + chesty 2nd/3rd harmonics
        sig = (
            1.00 * np.sin(ph)
            + 0.46 * np.sin(2.0 * ph + 0.3)
            + 0.22 * np.sin(3.0 * ph + 1.0)
            + 0.09 * np.sin(4.0 * ph + 0.4)
        )
        # Subtle breathing chest tremor
        sig *= 0.86 + 0.14 * np.sin(2.0 * math.pi * 6.5 * t)
        sig = lp(sig, 420.0, order=2)
    else:
        # Humpback expressive "cry-moan-whistle" with subtle organic FM grit at peak
        fm_idx = grit * (0.35 + 0.65 * np.sin(math.pi * tn))
        mod = np.sin(ph * 0.502) * fm_idx
        sig = (
            0.82 * np.sin(ph + mod)
            + 0.34 * np.sin(2.0 * ph + mod * 0.6 + 0.25)
            + 0.16 * np.sin(3.0 * ph + 0.8)
            + 0.08 * np.sin(4.0 * ph + 1.5)
        )
        # Vocal-tract breathy warmth
        breath = bp(rng.standard_normal(n), 280.0, 1900.0, order=2) * 0.09
        sig = sig + breath
        # Smooth organic dual-formant humpback timbre
        f1 = sos_filter(sig, biquad_bp_q(float(np.median(f_curve)) * 1.45, 2.2))
        f2 = sos_filter(sig, biquad_bp_q(min(2200.0, float(np.median(f_curve)) * 2.8), 2.8))
        sig = sig * 0.55 + f1 * 0.55 + f2 * 0.28

    sig = soft_sat(sig, 1.35)
    env = env_smooth(n, dur_s * 0.14, dur_s * 0.28)
    # Slow breathing contour
    env *= 0.78 + 0.22 * np.sin(math.pi * tn)
    pan = np.linspace(pan_start, pan_end, n)
    return equal_power_pan(sig * env * amp, pan)


def synth_whale_pod(rng: np.random.Generator) -> np.ndarray:
    """Haunting pod of blue & humpback whales echoing across Kelp Cathedral & glass roof (8.5-16.5 s)."""
    out = np.zeros((N_SAMPLES, 2), dtype=np.float64)

    # 1. Distant blue whale welcoming call entering Kelp Cathedral
    mix_add(out, _whale_phrase(
        rng, [0.0, 0.35, 0.7, 1.0], [66.0, 58.0, 52.0, 44.0],
        dur_s=3.4, amp=0.22, pan_start=-0.65, pan_end=-0.25, blue_mode=True
    ), 8.65)

    # 2. First haunting humpback melodic cry sweeping right-to-left
    mix_add(out, _whale_phrase(
        rng, [0.0, 0.22, 0.50, 0.78, 1.0], [240.0, 420.0, 590.0, 390.0, 260.0],
        dur_s=2.6, amp=0.20, grit=0.28, pan_start=0.72, pan_end=0.10
    ), 9.6)

    # 3. HERO INTERIOR POV (12.0 - 15.5 s): Massive whale gliding INCHES over the glass roof!
    # Peak overhead aligned to Agent 18 cue 13.35 s, calf call at 14.30 s!
    mix_add(out, _whale_phrase(
        rng, [0.0, 0.25, 0.55, 0.82, 1.0], [72.0, 62.0, 56.0, 48.0, 41.0],
        dur_s=3.4, amp=0.36, pan_start=-0.80, pan_end=0.80, blue_mode=True
    ), 12.05)
    mix_add(out, _whale_phrase(
        rng, [0.0, 0.18, 0.42, 0.68, 0.86, 1.0], [210.0, 310.0, 690.0, 520.0, 340.0, 195.0],
        dur_s=3.0, amp=0.30, grit=0.38, pan_start=-0.84, pan_end=0.82
    ), 12.25)
    # Answering higher calf cry echoing off the far kelp canyon wall right on cue 14.30 s
    mix_add(out, _whale_phrase(
        rng, [0.0, 0.30, 0.62, 1.0], [490.0, 760.0, 620.0, 410.0],
        dur_s=1.8, amp=0.17, grit=0.18, pan_start=0.82, pan_end=-0.15
    ), 14.18)
    # Final deep sighing tail descending as train plunges into Volcanic Vents (15.50 s)
    mix_add(out, _whale_phrase(
        rng, [0.0, 0.4, 0.78, 1.0], [320.0, 260.0, 180.0, 130.0],
        dur_s=1.9, amp=0.16, grit=0.25, pan_start=0.45, pan_end=-0.55
    ), 14.65)
    return out


def synth_volcanic_vents(rng: np.random.Generator, t: np.ndarray) -> np.ndarray:
    """Geothermal magma rumble, boiling hydrothermal bubble crackle & industrial pulses (15.5-25.0 s)."""
    out = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    n_seg = int(11.0 * SR)  # 15.2 -> 26.2 s
    t_seg = np.arange(n_seg, dtype=np.float64) / SR
    env_seg = env_smooth(n_seg, 0.9, 1.6)

    # 1. Deep tectonic geothermal rumble with slow convective swells
    rumble_l = bp(noise_brown(rng, n_seg), 24.0, 88.0, order=2)
    rumble_r = bp(noise_brown(rng, n_seg), 24.0, 88.0, order=2)
    lfo = 0.65 + 0.35 * np.sin(2.0 * math.pi * 0.42 * t_seg + 0.2) * np.sin(2.0 * math.pi * 0.13 * t_seg + 1.1)
    rumble = np.stack([rumble_l, rumble_r], axis=1) * (lfo[:, None] * 0.35)

    # 2. Underwater boiling steam plume hiss bursts (passing black smokers + magma plume cue 16.50 s!)
    steam = np.zeros((n_seg, 2), dtype=np.float64)
    for bt, pan, amp in [(1.05, -0.75, 0.34), (2.45, 0.80, 0.32), (4.15, -0.55, 0.30), (6.05, 0.68, 0.34), (7.40, -0.70, 0.32)]:
        dur = float(rng.uniform(1.1, 1.8))
        m = int(dur * SR)
        bell = np.sin(np.linspace(0.0, math.pi, m)) ** 1.8
        plume = bp(noise_pink(rng, m), 420.0, 4600.0, order=2)
        crackle = hp(noise_pink(rng, m), 1900.0, order=1) * (rng.uniform(0, 1, m) > 0.988) * 4.2
        p_arr = np.linspace(pan * 0.95, -pan * 0.35, m)
        mix_add(steam, equal_power_pan((plume + crackle * 0.24) * bell * amp, p_arr), bt)

    # 3. Hundreds of rapid Poisson-distributed boiling hydrothermal bubbles!
    bubbles = np.zeros((n_seg, 2), dtype=np.float64)
    for _ in range(440):
        bt = float(rng.uniform(0.3, 9.6))
        f0 = float(rng.uniform(220.0, 2600.0))
        dur = float(rng.uniform(0.016, 0.064))
        m = int(dur * SR)
        tt = np.arange(m, dtype=np.float64) / SR
        f = f0 * (1.0 + rng.uniform(1.8, 4.5) * (tt / dur))
        pop = np.sin(2.0 * math.pi * np.cumsum(f / SR)) * np.sin(math.pi * tt / dur) ** 1.2 * np.exp(-tt / (dur * 0.65))
        g = float(rng.uniform(0.024, 0.082)) * (1.15 if 0.8 < bt < 9.0 else 0.45)
        mix_add(bubbles, equal_power_pan(pop, float(rng.uniform(-0.92, 0.92))), bt, gain=g)

    mix_add(out, (rumble + steam + bubbles) * env_seg[:, None], 15.2)

    # Heavy industrial metallic portal whooshes synced to Hadal Megacity gantries!
    for pt, pd, amp in [(15.55, 1.0, 0.36), (19.35, -1.0, 0.34), (20.15, 1.0, 0.36), (22.60, -1.0, 0.32)]:
        mix_add(out, synth_portal_whoosh(rng, dur_s=0.88, amp=amp, metallic=0.86, pan_dir=pd), pt - 0.35)

    # Submarine active sonar pings echoing through the megacity canyon (20.90 s exact cue!)
    mix_add(out, synth_sonar_ping(rng, freq=1420.0, dur_s=3.4, amp=0.16, pan=-0.55, echoes=3), 17.55)
    mix_add(out, synth_sonar_ping(rng, freq=1680.0, dur_s=3.2, amp=0.19, pan=0.60, echoes=3), 20.90)
    mix_add(out, synth_sonar_ping(rng, freq=1180.0, dur_s=3.6, amp=0.15, pan=-0.30, echoes=4), 23.40)
    return out


def synth_leviathan(rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray]:
    """MONSTROUS 260 m deep-sea Leviathan: click-pulse, sub-harmonic roar & vibrating glass cabin!

    Returns (leviathan_stereo, env_01_full_length) so score can sidechain-duck slightly under the roar.
    """
    out = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    side_env = np.zeros(N_SAMPLES, dtype=np.float64)

    # 1. Spine-tingling abyssal pressure creaks during quiet drop (27.3 - 28.4 s)
    for ct, pan, amp in [(27.45, -0.75, 0.14), (27.95, 0.68, 0.12)]:
        m = int(0.85 * SR)
        tt = np.arange(m, dtype=np.float64) / SR
        f = np.linspace(195.0, 140.0, m) * (1.0 + 0.04 * np.sin(2.0 * math.pi * 17.0 * tt))
        creak = bp(noise_pink(rng, m), 110.0, 900.0, order=2) * (0.5 + 0.5 * np.sin(2.0 * math.pi * np.cumsum(f / SR)))
        creak += np.sin(2.0 * math.pi * np.cumsum(f / SR)) * 0.25
        env = np.sin(math.pi * tt / 0.85) ** 2.0
        mix_add(out, equal_power_pan(creak * env * amp, pan), ct)

    # 2. Echolocation click-pulse train ramping eerily into metallic-organic buzz (28.35 - 30.8 s)
    click_t = 28.32
    rate = 3.2
    idx = 0
    while click_t < 30.75:
        prog = (click_t - 28.32) / 2.43
        m = int(0.055 * SR)
        tt = np.arange(m, dtype=np.float64) / SR
        fc = 140.0 + 260.0 * prog + rng.uniform(-25.0, 35.0)
        # Organic bone/sonar double-click transient
        click = (
            np.sin(2.0 * math.pi * fc * tt) * np.exp(-tt / 0.011)
            + 0.45 * np.sin(2.0 * math.pi * (fc * 2.85) * tt) * np.exp(-tt / 0.004)
            + 0.30 * bp(rng.standard_normal(m), 320.0, 2200.0, order=1) * np.exp(-tt / 0.003)
        )
        pan = math.sin(prog * math.pi * 2.5) * 0.78
        g = (0.14 + 0.14 * math.sin(prog * math.pi)) * (1.0 if idx % 2 == 0 else 0.78)
        mix_add(out, equal_power_pan(click * g, pan), click_t)
        rate = 3.2 + 19.0 * (prog ** 1.65)
        click_t += 1.0 / rate
        idx += 1

    # 3. COLOSSAL LEVIATHAN ROAR (28.55 - 32.35 s): sub-harmonic titan sweeping across stereo!
    dur = 3.95
    m = int(round(dur * SR))
    t = np.arange(m, dtype=np.float64) / SR
    tn = t / dur
    # Menacing gargantuan downward-then-snarling fundamental contour (44 -> 26 -> 36 -> 21 Hz!)
    cs_f = CubicSpline(
        np.array([0.0, 0.18, 0.42, 0.64, 0.85, 1.0]),
        np.array([48.0, 35.0, 27.0, 37.5, 25.0, 19.5])
    )
    f0 = np.clip(cs_f(tn), 18.0, 60.0)
    # Slow chaotic ocean-liner throat rasp AM + pitch grit
    rasp_n = lp(rng.standard_normal(m), 38.0, order=2)
    rasp_n = rasp_n / (np.max(np.abs(rasp_n)) + 1e-9)
    f_mod = f0 * (1.0 + 0.055 * np.sin(2.0 * math.pi * 13.5 * t) + 0.04 * rasp_n)
    ph = 2.0 * math.pi * np.cumsum(f_mod / SR)

    # Rich monstrous harmonic stack + sub-octave growl + FM snarl
    fm = np.sin(ph * 1.498) * (0.9 + 0.85 * np.sin(math.pi * tn))
    core_l = (
        0.95 * np.sin(ph)
        + 0.45 * np.sin(ph * 0.502)
        + 0.65 * np.sin(2.0 * ph + fm)
        + 0.48 * np.sin(3.0 * ph + fm * 0.8)
        + 0.28 * np.sin(5.0 * ph + 0.5)
    )
    core_r = (
        0.95 * np.sin(ph + 0.08)
        + 0.45 * np.sin(ph * 0.502 + 0.22)
        + 0.65 * np.sin(2.0 * ph + fm * 0.95 + 0.35)
        + 0.48 * np.sin(3.0 * ph + fm * 0.72 + 0.6)
        + 0.28 * np.sin(5.0 * ph + 1.1)
    )
    core = np.stack([core_l, core_r], axis=1)
    # Dual monstrous throat formant sweeps — huge on BOTH subwoofers AND phone speakers!
    th1 = sos_filter(core, biquad_bp_q(125.0, 2.0)) * 1.5
    th2 = sos_filter(core, biquad_bp_q(320.0, 2.1)) * 1.85
    th3 = sos_filter(core, biquad_bp_q(740.0, 2.4)) * 1.55
    th4 = sos_filter(core, biquad_bp_q(1320.0, 2.6)) * 1.05
    roar_body = tube_warm(core * 0.36 + th1 * 0.54 + th2 * 0.72 + th3 * 0.62 + th4 * 0.42, drive=3.0, bias=0.05)

    # Add turbulent deep-water displacement roar around the beast
    churn_l = bp(noise_brown(rng, m), 32.0, 1450.0, order=2)
    churn_r = bp(noise_brown(rng, m), 32.0, 1450.0, order=2)
    churn = np.stack([churn_l, churn_r], axis=1) * 0.78

    # Amplitude contour: ferocious explosive swell peaking 29.1 - 30.8 s
    amp_env = env_smooth(m, 0.32, 1.30)
    amp_env *= 0.72 + 0.28 * np.sin(math.pi * np.clip((tn - 0.08) / 0.72, 0.0, 1.0))
    # Chaotic gut-shaking pulse modulation
    amp_env *= 0.84 + 0.16 * np.sin(2.0 * math.pi * 7.2 * t + rasp_n * 2.5)
    roar = (roar_body * 0.72 + churn * 0.28) * amp_env[:, None]
    roar = lp(roar, 2600.0, order=2)

    # 4. VIBRATING GLASS CABIN STRESS SHUDDER driven by the Leviathan's roar envelope!
    vib_l = bp(rng.standard_normal(m), 1350.0, 3800.0, order=2)
    vib_r = bp(rng.standard_normal(m), 1350.0, 3800.0, order=2)
    glass_mod = np.maximum(0.0, np.sin(2.0 * math.pi * 21.0 * t + rasp_n * 3.0)) ** 2.1
    glass_groan = np.sin(2.0 * math.pi * np.cumsum((245.0 - 65.0 * tn) / SR)) * 0.50
    glass = np.stack([vib_l * 0.42 + glass_groan, vib_r * 0.42 - glass_groan * 0.8], axis=1)
    glass *= (amp_env ** 1.20)[:, None] * (0.28 + 0.72 * glass_mod[:, None]) * 0.38

    # Subtle stereo giant coil sweep: beast wraps from left -> center -> right overhead!
    pan_sweep = np.sin(tn * math.pi * 1.15 - 0.45) * 0.52
    l_wt = np.cos((pan_sweep + 1.0) * math.pi * 0.25) * 1.414
    r_wt = np.sin((pan_sweep + 1.0) * math.pi * 0.25) * 1.414
    roar[:, 0] *= l_wt
    roar[:, 1] *= r_wt

    mix_add(out, roar + glass, 28.50, gain=0.92)
    # Record sidechain envelope so score gives room for this monster moment
    i0 = int(round(28.50 * SR))
    side_env[i0: i0 + m] = np.clip(amp_env, 0.0, 1.0)

    # Secondary deep after-pulse tail groan as train escapes into spiral (32.0 - 33.4 s)
    mix_add(out, _whale_phrase(
        rng, [0.0, 0.45, 1.0], [52.0, 38.0, 26.0],
        dur_s=2.0, amp=0.22, grit=0.55, pan_start=0.55, pan_end=-0.45, blue_mode=True
    ), 31.65)
    return out, side_env


def synth_breach_and_air(rng: np.random.Generator, t: np.ndarray) -> np.ndarray:
    """Explosive ocean breach splash at exact t = 37.500 s + rushing open-air coastal wind."""
    out = np.zeros((N_SAMPLES, 2), dtype=np.float64)

    # 1. Pre-breach tension cavitation & rushing surface foam (37.24 - 37.50 s, quiet breath gap first!)
    m_pre = int(0.26 * SR)
    tt_pre = np.linspace(0.0, 1.0, m_pre)
    pre_env = (tt_pre ** 4.0) * (1.0 - np.exp(-(1.0 - tt_pre) * 45.0))
    pre_l = bp(noise_pink(rng, m_pre), 320.0, 3800.0, order=2)
    pre_r = bp(noise_pink(rng, m_pre), 320.0, 3800.0, order=2)
    mix_add(out, np.stack([pre_l, pre_r], axis=1) * (pre_env[:, None] * 0.18), BREACH_TIME - 0.26)

    # 2. EXACT t = 37.500 s: MASSIVE 100-TON EXPLOSIVE OCEAN BREACH!
    # Layer A: Monumental displacement boom (sub + low-mid wallop)
    m_b = int(3.8 * SR)
    tb = np.arange(m_b, dtype=np.float64) / SR
    f_boom = 31.0 + 175.0 * np.exp(-tb / 0.065)
    boom = np.sin(2.0 * math.pi * np.cumsum(f_boom / SR)) * (1.0 - np.exp(-tb / 0.002)) * np.exp(-tb / 0.52)
    boom = tube_warm(boom, drive=1.6, bias=0.04) * 0.72
    mix_add(out, equal_power_pan(boom, 0.0), BREACH_TIME)

    # Layer B: Cavitation surface-break snap!
    m_c = int(0.18 * SR)
    tc = np.arange(m_c, dtype=np.float64) / SR
    snap_l = hp(noise_pink(rng, m_c), 700.0, order=2) * np.exp(-tc / 0.028)
    snap_r = hp(noise_pink(rng, m_c), 700.0, order=2) * np.exp(-tc / 0.028)
    mix_add(out, np.stack([snap_l, snap_r], axis=1) * 0.45, BREACH_TIME - 0.004)

    # Layer C: Massive multi-band cascading ocean splash & spray wall (wide stereo!)
    splash = np.zeros((m_b, 2), dtype=np.float64)
    env_roar = (1.0 - np.exp(-tb / 0.012)) * np.exp(-tb / 0.92)
    env_foam = (1.0 - np.exp(-tb / 0.022)) * np.exp(-tb / 1.45)
    env_mist = (1.0 - np.exp(-tb / 0.050)) * np.exp(-tb / 2.15)
    for ch in range(2):
        w_b = noise_brown(rng, m_b)
        w_p = noise_pink(rng, m_b)
        roar_band = bp(w_b, 75.0, 480.0, order=2) * env_roar * 0.55
        foam_band = bp(w_p, 450.0, 3200.0, order=2) * env_foam * 0.42
        mist_band = bp(w_p, 2600.0, 12500.0, order=2) * env_mist * 0.30
        splash[:, ch] = roar_band + foam_band + mist_band
    mix_add(out, splash, BREACH_TIME, gain=0.82)

    # Layer D: Hundreds of falling sunlit water droplets & splashes raining back onto the viaduct (38.0 - 40.8 s)
    for _ in range(260):
        dt = float(rng.uniform(37.75, 40.8))
        # Denser right after breach
        if dt > 39.2 and rng.uniform() > 0.45:
            continue
        f0 = float(rng.uniform(420.0, 2900.0))
        dm = int(float(rng.uniform(0.015, 0.055)) * SR)
        td = np.arange(dm, dtype=np.float64) / SR
        f_d = f0 * (1.0 + 2.2 * (td / (dm / SR)))
        drop = np.sin(2.0 * math.pi * np.cumsum(f_d / SR)) * np.exp(-td / 0.012)
        atten = math.exp(-(dt - 37.75) / 1.45)
        mix_add(out, equal_power_pan(drop, float(rng.uniform(-0.96, 0.96))), dt, gain=float(rng.uniform(0.015, 0.052)) * atten)

    # 3. WIDE-OPEN RUSHING COASTAL WIND (37.50 - 45.00 s)
    i_air = int(BREACH_TIME * SR)
    m_air = N_SAMPLES - i_air
    ta = np.arange(m_air, dtype=np.float64) / SR
    wind_env = (1.0 - np.exp(-ta / 0.045)) * np.interp(ta, [0.0, 1.8, 5.2, 7.5], [1.0, 0.56, 0.36, 0.14])
    # Swirling stereo gusts
    gust_l = 0.68 + 0.32 * np.sin(2.0 * math.pi * 0.37 * ta + 0.3) * np.sin(2.0 * math.pi * 0.19 * ta + 1.1)
    gust_r = 0.68 + 0.32 * np.sin(2.0 * math.pi * 0.33 * ta + 1.9) * np.sin(2.0 * math.pi * 0.21 * ta + 0.2)
    wl_lo = bp(noise_pink(rng, m_air), 180.0, 1450.0, order=2) * 0.62
    wl_hi = bp(noise_pink(rng, m_air), 1400.0, 7800.0, order=2) * 0.30
    wr_lo = bp(noise_pink(rng, m_air), 180.0, 1450.0, order=2) * 0.62
    wr_hi = bp(noise_pink(rng, m_air), 1400.0, 7800.0, order=2) * 0.30
    wind = np.stack([(wl_lo + wl_hi) * gust_l, (wr_lo + wr_hi) * gust_r], axis=1) * (wind_env[:, None] * 0.26)
    mix_add(out, wind, BREACH_TIME)
    return out


def _gull_call(rng: np.random.Generator, dur_s: float = 0.58, f_peak: float = 2650.0, amp: float = 0.12, pan: float = 0.5) -> np.ndarray:
    """Authentic coastal herring-gull cry ('kyee-oww') with nasal reed rasp."""
    n = int(round(dur_s * SR))
    t = np.arange(n, dtype=np.float64) / SR
    tn = t / dur_s
    # Classic arched screaming gull contour
    cs = CubicSpline(np.array([0.0, 0.18, 0.45, 0.78, 1.0]), np.array([f_peak * 0.72, f_peak * 1.02, f_peak * 0.94, f_peak * 0.68, f_peak * 0.54]))
    f_inst = np.clip(cs(tn), 900.0, 4800.0)
    ph = 2.0 * math.pi * np.cumsum(f_inst / SR)
    # Slight nasal harmonic stack + rough 110 Hz scream flutter
    rasp = 0.78 + 0.22 * np.sin(2.0 * math.pi * rng.uniform(95.0, 130.0) * t)
    sig = (0.72 * np.sin(ph) + 0.48 * np.sin(2.0 * ph + 0.4) + 0.24 * np.sin(3.0 * ph + 0.9)) * rasp
    # Nasal formant bandpass to avoid sine-chirp cartoonishness
    sig = sos_filter(sig, biquad_bp_q(f_peak * 1.05, 3.0)) * 0.9 + sos_filter(sig, biquad_bp_q(f_peak * 1.9, 4.2)) * 0.35
    breath = bp(rng.standard_normal(n), 1800.0, 5200.0, order=1) * 0.08
    sig = (sig + breath) * env_smooth(n, dur_s * 0.12, dur_s * 0.28) * amp
    return equal_power_pan(sig, pan)


def synth_seabirds(rng: np.random.Generator) -> np.ndarray:
    """Distant crying seabirds wheeling over the sunlit harbor viaduct (38.3 - 44.3 s)."""
    out = np.zeros((N_SAMPLES, 2), dtype=np.float64)
    calls = [
        (38.45, 0.54, 2650.0, 0.185, 0.68),
        (38.98, 0.48, 2480.0, 0.150, 0.72),
        (39.65, 0.62, 2920.0, 0.175, -0.62),
        (40.28, 0.50, 2740.0, 0.138, -0.58),
        (41.55, 0.66, 2580.0, 0.145, 0.52),
        (42.30, 0.52, 2820.0, 0.130, -0.45),
        (43.25, 0.58, 2420.0, 0.115, 0.75),
    ]
    for ts, dur, fp, amp, pan in calls:
        mix_add(out, _gull_call(rng, dur_s=dur, f_peak=fp, amp=amp, pan=pan), ts)
    return out
