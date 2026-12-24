"""Get the sample libraries, only the files the orchestration needs. Run:  python -I fetch.py [--dry]

Every file: licence line in audio/LICENSES.csv first, then the file, as FLAC (lossless, half the size). The git blob hash is checked. Nothing downloaded is ever run.
Sources are pinned to a commit, so the URL in the list always gives the same file."""
import csv
import datetime
import fnmatch
import hashlib
import io
import json
import sys
import threading
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

AUDIO = Path(__file__).resolve().parent.parent
LIC = AUDIO / "LICENSES.csv"
UA = {"User-Agent": "Mozilla/5.0 (compatible; audio-fetch/1.0)"}
HEAD = ["file", "url", "author", "licence", "licence_url", "date", "sha1", "note"]
CC0 = "https://creativecommons.org/publicdomain/zero/1.0/"
_lock = threading.Lock()

REPOS = {
    "vsco2ce": ("sgossner/VSCO-2-CE", "440300901dfe9275fd84e0b7763af1f8443ae62e", "Versilian Studios (Sam Gossner, Simon Dalzell, Elan Hickler)", [
        "Strings/Violin Section/*/*", "Strings/Viola Section/*/*", "Strings/Cello Section/susvib/*_1.wav", "Strings/Cello Section/spic/*", "Strings/Cello Section/trem/*_v2_*", "Strings/Cello Section/pizzT/*",
        "Strings/Solo Contrabass/SusVib/*", "Strings/Solo Contrabass/Pizz/*", "Strings/Solo Contrabass/Spic/*", "Strings/Solo Violin/Arco Vib/*",
        "Brass/F Horn/stac/*", "Brass/F Horn/sus/*", "Brass/F Horn/mute/*_[AEF]*", "Brass/Trumpet/stac/*", "Brass/Trumpet/susvib/*", "Brass/Trumpet/sus/*_v3_*", "Brass/Tenor Trombone/stac/*", "Brass/Tenor Trombone/sus/*_v[23]_*",
        "Brass/Tuba/stac/*", "Brass/Tuba/sus/*",
        "Woodwinds/Bassoon/stac/*", "Woodwinds/Bassoon/vib/*", "Woodwinds/Clarinet/stac/*", "Woodwinds/Clarinet/susLong/*_v[13]_*", "Woodwinds/Flute/stac/*", "Woodwinds/Flute/susvib/*", "Woodwinds/Oboe/Stacc/*", "Woodwinds/Oboe/Vib/*",
        "Woodwinds/Piccolo/*/*", "VSCO 1 Percussion/varMetal/various/sleighbell*"]),
    "vcsl": ("sgossner/VCSL", "c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e", "Versilian Studios (Sam Gossner and contributors)", [
        "*/Concert Harp/*_f1.wav", "*/Concert Harp/*_f2.wav", "*/Concert Harp/*_mf*", "*/Concert Harp/*_p1.wav", "*/Concert Harp/*_mp1.wav",
        "*/Glockenspiel/glock_*", "*/Vibraphone/Soft Mallets/*_v2_*", "*/Tubular Bells 2/*_[ABEG]4_v4_*", "*/Tubular Bells 2/*_[DE]5_v4_*", "*/Hand Chimes/*[456]_r01*",
        "*/Xylophone/Medium Mallets/*", "*/Sleigh Bells/*", "*/Triangles/Triangle[136]_Hit_*", "*/Triangles/Triangle1_Roll*", "*/Bell Tree/Stroke/*", "*/Mark Trees/Legacy/windchimes_[ad]*",
        "*/Clash Cymbals 1/*f*", "*/Clash Cymbals 2/*f*", "*/Suspended Cymbal ?/*cresc*", "*/Suspended Cymbal ?/*_hit_f1.wav", "*/Suspended Cymbal ?/*_hit_mp1.wav", "*/Gong 1/gong_f.wav", "*/Gong 1/gong_mf.wav", "*/Woodblock/*",
        "*/Ratchet/*", "*/Slapstick/*", "*/Timpani 1/Hit/*_v[24]_*", "*/Timpani 1/Roll/*_v[45]_*", "*/Bass Drum 1/*", "*/Bass Drum 2/bassdrum_hit*", "*/Snare Drum, Modern 1/*SN*", "*/Train Whistle, Toy/*", "*/Wine Glasses/Sustains/Slow/*"]),
    "bigcat_cello": ("sfzinstruments/karoryfer-bigcat.cello", "6fd75fbfc1dbb3109bf26220ba1adea46188a18b", "Karoryfer Samples and Bigcat Instruments", ["Samples/sus/*_mf_*", "Samples/sus/*_p_*"]),
    "vocal_a": ("sfzinstruments/legato_vocal_tutorial", "fac6461ee4c7f498b23246eced644616fa58d2ec", "sfzinstruments (Karoryfer Samples)", ["Samples/vowel_sustain/a/*"]),
}


