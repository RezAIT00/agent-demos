"""Master render & verification pipeline for FIRST LIGHT soundtrack.

Synthesizes Score + SFX stems in 48 kHz stereo float64, applies dynamic
transient carving, master EQ/glue/true-peak limiting, calibrates integrated
loudness to -14.0 LUFS (true peak <= -1.3 dBTP), writes 24-bit PCM WAV
(`out/soundtrack.wav`, exact 40.000 s = 1,920,000 samples), and verifies
via `ffmpeg -af ebur128=peak=true` plus detailed spectral/beat diagnostics.

Usage:
  python src/audio/render.py
  python src/audio/render.py --cues out/cues.json --out out/soundtrack.wav
  python src/audio/render.py --preview   (uses beat-sheet fallback cues)
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from scipy import signal

# Ensure sibling imports work when invoked from repo root
sys.path.insert(0, str(Path(__file__).resolve().parent))

from dsp import (
    DURATION,
    N_SAMPLES,
    SR,
    apply_eq,
    db_to_lin,
    glue_compressor,
    lin_to_db,
    measure_true_peak_db,
    mono_sub_crossover,
    smoothstep,
    soft_clip,
    sos_bandpass,
    sos_highpass,
    sos_lowpass,
    true_peak_limiter,
)
from score import render_score
from sfx import render_sfx

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CUES = ROOT / "out" / "cues.json"
DEFAULT_OUT = ROOT / "out" / "soundtrack.wav"


def fallback_beat_cues() -> list[dict]:
    """Deterministic beat-sheet fallback cues matching CONTRACT.md for early testing."""
    return [
        {"t": 0.15, "type": "weld", "strength": 1.0, "pan": 0.06},
        {"t": 1.35, "type": "weld", "strength": 0.95, "pan": -0.04},
        {"t": 2.45, "type": "weld", "strength": 0.9, "pan": 0.08},
        {"t": 5.0, "type": "reveal", "strength": 1.0},
        {"t": 13.0, "type": "assembly", "strength": 1.0},
        {"t": 14.1, "type": "lock", "strength": 0.92, "pan": -0.58},
        {"t": 15.6, "type": "passby", "strength": 0.88, "dir": 1, "dur": 1.15},
        {"t": 16.4, "type": "lock", "strength": 1.0, "pan": 0.52},
        {"t": 17.9, "type": "lock", "strength": 0.94, "pan": -0.22},
        {"t": 18.9, "type": "passby", "strength": 1.0, "dir": -1, "dur": 1.2},
        {"t": 19.7, "type": "lock", "strength": 1.05, "pan": 0.62},
        {"t": 21.0, "type": "lock", "strength": 1.08, "pan": 0.04},
        {"t": 21.9, "type": "passby", "strength": 0.92, "dir": 1, "dur": 1.1},
        {"t": 22.3, "type": "lock", "strength": 0.96, "pan": -0.40},
        {"t": 23.0, "type": "power", "strength": 0.72, "pan": 0.82},
        {"t": 23.4, "type": "power", "strength": 0.78, "pan": 0.66},
        {"t": 23.8, "type": "power", "strength": 0.82, "pan": 0.48},
        {"t": 24.2, "type": "power", "strength": 0.86, "pan": 0.28},
        {"t": 24.6, "type": "power", "strength": 0.90, "pan": 0.06},
        {"t": 25.0, "type": "power", "strength": 0.94, "pan": -0.18},
        {"t": 25.4, "type": "power", "strength": 0.96, "pan": -0.42},
        {"t": 25.8, "type": "power", "strength": 1.0, "pan": -0.64},
        {"t": 26.2, "type": "power", "strength": 1.04, "pan": -0.82},
        {"t": 27.2, "type": "clamp", "strength": 0.95, "pan": -0.72},
        {"t": 27.9, "type": "clamp", "strength": 1.0, "pan": 0.72},
        {"t": 28.5, "type": "clamp", "strength": 1.05, "pan": -0.35},
        {"t": 29.1, "type": "clamp", "strength": 1.12, "pan": 0.32},
        {"t": 30.0, "type": "ignition", "strength": 1.0},
        {"t": 30.35, "type": "shudder", "strength": 1.0, "pan": -0.55},
        {"t": 31.45, "type": "shudder", "strength": 0.88, "pan": 0.58},
        {"t": 32.75, "type": "shudder", "strength": 0.72, "pan": -0.40},
        {"t": 33.90, "type": "shudder", "strength": 0.55, "pan": 0.42},
        {"t": 35.0, "type": "wide", "strength": 1.0},
        {"t": 35.55, "type": "title", "strength": 1.0},
    ]


def load_cues(path: Path | None, use_preview: bool) -> tuple[list[dict], str]:
    if use_preview or path is None or not path.exists():
        return fallback_beat_cues(), "beat-sheet-fallback"
    raw = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(raw, dict):
        for key in ("cues", "events", "data"):
            if key in raw and isinstance(raw[key], list):
                return raw[key], str(path)
    if isinstance(raw, list):
        return raw, str(path)
    raise ValueError(f"Unsupported cues JSON shape in {path}")


def extract_anchors(cues: list[dict]) -> dict[str, float]:
    """Derive musical act anchors from Film's cue list with safe beat-sheet guards."""
    def first_in(types: set[str], lo: float, hi: float, default: float) -> float:
        cand = [float(c["t"]) for c in cues if str(c.get("type", "")).lower() in types and lo <= float(c.get("t", -1)) <= hi]
        return min(cand) if cand else default

    t_rev = first_in({"reveal", "sunrise"}, 3.2, 8.0, 5.0)
    t_weld_end = first_in({"weld_end"}, 1.5, 4.9, max(2.8, t_rev - 0.4))
    t_asm_explicit = first_in({"assembly", "build"}, 10.5, 16.0, -1.0)
    if t_asm_explicit >= 0.0:
        t_asm = t_asm_explicit
    else:
        asm_cands = [float(c["t"]) for c in cues if str(c.get("type", "")).lower() in {"lock", "plate", "dock", "whoosh"} and 10.5 <= float(c["t"]) <= 15.0]
        if asm_cands:
            t_asm = max(11.5, min(asm_cands) if min(asm_cands) >= 12.2 else min(asm_cands) - 0.4)
        else:
            t_asm = 13.0
    t_pow = first_in({"power", "breaker", "relay", "lights"}, 19.5, 26.5, 23.0)
    t_spool = first_in({"spool", "turbine"}, 23.0, 29.2, t_pow + 2.2)
    t_ign = first_in({"ignition", "launch", "ignite", "burn"}, 27.5, 33.5, 30.0)
    t_breath = first_in({"breath", "silence", "duck"}, t_ign - 0.85, t_ign - 0.05, t_ign - 0.28)
    t_wide = first_in({"wide", "depart", "departure", "outro"}, 33.2, 37.8, 35.0)
    t_title = first_in({"title", "logo", "text"}, 34.0, 38.8, max(t_wide + 0.55, 35.5))
    t_tail = first_in({"tail", "fade", "end"}, 37.5, 39.8, 39.05)
    return {
        "reveal": t_rev,
        "weld_end": t_weld_end,
        "assembly": t_asm,
        "power": t_pow,
        "spool": t_spool,
        "ignition": t_ign,
        "breath": t_breath,
        "wide": t_wide,
        "title": t_title,
        "tail": t_tail,
    }


