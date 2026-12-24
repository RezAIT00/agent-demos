"""tiles.py PICTURE [OUT_DIR]: cuts a full-size still into 6 enlarged tiles (3 x 2, small overlap) as JPG, so that a final can be read corner to corner. By 00."""
import subprocess, sys, pathlib
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else "review/wip00/look/tiles"); out.mkdir(parents=True, exist_ok=True)
W, H, tw, th = 1920, 804, 680, 430
for r, y in enumerate((0, H - th)):
    for c, x in enumerate((0, (W - tw) // 2, W - tw)):
        o = out / f"{src.stem}_{r+1}{c+1}.jpg"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-threads", "4", "-filter_threads", "4", "-i", str(src), "-vf", f"crop={tw}:{th}:{x}:{y},scale=1360:-2:flags=lanczos", "-pix_fmt", "yuvj444p", "-q:v", "2", str(o)], check=True)
        print(o.as_posix())
