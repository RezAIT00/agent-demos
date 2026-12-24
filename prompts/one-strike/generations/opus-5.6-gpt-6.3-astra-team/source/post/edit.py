"""ONE STRIKE editor (CAM).   venv/Scripts/python.exe tools/q.py run --timeout 900 -- venv/Scripts/python.exe post/edit.py wip|final|cuts
wip    render/one_strike_WIP.mp4: per shot the best source: final frames > newest preview run of the shot's owner > grey animatic. Stepped previews are bridged by optical flow,
       very sparse ones are held with the animatic moving in the corner. Small label = shot, frame, source (--clean: none). Writes render/WIP_sources.json
final  render/one_strike_MASTER.mp4 (crf 12) and render/one_strike_X.mp4 (22 Mbit). Grades new farm frames first. Stops if one single frame is not final (--force to look anyway).
cuts   render/cuts/cutN.jpg + numbers: last 2 / first 2 frames of every cut from the WIP sources
Cut = core/shots.json. post/edit.json (optional): {"trim": {"S07": [first, last]}, "src": {"S06": "stills/SPLIT/S06_x_*.png"} (force a source), "fallback": {...} (if the owner has no Sxx_ frames)}. Sound starts on frame 1; 24 black frames carry its tail."""
import os, sys, json, glob, re, subprocess, time, argparse
for k in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS"): os.environ.setdefault(k, "1")
import numpy as np, cv2
cv2.setNumThreads(2); R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = lambda *a: os.path.join(R, *a); W, H, FPS, TAIL = 1920, 1080, 24, 24; PY = P("venv", "Scripts", "python.exe")
SKIP = re.compile(r"plate|lite|base|clay|motion|nodrop|lod", re.I); 
def load(p, d): return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d
SH = load(P("core", "shots.json"), {}); CF = load(P("post", "edit.json"), {}); MIX = P(CF.get("mix", "sound/one_strike_mix.wav"))
def num(p): m = re.findall(r"(\d+)(?=\.\w+$)", p); return int(m[0]) if m else -1
def span(k): a, b = CF.get("trim", {}).get(k, (1, SH[k]["frames"])); return range(a, b + 1)
def fresh(p):                                                                  # finished files only
    try: return os.path.getsize(p) > 5000 and time.time() - os.path.getmtime(p) > 2
    except OSError: return False
def finals(k, why=None):
    """graded farm frames; one counts only if its EXR exists and is older (a re-rendered shot leaves old graded frames behind)"""
    d = {}
    for p in glob.glob(P("render", "graded", k, "[0-9]*.png")):
        e = P("render", "frames", k, f"{num(p):04d}.exr")
        if not fresh(p): continue
        if not os.path.exists(e): why is not None and why.append(f"{k} {num(p)} graded without EXR"); continue
        if os.path.getmtime(e) > os.path.getmtime(p): why is not None and why.append(f"{k} {num(p)} graded is older than its EXR"); continue
        d[num(p)] = p
    return d
def grade_new():
    for k in SH:
        if glob.glob(P("render", "frames", k, "[0-9]*.exr")): subprocess.run([PY, P("post", "grade.py"), "--shot", k, "--in-dir", P("render", "frames", k), "--out-dir", P("render", "graded", k), "--missing", "--jobs", "3"], cwd=R)