def dynamic_sfx_duck(score: np.ndarray, sfx: np.ndarray, max_duck_db: float = 4.2) -> np.ndarray:
    """Gentle broadband sidechain ducking so sharp SFX transients punch cleanly through score."""
    # Emphasize transient body (50..3500 Hz)
    det_sig = sos_bandpass(sfx, 45.0, 3200.0, order=2, sr=SR)
    mono_abs = np.max(np.abs(det_sig), axis=1)
    blk = 64
    n_blk = (len(mono_abs) + blk - 1) // blk
    pad = n_blk * blk - len(mono_abs)
    mp = np.pad(mono_abs, (0, pad))
    blk_env = np.sqrt(np.mean(mp.reshape(n_blk, blk) ** 2, axis=1))
    # Trigger ducking smoothly above SFX RMS threshold ~0.24 so only real slams duck score
    thresh = 0.24
    excess = np.maximum(0.0, blk_env - thresh) / 0.42
    target_db = -np.minimum(max_duck_db, excess * max_duck_db)

    dt = blk / SR
    a_att = math.exp(-dt / 0.015)
    a_rel = math.exp(-dt / 0.240)
    sm = np.empty_like(target_db)
    cur = 0.0
    for i, tg in enumerate(target_db):
        if tg < cur:
            cur = a_att * cur + (1.0 - a_att) * tg
        else:
            cur = a_rel * cur + (1.0 - a_rel) * tg
        sm[i] = cur

    gain_db = np.interp(np.arange(len(score)), (np.arange(n_blk) + 0.5) * blk, sm)
    return score * np.power(10.0, gain_db / 20.0)[:, None]


