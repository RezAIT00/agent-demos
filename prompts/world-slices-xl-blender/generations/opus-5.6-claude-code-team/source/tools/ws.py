"""Machine queue. Every Blender run on this PC goes through it, so six agents share one RTX 3090 and 62 GB RAM.
  python tools/ws.py gpu [--exclusive] [--max SEC] [--mem GB] -- blender -b file.blend --python x.py -- args    (2 render slots)
  python tools/ws.py cpu [--max SEC] [--mem GB] -- blender -b --python build.py                                 (3 build slots)
  python tools/ws.py status                                                                                     (who runs, who waits)
- First come, first served. Nothing starts while the PC is short of free RAM.
- The user's other film ({{OTHER_PROJECT}}) takes its turns in the same 2 GPU slots. "slots" in `status` shows them. Keep GPU jobs under about 8 minutes, so turns stay short.
  Turns: the run at the front of the line watches the slots closely and takes the next free one. After a GPU run of ours the slot stays open for
  GAP seconds, so the other film gets the next turn if it wants one.
- Waiting runs notice a new version of this file and switch to it by themselves, keeping their place.
- Whole-world runs (world/assemble.py, bench.py, render.py, or --world) go one at a time, next to at most one country run.
- --exclusive takes both GPU slots, for clean timings and the final render.
- RAM cap per run: 24 GB gpu, 18 GB cpu, 46 GB world or exclusive; --mem GB changes it. The peak is printed.
- --max counts from the start of the run, not the wait. Without it a gpu run stops after 1200 s (world and exclusive: no limit).
- Low priority. The child dies with this wrapper. A waiting run whose caller has gone gives up its place.
"""
import sys, os, time, json, shutil, subprocess, msvcrt, ctypes
from ctypes import wintypes as w
BLENDER = r"{{BLENDER}}"
SLOTS = {"gpu": 2, "cpu": 3, "world": 1}
MEM = {"gpu": 24, "cpu": 18}
FREE = {"gpu": 9, "cpu": 7, "world": 19}      # GB of physical RAM that must be free before a run starts
COMMIT = {"gpu": 12, "cpu": 7, "world": 32}   # GB that must still be allocatable, page file growth counted
GAP = 4                                       # seconds a GPU slot stays open for the other film after a run of ours
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".slots")
Q = os.path.join(D, "queue")
LAST = os.path.join(D, "last_gpu")
BORN = os.path.getmtime(__file__)
K = ctypes.WinDLL("kernel32", use_last_error=True)
K.OpenProcess.restype = w.HANDLE


def free_gb():
    class M(ctypes.Structure):
        _fields_ = [("n", w.DWORD), ("load", w.DWORD)] + [(c, ctypes.c_ulonglong) for c in "abcdefg"]
    m = M(n=64)
    K.GlobalMemoryStatusEx(ctypes.byref(m))
    # Windows grows its page file on C: when needed (at most 1/8 of the disk). Always leave C: 25 GB.
    c = shutil.disk_usage("C:/")
    grow = max(0.0, min(c.free / 2**30 - 25, c.total / 8 / 2**30 - max(0, m.c - m.a) / 2**30))
    return m.b / 2**30, m.d / 2**30 + grow


def roomy(what, gb=999):
    r, c = free_gb()
    return r >= min(gb, FREE[what]) and c >= min(gb, COMMIT[what])


def swap(a, b):
    """os.replace fails for a moment when another run is just reading the ticket"""
    for i in range(40):
        try:
            return os.replace(a, b)
        except PermissionError:
            time.sleep(0.05)
    os.replace(a, b)


def alive(pid):
    h = K.OpenProcess(0x1000, False, pid)
    if not h:
        return False
    c = w.DWORD()
    K.GetExitCodeProcess(w.HANDLE(h), ctypes.byref(c))
    K.CloseHandle(w.HANDLE(h))
    return c.value == 259


def job(gb):
    class B(ctypes.Structure):
        _fields_ = [("a", w.LARGE_INTEGER), ("b", w.LARGE_INTEGER), ("flags", w.DWORD), ("c", ctypes.c_size_t), ("d", ctypes.c_size_t),
                    ("e", w.DWORD), ("f", ctypes.c_size_t), ("g", w.DWORD), ("h", w.DWORD)]
    class E(ctypes.Structure):
        _fields_ = [("basic", B), ("io", ctypes.c_ulonglong * 6), ("m", ctypes.c_size_t * 4)]
    K.CreateJobObjectW.restype = w.HANDLE
    K.SetInformationJobObject.argtypes = [w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD]
    K.AssignProcessToJobObject.argtypes = [w.HANDLE, w.HANDLE]
    K.QueryInformationJobObject.argtypes = [w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD, ctypes.c_void_p]
    h = K.CreateJobObjectW(None, None)
    e = E()
    e.basic.flags = 0x2000 | 0x200
    e.m[1] = int(gb * 2**30)
    K.SetInformationJobObject(h, 9, ctypes.byref(e), ctypes.sizeof(e))
    def peak():
        K.QueryInformationJobObject(h, 9, ctypes.byref(e), ctypes.sizeof(e), None)
        return e.m[3] / 2**30
    return h, peak


def grab(kind):
    for i in range(SLOTS[kind]):
        f = open(os.path.join(D, f"{kind}{i}.lock"), "a+")
        try:
            f.seek(0)
            msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            return f
        except OSError:
            f.close()


