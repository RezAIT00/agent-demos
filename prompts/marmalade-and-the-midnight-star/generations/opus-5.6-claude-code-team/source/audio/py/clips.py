"""Measure every downloaded effect clip: python -I -B clips.py  -> cache/clips.json and a table. dur, loud (K, loudest 0.4 s), floor (quietest tenth), snr, clipped share,
events (onsets), bright (spectral centroid), low (share of energy under 120 Hz: rumble). Reads data only."""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
import soundfile as sf
from scipy import signal

AUDIO = Path(__file__).resolve().parent.parent
SRC = AUDIO / "src" / "fsd50k"


def one(p):
    x, sr = sf.read(p, dtype="float32", always_2d=True); m = x.mean(1); n = max(1, len(m) // (sr // 100)); e = np.sqrt((m[:n * (sr // 100)].reshape(n, -1) ** 2).mean(1)) + 1e-7; L = 20 * np.log10(e)
    pk = float(np.abs(x).max()); clip = float((np.abs(x) > .985 * max(pk, 1e-9)).mean() * 100) if pk > .9 else 0.
    f, P = signal.welch(m, sr, nperseg=min(4096, len(m))); c = float((f * P).sum() / (P.sum() + 1e-20)); low = float(P[f < 120].sum() / (P.sum() + 1e-20))
    s = np.convolve(e, np.ones(3) / 3, "same"); th = s.max() * .25; on = np.flatnonzero((s[1:] > th) & (s[:-1] <= th)); on = on[np.insert(np.diff(on) > 12, 0, True)] if len(on) else on
    return dict(role=p.parent.name, file=p.relative_to(AUDIO / "src").as_posix(), dur=round(len(m) / sr, 2), ch=x.shape[1], peak=round(20 * np.log10(pk + 1e-9), 1), loud=round(float(np.sort(L)[-max(1, len(L) // 20):].mean()), 1), floor=round(float(np.percentile(L, 8)), 1),
                clip=round(clip, 2), events=[round(float(i) / 100, 2) for i in on[:40]], bright=round(c), low=round(low, 2))


if __name__ == "__main__":
    with ProcessPoolExecutor(8) as ex:
        R = list(ex.map(one, sorted(SRC.glob("*/*.flac")), chunksize=8))
    (AUDIO / "cache" / "clips.json").write_text(json.dumps(R)); T = {}
    for l in (AUDIO / "LICENSES.csv").read_text(encoding="utf-8").splitlines():
        if "fsd50k/" in l:
            T[l.split(",")[0].removeprefix("src/")] = l.split("title: ")[-1].rstrip('"')
    role = ""
    for r in R:
        if r["role"] != role:
            role = r["role"]; print(f"-- {role}")
        print(f"{Path(r['file']).stem:>7s} {r['dur']:5.1f}s pk{r['peak']:6.1f} loud{r['loud']:6.1f} floor{r['floor']:6.1f} clip{r['clip']:5.2f} ev{len(r['events']):3d} {r['bright']:5d}Hz low{r['low']:.2f}  {T.get(r['file'], '')[:58]}")
