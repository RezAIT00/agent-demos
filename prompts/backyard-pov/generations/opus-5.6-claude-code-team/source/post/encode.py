"""Final film: EXR frames -> finished eye view -> H.264 + SOUND's mix. NOT to be run on a sequence before MANAGER passes on the user's OK.
  venv/Scripts/python.exe post/encode.py --check stills/X/f0420.exr      proves the whole chain on ONE picture, writes no video file      --check-audio audio/mix_v2.wav   the same for the sound
  venv/Scripts/python.exe post/encode.py --exr RENDER_DIR --audio audio/mix_v2.wav --out FILM.mp4 --user-approved [--first 1 --last 1800] [--jobs 3, about 1.7 GB each] [--core DIR, default: the frozen scene named in render/SCENE]
Needs every fNNNN.exr of the range. H.264 High yuv420p crf 16, bt709 tags, limited range, AAC 320k 48 kHz levelled to -16 LUFS, true peak under -1.5 dB, faststart."""
import sys, os, re, subprocess, time, tempfile, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); FF = "ffmpeg"
VF = "scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p"
X264 = "-c:v libx264 -preset slow -crf 16 -tune film -profile:v high -level 4.2 -g 60 -bf 3 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv".split()
def work(job):
    import cv2; cv2.setNumThreads(2); import eye, adapt, exrio
    f, p = job; rgb, _ = exrio.read(p); y = eye.finish(rgb, adapt.state(f)); return f, y.shape[1::-1], np.rint(y * 65280).astype("<u2").tobytes()      # 255 * 256: that is how swscale reads 16 bit, 65535 would push white over 235
def raw_in(w, h): return ["-f", "rawvideo", "-pix_fmt", "rgb48le", "-s", f"{w}x{h}", "-r", "30", "-i", "-"]
def loudness(p):
    import soundfile as sf, pyloudnorm as pl; a, r = sf.read(p); return pl.Meter(r).integrated_loudness(a), 20 * np.log10(np.abs(a).max() + 1e-9), len(a) / r
def frozen_core(given=None):
    """core/ of the frozen scene the frames were rendered from: --core, or the one named in render/SCENE"""
    R = os.path.join(os.path.dirname(HERE), "render"); c = given or (os.path.join(R, open(os.path.join(R, "SCENE")).read().strip(), "core") if os.path.exists(os.path.join(R, "SCENE")) else None)
    if not c or not all(os.path.exists(os.path.join(c, n)) for n in ("camera.json", "gaze.json", "luminance.json", "layout.py")): sys.exit(f"no complete frozen core found ({c}): give --core render/scene_vN/core")
    return os.path.abspath(c)