def gap(fr, k): s = span(k); q = sorted(f for f in fr if s[0] <= f <= s[-1]); return max(np.diff([s[0]] + q + [s[-1]])) if q else 999
def source(k):
    """-> (name, {frame: path}, kind)   kind: final | step | sparse | anim"""
    n = len(span(k)); f = finals(k); kind = lambda d: "step" if gap(d, k) <= 9 else "sparse"
    if len(f) >= n: return "FINAL", f, "final"
    if f and gap(f, k) <= 9: return f"FINAL {len(f)}/{n}", f, "step"
    if k == "S01" and len(finals("S01P")) >= 108:                               # from f79 on the frame is the plate, 1:1; before that the drop preview
        d = {num(p): p for p in glob.glob(P("stills", "RAIN", "S01_mo_*.png")) if num(p) < 78}; d.update({f: p for f, p in finals("S01P").items() if f >= 79}); return "drop preview + final plate", d, "step"
    if k in CF.get("src", {}):
        d = {num(p): p for p in glob.glob(P(CF["src"][k])) if fresh(p)}
        if d: return "chosen", d, kind(d)
    runs = {}
    for o in dict.fromkeys((SH[k]["owner"], "LOOK", "ASM", "DIRECTOR")):
        for p in glob.glob(P("stills", o, k + "_*.png")):
            t = re.sub(r"_?\d+\.png$", "", os.path.basename(p))
            if num(p) in span(k) and not SKIP.search(t) and fresh(p): runs.setdefault((o, t), {})[num(p)] = p
    new = lambda d: max(os.path.getmtime(p) for p in d.values()); full = {q: d for q, d in runs.items() if gap(d, k) <= 9}; own = {q: d for q, d in runs.items() if len(d) >= 2 and q[0] == SH[k]["owner"]}
    if full and own and max(map(new, own.values())) - max(map(new, full.values())) > 1500: full = {}                        # an old complete run loses against the owner's newer stills
    if not full and not own and k in CF.get("fallback", {}):
        d = {num(p): p for p in glob.glob(P(CF["fallback"][k])) if fresh(p) and num(p) in span(k)}
        if d: return "stills", d, kind(d)
    for pool in (full, own, {q: d for q, d in runs.items() if len(d) >= 2}):
        if pool:
            top = max(map(new, pool.values())); late = {q: d for q, d in pool.items() if new(d) > top - 1500}      # recent runs: a well covered one beats a two-frame test
            q = max(late, key=lambda q: (-round(gap(late[q], k) / 20), new(late[q]))); d = pool[q]; t1 = new(d); d = {f: p for f, p in d.items() if os.path.getmtime(p) > t1 - 1800}   # one tag, one session
            return f"{q[0]} {q[1]} {time.strftime('%H:%M', time.localtime(t1))}", d, kind(d)
    return "animatic", {}, "anim"
def rd(p, w=W, h=H):
    for _ in range(5):
        a = cv2.imread(p, 1)
        if a is not None: return a if a.shape[:2] == (h, w) else cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA if a.shape[1] > w else cv2.INTER_CUBIC)
        time.sleep(.4)
    raise IOError(p)