def write_wav_24bit(path: Path, x_stereo: np.ndarray, sr: int = SR, seed: int = 99) -> None:
    """Write exact 24-bit little-endian signed PCM stereo WAV with TPDF dither."""
    path.parent.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(seed)
    n, ch = x_stereo.shape
    assert ch == 2, f"Expected stereo (N,2), got {x_stereo.shape}"
    assert n == N_SAMPLES, f"Expected {N_SAMPLES} samples (40.00 s), got {n}"

    scale = float((1 << 23) - 1)  # 8388607
    # Ultra-subtle TPDF dither (+/- 1 LSB @ 24-bit = -144 dB)
    dither = (rng.random((n, 2)) - rng.random((n, 2)))
    pcm = np.rint(np.clip(x_stereo * scale + dither, -scale - 1.0, scale)).astype(np.int32)
    # Pack signed int32 to 3-byte little-endian frames
    raw = pcm.view(np.uint8).reshape(n, 2, 4)[:, :, :3].tobytes()

    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(3)
        wf.setframerate(sr)
        wf.writeframes(raw)


def measure_ffmpeg_ebur128(wav_path: Path) -> dict[str, float]:
    """Run ffmpeg ebur128=peak=true and parse official loudness/true-peak summary."""
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-nostats",
        "-i",
        str(wav_path),
        "-af",
        "ebur128=peak=true",
        "-f",
        "null",
        "-",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    stderr = proc.stderr

    def grab(pattern: str, default: float = float("nan")) -> float:
        m = re.findall(pattern, stderr)
        return float(m[-1]) if m else default

    # Summary block near the end:
    # Integrated loudness: I: -14.0 LUFS
    # Loudness range: LRA: 8.2 LU
    # True peak: Peak: -1.3 dBFS
    summary_idx = stderr.rfind("Summary:")
    tail = stderr[summary_idx:] if summary_idx != -1 else stderr
    i_lufs = float(re.search(r"I:\s*([-\d.]+)\s*LUFS", tail).group(1)) if re.search(r"I:\s*([-\d.]+)\s*LUFS", tail) else float("nan")
    lra = float(re.search(r"LRA:\s*([-\d.]+)\s*LU", tail).group(1)) if re.search(r"LRA:\s*([-\d.]+)\s*LU", tail) else float("nan")
    tp_db = float(re.search(r"Peak:\s*([-\d.]+)\s*dBFS", tail).group(1)) if re.search(r"Peak:\s*([-\d.]+)\s*dBFS", tail) else float("nan")
    # Also grab max momentary (M:) and max short-term (S:) across timeline
    m_vals = [float(v) for v in re.findall(r"M:\s*([-\d.]+)", stderr[:summary_idx if summary_idx != -1 else len(stderr)])]
    s_vals = [float(v) for v in re.findall(r"S:\s*([-\d.]+)", stderr[:summary_idx if summary_idx != -1 else len(stderr)])]
    return {
        "I": i_lufs,
        "LRA": lra,
        "TP": tp_db,
        "M_max": max(m_vals) if m_vals else float("nan"),
        "S_max": max(s_vals) if s_vals else float("nan"),
        "raw_summary": tail.strip(),
    }


def master_to_target_lufs(
    pre_master: np.ndarray,
    tmp_path: Path,
    target_lufs: float = -14.0,
    ceiling_db: float = -1.35,
    max_iters: int = 4,
) -> tuple[np.ndarray, dict[str, float]]:
    """Iteratively calibrate loudness via ffmpeg ebur128 + 4x oversampled TP limiter."""
    gain_db = 0.0
    best = pre_master
    best_stats: dict[str, float] = {}

    for it in range(max_iters):
        x = pre_master * float(db_to_lin(gain_db))
        x = glue_compressor(x, thresh_db=-9.0, ratio=1.80, attack_ms=22.0, release_ms=210.0, makeup_db=0.0, sr=SR)
        # Gentle analog-style master warmth without squashing cinema dynamics
        x = soft_clip(x * 0.85, drive=0.68) / 0.85
        x = true_peak_limiter(x, ceiling_db=ceiling_db, lookahead_ms=4.5, release_ms=95.0, sr=SR)
        # Exact silence pins on boundary samples
        t_axis = np.arange(len(x), dtype=np.float64) / SR
        end_fade = smoothstep(0.0, 0.015, t_axis) * (1.0 - smoothstep(39.90, 39.995, t_axis))
        x *= end_fade[:, None]

        write_wav_24bit(tmp_path, x, sr=SR)
        stats = measure_ffmpeg_ebur128(tmp_path)
        err = target_lufs - stats["I"]
        print(f"  [master pass {it + 1}] pre-gain={gain_db:+.2f} dB -> I={stats['I']:.2f} LUFS, TP={stats['TP']:.2f} dBTP, LRA={stats['LRA']:.1f} LU (err={err:+.2f})")
        best = x
        best_stats = stats
        if abs(err) <= 0.12 and stats["TP"] <= -1.05:
            break
        gain_db += err * 0.96
    return best, best_stats


