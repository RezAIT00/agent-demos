"""Measure every instrument sample once -> audio/cache/index.json.   python -I index.py

Per file: true midi pitch (the octave comes from the sound, file names use different conventions), cents off, when it speaks, how loud, how long it is usable, layer, take."""
import json
import re
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np                      # noqa: E402
import soundfile as sf                  # noqa: E402
from scipy import signal                # noqa: E402

AUDIO = Path(__file__).resolve().parent.parent
SRC, OUT = AUDIO / "src", AUDIO / "cache" / "index.json"
V, C = "vsco2ce/", "vcsl/Idiophones/Struck Idiophones/"
M = "vcsl/Membranophones/Struck Membranophones/"
# group -> folder (or file pattern), kind: s sustained, h struck or plucked, n without pitch, t tuned drum (pitch from the sound alone)
GROUPS = {
    "vln_sus": (V + "Strings/Violin Section/susVib/*", "s"), "vln_spic": (V + "Strings/Violin Section/Spic/*", "h"), "vln_trem": (V + "Strings/Violin Section/Trem/*", "s"), "vln_pizz": (V + "Strings/Violin Section/Pizz/*", "h"),
    "vla_sus": (V + "Strings/Viola Section/susvib/*", "s"), "vla_spic": (V + "Strings/Viola Section/spic/*", "h"), "vla_trem": (V + "Strings/Viola Section/trem/*", "s"), "vla_pizz": (V + "Strings/Viola Section/pizz/*", "h"),
    "vc_sus": (V + "Strings/Cello Section/susvib/*", "s"), "vc_spic": (V + "Strings/Cello Section/spic/*", "h"), "vc_trem": (V + "Strings/Cello Section/trem/*", "s"), "vc_pizz": (V + "Strings/Cello Section/pizzT/*", "h"),
    "db_sus": (V + "Strings/Solo Contrabass/SusVib/*", "s"), "db_spic": (V + "Strings/Solo Contrabass/Spic/*", "h"), "db_pizz": (V + "Strings/Solo Contrabass/Pizz/*", "h"),
    "svln_sus": (V + "Strings/Solo Violin/Arco Vib/*", "s"), "svc_sus": ("bigcat_cello/Samples/sus/*", "s"), "voice_a": ("vocal_a/Samples/vowel_sustain/a/*", "s"),
    "hn_sus": (V + "Brass/F Horn/sus/*", "s"), "hn_stac": (V + "Brass/F Horn/stac/*", "h"), "hn_mute": (V + "Brass/F Horn/mute/*", "s"), "tpt_sus": (V + "Brass/Trumpet/susvib/*", "s"), "tpt_loud": (V + "Brass/Trumpet/sus/*", "s"), "tpt_stac": (V + "Brass/Trumpet/stac/*", "h"),
    "tbn_sus": (V + "Brass/Tenor Trombone/sus/*", "s"), "tbn_stac": (V + "Brass/Tenor Trombone/stac/*", "h"), "tuba_sus": (V + "Brass/Tuba/sus/*", "s"), "tuba_stac": (V + "Brass/Tuba/stac/*", "h"),
    "fl_sus": (V + "Woodwinds/Flute/susvib/*", "s"), "fl_stac": (V + "Woodwinds/Flute/stac/*", "h"), "picc_sus": (V + "Woodwinds/Piccolo/Sus/*", "s"), "picc_stac": (V + "Woodwinds/Piccolo/Stac/*", "h"),
    "ob_sus": (V + "Woodwinds/Oboe/Vib/*", "s"), "ob_stac": (V + "Woodwinds/Oboe/Stacc/*", "h"), "cl_sus": (V + "Woodwinds/Clarinet/susLong/*", "s"), "cl_stac": (V + "Woodwinds/Clarinet/stac/*", "h"),
    "bn_sus": (V + "Woodwinds/Bassoon/vib/*", "s"), "bn_stac": (V + "Woodwinds/Bassoon/stac/*", "h"),
    "harp": ("vcsl/Chordophones/Composite Chordophones/Concert Harp/*", "h"), "glock": (C + "Glockenspiel/*", "h"), "vibes": (C + "Vibraphone/Soft Mallets/*", "h"), "chime": (C + "Hand Chimes/*", "h"), "tubb": (C + "Tubular Bells 2/*", "b"),
    "xylo": (C + "Xylophone/Medium Mallets/*", "h"), "wine": ("vcsl/Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow/*", "s"),
    "timp": (M + "Timpani 1/Hit/*", "t"), "timp_roll": (M + "Timpani 1/Roll/*", "t"), "bd": (M + "Bass Drum 2/*", "n"), "bd_new": (M + "Bass Drum 1/*", "n"), "snare": (M + "Snare Drum, Modern 1/*", "n"),
    "crash": (C + "Clash Cymbals */*", "n"), "susp": (C + "Suspended Cymbal */*", "n"), "gong": (C + "Gong 1/*", "n"), "tri": (C + "Triangles/*", "n"), "belltree": (C + "Bell Tree/Stroke/*", "n"), "marktree": (C + "Mark Trees/Legacy/*", "n"),
    "sleigh": (C + "Sleigh Bells/*", "n"), "sleigh2": (V + "VSCO 1 Percussion/varMetal/various/*", "n"), "wood": (C + "Woodblock/*", "n"), "ratchet": (C + "Ratchet/*", "n"), "slap": (C + "Slapstick/*", "n"),
    "whistle": ("vcsl/Aerophones/Edge-blown Aerophones/Train Whistle, Toy/*", "n")}
