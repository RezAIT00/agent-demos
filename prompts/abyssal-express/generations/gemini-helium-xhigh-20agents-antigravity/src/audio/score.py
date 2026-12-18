"""Six-act theatrical score composition & cue-sync dispatcher for ABYSSAL EXPRESS."""

from __future__ import annotations

import numpy as np

from .dsp import BREACH_TIME, N_SAMPLES, SR, mix_add, note_hz, smooth_curve
from .foley import synth_portal_whoosh, synth_sonar_ping
from .instruments import (
    synth_brass_braam,
    synth_brass_note,
    synth_choir_chord,
    synth_chord_pad,
    synth_cymbal_swell,
    synth_glass_harp,
    synth_sonar_chime,
    synth_spiccato_hit,
    synth_string_note,
    synth_sub_drop,
    synth_timpani_hit,
)


def compose_score(rng: np.random.Generator, t: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Return (score_wet_bus, score_dry_bus, impacts_bus) in (N, 2) stereo."""
    wet = np.zeros((N_SAMPLES, 2), dtype=np.float64)   # Goes to Lush Reverb Sends
    dry = np.zeros((N_SAMPLES, 2), dtype=np.float64)   # Kept tighter/punchier
    imp = np.zeros((N_SAMPLES, 2), dtype=np.float64)   # Sub drops, timpani, braams, hits

    # =========================================================================
    # ACT 1 (0.0 - 8.5 s): Coral Reef & Sunken Armada — Sunlit Aquatic Wonder
    # Dm9 -> Bbmaj7 -> Fmaj7 -> Csus4/C
    # =========================================================================
    mix_add(wet, synth_chord_pad(
        rng, ["D2", "A2", "F3", "C4", "E4"], dur_s=3.4, amp=0.40, attack_s=0.14, release_s=1.35, cutoff_hz=3400.0
    ), 0.0)
    mix_add(wet, synth_chord_pad(
        rng, ["Bb1", "F2", "D3", "A3", "C4"], dur_s=3.1, amp=0.38, attack_s=0.65, release_s=1.2, cutoff_hz=3100.0
    ), 2.15)
    mix_add(wet, synth_chord_pad(
        rng, ["F2", "C3", "A3", "E4", "G4"], dur_s=3.0, amp=0.41, attack_s=0.65, release_s=1.25, cutoff_hz=3500.0
    ), 4.30)
    mix_add(wet, synth_chord_pad(
        rng, ["C2", "G2", "C3", "F3", "G3", "D4"], dur_s=3.2, amp=0.38, attack_s=0.65, release_s=1.35, cutoff_hz=2800.0
    ), 6.35)

    # Opening sparkling sunlit aquatic arpeggio + gentle sonar chimes as sunken hulls pass
    arp_notes = [
        "D4", "A4", "E5", "F4", "C5", "A4", "E4", "A4",
        "Bb3", "F4", "D5", "A4", "C5", "F4", "D4", "A4",
        "F4", "C5", "G5", "A4", "E5", "C5", "G4", "C5",
        "G4", "D5", "F4", "C5", "A4", "E5", "D5", "A4",
    ]
    for i, nm in enumerate(arp_notes):
        ts = 0.06 + i * 0.255
        if ts > 8.35:
            break
        pan = -0.62 + 1.24 * ((i % 4) / 3.0) * (1.0 if (i // 4) % 2 == 0 else -1.0)
        pan = float(np.clip(pan, -0.78, 0.78))
        mix_add(wet, synth_glass_harp(rng, note_hz(nm), dur_s=1.9, amp=0.118, pan=pan), ts)

    # Subtle sonar chimes as sunken hulls glide past (coral/armada)
    for ts, nm, pan in [(1.55, "A5", -0.55), (3.45, "D6", 0.62), (5.20, "C6", -0.45), (6.95, "F5", 0.50)]:
        mix_add(wet, synth_sonar_chime(rng, note_hz(nm), dur_s=2.3, amp=0.135, pan=pan), ts)

    # Soaring sunlit string melody across coral reef & armada
    act1_mel = [
        (0.45, "A3", 2.2, 0.21), (2.45, "F3", 1.8, 0.22), (4.15, "C4", 2.1, 0.24),
        (6.05, "D4", 1.7, 0.23), (7.45, "Bb3", 1.6, 0.20),
    ]
    for ts, nm, dur, amp in act1_mel:
        mix_add(wet, synth_string_note(rng, note_hz(nm), dur, amp=amp, attack_s=0.40, release_s=0.85, brightness=0.85, pan_center=-0.12), ts)

    # Soft opening sub bloom + hull-pass whooshes
    mix_add(imp, synth_sub_drop(rng, f_start=92.0, f_end=36.7, dur_s=1.8, amp=0.40, punch=0.22), 0.0)
    mix_add(dry, synth_portal_whoosh(rng, dur_s=0.85, amp=0.22, metallic=0.22, pan_dir=1.0), 0.05)
    mix_add(dry, synth_portal_whoosh(rng, dur_s=0.85, amp=0.24, metallic=0.35, pan_dir=-1.0), 3.15)
    mix_add(dry, synth_portal_whoosh(rng, dur_s=0.90, amp=0.26, metallic=0.38, pan_dir=1.0), 6.20)

    # =========================================================================
    # ACT 2 (8.5 - 16.5 s): Kelp Cathedral & Whale Pod — Lush Harmonic Swell
    # Gm9 -> Dm9 -> Bbmaj7(#11) -> A7sus4 (space carved for whales!)
    # =========================================================================
    mix_add(wet, synth_chord_pad(
        rng, ["G1", "D2", "Bb2", "F3", "A3"], dur_s=3.4, amp=0.30, attack_s=0.95, release_s=1.4, cutoff_hz=1550.0
    ), 8.2)
    mix_add(wet, synth_choir_chord(
        rng, ["G3", "Bb3", "D4", "A4"], dur_s=4.2, amp=0.14, attack_s=1.1, release_s=1.6, vowel="ooh"
    ), 8.6)
    mix_add(wet, synth_chord_pad(
        rng, ["D2", "A2", "F3", "C4"], dur_s=3.6, amp=0.26, attack_s=0.9, release_s=1.5, cutoff_hz=1350.0
    ), 11.2)
    # Lush warm cathedral swell during interior whale POV (12 - 15.5 s)
    mix_add(wet, synth_choir_chord(
        rng, ["Bb2", "F3", "D4", "E4"], dur_s=4.3, amp=0.18, attack_s=1.0, release_s=1.5, vowel="ooh_to_aah"
    ), 12.1)
    mix_add(wet, synth_string_note(rng, note_hz("D2"), 5.5, amp=0.22, attack_s=0.9, release_s=1.5, brightness=0.45, pan_center=0.0), 10.8)
    mix_add(wet, synth_string_note(rng, note_hz("A2"), 5.0, amp=0.18, attack_s=1.0, release_s=1.4, brightness=0.48, pan_center=-0.2), 11.5)
    mix_add(wet, synth_string_note(rng, note_hz("E4"), 3.2, amp=0.14, attack_s=1.0, release_s=1.3, brightness=0.58, pan_center=0.25), 12.6)
    mix_add(wet, synth_chord_pad(
        rng, ["A1", "E2", "A2", "D3", "E3"], dur_s=3.2, amp=0.28, attack_s=0.8, release_s=1.4, cutoff_hz=1450.0
    ), 14.3)
    # Gentle transition swell into vents
    mix_add(imp, synth_cymbal_swell(rng, dur_s=1.8, amp=0.11, reverse=True, band_lo=1200.0, band_hi=6500.0), 13.75)
    mix_add(imp, synth_timpani_hit(rng, note_hz("D2"), dur_s=2.2, amp=0.30, pan=0.0), 8.5)

    # =========================================================================
    # ACT 3 (15.5 - 25.0 s): Volcanic Vents & Hadal Megacity — Industrial Tension
    # Dm(Phrygian) -> Eb/D -> Bb/D -> A pedal
    # =========================================================================
    mix_add(imp, synth_sub_drop(rng, f_start=115.0, f_end=36.7, dur_s=2.2, amp=0.46, punch=0.26), 15.5)
    mix_add(imp, synth_brass_braam(rng, note_hz("D2"), dur_s=2.8, amp=0.30, detune_scale=1.1), 15.52)

    # Dark pulsing spiccato bass/synth ostinato (15.5 -> 24.8 s)
    ost_pat = [
        ("D2", 0.25), ("D2", 0.25), ("D3", 0.25), ("D2", 0.25),
        ("Eb2", 0.25), ("D2", 0.25), ("F2", 0.25), ("D2", 0.25),
        ("D2", 0.25), ("A2", 0.25), ("Bb2", 0.25), ("A2", 0.25),
        ("G2", 0.25), ("F2", 0.25), ("Eb2", 0.25), ("A1", 0.25),
    ]
    ts = 15.5
    step = 0
    while ts < 24.85:
        nm, dur_step = ost_pat[step % len(ost_pat)]
        accent = 1.0 if (step % 4 == 0) else (0.72 if step % 2 == 0 else 0.56)
        bright = 0.85 if (step % 4 == 0) else 0.52
        mix_add(dry, synth_spiccato_hit(
            rng, note_hz(nm), dur_s=0.23, amp=0.20 * accent, brightness=bright,
            pan=-0.28 if step % 2 == 0 else 0.28
        ), ts)
        ts += dur_step
        step += 1

    # Looming low brass fifths & dark megacity chords
    mix_add(wet, synth_brass_note(rng, note_hz("D2"), 3.2, amp=0.24, attack_s=0.45, release_s=1.0, flare_hz=1400.0, pan_center=-0.25), 18.2)
    mix_add(wet, synth_brass_note(rng, note_hz("A2"), 3.0, amp=0.20, attack_s=0.55, release_s=1.0, flare_hz=1650.0, pan_center=0.25), 18.3)
    mix_add(wet, synth_brass_note(rng, note_hz("Eb2"), 2.8, amp=0.26, attack_s=0.40, release_s=1.1, flare_hz=1550.0, pan_center=0.0), 20.6)
    mix_add(wet, synth_brass_note(rng, note_hz("Bb2"), 2.6, amp=0.22, attack_s=0.45, release_s=1.0, flare_hz=1850.0, pan_center=-0.2), 20.75)
    mix_add(imp, synth_brass_braam(rng, note_hz("D2"), dur_s=2.6, amp=0.26, detune_scale=1.25), 22.8)
    mix_add(wet, synth_chord_pad(
        rng, ["D1", "A1", "F2", "Bb2", "E3"], dur_s=3.4, amp=0.24, attack_s=0.6, release_s=1.6, cutoff_hz=1200.0
    ), 22.3)

    # Taiko/timpani industrial beats
    for tt, nm, g in [(18.5, "D2", 0.34), (20.5, "D2", 0.36), (22.5, "A1", 0.38), (24.5, "D2", 0.34)]:
        mix_add(imp, synth_timpani_hit(rng, note_hz(nm), dur_s=1.8, amp=g, pan=0.12 if tt % 2 else -0.12), tt)

    # =========================================================================
    # ACT 4 (25.0 - 33.5 s): Bioluminescent Leviathan Trench
    # 25.0 - 27.2: Eerie crystalline glass-harp sparkles
    # 27.2 - 28.45: SPINE-TINGLING SUB-BASS ABYSSAL SILENCE!
    # 28.5 - 32.2: Dark dissonant brass/string rumble UNDER Leviathan roar
    # =========================================================================
    mix_add(wet, synth_chord_pad(
        rng, ["D3", "E4", "A4", "C#5"], dur_s=3.1, amp=0.14, attack_s=0.45, release_s=1.5, cutoff_hz=2800.0
    ), 24.95)
    sparkles = [
        (25.05, "F#6", -0.70, 0.115), (25.28, "C#6", 0.58, 0.100), (25.52, "A5", -0.35, 0.110),
        (25.74, "E6", 0.72, 0.105),  (25.98, "D6", -0.58, 0.120), (26.18, "A6", 0.38, 0.088),
        (26.42, "B5", -0.75, 0.105), (26.64, "F#5", 0.45, 0.095), (26.86, "E6", -0.22, 0.090),
        (27.06, "C#6", 0.66, 0.075),
    ]
    for ts, nm, pan, g in sparkles:
        mix_add(wet, synth_glass_harp(rng, note_hz(nm), dur_s=2.8, amp=g, pan=pan), ts)

    # Eerie dropping abyssal void cue at 27.15 s -> SPINE-TINGLING SILENCE DROP (27.3 - 28.45 s)!
    mix_add(imp, synth_sub_drop(rng, f_start=68.0, f_end=26.0, dur_s=1.0, amp=0.26, punch=0.04), 27.05)
    # Ultra-minimal haunting sub-pedal breathing in the dark void (27.3 - 28.5 s)
    mix_add(wet, synth_string_note(rng, note_hz("D1"), 1.6, amp=0.075, attack_s=0.35, release_s=0.6, brightness=0.10, voices=3), 27.30)

    # Subtle menacing contrabass/low-brass cluster under the Leviathan roar (28.55 - 32.3 s)
    mix_add(imp, synth_sub_drop(rng, f_start=94.0, f_end=24.5, dur_s=3.2, amp=0.58, punch=0.25), 28.52)
    mix_add(wet, synth_brass_braam(rng, note_hz("D1") * 2.0, dur_s=3.4, amp=0.34, detune_scale=1.5), 28.58)
    mix_add(wet, synth_string_note(rng, note_hz("Eb2"), 3.6, amp=0.18, attack_s=0.55, release_s=1.2, brightness=0.45, pan_center=-0.5), 28.8)
    mix_add(wet, synth_string_note(rng, note_hz("A2"), 3.6, amp=0.16, attack_s=0.6, release_s=1.2, brightness=0.42, pan_center=0.5), 28.9)

    # Escape shimmer leading out of trench into Spiral Ascent (32.0 - 32.5 s)
    mix_add(wet, synth_glass_harp(rng, note_hz("A5"), dur_s=1.8, amp=0.070, pan=-0.5), 31.85)
    mix_add(wet, synth_glass_harp(rng, note_hz("D6"), dur_s=1.8, amp=0.075, pan=0.5), 32.22)
    mix_add(imp, synth_cymbal_swell(rng, dur_s=1.5, amp=0.15, reverse=True, band_lo=1500.0, band_hi=8500.0), 31.15)

    # =========================================================================
    # ACT 5 (32.5 - 37.5 s): Spiral Ascent — Accelerating Zimmer Crescendo
    # Dm -> F/A -> G/B -> Csus4 -> A/C# -> BREATH DIP (~37.05 - 37.48 s)!
    # =========================================================================
    # Driving accelerating spiccato ostinato (rate climbs smoothly from 32.50 -> 37.06!)
    ascent_pitches = ["D2", "D2", "A2", "D3", "F2", "F2", "C3", "F3", "G2", "G2", "D3", "G3", "A2", "A2", "E3", "A3"]
    ts = 32.50
    idx = 0
    while ts < 37.06:
        prog = (ts - 32.50) / 4.56
        dt = 0.23 - 0.095 * (prog ** 1.15)  # Accelerates dramatically!
        nm = ascent_pitches[min(len(ascent_pitches) - 1, int(prog * 4) * 4 + (idx % 4))]
        g = (0.16 + 0.21 * prog) * (1.0 if idx % 2 == 0 else 0.78)
        mix_add(dry, synth_spiccato_hit(
            rng, note_hz(nm), dur_s=max(0.11, dt * 0.92), amp=g, brightness=0.72 + 0.68 * prog,
            pan=-0.38 if idx % 2 == 0 else 0.38
        ), ts)
        # Double octave high driving pulse in last 2.0 s
        if prog > 0.50:
            mix_add(dry, synth_spiccato_hit(
                rng, note_hz(nm) * 2.0, dur_s=max(0.10, dt * 0.8), amp=g * 0.55 * (prog - 0.45), brightness=1.2,
                pan=0.45 if idx % 2 == 0 else -0.45
            ), ts)
        ts += dt
        idx += 1

    # Rising triumphant French horn / brass tension crescendo (aligned to 32.5 -> 37.1 s)
    ascent_brass = [
        (32.50, ["D2", "A2", "D3"], 1.55, 0.21, 1550.0),
        (33.80, ["F2", "C3", "F3"], 1.50, 0.25, 2050.0),
        (35.10, ["G2", "D3", "G3", "B3"], 1.40, 0.30, 2650.0),
        (36.25, ["A2", "E3", "A3", "D4"], 1.05, 0.36, 3500.0),
    ]
    for st_t, nms, d_s, amp_s, fl in ascent_brass:
        sc = amp_s / np.sqrt(len(nms))
        for k, nm in enumerate(nms):
            p = -0.45 + 0.90 * (k / max(1, len(nms) - 1))
            mix_add(wet, synth_brass_note(
                rng, note_hz(nm), d_s, amp=sc, attack_s=0.22, release_s=0.28, flare_hz=fl, pan_center=p, drive=1.55
            ), st_t)

    # Soaring ascending choir & strings riser
    mix_add(wet, synth_choir_chord(
        rng, ["D3", "A3", "D4", "F4", "A4"], dur_s=4.55, amp=0.22, attack_s=1.8, release_s=0.22, vowel="ooh_to_aah"
    ), 32.55)
    mix_add(wet, synth_string_note(rng, note_hz("A4"), 2.9, amp=0.14, attack_s=1.2, release_s=0.25, brightness=0.88, pan_center=-0.25), 34.25)
    mix_add(wet, synth_string_note(rng, note_hz("D5"), 1.85, amp=0.18, attack_s=0.70, release_s=0.20, brightness=0.95, pan_center=0.25), 35.30)

    # Accelerating timpani heartbeat into suspended cymbal swell climaxing at 37.08 s (before breath dip!)
    for tt, nm, g in [(32.50, "D2", 0.28), (33.80, "F2", 0.32), (35.10, "G2", 0.36), (36.05, "A2", 0.40), (36.55, "A2", 0.44), (36.88, "D2", 0.48)]:
        mix_add(imp, synth_timpani_hit(rng, note_hz(nm), dur_s=1.2, amp=g, pan=0.0), tt)
    mix_add(imp, synth_cymbal_swell(rng, dur_s=2.45, amp=0.26, reverse=True, band_lo=1600.0, band_hi=11500.0), 34.72)

    # ABYSSAL VOID DROP (27.20 - 28.45 s) & BREATH DIP (37.04 - 37.48 s)!
    drama_env = smooth_curve(t, [
        (0.0, 1.0),
        (26.95, 1.0), (27.28, 0.22), (28.42, 0.16), (28.52, 1.0),
        (36.96, 1.0), (37.10, 0.08), (37.44, 0.05), (37.50, 1.0),
        (45.0, 1.0),
    ])
    wet *= drama_env[:, None]
    dry *= drama_env[:, None]
    imp *= drama_env[:, None]

    # =========================================================================
    # ACT 6 (37.5 - 45.0 s): THE BREACH & Golden Sunset Finale (D MAJOR!!)
    # Monumental Hans-Zimmer-style sunset brass, strings, choir & sunlit bells
    # =========================================================================
    # Exact t = 37.500 s: EXPLOSIVE D-MAJOR IMPACT!
    mix_add(imp, synth_sub_drop(rng, f_start=148.0, f_end=36.7, dur_s=3.4, amp=0.68, punch=0.35), BREACH_TIME)
    mix_add(imp, synth_timpani_hit(rng, note_hz("D2"), dur_s=3.2, amp=0.52, pan=-0.18), BREACH_TIME)
    mix_add(imp, synth_timpani_hit(rng, note_hz("A2"), dur_s=2.8, amp=0.36, pan=0.22), BREACH_TIME + 0.012)
    mix_add(imp, synth_cymbal_swell(rng, dur_s=3.6, amp=0.24, reverse=False, band_lo=2200.0, band_hi=14000.0), BREACH_TIME)

    # Heroic progression: Dmaj(add9) -> A/C# -> Bm9 -> Gmaj7 -> Dmaj9 FINAL CHORD!
    def _epic_chord(ts_c: float, dur_c: float, brass_nms: list[str], str_nms: list[str],
                    choir_nms: list[str], b_amp: float, s_amp: float, c_amp: float,
                    att_s: float = 0.24, rel_s: float = 1.4, flare: float = 4800.0) -> None:
        sb = b_amp / np.sqrt(max(1, len(brass_nms)))
        for k, nm in enumerate(brass_nms):
            p = -0.68 + 1.36 * (k / max(1, len(brass_nms) - 1))
            mix_add(wet, synth_brass_note(
                rng, note_hz(nm), dur_c, amp=sb, attack_s=att_s, release_s=rel_s,
                voices=5, detune_cents=9.5, flare_hz=flare, pan_center=p, pan_width=0.35, scoop_cents=-14.0, drive=1.55
            ), ts_c)
        ss = s_amp / np.sqrt(max(1, len(str_nms)))
        for k, nm in enumerate(str_nms):
            p = -0.80 + 1.60 * (k / max(1, len(str_nms) - 1))
            mix_add(wet, synth_string_note(
                rng, note_hz(nm), dur_c, amp=ss, attack_s=att_s * 1.15, release_s=rel_s * 1.05,
                brightness=0.92, voices=6, detune_cents=11.0, pan_center=p, pan_width=0.35
            ), ts_c)
        if choir_nms:
            mix_add(wet, synth_choir_chord(
                rng, choir_nms, dur_s=dur_c, amp=c_amp, attack_s=att_s * 1.35, release_s=rel_s, vowel="aah"
            ), ts_c)

    # 37.50: Dmaj(add9) explosion!
    _epic_chord(
        BREACH_TIME, 2.15,
        ["D2", "A2", "D3", "F#3", "A3", "E4"],
        ["D2", "D3", "A3", "F#4", "A4", "D5"],
        ["D3", "F#3", "A3", "D4", "E4"],
        b_amp=0.58, s_amp=0.44, c_amp=0.22, att_s=0.10, rel_s=0.75, flare=5200.0
    )
    # 39.20: Soaring lift -> A/C# -> Gmaj7 sunlit glide
    _epic_chord(
        39.18, 2.20,
        ["C#2", "A2", "E3", "A3", "C#4", "E4"],
        ["C#3", "A3", "E4", "A4", "C#5", "E5"],
        ["C#3", "A3", "E4", "A4"],
        b_amp=0.52, s_amp=0.42, c_amp=0.20, att_s=0.28, rel_s=0.85, flare=4600.0
    )
    # 40.95 -> 45.00: UNFORGETTABLE HANS-ZIMMER SUNSET FINAL CHORD (Dmaj9!)
    # Blooming cleanly across the ABYSSAL EXPRESS title (41.0 - 45.0 s)
    mix_add(imp, synth_sub_drop(rng, f_start=110.0, f_end=36.7, dur_s=3.6, amp=0.50, punch=0.18), 40.95)
    mix_add(imp, synth_timpani_hit(rng, note_hz("D2"), dur_s=3.4, amp=0.42, pan=0.0), 40.95)
    mix_add(imp, synth_cymbal_swell(rng, dur_s=3.5, amp=0.14, reverse=False, band_lo=3000.0, band_hi=14000.0), 40.95)
    _epic_chord(
        40.95, 4.05,
        ["D2", "A2", "D3", "F#3", "A3", "D4", "E4", "F#4"],
        ["D2", "A2", "F#3", "A3", "D4", "F#4", "A4", "C#5", "E5"],
        ["D3", "F#3", "A3", "C#4", "E4", "A4"],
        b_amp=0.66, s_amp=0.50, c_amp=0.25, att_s=0.26, rel_s=1.45, flare=5400.0
    )

    # Golden shimmering high bells + airy sunlit violin harmonics over the title card (41.0 - 44.5 s)
    mix_add(wet, synth_string_note(rng, note_hz("A5"), 3.8, amp=0.12, attack_s=0.45, release_s=1.35, brightness=0.98, pan_center=-0.35), 41.05)
    mix_add(wet, synth_string_note(rng, note_hz("F#5"), 3.8, amp=0.13, attack_s=0.45, release_s=1.35, brightness=0.98, pan_center=0.35), 41.05)
    for ts_b, nm, pan in [(41.08, "D6", -0.58), (41.52, "F#6", 0.62), (42.05, "E6", -0.32), (42.65, "A6", 0.45)]:
        mix_add(wet, synth_glass_harp(rng, note_hz(nm), dur_s=3.0, amp=0.095, pan=pan), ts_b)

    return wet, dry, imp


def apply_cues(
    rng: np.random.Generator,
    cues: list[dict],
    wet_bus: np.ndarray,
    dry_bus: np.ndarray,
    imp_bus: np.ndarray,
    foley_bus: np.ndarray,
) -> int:
    """Accent exact visual cues from src/film/cues.js / out/cues.json cleanly without double-slamming."""
    applied = 0
    for cue in cues:
        ct = float(cue.get("t", -1.0))
        ctype = str(cue.get("type", "")).lower()
        strength = float(np.clip(cue.get("strength", 0.7), 0.1, 1.5))
        if ct < 0.0 or ct > 44.9:
            continue

        # Already scored structurally by compose_score() / foley generators: skip redundant slams
        if ctype in (
            "film_start", "coral_entry", "kelp_entry", "vents_entry", "leviathan_entry",
            "ascent_entry", "breach_impact", "title_reveal", "final_resolve", "title_fade_out",
            "leviathan_roar_low", "cut_leviathan_pov", "sub_sonar_ping",
        ):
            continue

        if ctype in ("maglev_whoosh", "galleon_pass", "reef_rush", "canopy_dive", "whip_exit_cabin", "coil_flyby"):
            pan_d = 1.0 if (applied % 2 == 0) else -1.0
            amp = 0.24 * strength if ctype in ("whip_exit_cabin", "coil_flyby", "galleon_pass") else 0.15 * strength
            metal = 0.65 if ctype in ("whip_exit_cabin", "galleon_pass") else 0.25
            mix_add(dry_bus, synth_portal_whoosh(rng, dur_s=0.72, amp=amp, metallic=metal, pan_dir=pan_d), ct - 0.24)
            applied += 1
        elif ctype in ("gantry_whoosh_1", "gantry_whoosh_2"):
            pan_d = -1.0 if ctype.endswith("1") else 1.0
            mix_add(dry_bus, synth_portal_whoosh(rng, dur_s=0.58, amp=0.14 * strength, metallic=0.80, pan_dir=pan_d), ct - 0.18)
            applied += 1
        elif ctype in ("cut_dreadnought", "cut_cabin_pov", "cut_megacity", "cut_refinery"):
            mix_add(imp_bus, synth_timpani_hit(rng, note_hz("D2"), dur_s=1.1, amp=0.16 * strength, pan=0.0), ct)
            applied += 1
        elif ctype in ("cut_breach_surface",):
            # Subtle suction tension tick right at 37.20 s (during breath dip!)
            mix_add(wet_bus, synth_sonar_chime(rng, note_hz("D5"), dur_s=0.45, amp=0.032 * strength, pan=0.0), ct)
            applied += 1
        elif ctype in ("jelly_chime",):
            mix_add(wet_bus, synth_glass_harp(rng, note_hz("E6"), dur_s=2.4, amp=0.085 * strength, pan=-0.45), ct)
            applied += 1
        elif ctype in ("leviathan_eye_lock",):
            mix_add(imp_bus, synth_sub_drop(rng, f_start=95.0, f_end=26.0, dur_s=1.9, amp=0.28 * strength, punch=0.22), ct)
            applied += 1
        elif ctype in ("heartbeat_surge",):
            # Double lub-dub sub heartbeat right before whip-out!
            mix_add(imp_bus, synth_sub_drop(rng, f_start=82.0, f_end=34.0, dur_s=0.42, amp=0.30 * strength, punch=0.24), ct)
            mix_add(imp_bus, synth_sub_drop(rng, f_start=72.0, f_end=30.0, dur_s=0.38, amp=0.22 * strength, punch=0.18), ct + 0.19)
            applied += 1
        elif ctype in ("magma_plume", "lava_fissure_flare", "descent_drop"):
            mix_add(imp_bus, synth_sub_drop(rng, f_start=88.0, f_end=32.0, dur_s=1.4, amp=0.22 * strength, punch=0.14), ct)
            applied += 1
        elif ctype in ("sunbeam_swell", "fish_scatter"):
            p = -0.5 if ctype == "sunbeam_swell" else 0.5
            mix_add(wet_bus, synth_glass_harp(rng, note_hz("A5" if ctype == "sunbeam_swell" else "D6"), dur_s=1.7, amp=0.055 * strength, pan=p), ct)
            applied += 1
        elif ctype in ("wreck_hull_creak", "pressure_build"):
            mix_add(wet_bus, synth_sonar_ping(rng, freq=920.0 if ctype == "wreck_hull_creak" else 1240.0, dur_s=1.8, amp=0.05 * strength, pan=-0.55, echoes=1), ct)
            applied += 1
        elif ctype in ("turbine_spool", "spiral_accel", "surface_rush_riser", "abyss_drop_riser"):
            mix_add(imp_bus, synth_cymbal_swell(rng, dur_s=0.95, amp=0.075 * strength, reverse=True, band_lo=1600.0, band_hi=9000.0), max(0.0, ct - 0.15))
            applied += 1
        elif ctype in ("spray_roar", "skybridge_release", "harbor_pullback", "harbor_horizon_swell"):
            mix_add(wet_bus, synth_glass_harp(rng, note_hz("F#6" if "harbor" in ctype else "A5"), dur_s=2.2, amp=0.048 * strength, pan=0.45), ct)
            applied += 1
        elif any(k in ctype for k in ("whoosh", "pass", "portal", "cut")):
            mix_add(dry_bus, synth_portal_whoosh(rng, dur_s=0.68, amp=0.14 * strength, metallic=0.4, pan_dir=1.0), ct - 0.22)
            applied += 1
        elif any(k in ctype for k in ("sonar", "ping", "chime")):
            mix_add(wet_bus, synth_sonar_ping(rng, freq=1480.0, dur_s=2.4, amp=0.10 * strength, pan=0.35, echoes=2), ct)
            applied += 1
        elif any(k in ctype for k in ("roar", "impact", "boom")):
            mix_add(imp_bus, synth_sub_drop(rng, f_start=100.0, f_end=30.0, dur_s=1.6, amp=0.22 * strength), ct)
            applied += 1
    return applied
