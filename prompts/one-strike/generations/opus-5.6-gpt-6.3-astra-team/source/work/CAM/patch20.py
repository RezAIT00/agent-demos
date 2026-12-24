import json
p='post/edit.py'; s=open(p,encoding='utf8').read()
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
r('cv2.setNumThreads(3)','cv2.setNumThreads(2)')
r('MIX = P("sound", "one_strike_mix.wav")\n','\n')
r('CF = load(P("post", "edit.json"), {})\n','CF = load(P("post", "edit.json"), {}); MIX = P(CF.get("mix", "sound/one_strike_mix.wav"))\n')
r('def finals(k): return {num(p): p for p in glob.glob(P("render", "png", k, "[0-9]*.png")) if fresh(p)}','''def finals(k, why=None):
    """graded farm frames; one counts only if its EXR exists and is older (a re-rendered shot leaves old graded frames behind)"""
    d = {}
    for p in glob.glob(P("render", "graded", k, "[0-9]*.png")):
        e = P("render", "frames", k, f"{num(p):04d}.exr")
        if not fresh(p): continue
        if not os.path.exists(e): why is not None and why.append(f"{k} {num(p)} graded without EXR"); continue
        if os.path.getmtime(e) > os.path.getmtime(p): why is not None and why.append(f"{k} {num(p)} graded is older than its EXR"); continue
        d[num(p)] = p
    return d''')
r('"--out-dir", P("render", "png", k), "--missing", "--jobs", "3"]','"--out-dir", P("render", "graded", k), "--missing", "--jobs", "3"]')
r('''    if f and gap(f, k) <= 9: return f"FINAL {len(f)}/{n}", f, "step"''','''    if f and gap(f, k) <= 9: return f"FINAL {len(f)}/{n}", f, "step"
    if k == "S01" and len(finals("S01P")) >= 108:                               # from f79 on the frame is the plate, 1:1; before that the drop preview
        d = {num(p): p for p in glob.glob(P("stills", "RAIN", "S01_mo_*.png")) if num(p) < 78}; d.update({f: p for f, p in finals("S01P").items() if f >= 79}); return "drop preview + final plate", d, "step"''')
r('    if label:\n        if kind','    if label and kind != "final" and not (name.startswith("FINAL") and f in d):\n        if kind')
r('"-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-af", "apad"','"-c:a", "aac", "-b:a", ab, "-ar", "48000", "-af", "apad"')
r('def enc(out, extra, snd=True):','def enc(out, extra, snd=True, ab="320k"):')
r('ps = [(o, enc(o, x)) for o, x in outs]; n = 0; t0 = time.time()','ps = [(o, enc(o, x, ab="256k" if o.endswith(("_X.mp4", "_X_TEST.mp4")) else "320k")) for o, x in outs]; n = 0; t0 = time.time(); TH = []')
r('            b = picture(k, f, srcs[k], label, bridge).tobytes(); n += 1','            im = picture(k, f, srcs[k], label, bridge); TH.append(thumb(im)); b = im.tobytes(); n += 1')
r('    return n\ndef cuts(srcs):','''        verify(o, np.array(TH + [np.zeros((135, 240), np.float32)] * TAIL), n)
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
def cuts(srcs):''')
r('a.add_argument("--nograde", action="store_true")','a.add_argument("--nograde", action="store_true"); a.add_argument("--name", default="one_strike_WIP")')
r('film_out([(P("render", "one_strike_WIP.mp4"), ["-preset", "veryfast", "-crf", "18"])]','film_out([(P("render", a.name + ".mp4"), ["-preset", "veryfast", "-crf", "16", "-threads", "4"])]')
a=s.index('        t = P("tmp", "cam", "mix_wip.wav")'); b=s.index('        film_out([(P("render", a.name'); s=s[:a]+s[b:]
r('        bad = {k: [f for f in span(k) if f not in finals(k)] for k in SH}','        why = []; ok = {k: finals(k, why) for k in SH}; [print("REJECTED", w) for w in why[:12]]; bad = {k: [f for f in span(k) if f not in ok[k]] for k in SH}')
open(p,'w',encoding='utf8').write(s)
e=json.load(open('post/edit.json')); e['mix']='sound/one_strike_mix_v3.wav'; json.dump(e,open('post/edit.json','w'),indent=1)
