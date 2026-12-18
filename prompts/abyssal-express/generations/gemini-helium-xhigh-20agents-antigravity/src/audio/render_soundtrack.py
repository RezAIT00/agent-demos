"""Render and master the 45.000 s 48 kHz stereo soundtrack for ABYSSAL EXPRESS.

Usage:
  python -m src.audio.render_soundtrack --out out/soundtrack.wav --ceiling -1.8 --verify-aac
  python -m src.audio.render_soundtrack --cues out/cues.json --out out/soundtrack.wav --ceiling -1.8 --verify-aac
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import subprocess
import tempfile
import time
from pathlib import Path

import numpy as np

from .dsp import (
    BREACH_TIME,
    DURATION,
    N_SAMPLES,
    SR,
    biquad_highshelf,
    biquad_lowshelf,
    biquad_peaking,
    clamp_db,
    convolve_stereo,
    db_to_lin,
    dynamic_lp,
    hp,
    make_reverb_ir,
    smooth_curve,
    soft_sat,
    sos_filter,
    time_axis,
    train_speed_profile,
    true_peak_limiter,
)
from .foley import (
    synth_ambient_ocean,
    synth_breach_and_air,
    synth_leviathan,
    synth_maglev_system,
    synth_rib_whooshes,
    synth_seabirds,
    synth_volcanic_vents,
    synth_whale_pod,
)
from .score import apply_cues, compose_score


def write_wav_24bit(path: Path, st: np.ndarray) -> None:
    """Write exact float64 (N, 2) stereo array to 48 kHz 24-bit PCM WAV via ffmpeg."""
    path.parent.mkdir(parents=True, exist_ok=True)
    # Clamp strictly inside [-1, 1] before float32 pipe
    arr = np.clip(st, -0.999999, 0.999999).astype("<f4", copy=False)
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "pipe:0",
        "-c:a", "pcm_s24le", "-t", f"{DURATION:.6f}",
        str(path),
    ]
    proc = subprocess.run(cmd, input=arr.tobytes(), capture_output=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg WAV write failed: {proc.stderr.decode('utf-8', 'replace')}")


def measure_ebur128(path: Path) -> dict[str, float]:
    """Measure ITU-R BS.1770 integrated LUFS, LRA, and True Peak (dBTP) via ffmpeg ebur128."""
    cmd = [
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
        "-af", "ebur128=peak=true:framelog=quiet",
        "-f", "null", "-",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    txt = proc.stderr + "\n" + proc.stdout

    def _find(pat: str, default: float = float("nan")) -> float:
        m = re.search(pat, txt)
        return float(m.group(1)) if m else default

    return {
        "lufs": _find(r"Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+)\s*LUFS"),
        "lra": _find(r"Loudness range:\s*\n\s*LRA:\s*(-?[\d.]+)\s*LU"),
        "true_peak": _find(r"True peak:\s*\n\s*Peak:\s*(-?[\d.]+)\s*dBFS"),
    }


def probe_media(path: Path) -> dict[str, str]:
    cmd = [
        "ffprobe", "-v", "error",
        "-select_streams", "a:0",
        "-show_entries", "stream=codec_name,sample_rate,channels,duration",
        "-show_entries", "format=duration",
        "-of", "json",
        str(path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=True)
    data = json.loads(proc.stdout)
    st = (data.get("streams") or [{}])[0]
    fmt = data.get("format") or {}
    return {
        "codec": str(st.get("codec_name", "")),
        "sample_rate": str(st.get("sample_rate", "")),
        "channels": str(st.get("channels", "")),
        "duration": str(st.get("duration") or fmt.get("duration", "")),
    }


def verify_aac_encode(wav_path: Path) -> dict[str, float]:
    """Encode a temporary 256k AAC, measure ebur128 stats, and delete it immediately."""
    fd, tmp_name = tempfile.mkstemp(prefix="_tmp_abyssal_", suffix=".m4a", dir=str(wav_path.parent))
    os.close(fd)
    tmp_path = Path(tmp_name)
    try:
        cmd = [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(wav_path),
            "-c:a", "aac", "-b:a", "256k", "-ar", str(SR), "-ac", "2",
            str(tmp_path),
        ]
        proc = subprocess.run(cmd, capture_output=True, check=False)
        if proc.returncode != 0:
            raise RuntimeError(f"AAC encode failed: {proc.stderr.decode('utf-8', 'replace')}")
        stats = measure_ebur128(tmp_path)
        return stats
    finally:
        if tmp_path.exists():
            tmp_path.unlink()


def act_rms_report(st: np.ndarray) -> list[tuple[str, float, float]]:
    windows = [
        ("0.0-8.5 Coral", 0.0, 8.5),
        ("8.5-12.0 Kelp Ext", 8.5, 12.0),
        ("12.0-15.5 Cabin Whales", 12.0, 15.5),
        ("15.5-16.5 Vents Entry", 15.5, 16.5),
        ("16.5-25.0 Vents/City", 16.5, 25.0),
        ("25.0-27.2 Biolum Spark", 25.0, 27.2),
        ("27.2-28.4 Abyss Void", 27.2, 28.4),
        ("28.5-32.0 Leviathan", 28.5, 32.0),
        ("33.5-37.0 Ascent", 33.5, 37.0),
        ("37.1-37.45 Breath Dip", 37.10, 37.45),
        ("37.5-40.8 Breach/Sky", 37.5, 40.8),
        ("41.0-45.0 Title Chord", 41.0, 45.0),
    ]
    rows = []
    for label, t0, t1 in windows:
        seg = st[int(t0 * SR): int(t1 * SR)]
        rms = float(np.sqrt(np.mean(seg * seg)))
        pk = float(np.max(np.abs(seg)))
        rows.append((label, clamp_db(rms), clamp_db(pk)))
    return rows


def render_mix(seed: int, cues_path: Path | None) -> tuple[np.ndarray, int]:
    rng = np.random.default_rng(seed)
    t = time_axis(N_SAMPLES)
    speed_01, depth_m = train_speed_profile(t)

    print("[audio] Composing 6-act theatrical score...")
    score_wet, score_dry, imp_bus = compose_score(rng, t)

    print("[audio] Synthesizing hydrophone, maglev, whales, vents, Leviathan, breach & seabirds...")
    maglev = synth_maglev_system(rng, t, speed_01, depth_m)
    ribs = synth_rib_whooshes(rng, t, speed_01)
    ocean = synth_ambient_ocean(rng, t)
    whales = synth_whale_pod(rng)
    vents = synth_volcanic_vents(rng, t)
    leviathan, lev_side = synth_leviathan(rng)
    breach_air = synth_breach_and_air(rng, t)
    birds = synth_seabirds(rng)

    # Apply Agent 18 cues if provided
    n_cues = 0
    if cues_path and cues_path.exists():
        cues = json.loads(cues_path.read_text(encoding="utf-8"))
        if isinstance(cues, list):
            n_cues = apply_cues(rng, cues, score_wet, score_dry, imp_bus, breach_air)
            print(f"[audio] Applied {n_cues} cue-synced accents from {cues_path} ({len(cues)} total cues).")

    # =========================================================================
    # ACOUSTIC PERSPECTIVE & REVERB ROUTING
    # =========================================================================
    print("[audio] Building stereo IRs & dynamic underwater/cabin/open-air acoustics...")
    ir_under = make_reverb_ir(
        rng, rt60_s=3.4, predelay_ms=26.0, damp_hz=2350.0, hp_hz=90.0,
        early_reflections=[(22.0, 0.25, -0.6), (39.0, 0.22, 0.65), (67.0, 0.16, -0.3)],
        density_fade_ms=55.0,
    )
    ir_cabin = make_reverb_ir(
        rng, rt60_s=0.38, predelay_ms=7.0, damp_hz=3100.0, hp_hz=140.0,
        early_reflections=[(9.0, 0.40, -0.7), (14.0, 0.36, 0.7), (21.0, 0.22, 0.0)],
        density_fade_ms=10.0,
    )
    ir_sky = make_reverb_ir(
        rng, rt60_s=2.45, predelay_ms=20.0, damp_hz=8600.0, hp_hz=120.0,
        early_reflections=[(18.0, 0.18, -0.8), (29.0, 0.15, 0.8), (47.0, 0.11, -0.35)],
        density_fade_ms=30.0,
    )

    # Interior glass cabin envelope (12.0 - 15.5 s) & instant breach mask (t >= 37.500 s)
    cabin_w = smooth_curve(t, [
        (0.0, 0.0), (11.65, 0.0), (12.10, 1.0), (15.30, 1.0), (15.70, 0.0), (45.0, 0.0)
    ])
    # Instantaneous shift from muffled underwater to wide-open sky at 37.500 s!
    air_mask = np.where(t >= BREACH_TIME, 1.0, 0.0)
    # Tiny 20 ms transition at 37.500 s for zero zipper click while feeling instantaneous
    tr_n = int(0.025 * SR)
    tr_i = int(BREACH_TIME * SR)
    air_mask[tr_i: tr_i + tr_n] = np.linspace(0.0, 1.0, tr_n)
    under_mask = 1.0 - air_mask

    # Gentle sidechain duck of musical score during colossal Leviathan roar (keeps roar gigantic!)
    lev_duck = 1.0 - 0.38 * lev_side
    score_wet *= lev_duck[:, None]
    score_dry *= lev_duck[:, None]

    # Dynamic low-pass on exterior aquatic/whale layers for muffled glass-dome cabin acoustics!
    # Underwater open ~14 kHz; inside cabin ~2.05 kHz; breath dip ~900 Hz; breach open air 22 kHz!
    ext_cutoff = (
        13500.0 * (1.0 - cabin_w)
        + 2150.0 * cabin_w
    )
    # Slight deeper underwater warmth in Vents / Abyssal Void
    depth_warm = smooth_curve(t, [
        (0.0, 1.0), (15.5, 0.85), (25.0, 0.96), (27.15, 0.42), (28.5, 0.80), (32.5, 0.85), (37.0, 1.0), (37.45, 0.14), (37.50, 1.0), (45.0, 1.0)
    ])
    ext_cutoff = np.where(t < BREACH_TIME, np.clip(ext_cutoff * depth_warm, 650.0, 20000.0), 22000.0)
    ext_aq = ocean + vents * 0.92 + whales * 0.95
    ext_aq_filt = dynamic_lp(ext_aq, ext_cutoff, block=512, order=2)
    # Cabin dome resonance warmth during 12 - 15.5 s
    dome_warm = sos_filter(ext_aq_filt, biquad_peaking(165.0, 3.2, q=1.5))
    ext_aq_final = ext_aq_filt * (1.0 - cabin_w[:, None]) + dome_warm * cabin_w[:, None]

    # Gentle score/foley breath-dip LPF right before breach (37.05 - 37.48 s)
    score_cut = np.where(
        t < BREACH_TIME,
        np.interp(t, [0.0, 11.9, 12.2, 15.4, 16.0, 36.98, 37.40, 37.49], [16000.0, 14000.0, 7500.0, 7500.0, 14000.0, 18000.0, 1100.0, 1100.0]),
        22000.0,
    )
    score_wet_f = dynamic_lp(score_wet, score_cut, block=512, order=2)

    # Anti-harshness surgical polish on train foley so brass/whales/gulls stay silky
    train_bus = maglev + ribs
    train_bus = sos_filter(train_bus, biquad_peaking(3400.0, -2.5, q=1.5))

    # Build Reverb Sends
    send_under_src = score_wet_f * 0.56 + whales * 0.48 + vents * 0.20 + leviathan * 0.32
    send_cabin_src = (whales * 0.35 + train_bus * 0.22 + score_wet_f * 0.16) * cabin_w[:, None]
    send_sky_src = (score_wet_f * 0.50 + birds * 0.65 + imp_bus * 0.20) * air_mask[:, None]

    rev_under = convolve_stereo(send_under_src, ir_under) * under_mask[:, None]
    rev_cabin = convolve_stereo(send_cabin_src, ir_cabin)
    rev_sky = convolve_stereo(send_sky_src, ir_sky)

    # Slight extra dark abyssal duck on underwater reverb during Void (27.2-28.45) & Breath Dip (37.1-37.48)
    rev_dip = smooth_curve(t, [
        (0.0, 1.0),
        (26.95, 1.0), (27.28, 0.16), (28.42, 0.12), (28.52, 1.0),
        (36.96, 1.0), (37.12, 0.08), (37.46, 0.05), (37.50, 1.0),
        (45.0, 1.0),
    ])
    rev_under *= rev_dip[:, None]
    # Trim cabin whale peak ~-1.2 dB so Coral -> Cabin -> Leviathan -> Breach blooms monotonically!
    whale_trim = smooth_curve(t, [(0.0, 1.0), (11.8, 1.0), (12.2, 0.85), (15.3, 0.85), (15.7, 1.0), (45.0, 1.0)])
    ext_aq_final *= whale_trim[:, None]
    # Extra hush on ambient ocean during Void (27.2-28.45) & Breath Dip (37.1-37.48)
    aq_dip = smooth_curve(t, [
        (0.0, 1.0),
        (26.95, 1.0), (27.28, 0.25), (28.42, 0.22), (28.55, 1.0),
        (36.96, 1.0), (37.12, 0.14), (37.45, 0.10), (37.50, 1.0),
        (45.0, 1.0),
    ])
    ext_aq_final *= aq_dip[:, None]

    # Combine all buses carefully balanced for IMAX dynamic range!
    mix = (
        score_wet_f * 0.90
        + score_dry * 0.85
        + imp_bus * 0.92
        + train_bus * 0.88
        + ext_aq_final * 0.84
        + leviathan * 0.96
        + breach_air * 0.92
        + birds * 0.82
        + rev_under * 0.38
        + rev_cabin * 0.30
        + rev_sky * 0.42
    )

    # =========================================================================
    # MASTER POLISH, TONAL BALANCE & CLEAN EDGES
    # =========================================================================
    # Clean sub-24 Hz HPF to remove DC/ultra-sub eating headroom (keeps 27-40 Hz Leviathan roar intact!)
    mix = hp(mix, 24.0, order=2)
    # Gentle musical mastering EQ: warm low end, silky air shimmer post-breach, zero upper-mid glare
    mix = sos_filter(mix, biquad_lowshelf(85.0, 1.0, q=0.7))
    mix = sos_filter(mix, biquad_peaking(3600.0, -1.2, q=1.2))
    # Subtle open-air sheen only after breach!
    air_eq = sos_filter(mix, biquad_highshelf(6800.0, 1.8, q=0.7))
    mix = mix * (1.0 - air_mask[:, None]) + air_eq * air_mask[:, None]

    # Micro fade-in (12 ms) so zero click on frame 0 while preserving immediate maglev/chord entry
    fi = int(0.012 * SR)
    mix[:fi] *= (0.5 - 0.5 * np.cos(np.linspace(0.0, math.pi, fi)))[:, None]
    # Graceful golden fade-out across final 0.55 s (44.45 -> 45.00 s)
    fo = int(0.55 * SR)
    mix[-fo:] *= (0.5 + 0.5 * np.cos(np.linspace(0.0, math.pi, fo)))[:, None]

    # Gentle master bus analog glue
    mix = soft_sat(mix, drive=1.08)

    # Exact sample length guarantee
    assert mix.shape == (N_SAMPLES, 2), f"Unexpected shape {mix.shape}"
    return mix, n_cues


def master_to_lufs(
    raw_mix: np.ndarray,
    out_path: Path,
    target_lufs: float = -14.0,
    ceiling_db: float = -1.8,
) -> tuple[np.ndarray, dict[str, float]]:
    """Closed-loop ITU-R BS.1770 LUFS + 4x oversampled true-peak mastering."""
    # Pre-normalize conservatively to ~-15 LUFS region based on RMS
    rms = float(np.sqrt(np.mean(raw_mix * raw_mix))) + 1e-12
    gain_db = -14.5 - clamp_db(rms)
    # Apply mild crest control before iterative trim
    best_mix = raw_mix * db_to_lin(gain_db)
    best_stats: dict[str, float] = {}

    for it in range(5):
        limited, tp_db = true_peak_limiter(best_mix, ceiling_db=ceiling_db, attack_ms=1.8, release_ms=125.0)
        write_wav_24bit(out_path, limited)
        stats = measure_ebur128(out_path)
        lufs = stats["lufs"]
        err = target_lufs - lufs
        print(f"[master] pass {it + 1}: gain={gain_db:+.2f} dB -> {lufs:.2f} LUFS, LRA={stats['lra']:.2f} LU, TP={stats['true_peak']:.2f} dBTP (4x={tp_db:.2f})")
        best_stats = stats
        if abs(err) <= 0.10:
            return limited, stats
        # Gentle makeup step (slightly over-compensate when limiter absorbs peaks)
        step = np.clip(err * 1.12, -6.0, 6.0)
        gain_db += step
        best_mix = raw_mix * db_to_lin(gain_db)

    return limited, best_stats


def main() -> None:
    parser = argparse.ArgumentParser(description="Synthesize ABYSSAL EXPRESS 45 s soundtrack.")
    parser.add_argument("--cues", type=Path, default=None, help="Optional path to out/cues.json from Agent 18.")
    parser.add_argument("--out", type=Path, default=Path("out/soundtrack.wav"), help="Output WAV path.")
    parser.add_argument("--target-lufs", type=float, default=-14.0, help="Target integrated LUFS.")
    parser.add_argument("--ceiling", type=float, default=-1.8, help="WAV true-peak ceiling in dBTP (safe for AAC).")
    parser.add_argument("--seed", type=int, default=20261218, help="Deterministic RNG seed.")
    parser.add_argument("--verify-aac", action="store_true", help="Test-encode 256k AAC, measure ebur128, then delete temp file.")
    args = parser.parse_args()

    t0 = time.perf_counter()
    cues_path = args.cues
    if cues_path is None:
        default_cues = Path("out/cues.json")
        if default_cues.exists():
            cues_path = default_cues

    raw_mix, n_cues = render_mix(args.seed, cues_path)
    final_mix, wav_stats = master_to_lufs(raw_mix, args.out, target_lufs=args.target_lufs, ceiling_db=args.ceiling)
    probe = probe_media(args.out)

    print("\n=== PER-ACT DYNAMICS (RMS / Peak dBFS) ===")
    for label, r_db, p_db in act_rms_report(final_mix):
        print(f"  {label:24s}  RMS {r_db:6.2f} dB  |  Peak {p_db:6.2f} dB")

    print("\n=== WAV VERIFICATION ===")
    print(f"  File:        {args.out}")
    print(f"  Format:      {probe['codec']}, {probe['sample_rate']} Hz, {probe['channels']} ch")
    print(f"  Duration:    {float(probe['duration']):.6f} s")
    print(f"  Loudness:    {wav_stats['lufs']:.2f} LUFS (target {args.target_lufs:.2f})")
    print(f"  LRA:         {wav_stats['lra']:.2f} LU")
    print(f"  True Peak:   {wav_stats['true_peak']:.2f} dBTP (ceiling {args.ceiling:.2f})")
    print(f"  Cues synced: {n_cues}")

    if args.verify_aac:
        aac_stats = verify_aac_encode(args.out)
        print("\n=== TEMP 256k AAC CHECK (DELETED) ===")
        print(f"  AAC Loudness:  {aac_stats['lufs']:.2f} LUFS")
        print(f"  AAC LRA:       {aac_stats['lra']:.2f} LU")
        print(f"  AAC True Peak: {aac_stats['true_peak']:.2f} dBTP")

    print(f"\n[audio] Done in {time.perf_counter() - t0:.2f} s.")


if __name__ == "__main__":
    main()
