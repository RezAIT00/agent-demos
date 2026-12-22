"""The unattended night: render, develop, encode, check. ASM owns this file. Log: logs/night.txt, progress: board/status/RENDER.md
  python render/night.py start            starts the night detached (own hidden process, survives the shell). REFUSES without render/APPROVED
  python render/night.py dry 75,388,605   the same chain end to end on up to 8 separated frames of the frozen scene, into render/test/night/
  python render/night.py go | encode      what start launches; encode = only the film from what is developed already (missing frames hold the one before)
TIME: UNTIL = the render stops. Frames still missing then are made from their neighbours by VISION's post/fill.py, which post/develop.py --fill calls by itself.
What it does: 1 keeps the PC awake while it runs (SetThreadExecutionState, no settings changed). 2 runs final.py and starts it again after a crash; never gives up before UNTIL (waits 30-300 s and writes ALARM), unless only a handful of frames refuse to render. 3 keeps VISION's post/develop.py going beside it (own processes, idle priority),
render/frames -> render/developed/fNNNN.yuv. 4 at UNTIL or when all is rendered: gaps -> render/filled (inside develop.py), the last frames are developed. 5 H.264 + sound to render/film/backyard_pov.mp4, then frame count, length, sound and a full decode are checked."""
import sys, os, time, json, subprocess, threading, ctypes, glob, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); HERE = os.path.join(ROOT, "render"); PY = sys.executable; W, H, N = 1920, 1080, 1800; UNTIL = "05:15"; WORKERS = 2; SPP = "48"
sys.path[:0] = [HERE, os.path.join(ROOT, "post")]
def say(*a): print(time.strftime("%H:%M:%S"), *a, flush=True)
def good(p):
    import importlib.util as u
    if not hasattr(good, "m"): sys.argv = ["final.py", "none"]; src = open(os.path.join(HERE, "final.py"), encoding="utf-8").read().replace("\nmain()\n", "\n"); good.m = {"__file__": os.path.join(HERE, "final.py"), "__name__": "final"}; exec(compile(src, "final.py", "exec"), good.m)
    return good.m["good"](p)