def print_diagnostics(mix: np.ndarray, score: np.ndarray, sfx: np.ndarray) -> None:
    """Print per-beat RMS, peak, stereo correlation, and spectral balance diagnostics."""
    beats = [
        ("0-5 weld", 0.0, 5.0),
        ("5-13 reveal", 5.0, 13.0),
        ("13-23 assembly", 13.0, 23.0),
        ("23-30 power", 23.0, 30.0),
        ("30-35 launch", 30.0, 35.0),
        ("35-40 wide/title", 35.0, 40.0),
    ]
    print("\nPer-Beat Acoustic Diagnostics:")
    print(f"{'Beat':<18} {'RMS dB':>7} {'Pk dB':>7} {'Score':>7} {'SFX':>7} {'Corr':>6} {'Sub%':>6} {'LMid%':>6} {'Mid%':>6} {'Hi%':>6}")
    for name, a, b in beats:
        i0, i1 = int(a * SR), int(b * SR)
        seg = mix[i0:i1]
        sc = score[i0:i1]
        sx = sfx[i0:i1]
        rms_db = float(lin_to_db(np.sqrt(np.mean(seg * seg))))
        pk_db = float(lin_to_db(np.max(np.abs(seg))))
        sc_db = float(lin_to_db(np.sqrt(np.mean(sc * sc))))
        sx_db = float(lin_to_db(np.sqrt(np.mean(sx * sx))))
        l, r = seg[:, 0], seg[:, 1]
        corr = float(np.dot(l, r) / (np.linalg.norm(l) * np.linalg.norm(r) + 1e-12))
        mono = 0.5 * (l + r)
        spec = np.abs(np.fft.rfft(mono)) ** 2
        freqs = np.fft.rfftfreq(len(mono), d=1.0 / SR)
        tot = float(np.sum(spec) + 1e-18)
        sub_pct = 100.0 * float(np.sum(spec[(freqs >= 20) & (freqs < 120)])) / tot
        lowm_pct = 100.0 * float(np.sum(spec[(freqs >= 200) & (freqs < 600)])) / tot
        mid_pct = 100.0 * float(np.sum(spec[(freqs >= 600) & (freqs < 3000)])) / tot
        hi_pct = 100.0 * float(np.sum(spec[(freqs >= 3000) & (freqs < 16000)])) / tot
        print(f"{name:<18} {rms_db:7.2f} {pk_db:7.2f} {sc_db:7.2f} {sx_db:7.2f} {corr:6.2f} {sub_pct:5.1f}% {lowm_pct:5.1f}% {mid_pct:5.1f}% {hi_pct:5.1f}%")

    # Pre-ignition vacuum breath check (29.74..29.96 vs 28.5..29.4)
    pre_rms = float(lin_to_db(np.sqrt(np.mean(mix[int(28.5 * SR) : int(29.4 * SR)] ** 2))))
    dip_rms = float(lin_to_db(np.sqrt(np.mean(mix[int(29.76 * SR) : int(29.96 * SR)] ** 2))))
    ign_rms = float(lin_to_db(np.sqrt(np.mean(mix[int(30.0 * SR) : int(30.6 * SR)] ** 2))))
    print(f"Launch Contrast: pre_breath={pre_rms:.2f} dB -> breath_dip={dip_rms:.2f} dB -> ignition_slam={ign_rms:.2f} dB (drop={dip_rms - pre_rms:+.1f} dB, slam={ign_rms - dip_rms:+.1f} dB)")

    # Sample-to-sample jump check (detect clicks/pops)
    diffs = np.max(np.abs(np.diff(mix, axis=0)), axis=1)
    max_jump = float(np.max(diffs))
    jump_t = float(np.argmax(diffs)) / SR
    tp_est = measure_true_peak_db(mix)
    dc_l = float(np.mean(mix[:, 0]))
    dc_r = float(np.mean(mix[:, 1]))
    tail_rms = float(lin_to_db(np.sqrt(np.mean(mix[-int(0.05 * SR) :] ** 2))))
    print(f"\nIntegrity Checks: max_delta={max_jump:.4f} (@ {jump_t:.3f}s), est_TP={tp_est:.2f} dBTP, DC=({dc_l:+.6f}, {dc_r:+.6f}), final_50ms_RMS={tail_rms:.1f} dB")