def aac(g): return [f"volume={g:.2f}dB,alimiter=limit=0.75:attack=2:release=60:level=disabled", "-c:a", "aac", "-b:a", "320k", "-ar", "48000"]
def check_audio(p):
    L, pk, sec = loudness(p); t = os.path.join(tempfile.gettempdir(), f"pov_{os.getpid()}.m4a")
    try:
        subprocess.run([FF, "-v", "error", "-y", "-i", p, "-af", *aac(-16 - L), t], check=True); s = subprocess.run([FF, "-hide_banner", "-i", t, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr; s = s[s.rindex("Summary"):]
    finally:
        if os.path.exists(t): os.remove(t)
    I, P = (float(re.search(k + r":\s+(-?[\d.]+)", s).group(1)) for k in ("I", "Peak")); ok = abs(sec - 60) < .1 and abs(I + 16) < .6 and P <= -1.4; print(f"{p}: {sec:.3f} s, {L:.1f} LUFS, peak {pk:.1f} dBFS -> as AAC {I:.1f} LUFS, true peak {P:.1f} dB  {'OK' if ok else 'NOT OK'}"); sys.exit(0 if ok else 1)
def main():
    av = sys.argv[1:]; o = lambda n, d=None: av[av.index("--" + n) + 1] if "--" + n in av else d
    if "--check-audio" in av: check_audio(o("check-audio"))
    if "--check" in av:
        p = o("check"); m = re.search(r"f(\d{4})", os.path.basename(p)); f, (w, h), b = work((int(m.group(1)) if m else 1, p)); a = np.frombuffer(b, "<u2").reshape(h, w, 3) / 65280
        yuv = subprocess.run([FF, "-v", "error", *raw_in(w, h), "-vf", VF, "-f", "rawvideo", "-"], input=b, capture_output=True, check=True).stdout; assert len(yuv) == w * h * 3 // 2, "not 4:2:0"
        back = subprocess.run([FF, "-v", "error", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", f"{w}x{h}", "-i", "-", "-vf", "scale=in_range=tv:in_color_matrix=bt709:out_range=pc:flags=lanczos+accurate_rnd+full_chroma_int,format=rgb24", "-f", "rawvideo", "-"], input=yuv, capture_output=True, check=True).stdout
        c = np.frombuffer(back, np.uint8).reshape(h, w, 3) / 255; Y = np.frombuffer(yuv, np.uint8)[:w * h]; d = (c - a).reshape(-1, 3).mean(0) * 255
        r = subprocess.run([FF, "-v", "error", *raw_in(w, h), "-vf", VF, *X264, "-f", "null", "-"], input=b, capture_output=True, text=False); print(f"picture {w}x{h} frame {f}: luma {Y.min()}..{Y.max()} (legal 16..235), colour shift after the round trip {d.round(2)} of 255, encoder settings {'accepted' if r.returncode == 0 else r.stderr.decode()}")
        assert np.abs(d).max() < .8 and r.returncode == 0; print("chain OK, nothing written"); return
    if "--user-approved" not in av or not os.path.exists(os.path.join(os.path.dirname(HERE), "render", "APPROVED")): sys.exit("Stopped: needs render/APPROVED (only MANAGER creates it, when the user has said yes) and --user-approved")
    core = frozen_core(o("core")); os.environ["BACKYARD_CORE"] = core; print("eye, gaze, blinks and light from", core)      # the workers inherit it
    d, out, a0, a1 = o("exr"), o("out"), int(o("first", 1)), int(o("last", 1800)); jobs = [(f, os.path.join(d, f"f{f:04d}.exr")) for f in range(a0, a1 + 1)]; miss = [f for f, p in jobs if not os.path.exists(p)]
    if miss: sys.exit(f"{len(miss)} frames missing: {miss[:20]}")
    import adapt; k = adapt.track()
    if not k["real"]: sys.exit("core/luminance.json is missing: the exposure would be a stand-in")
    import exrio; off = {f: round(adapt.stale(exrio.read(p)[0], f), 1) for f, p in jobs[::max(1, len(jobs) // 24)]}; far = {f: v for f, v in off.items() if abs(v) > .7}
    if len(far) > 2: sys.exit(f"core/luminance.json does not fit the rendered frames (stops off per frame: {far}). LIGHT must measure the final scene first")
    from multiprocessing import Pool
    au, snd = o("audio"), []
    if au:
        L, pk, sec = loudness(au); g = -16 - L; print(f"audio {sec:.2f}s  {L:.1f} LUFS, peak {pk:.1f} dBFS -> {g:+.1f} dB")
        if abs(sec - 60) > .1 and (a0, a1) == (1, 1800): sys.exit("audio is not 60 s long")
        snd = ["-ss", f"{(a0 - 1) / 30:.4f}", "-i", au]; af = ["-map", "0:v", "-map", "1:a", "-af", *aac(g), "-shortest"]
    t = time.time(); ff = None; tmp = out + ".part.mp4"
    with Pool(int(o("jobs", 3))) as pool:
        for i, (f, (w, h), b) in enumerate(pool.imap(work, jobs, chunksize=1)):
            if ff is None: ff = subprocess.Popen([FF, "-v", "error", "-y", *raw_in(w, h), *snd, "-vf", VF, *X264, *(af if au else []), "-movflags", "+faststart", tmp], stdin=subprocess.PIPE, creationflags=0x4000)
            ff.stdin.write(b)
            if i % 60 == 0: print(f"{f}  {(time.time() - t) / (i + 1):.2f}s/frame", flush=True)
    ff.stdin.close()
    if ff.wait(): sys.exit("ffmpeg failed")
    os.replace(tmp, out); print("done", out, f"{os.path.getsize(out) / 1e6:.0f} MB in {time.time() - t:.0f}s")
if __name__ == "__main__": main()