def scene(): return os.path.join(HERE, open(os.path.join(HERE, "SCENE")).read().strip())
def sound(): return sorted(glob.glob(os.path.join(ROOT, "audio", "mix_v*.wav")), key=os.path.getmtime)[-1]
class Night:
    def __init__(s, frames, exr, dev, film, cmd): s.fr, s.exr, s.dev, s.film, s.cmd = frames, exr, dev, film, cmd; s.filled = os.path.join(os.path.dirname(exr), "filled"); s.done = False; s.starts = 0; s.born = datetime.datetime.now(); s.note = "starting"; os.makedirs(dev, exist_ok=True); os.makedirs(os.path.dirname(film), exist_ok=True)
    def src(s, f):
        p = os.path.join(s.exr, f"f{f:04d}.exr"); q = os.path.join(s.filled, f"f{f:04d}.exr"); return q if s.done and not os.path.exists(p) and os.path.exists(q) else p
    def yuv(s, f): return os.path.join(s.dev, f"f{f:04d}.yuv")
    def ready(s, f): p = s.yuv(f); return os.path.exists(p) and os.path.getsize(p) == W * H * 3 // 2 and os.path.getmtime(p) >= os.path.getmtime(s.src(f)) - 1
    def child(s, cmd, tag):
        p = subprocess.Popen(cmd, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace", creationflags=0x08000000 | 0x4000)
        for l in p.stdout:
            if l.strip(): print("   ", tag, l.rstrip()[:300], flush=True)
        return p.wait()
    def develop(s):
        """keeps post/develop.py alive until everything wanted is developed"""
        core = os.path.join(scene(), "core"); err = 0; spec = "1-1800" if len(s.fr) == N else ",".join(map(str, s.fr))
        while True:
            rc = s.child([PY, "-u", os.path.join(ROOT, "post", "develop.py"), "--exr", s.exr, "--out", s.dev, "--frames", spec, "--core", core, "--fill", s.filled, "--jobs", "2", "--parent", str(os.getpid())], "dev"); left = s.left()
            if not left or (s.done and rc == 0): return
            err += rc != 0; say("develop.py ended, code", rc, "|", len(left), "rendered frames not developed yet")
            if err >= 5: return s.develop_here()
            if s.done: time.sleep(2); continue
            time.sleep(10)
    def left(s): return [f for f in s.fr if (os.path.exists(s.src(f)) and not s.ready(f)) or (not s.done and not os.path.exists(s.src(f)))]
    def develop_here(s):
        """fallback inside this process, only if develop.py keeps failing"""
        t = os.path.join(s.dev, "table.json"); os.environ.update({"BACKYARD_TABLE": t} if os.path.exists(t) else {}); import encode as E; fails = {}; say("fallback: developing in night.py")
        while True:
            todo = [f for f in s.fr if os.path.exists(s.src(f)) and not s.ready(f) and fails.get(f, 0) < 3]
            for f in todo:
                try:
                    _, (w, h), b = E.work((f, s.src(f))); assert (w, h) == (W, H), f"frame is {w}x{h}"
                    y = subprocess.run([E.FF, "-v", "error", *E.raw_in(w, h), "-vf", E.VF, "-f", "rawvideo", "-"], input=b, capture_output=True, check=True, creationflags=0x4000).stdout; assert len(y) == W * H * 3 // 2
                    open(s.yuv(f) + ".t", "wb").write(y); os.replace(s.yuv(f) + ".t", s.yuv(f))
                except Exception as x: fails[f] = fails.get(f, 0) + 1; say("DEVELOP failed", f, repr(x)[:300])
            if s.done and not todo:
                if getattr(s, "tried", 0) or not [f for f in s.fr if not os.path.exists(s.src(f))]: return
                s.tried = 1; s.fill(); continue
            if not todo: time.sleep(5)
    def fill(s):
        """frames the render did not reach. Normally develop.py does this itself, here only for the fallback"""
        miss = [f for f in s.fr if not good(s.src(f))]
        if not miss: return
        s.note = f"filling {len(miss)} missing frames"; say(s.note); rc = s.child([PY, "-u", os.path.join(ROOT, "post", "fill.py"), "--exr", s.exr, "--out", s.filled, "--frames", "1-1800" if len(s.fr) == N else ",".join(map(str, s.fr)), "--core", os.path.join(scene(), "core"), "--jobs", "4", "--parent", str(os.getpid())], "fill"); say("fill ended, code", rc, "|", sum(os.path.exists(os.path.join(s.filled, f"f{f:04d}.exr")) for f in miss), "made")
    def render(s):
        empty = 0
        while True:
            have = sum(good(s.src(f)) for f in s.fr)
            if have == len(s.fr): break
            s.starts += 1; s.note = "rendering"; say("render start", s.starts, "|", have, "of", len(s.fr), "frames there"); t = time.time()
            p = subprocess.Popen(s.cmd, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace", creationflags=0x08000000); last = ""
            for l in p.stdout: last = (l.strip() or last) if not last.startswith("TIME:") else last; print("   ", l.rstrip(), flush=True)
            rc = p.wait(); now = sum(good(s.src(f)) for f in s.fr); say("render ended, code", rc, "|", now, "frames |", last[:200]); empty = 0 if now > have else empty + 1
            if now == len(s.fr) or "TIME:" in last or s.late(): break
            if empty >= 4 and len(s.fr) - now <= max(1, len(s.fr) // 50): say("only", len(s.fr) - now, "frames refuse to render, they are made from their neighbours"); break
            if empty: s.note = f"ALARM: {empty} render starts in a row without a new frame, last word: {last[:200]}"; say(s.note)
            for _ in range([30, 60, 120, 300][min(empty, 3)]):      # never gives up before UNTIL
                if s.late(): break
                time.sleep(1)
    def late(s): n = datetime.datetime.now(); h, m = map(int, UNTIL.split(":")); return len(s.fr) == N and n >= s.born.replace(hour=h, minute=m, second=0) + datetime.timedelta(days=0 if s.born.hour < h else 1)
    def encode(s, out, hold=False):
        """developed frames + sound -> mp4. hold: a missing frame shows the one before it"""
        import encode as E; seq = []; last = next((s.yuv(f) for f in s.fr if s.ready(f)), None)
        for f in s.fr:
            if s.ready(f): last = s.yuv(f)
            elif not hold: raise RuntimeError(f"frame {f} is not developed")
            seq.append(last)
        mix = sound(); L, pk, sec = E.loudness(mix); full = len(s.fr) == N; say("encode", len(seq), "frames, sound", os.path.basename(mix), f"{sec:.2f}s {L:.1f} LUFS")
        if full and abs(sec - N / 30) > .1: raise RuntimeError("the sound is not 60 s long")
        tmp = out + ".part.mp4"; cmd = [E.FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-color_range", "tv", "-s", f"{W}x{H}", "-r", "30", "-i", "-", "-i", mix, "-map", "0:v", "-map", "1:a", "-vf", "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709", *E.X264, "-af", *E.aac(-16 - L), "-t", f"{len(seq) / 30:.5f}", "-movflags", "+faststart", tmp]
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE, creationflags=0x4000)
        for q in seq: p.stdin.write(open(q, "rb").read())
        p.stdin.close()
        if p.wait(): raise RuntimeError("ffmpeg failed")
        s.check(tmp, len(seq)); os.replace(tmp, out); say("FILM", out, f"{os.path.getsize(out) / 1e6:.0f} MB")
    def check(s, p, n):
        j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", p], capture_output=True, text=True, check=True).stdout); v = [x for x in j["streams"] if x["codec_type"] == "video"][0]; a = [x for x in j["streams"] if x["codec_type"] == "audio"]
        r = dict(size=f"{v['width']}x{v['height']}", fps=v["avg_frame_rate"], frames=int(v["nb_read_frames"]), pix=v["pix_fmt"], colour="/".join(str(v.get(k)) for k in ("color_range", "color_space", "color_primaries", "color_transfer")), seconds=round(float(j["format"]["duration"]), 2), audio=a[0]["codec_name"] if a else None); say("ffprobe", r)
        e = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-f", "null", "-"], capture_output=True, text=True).stderr.strip()
        if r["frames"] != n or r["size"] != f"{W}x{H}" or r["fps"] != "30/1" or not a or abs(r["seconds"] - n / 30) > .1 or e: raise RuntimeError(f"film check failed: {r} {e[:300]}")
    def board(s):
        """one status page, rewritten every 2 minutes"""
        p = os.path.join(ROOT, "board", "status", "RENDER.md") if len(s.fr) == N else os.path.join(os.path.dirname(s.exr), "STATUS.md")
        while True:
            c = [f for f in s.fr if os.path.exists(s.src(f))]; d = sum(s.ready(f) for f in c); t = sorted(os.path.getmtime(s.src(f)) for f in c)[-80:]; per = (t[-1] - t[0]) / (len(t) - 1) if len(t) > 8 else 0; left = len(s.fr) - len(c)
            eta = (datetime.datetime.now() + datetime.timedelta(seconds=left * per)).strftime("%H:%M") if per else "?"; age = (time.time() - t[-1]) / 60 if t else 0
            try: run, started = open(os.path.join(s.exr, "workers.txt")).read().split(); h = [x for x in json.load(open(os.path.join(s.exr, "times.json"))) if time.time() - x[1] < 900]; wk = f"{run} of {WORKERS} workers rendering" + (f", {int(started) - int(run)} waiting for a GPU slot" if started > run else "") + (f" (last 15 minutes: {sum(x[2] for x in h) / 900:.1f} on average)" if time.time() - s.born.timestamp() > 1000 else "")
            except Exception: wk = "no worker yet"
            try: al = [x.strip() for x in open(os.path.join(s.exr, "alarm.txt"), encoding="utf-8")][-3:]
            except OSError: al = []
            open(p, "w", encoding="utf-8").write(f"# RENDER {time.strftime('%H:%M')}\n- {len(c)} of {len(s.fr)} frames rendered, {d} developed\n- one frame every {per:.1f} s lately, last one {age:.0f} min ago, rendering done about {eta}\n- {wk}\n- {s.note}; started {s.starts}x\n" + "".join(f"- ALARM {x}\n" for x in al))
            if s.note.startswith(("FINISHED", "FAILED")): return
            for _ in range(120):
                time.sleep(1)
                if s.note.startswith(("FINISHED", "FAILED")): break
    def go(s):
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000001); os.environ["BACKYARD_CORE"] = os.path.join(scene(), "core")   # awake while this thread lives, no setting is changed
        for x in ("STOP", "RENDER_ENDED"):
            if os.path.exists(os.path.join(s.dev, x)): os.remove(os.path.join(s.dev, x))
        b = threading.Thread(target=s.board); b.start(); d = threading.Thread(target=s.develop, daemon=True); d.start()
        try:
            s.render(); s.done = True; open(os.path.join(s.dev, "RENDER_ENDED"), "w").close(); s.note = "developing the last frames"; d.join(45 * 60 if len(s.fr) == N else 900); d.is_alive() and say("ALARM: developing takes too long, the film is made from what is ready"); s.note = "encoding"; miss = [f for f in s.fr if not s.ready(f)]
            if miss: say(len(miss), "frames missing:", miss[:30])
            if len(miss) > len(s.fr) * .5: raise RuntimeError(f"{len(miss)} frames missing, no film")
            s.encode(s.film, bool(miss)); s.note = f"FINISHED {time.strftime('%H:%M')}: {s.film}" + (f" with {len(miss)} frames held over: {miss[:30]}" if miss else "")
        except Exception as x: s.note = "FAILED: " + repr(x)[:300]
        say(s.note); b.join(); ctypes.windll.kernel32.SetThreadExecutionState(0x80000000); return 0 if s.note.startswith("FINISHED") else 1
def main():
    a = sys.argv[1:] or [""]; full = lambda: Night(list(range(1, N + 1)), os.path.join(HERE, "frames"), os.path.join(HERE, "developed"), os.path.join(HERE, "film", "backyard_pov.mp4"), [PY, os.path.join(HERE, "final.py"), "run", "--workers", str(WORKERS), "--until", UNTIL, "--spp", SPP, "--hold", "--prio"])
    if a[0] in ("start", "go", "encode") and not os.path.exists(os.path.join(HERE, "APPROVED")): sys.exit("Not approved. Only MANAGER creates render/APPROVED.")
    if a[0] == "start":
        log = os.path.join(ROOT, "logs", "night.txt"); ps = f"$p = Start-Process -FilePath '{PY}' -ArgumentList '-u','\"{os.path.abspath(__file__)}\"','go' -WorkingDirectory '{ROOT}' -WindowStyle Hidden -RedirectStandardOutput '{log}' -RedirectStandardError '{log}.err' -PassThru; $p.Id"
        pid = log + ".pid"; subprocess.run(["powershell", "-NoProfile", "-Command", ps.replace("; $p.Id", f"; $p.Id | Out-File -Encoding ascii '{pid}'")], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); print("night process", open(pid).read().strip(), "| log", log); return      # no pipe: the detached process would inherit it and keep this one waiting
    if a[0] == "go": sys.exit(full().go())
    if a[0] == "encode": os.environ["BACKYARD_CORE"] = os.path.join(scene(), "core"); n = full(); n.encode(n.film.replace(".mp4", "_interim.mp4"), True); return
    if a[0] == "dry":
        fr = [int(x) for x in a[1].split(",")]; T = os.path.join(HERE, "test", "night"); sys.exit(Night(fr, os.path.join(T, "exr"), os.path.join(T, "developed"), os.path.join(T, "dry.mp4"), [PY, os.path.join(HERE, "final.py"), "dry", a[1], "night/exr", "--workers", str(WORKERS), "--spp", SPP, "--hold", "--prio"]).go())
    sys.exit(__doc__)
if __name__ == "__main__": main()