ANIM = lambda k, f: P("tmp", "cam", "full", f"{k}_{f:04d}.jpg")
class Flow:
    def __init__(s): s.key = None; s.g = np.stack(np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)), -1)
    def at(s, pa, pb, u):
        if s.key != (pa, pb):
            s.a, s.b = rd(pa), rd(pb); g = [cv2.cvtColor(cv2.resize(x, (W // 3, H // 3), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY) for x in (s.a, s.b)]; g = [cv2.convertScaleAbs(np.sqrt(x / 255.) * 255) for x in g]
            D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); up = lambda q: cv2.resize(cv2.GaussianBlur(q, (0, 0), 3), (W, H)) * 3; s.f, s.r = up(D.calc(g[0], g[1], None)), up(D.calc(g[1], g[0], None)); s.key = (pa, pb)
        w = lambda im, m: cv2.remap(im, m, None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        return cv2.addWeighted(w(s.a, s.g - s.f * u), 1 - u, w(s.b, s.g - s.r * (1 - u)), u, 0)
FL = Flow()
def picture(k, f, src, label=True, bridge=True):
    name, d, kind = src
    if kind == "anim":
        p = ANIM(k, f); im = rd(p) if os.path.exists(p) else np.full((H, W, 3), 30, np.uint8)
    elif f in d: im = rd(d[f])
    else:
        q = sorted(d); lo = max([x for x in q if x < f], default=q[0]); hi = min([x for x in q if x > f], default=q[-1]); u = (f - lo) / (hi - lo) if hi > lo else 0
        if lo == hi or not bridge: im = rd(d[lo if u < .5 or lo == hi else hi])
        elif lo > f or hi < f: im = rd(d[lo if hi < f else hi])
        elif kind == "step": im = FL.at(d[lo], d[hi], u)
        else: u = min(1, max(0, (f - (lo + hi) / 2) / 8 + .5)); im = rd(d[lo]) if u == 0 else rd(d[hi]) if u == 1 else cv2.addWeighted(rd(d[lo]), 1 - u, rd(d[hi]), u, 0)
    if label and kind != "final" and not (name.startswith("FINAL") and f in d):
        if kind == "sparse" and os.path.exists(ANIM(k, f)): im[H - 250:H - 34, W - 408:W - 24] = rd(ANIM(k, f), 384, 216)
        cv2.putText(im, f"{k} {f:03d}  film {film(k, f):03d}  {name}{'  (held)' if kind == 'sparse' else ''}", (24, H - 18), 0, .55, (0, 0, 0), 3, cv2.LINE_AA); cv2.putText(im, f"{k} {f:03d}  film {film(k, f):03d}  {name}{'  (held)' if kind == 'sparse' else ''}", (24, H - 18), 0, .55, (150, 170, 180), 1, cv2.LINE_AA)
    return im
def film(k, f):
    n = 0
    for q in sorted(SH):
        if q == k: return n + f - span(k)[0] + 1
        n += len(span(q))
class YUV:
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
def film_out(outs, srcs, label, bridge=True):
    ps = [(o, enc(o, x, ab="256k" if o.endswith(("_X.mp4", "_X_TEST.mp4")) else "320k")) for o, x in outs]; n = 0; t0 = time.time(); TH = []; Q = YUV()
    for k in sorted(SH):
        for f in span(k):
            im = picture(k, f, srcs[k], label, bridge); TH.append(thumb(im)); b = Q(im, n); n += 1
            for _, p in ps: p.stdin.write(b)
        print(f"{k} {len(span(k))} f  {srcs[k][2]:6s} {srcs[k][0]}  {time.time()-t0:.0f}s", flush=True)
    need = (n + TAIL) / FPS; mix = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", MIX], capture_output=True, text=True).stdout or 0)
    if abs(mix - need) > .021: print(f"SOUND MISMATCH: mix is {mix:.3f} s, picture + tail is {need:.3f} s: mix was made for another cut", flush=True)
    for _ in range(TAIL):
        for _, p in ps: p.stdin.write(b"\x10" * (W * H) + b"\x80" * (W * H // 2))
    for o, p in ps:
        p.stdin.close()
        if p.wait(): raise SystemExit("ffmpeg failed " + o)
        os.replace(o + ".part.mp4", o); q = json.loads(subprocess.run(["ffprobe", "-v", "error", "-count_packets", "-show_streams", "-show_format", "-of", "json", o], capture_output=True, text=True).stdout); v, a = [next((s for s in q["streams"] if s["codec_type"] == t), {}) for t in ("video", "audio")]
        ok = int(v["nb_read_packets"]) == n + TAIL and v.get("color_space") == "bt709" and v["pix_fmt"] == "yuv420p" and bool(a) and abs(float(a["duration"]) - need) < .05 and abs(mix - need) < .021
        print("OK " if ok else "CHECK ", o, f"{v['width']}x{v['height']} {v['profile']} {v['pix_fmt']} {v.get('color_space')} frames {v['nb_read_packets']} (picture {n} + {TAIL}) {float(q['format']['duration']):.3f}s {int(q['format']['bit_rate'])/1e6:.1f} Mbit/s, audio {a.get('codec_name')} {float(a.get('duration', 0)):.3f}s")
        verify(o, np.array(TH + [np.zeros((135, 240), np.float32)] * TAIL), n)
    return n
def thumb(im): return cv2.cvtColor(cv2.resize(im, (240, 135), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
def verify(o, TH, n):
    """decode the finished file: every frame must match ITS source better than any neighbour; last 24 black; sound offset by correlation with the wav"""
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-threads", "3", "-i", o, "-vf", "scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=bgr24", "-f", "rawvideo", "-"], stdout=subprocess.PIPE); i = 0; bad = []; err = []; tie = []
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3: break
        a = np.frombuffer(b, np.uint8).reshape(H, W, 3)
        if i >= n:
            if a.max() > 2: bad.append((i + 1, "tail not black"))
        else:
            t = thumb(a); q = {j: float(((t - TH[j]) ** 2).mean()) for j in range(max(0, i - 2), min(n, i + 3))}; m = min(q, key=q.get); err.append(q[i]); same = [j for j in q if j != i and ((TH[j] - TH[i]) ** 2).mean() < .02]
            if m != i and not same: bad.append((i + 1, f"looks like {m + 1}"))
            if i and ((TH[i] - TH[i - 1]) ** 2).mean() < .02: tie.append(i + 1)
        i += 1
    import soundfile as sf
    w = o + ".wav"; subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", o, "-vn", "-ar", "48000", w]); x, y = sf.read(w)[0].mean(1), sf.read(MIX)[0].mean(1); os.remove(w); m = 1 << 21; c = np.fft.irfft(np.fft.rfft(x, m) * np.conj(np.fft.rfft(y, m)), m); l = int(np.argmax(c)); l = l - m if l > m // 2 else l
    print(f"VERIFY {os.path.basename(o)}: {i} frames decoded, out of place {bad[:6] or 'none'}, identical neighbours in the source {len(tie)} {tie[:4]}, worst thumb error {max(err) ** .5:.2f}/255, sound offset {l} samples, sound length {len(x)} vs {len(y)}")
def cuts(srcs):
    os.makedirs(P("render", "cuts"), exist_ok=True); K = sorted(SH); g = lambda im: cv2.cvtColor(cv2.resize(im, (320, 180), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(float); Y, X = np.mgrid[0:180, 0:320]
    def eye(a): h = np.maximum(cv2.GaussianBlur(np.abs(a - cv2.GaussianBlur(a, (0, 0), 6)), (0, 0), 8), 0) ** 3; return (X * h).sum() / h.sum() / 320, (Y * h).sum() / h.sum() / 180
    for i, (a, b) in enumerate(zip(K, K[1:]), 1):
        sa, sb = span(a), span(b); F = [(a, sa[-2]), (a, sa[-1]), (b, sb[0]), (b, sb[1])]; I = [picture(k, f, srcs[k], False) for k, f in F]; G = [g(x) for x in I]; e = [eye(x) for x in G]
        T = []
        for (k, f), im, q in zip(F, I, e): s = cv2.resize(im, (800, 450), interpolation=cv2.INTER_AREA); cv2.circle(s, (int(q[0] * 800), int(q[1] * 450)), 9, (80, 255, 80), 1, cv2.LINE_AA); cv2.putText(s, f"{k} {f}  {srcs[k][0]}  mean {g(im).mean():.0f}", (8, 18), 0, .45, (80, 220, 255), 1, cv2.LINE_AA); T.append(s)
        cv2.imwrite(P("render", "cuts", f"cut{i}.jpg"), np.vstack([np.hstack(T[:2]), np.hstack(T[2:])]), [1, 88])
        print(f"cut{i} {a}>{b} film {film(b, sb[0])}: mean {G[1].mean():.0f} -> {G[2].mean():.0f}, p99 {np.percentile(G[1],99):.0f} -> {np.percentile(G[2],99):.0f}, eye ({e[1][0]:.2f},{e[1][1]:.2f}) -> ({e[2][0]:.2f},{e[2][1]:.2f}) jump {np.hypot((e[1][0]-e[2][0])*16,(e[1][1]-e[2][1])*9)/18.4:.2f}   [{srcs[a][2]} | {srcs[b][2]}]")
def main():
    global MIX
    a = argparse.ArgumentParser(); a.add_argument("mode", choices=["wip", "final", "cuts", "sources"]); a.add_argument("--clean", action="store_true"); a.add_argument("--force", action="store_true"); a.add_argument("--nograde", action="store_true"); a.add_argument("--name", default="one_strike_WIP"); a = a.parse_args(); os.makedirs(P("render"), exist_ok=True)
    if not a.nograde and a.mode == "final": grade_new()                      # LOOK grades into render/png as the farm runs
    srcs = {k: source(k) for k in sorted(SH)}
    if a.mode == "sources": [print(k, v[2], v[0], sorted(v[1])) for k, v in srcs.items()]
    if a.mode == "cuts": cuts(srcs)
    if a.mode == "wip":
        film_out([(P("render", a.name + ".mp4"), ["-preset", "veryfast", "-crf", "16", "-threads", "4"])], srcs, not a.clean); json.dump({k: dict(source=v[0], kind=v[2], frames=sorted(v[1])) for k, v in srcs.items()}, open(P("render", "WIP_sources.json"), "w"), indent=0)
    if a.mode == "final":
        why = []; ok = {k: finals(k, why) for k in SH}; [print("REJECTED", w) for w in why[:12]]; bad = {k: [f for f in span(k) if f not in ok[k]] for k in SH}; bad = {k: v for k, v in bad.items() if v}
        if bad: print("NOT FINAL:", {k: f"{len(v)} missing, first {v[:5]}" for k, v in bad.items()})
        if (bad or not os.path.exists(MIX)) and not a.force: raise SystemExit(2)
        T = "_TEST" if bad else ""; film_out([(P("render", f"one_strike_MASTER{T}.mp4"), ["-preset", "slow", "-crf", "12", "-maxrate", "60M", "-bufsize", "60M", "-level", "4.2", "-bf", "2", "-g", "48", "-threads", "2", "-x264-params", "chroma-qp-offset=-3"]), (P("render", f"one_strike_X{T}.mp4"), ["-preset", "slow", "-b:v", "22M", "-maxrate", "25M", "-bufsize", "40M", "-bf", "2", "-g", "48", "-level", "4.2", "-threads", "2", "-x264-params", "chroma-qp-offset=-3"])], srcs, False)
if __name__ == "__main__": main()
