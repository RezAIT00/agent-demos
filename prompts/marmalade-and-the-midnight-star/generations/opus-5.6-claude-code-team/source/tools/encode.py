"""Turn finished frames into the delivery file and prove that it is right (phase E, run by 01-PIPELINE).

  python tools/encode.py --check                     only check the frames: all there, readable, right size, none blank, no jumps, no duplicates
  python tools/encode.py                             check, encode deliver/Marmalade_and_the_Midnight_Star.mp4, then verify the file
  python tools/encode.py --verify deliver/x.mp4      only verify a file: frame count, lengths, full decode, colour tags, colours against the PNGs
  python tools/encode.py --in test_seq --out x.mp4 --first 1 --last 48      something else than the whole film

  python tools/encode.py ... --so-far                also join the opening and all finished shots without a gap: deliver/FILM_SO_FAR.mp4 (render_film.py does this after every shot)

H.264 High, yuv420p, CRF 14, slow, 24 fps, error-diffusion dither from 16 bit plus very fine grain (--grain 0 to leave it out), BT.709 limited range,
converted and tagged, AAC 320 kb/s with the best sound found (core/shots.py, AUDIO), faststart.
Sound: the film must have -14 LUFS (0.5 either way) and at most -1 dBTP true peak, measured on the AAC sound itself: once before the picture is encoded, which takes
seconds, and again on the finished file. A file that fails a check is called NOT_OK_<name>, so that nobody delivers it.
"""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path

import _jobs
import _film as F
import _video as V


LUFS, LUFS_OFF, PEAK = -14.0, 0.5, -1.0


def sound_problems(path, whole):
    """whole: only the whole film has the loudness of the film; a piece of it is only checked for its peak."""
    m = V.loudness(path)
    if m is None:
        return ["the loudness cannot be measured"]
    F.say(f"sound: {m[0]:.1f} LUFS, true peak {m[1]:.1f} dBTP" + ("" if whole else " (a piece of the film: only the peak counts)"))
    P = [f"true peak {m[1]:.1f} dBTP, at most {PEAK:.1f} is allowed: 11 has to lower the ceiling of the limiter"] if m[1] > PEAK else []
    if whole and not abs(m[0] - LUFS) <= LUFS_OFF:
        P.append(f"loudness {m[0]:.1f} LUFS, wanted {LUFS:.0f} with {LUFS_OFF} either way")
    return P


def sound_first(audio, first, last):
    """The sound alone through the same encoder, before the picture takes its ten minutes."""
    tmp = F.ROOT / "build" / f"tmp{F.os.getpid()}_sound.m4a"
    n = last - first + 1
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{(first - 1) / 24:.6f}", "-i", str(audio), "-af", "apad", "-t", f"{n / 24:.6f}", "-c:a", "aac", "-b:a", V.AAC, "-ar", "48000", str(tmp)],
                       capture_output=True, text=True, creationflags=V.LOW)
    try:
        return [r.stderr.strip()[:200] or "the sound cannot be encoded"] if r.returncode else sound_problems(tmp, n == F.shots.world.FRAMES)
    finally:
        tmp.unlink(missing_ok=True)


def frames_of(folder, first, last):
    return {f: folder / f"f_{f:04d}.png" for f in range(first, last + 1)}