def held_by_someone(kind, i):
    try:
        with open(os.path.join(D, f"{kind}{i}.lock"), "a+") as f:
            f.seek(0)
            msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            f.seek(0)
            msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1)
        return False
    except OSError:
        return True


def newer():
    """main() of a newer version of this file, once it is complete and compiles"""
    global BORN
    try:
        m = os.path.getmtime(__file__)
        if m == BORN or time.time() - m < 2:
            return None
        BORN = m
        g = {"__name__": "ws", "__file__": __file__}
        exec(compile(open(__file__, encoding="utf8").read(), __file__, "exec"), g)
        return g["main"]
    except Exception as e:
        print(f"[ws] new version of ws.py not usable yet: {e}", flush=True)


def our_turn():
    """False for GAP seconds after a GPU run of ours has ended"""
    try:
        return time.time() - os.path.getmtime(LAST) > GAP
    except OSError:
        return True


def tickets():
    out = []
    for n in sorted(os.listdir(Q)):
        try:
            t = json.load(open(os.path.join(Q, n), encoding="utf8"))
        except (OSError, ValueError):
            continue
        if alive(t["pid"]):
            out.append((n, t))
        else:
            try:
                os.remove(os.path.join(Q, n))
            except OSError:
                pass
    return out


def main(me=None):
    a = sys.argv[1:]
    os.makedirs(Q, exist_ok=True)
    if a[:1] == ["status"]:
        r, c = free_gb()
        busy = [k + str(i) for k in SLOTS for i in range(SLOTS[k]) if held_by_someone(k, i)]
        print(f"free RAM {r:.1f} GB, allocatable {c:.1f} GB, slots in use: {' '.join(busy) or 'none'}")
        for n, t in tickets():
            print(f"{t['state']:8} {t['kind']:5} {'world ' if t['world'] else ''}{'exclusive ' if t['excl'] else ''}"
                  f"{(time.time() - t['since']) / 60:5.1f} min  pid {t['pid']}  {t['cmd'][:150]}")
        return
    cut = a.index("--")
    opt, cmd = a[:cut], a[cut + 1:]
    kind, excl = opt[0], "--exclusive" in opt
    line = " ".join(cmd).replace("\\", "/")
    world = kind == "gpu" and ("--world" in opt or any(s in line for s in ("world/assemble.py", "world/bench.py", "world/render.py")))
    val = lambda k, d: float(opt[opt.index(k) + 1]) if k in opt else d
    gb = val("--mem", 46 if world or excl else MEM[kind])
    limit = val("--max", 1200 if kind == "gpu" and not (world or excl) else None)
    me = me or f"{time.time_ns()}_{os.getpid()}.json"
    t0 = int(me.split("_")[0]) / 1e9
    t = dict(pid=os.getpid(), kind=kind, world=world, excl=excl, state="waiting", since=t0, cmd=line)
    def note():
        with open(os.path.join(Q, me + ".tmp"), "w", encoding="utf8") as f:
            json.dump(t, f)
        swap(os.path.join(Q, me + ".tmp"), os.path.join(Q, me))
    note()
    parent, held, ran = os.getppid(), [], False
    try:
        while True:
            if not alive(parent):
                print("[ws] caller is gone, giving up the place", flush=True)
                return 1
            again = newer()
            if again:
                return again(me)
            now = [(n, x) for n, x in tickets() if x["kind"] == kind]
            ahead = [x for n, x in now if n < me and x["state"] == "waiting"]
            # a country run may pass whole-world runs that wait for the world slot or for memory, but not an exclusive run
            blocked = any(x["world"] and x["state"] == "running" for n, x in now) or not roomy("world")
            if not world and not excl and blocked:
                ahead = [x for x in ahead if not x["world"] or x["excl"]]
            if not ahead and roomy("world" if world else kind, gb):
                want = (["world"] if world else []) + [kind] * (SLOTS[kind] if excl else 1)
                look = time.time() + 1
                while len(held) < len(want) and time.time() < look:
                    f = (kind != "gpu" or our_turn()) and grab(want[len(held)])
                    if f:
                        held.append(f)
                    elif kind == "gpu":
                        time.sleep(0.05)
                    else:
                        break
                if len(held) == len(want):
                    break
                if not excl:
                    for f in held:
                        f.close()
                    held = []
            time.sleep(0.7)
        t.update(state="running", since=time.time())
        note()
        if time.time() - t0 > 2:
            print(f"[ws] waited {time.time() - t0:.0f}s for a {kind} slot", flush=True)
        if cmd[0] == "blender":
            cmd[0] = BLENDER
        h, peak = job(gb)
        t1, ran = time.time(), True
        p = subprocess.Popen(cmd, creationflags=0x4000)
        K.AssignProcessToJobObject(h, w.HANDLE(int(p._handle)))
        try:
            rc = p.wait(limit)
        except subprocess.TimeoutExpired:
            p.kill()
            rc = 124
            print(f"[ws] killed: over the {limit:.0f}s limit", flush=True)
        print(f"[ws] {kind} run took {time.time() - t1:.1f}s, peak RAM {peak():.1f} of {gb:.0f} GB, exit {rc}", flush=True)
        return rc
    finally:
        if ran and kind == "gpu":
            open(LAST, "w").close()
        try:
            os.remove(os.path.join(Q, me))
        except OSError:
            pass


if __name__ == "__main__":
    sys.exit(main())