LAYER = {"pp": 1, "p": 2, "mp": 3, "mf": 4, "f": 5, "ff": 6, "fff": 7, "soft": 2, "medium": 4, "loud": 6, "quiet": 2}
PC = dict(zip("cdefgab", (0, 2, 4, 5, 7, 9, 11)))


OCTAVE = {"fl_stac": 12, "picc_sus": 12, "picc_stac": 12}      # nearly pure tones: the vote fails, the strongest partial says +12 for every file
# the five drums: their tone is the lower of two partials 1 : 1.5, and the upper one is often the louder
DRUM = {"timp": (41.6, 46.8, 49.56, 52.5, 54.6), "timp_roll": (42.4, 47.65, 50.0, 52.6, 54.74)}


def kfilter(x, sr):
    """K-weighting made for any sample rate (bilinear, from the analog prototypes)."""
    f0, Q, G = 1681.974450955533, .7071752369554196, 3.999843853973347
    K = np.tan(np.pi * f0 / sr); Vh = 10 ** (G / 20); Vb = Vh ** .4996667741545416; a0 = 1 + K / Q + K * K
    y = signal.lfilter([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x, axis=0)
    f0, Q = 38.13547087602444, .5003270373238773; K = np.tan(np.pi * f0 / sr); a0 = 1 + K / Q + K * K
    return signal.lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], y, axis=0)


def named(stem):
    m = re.search(r"(?:^|_)([A-G](?:#|b)?|[a-g]b?)(\d)(?=_|$)", stem)
    if not m:
        return None
    n = m.group(1).lower(); return PC[n[0]] + (1 if "#" in n else -1 if n[1:] == "b" else 0) + 12 * (int(m.group(2)) + 1)


def layer(stem):
    m = re.search(r"_v(\d)", stem)
    if m:
        return int(m.group(1))
    for tok in re.split(r"[_ ]", stem):
        t = re.sub(r"\d+$", "", tok)
        if t in LAYER:
            return LAYER[t]
    return 1


def spectrum(x, sr, a, b):
    s = x[int(a * sr):int(b * sr)]; n = 1 << 18
    s = s * np.hanning(len(s))
    return np.abs(np.fft.rfft(s, n)), sr / n


def partial(S, df, f, cents=70):
    """Peak near f: (height, exact frequency)."""
    a, b = int(f * 2 ** (-cents / 1200) / df), int(f * 2 ** (cents / 1200) / df) + 2
    if b >= len(S) - 1:
        return 0., f
    k = a + int(np.argmax(S[a:b])); y0, y1, y2 = np.log(S[k - 1:k + 2] + 1e-12); d = (y0 - y2) / (2 * (y0 - 2 * y1 + y2) - 1e-12)
    return float(S[k]), (k + np.clip(d, -.5, .5)) * df


