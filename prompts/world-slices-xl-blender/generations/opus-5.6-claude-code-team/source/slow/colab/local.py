"""python slow/colab/local.py UNTIL LIST.json [LIST2.json ...]      renders exact pictures here on the RTX 3090: one Blender at a time, below normal priority, resumable (finished ones are skipped).
Fields: id, pos, seed, fix, tier (0 when missing). Grouped by land so that a land is loaded once; lower tiers always have their time reserved first. slow/exact_exr/stop.txt ends it after the picture in work, progress in status/exact.txt."""
import sys, os, json, time, subprocess, re, ctypes, shutil
RT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")); os.chdir(RT); sys.path.insert(0, "world/slowmo"); import entries as E
ctypes.windll.kernel32.SetThreadExecutionState(ctypes.c_uint(0x80000001))                 # the PC stays awake as long as this runs
X = "slow/exact_exr"; os.makedirs(X, exist_ok=True); os.makedirs("slow/colab/lists", exist_ok=True); LIM = time.mktime(time.strptime(time.strftime("%Y-%m-%d ") + sys.argv[1], "%Y-%m-%d %H:%M")); LIM += 86400 * (LIM < time.time()); CH = E.chunks(); LIM0 = LIM; LOAD = 110.; BEGIN = time.time()
L = [dict(q, tier=q.get("tier", 0)) for p in sys.argv[2:] for q in json.load(open(p))]; ch = lambda q: next(c for c in CH if c[0] <= q["pos"] < c[1] + 1); [q.update(c=ch(q)) for q in L]
T = {int(f): float(t) for f, t in re.findall(r"^FRAME main (\d+) eval \S+ total (\S+)", open("renders/frames/log.txt", encoding="utf8", errors="replace").read(), re.M)}; K = [1.1]
png = lambda q: os.path.exists(f"slow/exact/{'test/' if q['id'][0] == 'f' else ''}{q['id']}.png"); done = lambda q: png(q) or all(os.path.exists(f"{X}/{l}_{q['id']}.exr") for l in ("sky", "main")); est = lambda q: T.get(int(q["pos"]), 15.) * K[0] + 2.5
need = lambda Q: sum(map(est, Q)) + LOAD * len({q["c"] for q in Q}); stop = lambda: os.path.exists(X + "/stop.txt") or time.time() > LIM - 150 or shutil.disk_usage(RT).free < 8e9; tried = {}


def status(now=""):
    n = [(t, sum(map(done, q)), len(q)) for t in range(4) for q in [[q for q in L if q["tier"] == t]] if q]; left = need([q for q in L if not done(q)]); end = min(time.time() + left, LIM)
    s = f"{time.strftime('%H:%M:%S')}  {sum(map(done, L))} of {len(L)} rendered, {sum(map(png, L))} graded; " + ", ".join(f"{'stretch' if t == 0 else 'tier %d' % t} {a}/{b}" for t, a, b in n) + f"; {now}; expected end {time.strftime('%H:%M', time.localtime(end))}{' (time limit, rest %d min)' % ((time.time() + left - LIM) / 60) if end == LIM else ''}; D: {shutil.disk_usage(RT).free / 1e9:.0f} GB free"
    open("status/exact.tmp", "w").write(s + "\n"); os.replace("status/exact.tmp", "status/exact.txt"); return s


def limit():
    """slow/colab/limit.txt (HH:MM) moves the end while this runs; read before every land."""
    global LIM
    if os.path.exists("slow/colab/limit.txt"):
        x = time.mktime(time.strptime(time.strftime("%Y-%m-%d ") + open("slow/colab/limit.txt").read().strip(), "%Y-%m-%d %H:%M")); LIM = x + 86400 * (x < time.time() - 43200)
    return True


while limit() and not stop():
    left = [q for q in L if not done(q) and tried.get(q["id"], 0) < 2]
    if not left: break
    lo = min(q["tier"] for q in left); c = max(sorted({q["c"] for q in left if q["tier"] == lo}), key=lambda c: sum(q["tier"] == lo and q["c"] == c for q in left)) if lo < 3 else max({q["c"] for q in left}, key=lambda c: (lambda Q: min(1., max(0., LIM - 240 - time.time() - 80) / sum(map(est, Q))) * len(Q) / (80 + min(sum(map(est, Q)), max(1., LIM - 240 - time.time() - 80))))([q for q in left if q["c"] == c])); take = []; R = LIM - time.time() - 300      # 5 minutes in reserve
    for t in range(4):                                                                       # this land's lower priorities only as far as everything more important still fits
        mine = [q for q in left if q["c"] == c and q["tier"] == t]; other = [q for q in left if q["tier"] <= t and q["c"] != c]
        if t == lo or need(take + mine + [q for q in left if q["tier"] < t and q["c"] != c]) < R: take += mine
        else:
            for q in mine:
                if need(take + [q] + [q for q in left if q["tier"] < t and q["c"] != c]) < R: take.append(q)
    take = [q for t in ([0], [1, 2, 3]) for q in sorted((q for q in take if q["tier"] in t), key=lambda q: q["pos"])]; 
    if time.time() - BEGIN + need(take) > float(os.environ.get("WS_TURN", 5900)): print('TURN OVER, start me again', status('between two turns'), flush=True); break      # a shell here lives two hours at most
    p = f"slow/colab/lists/run_{c[0]}.json"; json.dump([{k: v for k, v in q.items() if k != "c"} for q in take], open(p, "w")); t0 = time.time(); g = f"{X}/log_{c[0]}_{int(t0)}.txt"
    for q in take: tried[q["id"]] = tried.get(q["id"], 0) + 1
    r = subprocess.Popen([sys.executable, "tools/ws.py", "gpu", "--world", "--mem", "56", "--", "blender", "-b", "--factory-startup", "--python", "slow/colab/job.py", "--", "--film", f"{c[0]}-{c[1]}", "--list", p, "--out", X, "--render", "--stop", str(int(LIM - 60 - time.time()))], stdout=open(g, "w", encoding="utf8"), stderr=subprocess.STDOUT)
    while r.poll() is None: status(f"land stretch {c[0]}-{c[1]}, {sum(map(done, take))} of {len(take)}"); time.sleep(5)
    m = [(int(f), float(t)) for f, t in re.findall(r"^FRAME main \S+ (\d+)\S* total (\S+)", open(g, encoding="utf8", errors="replace").read(), re.M)]; k = sum(t for f, t in m) / max(1., sum(T.get(f, 15.) for f, t in m)); w = min(.5, len(m) / 40); K[0] = (1 - w) * K[0] + w * k
    print(time.strftime("%H:%M:%S"), c, "exit", r.returncode, f"{sum(map(done, take))} of {len(take)} pictures (tiers {sorted({q['tier'] for q in take})}), {time.time() - t0:.0f} s, {sum(t for f, t in m) / max(1, len(m)):.1f} s each, factor {k:.2f} | {status('between two lands')}", flush=True)
print("RUN ENDS", status("not running"))
