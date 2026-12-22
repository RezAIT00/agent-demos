"""Frames -> graded video. Blender's python.exe lead/make_video.py renders/<folder> out.mp4 --fps 30 [--audio sound/mix.wav] [--grid grid.jpg]
Works from EXR (grade.py develops them) or from ready PNGs. Pipes raw frames straight into ffmpeg."""
import os, sys, glob, argparse, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import grade as G, numpy as np
from concurrent.futures import ThreadPoolExecutor
a = argparse.ArgumentParser(); a.add_argument("folder"); a.add_argument("out"); a.add_argument("--fps", type=float, default=30); a.add_argument("--audio"); a.add_argument("--grid")
a.add_argument("--crf", default="17"); a.add_argument("--preset", default="slow"); o = a.parse_args()
f = sorted(glob.glob(os.path.join(o.folder, "t_*.exr"))) or sorted(glob.glob(os.path.join(o.folder, "t_*.png")))
def one(p):
    t = float(os.path.basename(p)[2:-4])
    b = G.oiio.ImageBuf(p); x = b.get_pixels(G.oiio.FLOAT)[..., :3]
    if p.endswith(".exr"): x = G.develop(x.copy(), t)
    return G.dither8(x, t)
h, w = one(f[0]).shape[:2]
cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-framerate", str(o.fps), "-i", "-"]
if o.audio: cmd += ["-i", o.audio, "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-shortest"]
W, H = w // 2 * 2, h // 2 * 2
cmd += ["-vf", f"crop={W}:{H}:0:0,scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p", "-c:v", "libx264", "-profile:v", "high", "-crf", o.crf, "-preset", o.preset, "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", o.out]
p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
with ThreadPoolExecutor(6) as ex:
    for k in range(0, len(f), 24):
        for im in ex.map(one, f[k:k + 24]): p.stdin.write(im.tobytes())
p.stdin.close(); p.wait(); print(len(f), "frames", w, h, os.path.getsize(o.out) // 1024, "kB")
