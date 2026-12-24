p='post/edit.py'; s=open(p,encoding='utf8').read()
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
a=s.index('def enc(out, extra'); b=s.index('def film_out(')
s=s[:a]+'''class YUV:
    """RGB -> 8 bit BT.709 4:2:0 (left-sited chroma) in float with +-1 LSB triangular dither: halves the colour banding of dark gradients against plain rounding. New pattern every frame."""
    def __init__(s):
        g = np.random.default_rng(7); t = lambda h, w, c: g.random((h + 64, w + 64, c), np.float32) - g.random((h + 64, w + 64, c), np.float32); s.y, s.c = t(H, W, 1)[..., 0], t(H // 2, W // 2, 2)
    def __call__(s, a, i):
        x, y = np.random.default_rng(i).integers(0, 64, 2); a = a.astype(np.float32); w = np.float32([.0722, .7152, .2126]); Y = cv2.transform(a, w[None])
        b = cv2.sepFilter2D(a, -1, np.float32([.25, .5, .25]), np.float32([1]), borderType=cv2.BORDER_REPLICATE)[:, ::2]; b = (b[::2] + b[1::2]) * .5; l = cv2.transform(b, w[None]); C = np.stack([(b[..., 0] - l) / 1.8556, (b[..., 2] - l) / 1.5748], -1) * (224 / 255) + 128
        black = a.max() == 0; Y = Y * (219 / 255) + 16
        if not black: Y = Y + s.y[y:y + H, x:x + W]; C = C + s.c[y:y + H // 2, x:x + W // 2]
        C = np.clip(C + .5, 16, 240).astype(np.uint8); return np.clip(Y + .5, 16, 235).astype(np.uint8).tobytes() + C[..., 0].tobytes() + C[..., 1].tobytes()
def enc(out, extra, snd=True, ab="320k"):
    c = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"] + (["-i", MIX] if snd else [])
    c += ["-vf", "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv", "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv", "-chroma_sample_location", "left", "-r", str(FPS)] + extra
    c += (["-c:a", "aac", "-b:a", ab, "-ar", "48000", "-af", "apad", "-t", f"{(sum(len(span(k)) for k in SH) + TAIL) / FPS:.6f}"] if snd else []) + ["-movflags", "+faststart", out + ".part.mp4"]; return subprocess.Popen(c, stdin=subprocess.PIPE)
'''+s[b:]
r('n = 0; t0 = time.time(); TH = []','n = 0; t0 = time.time(); TH = []; Q = YUV()'); r('b = im.tobytes(); n += 1','b = Q(im, n); n += 1'); r('p.stdin.write(bytes(W * H * 3))','p.stdin.write(b"\\x10" * (W * H) + b"\\x80" * (W * H // 2))')
r('["-preset", "slow", "-crf", "12", "-bf", "2", "-g", "48"]','["-preset", "slow", "-crf", "12", "-maxrate", "60M", "-bufsize", "60M", "-level", "4.2", "-bf", "2", "-g", "48", "-threads", "2", "-x264-params", "chroma-qp-offset=-3"]')
r('"-bufsize", "40M", "-bf", "2", "-g", "48", "-level", "4.2"]','"-bufsize", "40M", "-bf", "2", "-g", "48", "-level", "4.2", "-threads", "2", "-x264-params", "chroma-qp-offset=-3"]')
open(p,'w',encoding='utf8').write(s)
