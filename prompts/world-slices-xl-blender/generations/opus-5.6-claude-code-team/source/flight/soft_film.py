"""Moving preview of the film on the CPU: python flight/soft_film.py a-b out.mp4 [flight.json] [WxH]   (film frames). Colours and shapes are point clouds of the real countries, not the final look."""
import sys, os, json, subprocess, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import soft; from film_grid import fr; from concurrent.futures import ThreadPoolExecutor
a, b = map(int, sys.argv[1].split("-")); F = json.load(open(sys.argv[3] if len(sys.argv) > 3 else "flight/flight.json")); w, h = map(int, (sys.argv[4] if len(sys.argv) > 4 else "640x360").split("x")); b = min(b, len(F)); soft.world(1)
p = subprocess.Popen([r"{{FFMPEG}}", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", "30", "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-threads", "2", sys.argv[2]], stdin=subprocess.PIPE); S = []
with ThreadPoolExecutor(4) as ex:
    for i0 in range(a - 1, b, 24):
        for im, st in ex.map(lambda i: soft.render(fr(F[i]), w, h), range(i0, min(b, i0 + 24))): p.stdin.write(np.asarray(im, np.uint8).tobytes()); S.append((st["land"], st["open"], st["core"]))
p.stdin.close(); p.wait(); np.save(sys.argv[2] + ".npy", np.array(S)); print("SOFT", a, b, len(S))