def main() -> int:
    ap = argparse.ArgumentParser(description="Render FIRST LIGHT procedural soundtrack")
    ap.add_argument("--cues", type=Path, default=DEFAULT_CUES, help="Path to cues JSON")
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT, help="Output 48 kHz stereo 24-bit WAV")
    ap.add_argument("--preview", action="store_true", help="Ignore cues file and use beat-sheet fallback")
    ap.add_argument("--target-lufs", type=float, default=-14.0, help="Target integrated loudness (LUFS)")
    ap.add_argument("--ceiling", type=float, default=-1.35, help="True-peak limiter ceiling (dBTP)")
    args = ap.parse_args()

    cues, src = load_cues(args.cues, args.preview)
    anchors = extract_anchors(cues)
    print(f"Loaded {len(cues)} cues from: {src}")
    print("Act anchors:", {k: round(v, 3) for k, v in anchors.items()})
    type_counts: dict[str, int] = {}
    for c in cues:
        tp = str(c.get("type", "unknown")).lower()
        type_counts[tp] = type_counts.get(tp, 0) + 1
    print("Cue types:", dict(sorted(type_counts.items())))

    print("Synthesizing score stem...")
    score, _ = render_score(anchors, seed=2026)

    print("Synthesizing SFX & foley stem...")
    sfx = render_sfx(cues, anchors, seed=4049)

    # Mix balance: soaring theatrical score + visceral foley with clean transient carving
    score_ducked = dynamic_sfx_duck(score, sfx, max_duck_db=3.6)
    mix = score_ducked * 1.18 + sfx * 0.72

    # Subtle cinema macro dynamic arc automation (intimate weld -> huge bloom -> colossal launch -> serene wide)
    t_axis = np.arange(N_SAMPLES, dtype=np.float64) / SR
    from dsp import piecewise_curve
    arc_db = piecewise_curve(
        t_axis,
        [
            (0.0, -1.0),
            (max(2.5, anchors["reveal"] - 1.2), -1.0),
            (anchors["reveal"] + 0.6, 0.3),
            (anchors["assembly"], 0.1),
            (anchors["power"], 0.9),
            (anchors["breath"], 1.3),
            (anchors["ignition"], 2.8),
            (anchors["wide"] + 0.3, 1.4),
            (38.0, 0.4),
            (40.0, 0.0),
        ],
    )
    mix *= db_to_lin(arc_db)[:, None]

    # Master bus polish EQ: subsonic HP, rich low-end foundation, de-mudding dip, cinema presence & air
    mix = apply_eq(
        mix,
        [
            ("hp", 26.0, 0.707, 0.0),
            ("lowshelf", 92.0, 0.72, -0.3),
            ("peak", 250.0, 1.1, -1.4),
            ("peak", 2200.0, 1.0, 1.3),
            ("highshelf", 6500.0, 0.75, 2.2),
        ],
        sr=SR,
    )
    mix = mono_sub_crossover(mix, split_hz=105.0, sr=SR)

    # Initial rough RMS scale near -14.5 dB RMS so glue threshold hits cleanly on climax only
    cur_rms = float(np.sqrt(np.mean(mix * mix))) + 1e-12
    pre_scale = float(db_to_lin(-14.5)) / cur_rms
    mix = mix * pre_scale

    print("Mastering to target loudness...")
    master, stats = master_to_target_lufs(
        mix,
        args.out,
        target_lufs=args.target_lufs,
        ceiling_db=args.ceiling,
    )

    # Scale stems to match rough master gain for apples-to-apples diagnostic comparison
    diag_scale = pre_scale * (float(np.sqrt(np.mean(master * master))) / (float(np.sqrt(np.mean(mix * mix))) + 1e-12))
    print_diagnostics(master, score_ducked * 1.18 * diag_scale, sfx * 0.72 * diag_scale)

    # Read back written WAV header to verify exact sample count/duration/format
    with wave.open(str(args.out), "rb") as wf:
        w_ch, w_sw, w_sr, w_frames = wf.getnchannels(), wf.getsampwidth(), wf.getframerate(), wf.getnframes()
    print(f"\nWAV Header Readback: {w_sr} Hz, {w_ch} ch, {w_sw * 8}-bit PCM, {w_frames} frames = {w_frames / w_sr:.6f} s")
    print("\nffmpeg ebur128 Summary:")
    print(stats["raw_summary"])
    print(f"Max Momentary: {stats['M_max']:.2f} LUFS | Max Short-Term: {stats['S_max']:.2f} LUFS")
    print(f"\nWrote {args.out} ({N_SAMPLES} frames, {DURATION:.2f} s, 48 kHz stereo 24-bit PCM, {args.out.stat().st_size / 1e6:.2f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