def one(job):
    g, kind, p = job
    x, sr = sf.read(p, dtype="float32", always_2d=True)
    hop = int(.005 * sr); w = int(.02 * sr)
    e = (x ** 2).mean(1); c = np.concatenate([[0], np.cumsum(e)]); a = np.arange(0, len(e) - w, hop); env = np.sqrt((c[a + w] - c[a]) / w)
    sm = np.convolve(env, np.ones(40) / 40, "same") if kind == "s" else env
    ref = sm.max(); on = int(np.argmax(env > .05 * ref)); half = int(np.argmax(env > .5 * ref))
    ok = np.flatnonzero(sm > (.35 if kind == "s" else .003) * ref); end = int(ok[-1]) if len(ok) else len(env)
    t_on, t_half, t_end = on * hop / sr, half * hop / sr, min(end * hop / sr, len(e) / sr)
    k = kfilter(x, sr)
    if kind == "s":
        seg = k[int(t_half * sr):int((t_half + 2) * sr)]
    else:
        seg = k[int(t_on * sr):int((t_on + .25) * sr)]
    r = dict(group=g, file=p.relative_to(SRC).as_posix(), sr=sr, ch=x.shape[1], dur=round(len(x) / sr, 3), on=round(t_on, 4), half=round(t_half, 4), end=round(t_end, 3), layer=layer(p.stem), db=round(float(10 * np.log10((seg ** 2).sum(1).mean() + 1e-12)), 2), named=named(p.stem))
    if kind != "n":
        m = x.mean(1); a, b = (t_half + .1, min(t_half + 2.1, len(e) / sr)) if kind == "s" else (t_on + .03, min(t_on + 1.2, len(e) / sr)); S, df = spectrum(m, sr, a, b)
        if kind == "t":
            r["f0"] = float(partial(S, df, 440 * 2 ** ((DRUM[g][int(p.stem[7]) - 1] - 69) / 12), 60)[1])
        elif r["named"] is not None:
            best = []
            for o in (-12, 0, 12):      # which octave is it really? sum of harmonics, against the energy between them
                f = 440 * 2 ** ((r["named"] + o - 69) / 12); hs = [partial(S, df, f * h)[0] for h in range(1, 9)]; mid = [partial(S, df, f * (h + .5))[0] for h in range(0, 8)]
                best.append(sum(np.sqrt(v) for v in hs) - 1.0 * sum(np.sqrt(v) for v in mid))
            r["oct"] = [round(float(v), 2) for v in best]
            r["spec"] = {}
            for o in (-12, 0, 12):
                f = 440 * 2 ** ((r["named"] + o - 69) / 12); v = [(partial(S, df, f * h, 80), h) for h in ((1, 2, 3, 4, 5) if kind != "h" else (1,))]; v = [(q, h) for q, h in v if q[0] > 0]
                r["spec"][str(o)] = round(float(sum(q[0] * 1200 * np.log2(q[1] / h / f) for q, h in v) / sum(q[0] for q, h in v)), 1) if v else 0.
    return r


def main():
    t0 = time.time(); jobs = []
    for g, (pat, kind) in GROUPS.items():
        fs = sorted(q for q in SRC.glob(pat) if q.suffix == ".flac")
        if not fs:
            print("no files for", g)
        jobs += [(g, kind, p) for p in fs]
    with ProcessPoolExecutor(8) as ex:
        R = list(ex.map(one, jobs, chunksize=8))
    kinds = {g: k for g, (_, k) in GROUPS.items()}
    for g in GROUPS:                    # one octave rule per folder: the vote of all its files
        rs = [r for r in R if r["group"] == g and r.get("oct")]
        if rs:
            tot = np.array([[v / (max(map(abs, r["oct"])) + 1e-9) for v in r["oct"]] for r in rs]); o = OCTAVE.get(g, (-12, 0, 12)[int(tot.mean(0).argmax())])
            lone = int((tot.argmax(1) == (o + 12) // 12).sum()); cents = []
            for r in rs:
                r["midi"] = r["named"] + o; r["cents"] = r["spec"][str(o)]; cents.append(r["cents"])
            lo, hi = min(r["midi"] for r in rs), max(r["midi"] for r in rs)
            print(f"{g:9s} n{len(rs):3d} octave {o:+3d} ({lone}/{len(rs)} agree), midi {lo}-{hi}, cents median {np.median(cents):+5.1f}, worst {max(cents, key=abs):+5.1f}, layers {sorted({r['layer'] for r in rs})}, half {min(r['half'] - r['on'] for r in rs):.2f}-{max(r['half'] - r['on'] for r in rs):.2f} s, usable from {min(r['end'] - r['half'] for r in rs):.1f} s")
        for r in (r for r in R if r["group"] == g and "f0" in r):
            q = 69 + 12 * np.log2(r["f0"] / 440); r["midi"] = int(round(q)); r["cents"] = round(float((q - r["midi"]) * 100), 1)
    print("timpani:", {Path(r["file"]).stem.split("_")[0] + r["group"][4:]: (r["midi"], r["cents"]) for r in R if "f0" in r})
    for r in R:
        r.pop("oct", None); r.pop("spec", None); r["kind"] = kinds[r["group"]]
    OUT.parent.mkdir(exist_ok=True); OUT.write_text("[\n" + ",\n".join(json.dumps(r) for r in R) + "\n]\n")
    print(len(R), "samples,", f"{time.time() - t0:.0f} s")


if __name__ == "__main__":
    main()