def check(folder, first, last):
    """List of problems of the frames on disk."""
    import hashlib
    from concurrent.futures import ThreadPoolExecutor
    import numpy as np
    from PIL import Image
    files = frames_of(folder, first, last)
    P = [f"f{f} is missing" for f, p in files.items() if not p.exists()]
    if len(P) > 12:
        return P[:12] + [f"... {len(P)} frames are missing in all"]

    def look(item):
        f, p = item
        if not p.exists():
            return f, None, None, None
        try:
            with open(p, "rb") as fh:
                head = fh.read(26)
            im = Image.open(p)
            size = im.size
            a = np.asarray(im.convert("RGB").resize((480, 201)), "f")
            return f, (float(a.mean()), float(a.std()), size, head[24]), hashlib.md5(a.tobytes()).hexdigest(), None
        except Exception as e:
            return f, None, None, str(e)
    prev = None
    lum = {}
    with ThreadPoolExecutor(6) as pool:
        for f, st, h, err in pool.map(look, files.items()):
            if err:
                P.append(f"f{f} cannot be read: {err}")
            if not st:
                prev = None
                continue
            mean, std, size, bits = st
            lum[f] = mean
            if size != (1920, 804):
                P.append(f"f{f} is {size[0]} x {size[1]}")
            if bits != 16:
                P.append(f"f{f} has {bits} bits per channel, not 16")
            if std < 1 and not f >= 3337:
                P.append(f"f{f} is blank")
            if prev == h and not f >= 3337:
                P.append(f"f{f} is the same picture as f{f - 1}")
            prev = h
    for f in range(first + 1, last):
        if all(k in lum for k in (f - 1, f, f + 1)):
            a, b = lum[f] - lum[f - 1], lum[f] - lum[f + 1]
            if a * b > 0 and min(abs(a), abs(b)) > 4 and not any(x <= f <= y for x, y, _ in F.shots.LIGHT_EVENTS) and f not in F.shots.CUTS and f + 1 not in F.shots.CUTS:
                P.append(f"f{f} flashes: brightness {lum[f - 1]:.0f}, {lum[f]:.0f}, {lum[f + 1]:.0f}")
    return P


def encode(folder, first, last, out, crf, grain, audio, preset="slow"):
    n = last - first + 1
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_name(f"tmp{F.os.getpid()}_{out.name}")
    # 16-bit RGB -> BT.709 limited in one step with error diffusion, then grain on luma only, then the tags.
    # zscale, because the scale filter came out with twenty times the colour error in a test (0.17 against 0.01 of 255)
    vf = "zscale=matrix=709:range=limited:dither=error_diffusion:filter=lanczos,format=yuv420p"
    if grain:
        vf += f",noise=c0s={grain}:c0f=t+u"
    vf += ",setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709"
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-framerate", "24", "-start_number", str(first), "-i", str(folder / "f_%04d.png")]
    if audio:
        cmd += ["-ss", f"{(first - 1) / 24:.6f}", "-i", str(audio)]
    cmd += ["-map", "0:v"] + (["-map", "1:a", "-af", "apad", "-c:a", "aac", "-b:a", V.AAC, "-ar", "48000"] if audio else [])
    cmd += ["-vf", vf, "-frames:v", str(n), "-t", f"{n / 24:.6f}", "-threads", F.os.environ.get("FILM_ENCODE_THREADS") or "8", "-c:v", "libx264", "-profile:v", "high", "-preset", preset, "-crf", str(crf), "-g", "48", "-r", "24",
            "-x264-params", V.X264_TAGS, "-movflags", "+faststart", str(tmp)]
    F.say(f"encoding {n} frames" + (f" with {F.rel(audio)}" if audio else " without sound"))
    r = subprocess.run(cmd, capture_output=True, text=True, creationflags=V.LOW)
    if r.returncode or not tmp.exists():
        tmp.unlink(missing_ok=True)
        return r.stderr.strip() or f"ffmpeg ended with code {r.returncode}"
    F._win.replace_retry(tmp, out)
    return None


