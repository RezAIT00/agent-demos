"""Does the film command of world/render.py keep all 2221 frames in order and the sound in place? Small numbered pictures, real mix.  python flight/mux_test.py
check=<film.mp4>: tests a finished film instead (frame count, rate, length, sound against the mix)."""
import sys, os, subprocess, json, wave, numpy as np, cv2
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); A = dict(x.split("=", 1) for x in sys.argv[1:]); B = "C:/ffmpeg/ffmpeg-8.1-essentials_build/bin/"; T = "flight/work/muxtest"; N = 2221; MIX = "audio/out/mix.wav"; run = lambda c: subprocess.run(c, capture_output=True)
def pcm(p): return np.frombuffer(run([B + "ffmpeg", "-v", "error", "-i", p, "-f", "s16le", "-ac", "1", "-ar", "48000", "-"]).stdout, "<i2").astype(float)
def check(p, coded):
    j = json.loads(run([B + "ffprobe", "-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", p]).stdout); v, a = [next((s for s in j["streams"] if s["codec_type"] == t), None) for t in ("video", "audio")]
    print(p, v["width"], v["height"], v["codec_name"], v["pix_fmt"], v["r_frame_rate"], "frames", v["nb_read_frames"], "->", "OK" if int(v["nb_read_frames"]) == N else "WRONG", "| video", v["duration"], "s, starts", v["start_time"], "| sound", a and (a["codec_name"], a["duration"], "starts", a["start_time"]), "| film", j["format"]["duration"], "s,", int(j["format"]["size"]) >> 20, "MB")
    if a:
        x, y = pcm(p), pcm(MIX); s = 48000 * 40; w = 48000 * 4; q = np.fft.irfft(np.fft.rfft(x[s:s + w]) * np.conj(np.fft.rfft(y[s:s + w]))); k = int(q.argmax()); k -= w * (k > w // 2); L = min(len(x), len(y)); print(f"sound shifted by {k} samples = {k / 48:.2f} ms; decoded {len(x)} of {len(y)} samples; last 0.1 s level {20 * np.log10(np.sqrt((x[-4800:] ** 2).mean()) / 32768 + 1e-9):.1f} dB, in the mix {20 * np.log10(np.sqrt((y[-4800:] ** 2).mean()) / 32768 + 1e-9):.1f} dB")
    if coded:
        r = np.frombuffer(run([B + "ffmpeg", "-v", "error", "-i", p, "-f", "rawvideo", "-pix_fmt", "gray", "-"]).stdout, np.uint8).reshape(-1, 72, 192); n = [int(sum((f[36, 8 + 16 * b] > 128) << b for b in range(12))) for f in r]; bad = [(i + 1, k) for i, k in enumerate(n) if k != i + 1]; print("picture order:", "every frame once and in place" if len(n) == N and not bad else f"{len(n)} frames, wrong: {bad[:10]}")
if "check" in A: check(A["check"], False); sys.exit()
os.makedirs(T, exist_ok=True)
for f in range(1, N + 1):
    i = np.zeros((72, 192, 3), np.uint8)
    for b in range(12): i[:, 16 * b:16 * b + 16] = 235 if f >> b & 1 else 20
    cv2.imwrite(f"{T}/film_{f:04d}.png", i)
lst = f"{T}/list.txt"; open(lst, "w").write("".join(f"file 'film_{f:04d}.png'\nduration {1 / 30:.6f}\n" for f in range(1, N + 1)))
V = ["-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-r", "30", "-movflags", "+faststart", "-threads", "4"]
for name, inp in (("render_py", ["-r", "30", "-f", "concat", "-safe", "0", "-i", lst, "-i", MIX, "-c:a", "aac", "-b:a", "256k", "-shortest"]), ("sequence", ["-framerate", "30", "-start_number", "1", "-i", f"{T}/film_%04d.png", "-i", MIX, "-c:a", "aac", "-b:a", "320k"])):
    r = run([B + "ffmpeg", "-v", "error", "-y", *inp, *V, f"{T}/{name}.mp4"]); r.stderr and print(r.stderr.decode(errors="replace")[-400:]); check(f"{T}/{name}.mp4", True)
