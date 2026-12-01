"""Loudness-normalise the mix, encode MP4s, make frame grids / contact sheet / spectrogram.

usage: python deliver.py loudness
       python deliver.py encode --frames DIR --fps 30 --pattern s%05d.png --name preview.mp4
       python deliver.py grids --video FILE --prefix NAME
       python deliver.py sheet --video FILE --out FILE
       python deliver.py spectrum
"""
import os, sys, json, re, subprocess, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, OUT, AUDIO, RENDERS, VIDEO_LEN

FFDIR = os.environ.get("FFMPEG_DIR", "")  # folder holding ffmpeg and ffprobe; empty = use PATH
FF = os.path.join(FFDIR, "ffmpeg") if FFDIR else "ffmpeg"
FP = os.path.join(FFDIR, "ffprobe") if FFDIR else "ffprobe"
LOW = 0x4000


def run(args, quiet=True):
    r = subprocess.run(args, capture_output=True, text=True, creationflags=LOW)
    if r.returncode != 0:
        print(r.stderr[-3000:])
        raise SystemExit("ffmpeg failed: " + " ".join(args[:6]))
    return r.stderr


def measure(path):
    err = run([FF, "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"])
    tail = err[err.rfind("Summary:"):]
    get = lambda pat: float(re.search(pat, tail).group(1))
    return dict(I=get(r"I:\s+(-?[\d.]+) LUFS"), LRA=get(r"LRA:\s+(-?[\d.]+) LU"), TP=get(r"Peak:\s+(-?[\d.]+) dBFS"))


def loudness():
    src = os.path.join(AUDIO, "mix_raw.wav")
    dst = os.path.join(AUDIO, "crash_mix.wav")
    err = run([FF, "-hide_banner", "-nostats", "-i", src, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"])
    j = json.loads(err[err.rfind("{"):err.rfind("}") + 1])
    flt = ("loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=%s:measured_TP=%s:measured_LRA=%s:measured_thresh=%s:offset=%s:linear=true"
           % (j["input_i"], j["input_tp"], j["input_lra"], j["input_thresh"], j["target_offset"]))
    run([FF, "-hide_banner", "-y", "-i", src, "-af", flt, "-ar", "48000", "-c:a", "pcm_s16le", dst])
    m = measure(dst)
    # if the dynamic fallback missed the target, trim with plain gain and a true-peak safe limiter
    if abs(m["I"] + 16.0) > 0.6:
        gain = -16.0 - m["I"]
        tmp = dst + ".tmp.wav"
        run([FF, "-hide_banner", "-y", "-i", dst, "-af", "volume=%.2fdB,alimiter=limit=0.82:attack=3:release=60:level=false" % gain, "-ar", "48000", "-c:a", "pcm_s16le", tmp])
        os.replace(tmp, dst)
        m = measure(dst)
    st = run([FF, "-hide_banner", "-nostats", "-i", dst, "-af", "astats=measure_perchannel=none", "-f", "null", "-"])
    peak = re.search(r"Peak level dB:\s+(-?[\d.]+)", st)
    flat = re.search(r"Flat factor:\s+([\d.]+)", st)
    clipped = re.search(r"Peak count:\s+([\d.]+)", st)
    m.update(sample_peak_dB=float(peak.group(1)) if peak else None, flat_factor=float(flat.group(1)) if flat else None,
             peak_count=float(clipped.group(1)) if clipped else None)
    print("LOUDNESS crash_mix.wav:", json.dumps(m))
    with open(os.path.join(AUDIO, "loudness.json"), "w") as fh:
        json.dump(m, fh, indent=1)


def spectrum():
    src = os.path.join(AUDIO, "crash_mix.wav")
    spec = os.path.join(AUDIO, "spectrogram.png")
    run([FF, "-hide_banner", "-y", "-i", src, "-lavfi", "showspectrumpic=s=1700x640:legend=1:scale=log:fscale=log:color=magma:start=20:stop=18000", spec])
    wavp = os.path.join(AUDIO, "waveform.png")
    run([FF, "-hide_banner", "-y", "-i", src, "-lavfi", "showwavespic=s=1700x300:split_channels=1:colors=0x39a0ff|0xffb21c:scale=lin", "-frames:v", "1", wavp])
    print(spec)
    print(wavp)


def encode(a):
    os.makedirs(OUT, exist_ok=True)
    out = os.path.join(OUT, a.name)
    args = [FF, "-hide_banner", "-y", "-framerate", str(a.fps), "-i", os.path.join(a.frames, a.pattern)]
    snd = os.path.join(AUDIO, "crash_mix.wav")
    if os.path.exists(snd):
        args += ["-i", snd]
    args += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", str(a.crf), "-preset", "slow", "-movflags", "+faststart",
             "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
             "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p"]
    if os.path.exists(snd):
        args += ["-c:a", "aac", "-b:a", "192k", "-shortest"]
    args.append(out)
    run(args)
    info = subprocess.run([FP, "-v", "error", "-show_entries", "stream=codec_name,width,height,r_frame_rate,pix_fmt,nb_frames,sample_rate,channels:format=duration,size,bit_rate", "-of", "json", out], capture_output=True, text=True).stdout
    print(out)
    print(info)


def duration(path):
    return float(subprocess.run([FP, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip())


def grids(a):
    d = duration(a.video)
    n = int(d + 0.999)
    pages = (n + 29) // 30
    for k in range(pages):
        out = os.path.join(RENDERS, "%s_grid%d.png" % (a.prefix, k + 1))
        sel = "fps=1:round=down,select='between(n\\,%d\\,%d)',scale=216:-1,tile=6x5:padding=4:color=black" % (k * 30, k * 30 + 29)
        run([FF, "-hide_banner", "-y", "-i", a.video, "-vf", sel, "-frames:v", "1", out])
        print(out)


def sheet(a):
    r = subprocess.run([FP, "-v", "error", "-count_packets", "-select_streams", "v:0", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", a.video], capture_output=True, text=True)
    total = int(r.stdout.strip().rstrip(","))
    picks = [int((i + 0.5) * total / 12) for i in range(12)]
    expr = "+".join("eq(n\\,%d)" % p for p in picks)
    run([FF, "-hide_banner", "-y", "-i", a.video, "-vf", "select='%s',scale=360:-1,tile=4x3:padding=6:color=black" % expr, "-frames:v", "1", a.out])
    print(a.out, "frames", picks)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd")
    ap.add_argument("--frames")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--pattern", default="s%05d.png")
    ap.add_argument("--name", default="preview.mp4")
    ap.add_argument("--crf", type=int, default=18)
    ap.add_argument("--video")
    ap.add_argument("--prefix", default="preview")
    ap.add_argument("--out")
    a = ap.parse_args()
    {"loudness": loudness, "spectrum": spectrum}.get(a.cmd, lambda: {"encode": encode, "grids": grids, "sheet": sheet}[a.cmd](a))()
