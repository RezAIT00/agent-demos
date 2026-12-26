r"""After ALL final frames exist.  Three separate steps, each its own command:
  python director/finish.py check  [--dir final/frames]      reads all 1800 frames with 8 threads: size, damage, black, frozen pairs, brightness pops. No GPU.
  node {{GPU_QUEUE}} --name rain-b -- python "{{FOLDER}}/director/finish.py" encode --out final/raindrop_worlds.mp4
  python director/finish.py sheet --out final/contact_sheet.jpg     every 150th frame, 360 px wide, 4x3
  python director/finish.py probe --out final/raindrop_worlds.mp4   stream data, loudness, and the picture of 12 decoded frames against the PNGs"""
import sys, os, subprocess, argparse, json
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
R = "{{FOLDER}}"; FB = "{{FFMPEG_DIR}}/"
a = argparse.ArgumentParser(); a.add_argument("what"); a.add_argument("--dir", default="final/frames"); a.add_argument("--out"); a.add_argument("--audio", default="audio/rain_mix.wav"); a.add_argument("--size", default="1080x1350"); a.add_argument("--n", type=int, default=1800)
o = a.parse_args(); ab = lambda p: p if os.path.isabs(p) else R+"/"+p; D = ab(o.dir); fp = lambda f: f"{D}/f_{f:04d}.png"; SZ = tuple(map(int, o.size.split("x")))
bad = 0
if o.what == "check":
    def one(f):
        try:
            im = Image.open(fp(f)); im.load(); s = im.size; g = np.asarray(im.convert("RGB").resize((216, 270), Image.BOX), np.float32); return f, s, g
        except Exception as e: return f, None, str(e)
    prev = None; lum = []; dif = []
    with ThreadPoolExecutor(8) as ex:
        for f, s, g in ex.map(one, range(1, o.n+1)):
            if s is None: print("DAMAGED or missing", f, g[:80]); bad += 1; prev = None; lum.append(np.nan); dif.append(np.nan); continue
            if s != SZ: print("WRONG SIZE", f, s); bad += 1
            m = float(g.mean()); lum.append(m); dif.append(np.nan if prev is None else float(abs(g-prev).mean())); prev = g
            if m < 12: print("NEARLY BLACK", f, "%.1f" % m); bad += 1
            if dif[-1] < 0.25: print("FROZEN PAIR", f-1, f, "%.2f" % dif[-1]); bad += 1
    L, d = np.array(lum), np.array(dif)
    for i in range(1, len(L)-1):     # a pop: one frame unlike both neighbours, while the neighbours agree
        if abs(L[i]-L[i-1]) > 8 and abs(L[i]-L[i+1]) > 8 and abs(L[i-1]-L[i+1]) < 4: print("BRIGHTNESS POP", i+1, "%.0f %.0f %.0f" % (L[i-1], L[i], L[i+1])); bad += 1
    for i in range(3, len(d)-3):
        n = np.nanmedian(np.r_[d[i-3:i], d[i+1:i+4]])
        if d[i] > 3*n+6: print("JUMP into", i+1, "%.1f against %.1f around it" % (d[i], n)); bad += 1
    print("CHECK", o.n, "frames, problems:", bad)
elif o.what == "encode":
    out = ab(o.out or "final/raindrop_worlds.mp4")
    cmd = [FB+"ffmpeg.exe", "-v", "error", "-y", "-framerate", "30", "-start_number", "1", "-i", f"{D}/f_%04d.png", "-i", ab(o.audio), "-frames:v", str(o.n), "-t", str(o.n/30), "-threads", "8",
        "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "14", "-preset", "slow", "-tune", "film", "-c:a", "aac", "-b:a", "320k", "-movflags", "+faststart", out]
    bad = subprocess.call(cmd); print("ENCODE", out, "exit", bad, "MB %.1f" % (os.path.getsize(out)/1e6))
elif o.what == "sheet":
    W = 360; H = 450; sh = Image.new("RGB", (4*W, 3*H))
    for i in range(12): sh.paste(Image.open(fp(min(1+150*i, o.n))).convert("RGB").resize((W, H), Image.LANCZOS), (i % 4*W, i//4*H))
    out = ab(o.out or "final/contact_sheet.jpg"); sh.save(out, quality=94); print("SHEET", out, sh.size)
elif o.what == "probe":
    out = ab(o.out or "final/raindrop_worlds.mp4")
    j = json.loads(subprocess.run([FB+"ffprobe.exe", "-v", "error", "-count_packets", "-show_entries", "stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_read_packets,color_space,bit_rate,sample_rate,duration", "-of", "json", out], capture_output=True, text=True).stdout)
    for s in j["streams"]: print(s)
    e = subprocess.run([FB+"ffmpeg.exe", "-hide_banner", "-nostats", "-threads", "8", "-i", out, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr; print("LOUDNESS", " ".join(x.strip() for x in e.splitlines()[-14:] if "I:" in x or "Peak:" in x))
    for k in range(12):
        f = min(1+150*k, o.n); raw = subprocess.run([FB+"ffmpeg.exe", "-v", "error", "-threads", "4", "-ss", "%.4f" % max(0, (f-1)/30-0.012), "-i", out, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
        v = np.frombuffer(raw, np.uint8).reshape(SZ[1], SZ[0], 3).astype(float); p = np.asarray(Image.open(fp(f)).convert("RGB"), float); m = abs(v-p).mean(); bad += m > 4; print("frame", f, "video against PNG: mean difference %.2f, mean colour shift" % m, (v-p).mean((0, 1)).round(2))
    print("PROBE problems:", bad)
sys.exit(1 if bad else 0)
