r"""Joins whatever frames exist into one 1800-frame film (missing frames hold the nearest one before), pipes them into ffmpeg. No frames written to disk.
Always through the queue: node {{GPU_QUEUE}} --name rain-b -- python "{{FOLDER}}/director/animatic.py" --src grey --out renders/animatic.mp4 [--w 540] [--range a-b] [--audio file] [--label] [--loop]"""
import sys, os, subprocess, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import tiles
from PIL import Image, ImageDraw
FF = "{{FFMPEG}}"
a = argparse.ArgumentParser(); a.add_argument("--src", default="grey"); a.add_argument("--out"); a.add_argument("--w", type=int, default=540); a.add_argument("--range", dest="rng", default="1-1800"); a.add_argument("--audio"); a.add_argument("--label", action="store_true"); a.add_argument("--crf", default="18"); a.add_argument("--loop", action="store_true", help="append the first second again to check the loop")
o = a.parse_args(); d = tiles.index(o.src); lo, hi = map(int, o.rng.split("-")); W, H = o.w//2*2, round(o.w*1.25)//2*2; out = o.out if os.path.isabs(o.out) else tiles.ROOT+"/"+o.out
fr = list(range(lo, hi+1))+(list(range(1, 31)) if o.loop else [])
cmd = [FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-framerate", "30", "-i", "-"]+(["-ss", str((lo-1)/30), "-i", o.audio, "-shortest"] if o.audio else [])+["-threads", "8", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", o.crf, "-preset", "medium", "-movflags", "+faststart"]+(["-c:a", "aac", "-b:a", "256k"] if o.audio else [])+[out]
p = subprocess.Popen(cmd, stdin=subprocess.PIPE); last, buf, ft, miss = None, None, tiles.font(16), 0
for f in fr:
    w = tiles.world(f); src = d.get(f) or next((d[g] for g in range(f, f-9, -1) if g in d and tiles.world(g) == w), None) or tiles.near(d, f, 8)
    if src is None: miss += 1; im = Image.new("RGB", (W, H), (60, 0, 0)); last = None
    elif src != last: im = Image.open(src).convert("RGB").resize((W, H), Image.LANCZOS); base = im; last = src
    else: im = base
    if o.label: im = im.copy(); ImageDraw.Draw(im).text((8, 6), f"{(f-1)/30:5.2f}s  f{f}  {w}", fill=(255, 255, 255), font=ft, stroke_width=2, stroke_fill=(0, 0, 0))
    p.stdin.write(im.tobytes())
p.stdin.close(); p.wait(); print("ANIMATIC", out, "frames", len(fr), "missing", miss, "ffmpeg", p.returncode); sys.exit(p.returncode)