def verify(path, folder, first, last, want_audio):
    """Problems of the finished file, measured on the file itself."""
    import numpy as np
    from PIL import Image
    P, n = [], last - first + 1
    info = V.probe(path)
    v = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    if not v:
        return ["no picture in the file"]
    want = dict(codec_name="h264", profile="High", width=1920, height=804, pix_fmt="yuv420p", color_range="tv", color_space="bt709", color_transfer="bt709", color_primaries="bt709", r_frame_rate="24/1")
    P += [f"{k} is {v.get(k)}, not {w}" for k, w in want.items() if v.get(k) != w]
    r = subprocess.run(["ffmpeg", "-hide_banner", "-v", "error", "-stats", "-i", str(path), "-map", "0:v", "-f", "null", "-"], capture_output=True, text=True, creationflags=V.LOW)
    import re
    cnt = re.findall(r"frame=\s*(\d+)", r.stderr)
    errs = [x for x in r.stderr.splitlines() if x.strip() and "frame=" not in x]
    if errs:
        P.append(f"decoding errors: {errs[0]}")
    if not cnt or int(cnt[-1]) != n:
        P.append(f"{cnt[-1] if cnt else 0} frames decoded, not {n}")
    dv = float(v.get("duration", 0))
    if abs(dv - n / 24) > 0.02:
        P.append(f"picture is {dv:.3f} s long, not {n / 24:.3f}")
    if want_audio:
        if not a:
            P.append("no sound in the file")
        else:
            if a["codec_name"] != "aac" or int(a["sample_rate"]) != 48000 or int(a["channels"]) != 2:
                P.append(f"sound is {a['codec_name']} {a['sample_rate']} Hz with {a['channels']} channels, not AAC 48000 Hz stereo")
            if abs(float(a.get("duration", 0)) - dv) > 0.06:
                P.append(f"sound is {float(a.get('duration', 0)):.3f} s, picture {dv:.3f} s")
            P += sound_problems(path, n == F.shots.world.FRAMES)
    pick = sorted({0, n // 5, 2 * n // 5, 3 * n // 5, 4 * n // 5, n - 1})
    got = V.read_frames(path, pick, 1920)
    for k in pick:
        src = folder / f"f_{first + k:04d}.png"
        if k in got and src.exists():
            x = np.asarray(got[k].convert("RGB").resize((480, 201), Image.BOX), "f")
            y = np.asarray(Image.open(src).convert("RGB").resize((480, 201), Image.BOX), "f")
            d = np.abs((x - y).mean((0, 1))).max()
            F.say(f"f{first + k}: mean colour difference to the PNG {d:.2f} of 255, largest local {np.abs(x - y).max():.0f}")
            if d > 1.5:
                P.append(f"f{first + k}: colours differ from the PNG by {d:.1f} of 255")
    return P


def finished(folder):
    """[(shot, its movie, its pictures)] from the first shot on, up to the first one that has no movie of all its pictures of now."""
    home, out = F.ROOT / "deliver" / ("shots" if folder.name == "final" else f"shots_{folder.name}"), []
    for sid in F.shots.IDS:
        s, m = F.shots.shot(sid), home / f"{sid}.mp4"
        try:
            if m.stat().st_mtime < max(p.stat().st_mtime for p in frames_of(folder, s.first, s.last).values()):
                break                                                # made again since
        except OSError:
            break
        out.append((sid, m, s.last - s.first + 1))
    return out


def so_far(folder, audio, out=None):
    """The film as far as it is finished, for watching it grow. The pictures of the movies of the shots are copied, not encoded again; the sound comes from the mix in one piece, so there is no seam at the cuts.
    Returns (file or None, what there is to say)."""
    parts = finished(folder)
    if not parts:
        return None, f"no film so far: {F.shots.IDS[0]} has no movie yet"
    n = sum(k for _, _, k in parts)
    out = out or F.ROOT / "deliver" / ("FILM_SO_FAR.mp4" if folder.name == "final" else f"FILM_SO_FAR_{folder.name}.mp4")
    tmp, work = out.with_name(f"tmp{F.os.getpid()}_{out.name}"), F.ROOT / "build" / f"tmp{F.os.getpid()}_so_far"
    work.mkdir(parents=True, exist_ok=True)
    names = work / "parts.txt"
    # without their sound: it begins 21 ms before the picture, and all pictures of the joined film would come that much late
    names.write_text("ffconcat version 1.0\n" + "".join(f"file '{sid}.mp4'\nduration {k / 24:.9f}\n" for sid, _, k in parts), "utf-8")
    end = "" if n == F.shots.world.FRAMES else f",afade=t=out:st={n / 24 - 0.25:.3f}:d=0.25"
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(names)] + (["-i", str(audio)] if audio else []) + ["-map", "0:v", "-c:v", "copy"]
    cmd += (["-map", "1:a", "-af", f"apad,atrim=end={n / 24:.6f}{end}", "-c:a", "aac", "-b:a", V.AAC, "-ar", "48000"] if audio else []) + ["-movflags", "+faststart", str(tmp)]
    try:
        for sid, m, _ in parts:
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(m), "-map", "0:v", "-c", "copy", str(work / f"{sid}.mp4")], capture_output=True, creationflags=V.LOW)
        r = subprocess.run(cmd, capture_output=True, text=True, creationflags=V.LOW)
        if r.returncode or not tmp.exists():
            return None, f"the film so far was not joined: {(r.stderr.strip() or f'ffmpeg ended with code {r.returncode}')[:300]}"
        got = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", str(tmp)], capture_output=True, text=True, creationflags=V.LOW).stdout.split()
        times = sorted(float(x.strip(",")) for x in got)
        seen = subprocess.run(["ffmpeg", "-hide_banner", "-v", "error", "-i", str(tmp), "-map", "0:v", "-f", "null", "-"], capture_output=True, text=True, creationflags=V.LOW).stderr.strip()
        late = max((abs(t - k / 24) for k, t in enumerate(times)), default=9)
        if len(times) != n or late > 0.002 or seen:
            return None, f"the film so far is not right and was not kept: {len(times)} of {n} pictures, up to {late * 1000:.0f} ms off, {seen[:200] or 'no errors'}"
        try:
            F._win.replace_retry(tmp, out, 10)
        except PermissionError:
            return None, f"{out.name} is open in a player: the older one stays until the next shot is finished"
    finally:
        tmp.unlink(missing_ok=True)
        shutil.rmtree(work, ignore_errors=True)
    return out, f"{F.rel(out)}: {parts[0][0]} to {parts[-1][0]}, {n} pictures, {n / 24:.1f} s"


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--in", dest="src", default="final", help="folder under renders/")
    ap.add_argument("--out", default="Marmalade_and_the_Midnight_Star.mp4", help="file name in deliver/")
    ap.add_argument("--first", type=int, default=1)
    ap.add_argument("--last", type=int, default=3360)
    ap.add_argument("--crf", type=float, default=14)
    ap.add_argument("--grain", type=int, default=2)
    ap.add_argument("--audio", metavar="FILE", help="other sound than that of the film; like the film it starts at frame 1")
    ap.add_argument("--no-audio", action="store_true")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--verify", metavar="FILE")
    ap.add_argument("--so-far", action="store_true", help="afterwards join all finished shots without a gap: deliver/FILM_SO_FAR.mp4")
    ap.add_argument("--force", action="store_true", help="encode although the frame check found something")
    ap.add_argument("--bg", action="store_true")
    a = ap.parse_args()
    folder = F.ROOT / "renders" / a.src
    audio = None if a.no_audio else F.ROOT / a.audio if a.audio else V.audio_file()
    if a.audio and not audio.exists():
        F.say(f"FAILED: there is no {audio}")
        return 1
    if not a.verify:
        P = check(folder, a.first, a.last)
        for p in P[:60]:
            F.say(f"FRAME  {p}")
        F.say(f"frame check: {a.last - a.first + 1} frames, {len(P)} problems")
        if a.check or P and not a.force:
            return 1 if P else 0
        out = F.ROOT / "deliver" / a.out
        bad = sound_first(audio, a.first, a.last) if audio else []
        for p in bad:
            F.say(f"SOUND  {p}")
        if bad and not a.force:
            F.say("FAILED: nothing was encoded, because the sound would not pass")
            return 1
        err = encode(folder, a.first, a.last, out, a.crf, a.grain, audio)
        if err:
            F.say(f"FAILED: {err}")
            return 1
    else:
        out = Path(a.verify)
    P = verify(out, folder, a.first, a.last, bool(audio))
    for p in P:
        F.say(f"FILE   {p}")
    if P and not a.verify:
        no = out.with_name(f"NOT_OK_{out.name}")
        F._win.replace_retry(out, no)
        out = no
    F.say(f"{'FAILED' if P else 'VERIFIED'}: {out.name}, {out.stat().st_size / 1048576:.1f} MB, {len(P)} problems")
    F.show_paths(out)
    if a.so_far:
        film, text = so_far(folder, V.audio_file())                  # never a reason to call the shot bad
        F.say(f"{'SO FAR' if film else 'SO FAR NOT'}  {text}")
    return 1 if P else 0


if __name__ == "__main__":
    sys.exit(main())
