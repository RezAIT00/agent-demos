"""Reading and writing MP4 files with ffmpeg. Text is drawn by Pillow, never by ffmpeg's drawtext (it crashes here)."""
import json
import subprocess
from pathlib import Path

import _film as F

FPS = 24
# explicit conversion to BT.709 limited range, and tags that players believe
COLOR = "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int{extra},format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709"
X264_TAGS = "colorprim=bt709:transfer=bt709:colormatrix=bt709"
LOW = F._win.BELOW_NORMAL | F._win.NO_WINDOW


def audio_file():
    """The best sound there is at the moment, or None."""
    for a in F.shots.AUDIO:
        if (F.ROOT / a).exists():
            return F.ROOT / a
    return None


AAC = "320k"            # previews too: at 192k the true peak of the mix rose from -1.4 to +0.9 dB (00, 22 Dec)


def loudness(path):
    """(integrated loudness in LUFS, true peak in dBTP) of the sound in a file, measured after decoding; None when it cannot be measured."""
    import re
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, creationflags=LOW)
    end = r.stderr.rsplit("Summary:", 1)[-1]
    i, p = re.search(r"I:\s+(-?[\d.]+|-inf) LUFS", end), re.search(r"Peak:\s+(-?[\d.]+|-inf) dBFS", end)
    return (float(i[1]), float(p[1])) if i and p else None


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)], capture_output=True, text=True, creationflags=LOW)
    return json.loads(r.stdout or "{}")


THREADS = "4"            # short encodes run outside our turns on this PC and leave the processor to the others (orchestrator, 23 Dec 00:33); encode.py runs inside a turn


def write_mp4(images, size, out, first=1, count=None, crf=20, preset="veryfast", audio=True, grain=False):
    """images: iterator of PIL images (RGB, all `size`). first: film frame of the first image, for the sound. Returns None or an error text."""
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_name(f"tmp{F.os.getpid()}_{out.name}")
    w, h = size[0] // 2 * 2, size[1] // 2 * 2
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-filter_threads", THREADS, "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(FPS), "-i", "pipe:0"]
    a = audio_file() if audio is True else audio or None         # True: the best there is; or a path
    if a:
        cmd += ["-ss", f"{(first - 1) / FPS:.6f}"] + (["-t", f"{count / FPS:.6f}"] if count else []) + ["-i", str(a)]
    cmd += ["-map", "0:v"] + (["-map", "1:a", "-c:a", "aac", "-b:a", AAC, "-ar", "48000"] if a else [])
    cmd += ["-vf", COLOR.format(extra=""), "-threads", THREADS, "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-g", "24", "-x264-params", X264_TAGS, "-movflags", "+faststart", str(tmp)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE, creationflags=LOW)
    try:
        for im in images:
            if im.size != (w, h):
                im = im.resize((w, h))
            p.stdin.write(im.convert("RGB").tobytes())
        p.stdin.close()
    except (BrokenPipeError, OSError):
        pass
    err = p.stderr.read().decode("utf-8", "replace").strip()
    if p.wait() != 0 or not tmp.exists():
        tmp.unlink(missing_ok=True)
        return err or f"ffmpeg ended with code {p.returncode}"
    F._win.replace_retry(tmp, out)
    return None


def read_frames(path, indexes, width=640):
    """{index: PIL image} for chosen frame indexes (0 = first) of a video."""
    from PIL import Image
    st = next(s for s in probe(path)["streams"] if s["codec_type"] == "video")
    w = min(width, st["width"]) // 2 * 2
    h = round(w * st["height"] / st["width"]) // 2 * 2
    idx = sorted(set(indexes))
    out = {}
    for i in range(0, len(idx), 60):                             # a long select expression gets slow, so in portions
        part = idx[i:i + 60]
        sel = "+".join(f"eq(n\\,{n})" for n in part)
        cmd = ["ffmpeg", "-v", "error", "-threads", THREADS, "-filter_threads", THREADS, "-i", str(path), "-vf", f"select='{sel}',zscale=w={w}:h={h}:matrixin=709:rangein=limited:matrix=gbr:range=full,format=gbrp", "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"]
        raw = subprocess.run(cmd, capture_output=True, creationflags=LOW).stdout
        n = w * h * 3
        for k, f in enumerate(part):
            if len(raw) >= (k + 1) * n:
                out[f] = Image.frombytes("RGB", (w, h), raw[k * n:(k + 1) * n])
    return out