def get(url, tries=4):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except Exception as e:          # noqa: BLE001 - any network trouble: wait and try again
            if k == tries - 1:
                raise
            threading.Event().wait(2 + 3 * k)


def licence_line(file, url, author, licence, licence_url, sha1, note=""):
    """Append one line, before the file is written. file is relative to audio/."""
    with _lock:
        new = not LIC.exists()
        with open(LIC, "a", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            if new:
                w.writerow(HEAD)
            w.writerow([file, url, author, licence, licence_url, datetime.date.today().isoformat(), sha1, note])


def known():
    if not LIC.exists():
        return set()
    with open(LIC, newline="", encoding="utf-8") as f:
        return {r["file"] for r in csv.DictReader(f)}


def to_flac(data, out):
    import soundfile as sf
    with sf.SoundFile(io.BytesIO(data)) as f:
        sub = f.subtype if f.subtype in ("PCM_16", "PCM_24") else "PCM_24"
        x, sr = f.read(dtype="int32", always_2d=True), f.samplerate
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix(".part")
    sf.write(tmp, x, sr, subtype=sub, format="FLAC")
    tmp.replace(out)
    return out.stat().st_size


def main():
    dry = "--dry" in sys.argv
    have, jobs, total = known(), [], 0
    for key, (repo, sha, author, pats) in REPOS.items():
        tree = json.loads(get(f"https://api.github.com/repos/{repo}/git/trees/{sha}?recursive=1"))
        assert not tree.get("truncated")
        size = {}
        for x in tree["tree"]:
            if x["type"] == "blob" and x["path"].lower().endswith(".wav"):
                p = next((q for q in pats if fnmatch.fnmatchcase(x["path"], q)), None)
                if p:
                    size[p] = size.get(p, 0) + x["size"]
                    dst = Path("src") / key / Path(x["path"]).with_suffix(".flac")
                    if dst.as_posix() not in have or not (AUDIO / dst).exists():
                        jobs.append((dst, f"https://raw.githubusercontent.com/{repo}/{sha}/{urllib.parse.quote(x['path'])}", x["sha"], x["size"], author, repo))
        for q in pats:
            if q not in size:
                print("NOTHING MATCHES", key, q)
        print(f"{key}: {sum(size.values()) / 1e6:.0f} MB"); total += sum(size.values())
        if dry:
            print("   ", "; ".join(f"{q.split('/', 1)[1]} {s / 1e6:.0f}" for q, s in size.items()))
    print(f"{total / 1e6:.0f} MB in all, {len(jobs)} files to get, {sum(j[3] for j in jobs) / 1e6:.0f} MB")
    if dry:
        return
    done = [0, 0, 0]

    def one(j):
        dst, url, sha, n, author, repo = j
        d = get(url)
        if hashlib.sha1(b"blob %d\0" % len(d) + d).hexdigest() != sha:
            raise ValueError(f"hash of {url}")
        if dst.as_posix() not in have:
            licence_line(dst.as_posix(), url, author, "CC0-1.0", f"https://github.com/{repo} (LICENSE: CC0 1.0), {CC0}", hashlib.sha1(d).hexdigest())
        b = to_flac(d, AUDIO / dst)
        with _lock:
            done[0] += 1; done[1] += len(d); done[2] += b
            if done[0] % 200 == 0:
                print(f"{done[0]} files, {done[1] / 1e6:.0f} MB down, {done[2] / 1e6:.0f} MB on disk", flush=True)
    with ThreadPoolExecutor(10) as ex:
        bad = [f"{j[1]}: {r}" for j, r in zip(jobs, ex.map(lambda j: _safe(one, j), jobs)) if r]
    print(f"done: {done[0]} files, {done[1] / 1e6:.0f} MB down, {done[2] / 1e6:.0f} MB on disk; failed {len(bad)}", *bad[:10], sep="\n")


def _safe(f, j):
    try:
        f(j)
    except Exception as e:      # noqa: BLE001
        return repr(e)


if __name__ == "__main__":
    main()
