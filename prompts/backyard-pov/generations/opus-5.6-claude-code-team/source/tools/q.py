"""Machine queue. EVERY Blender run goes through this. One RTX 3090 and 62 GB RAM are shared with another project.
  python tools/q.py gpu [--max SEC] -- blender -b -Y --python x.py -- args     anything that renders (Cycles or EEVEE)
  python tools/q.py cpu [--max SEC] -- blender -b -Y --python build.py         building/saving .blend files, no rendering
Waits for a slot and for free RAM, runs at low priority, kills its child if this wrapper dies. Default --max 900.
First come, first served. --prio jumps the line: ONLY for assembled rounds by ASM, CRITIC and MANAGER.
A job also waits until there is enough free RAM AND free commit memory (a full scene needs about 19 GB); it does not hold the shared GPU slot meanwhile.
The word `blender` is replaced with the right exe. Number of GPU jobs this project may run at once: core/gpu_share.txt
"""
import sys, os, time, random, shutil, subprocess, msvcrt, ctypes
from ctypes import wintypes as w
BLENDER = r"{{BLENDER}}\blender.exe"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OWN = os.path.join(ROOT, ".slots")
SHARED = r"{{OTHER_PROJECT}}\.slots"   # the other project's documented machine queue: 2 GPU slots
MIN_RAM = {"gpu": 12, "cpu": 6}      # GB
MIN_COMMIT = {"gpu": 21, "cpu": 6}  # GB still allocatable, below this Blender dies with an allocation error

def mem():
    class M(ctypes.Structure):
        _fields_ = [("l", w.DWORD), ("load", w.DWORD)] + [(n, ctypes.c_ulonglong) for n in ("tp", "ap", "tpf", "apf", "tv", "av", "ae")]
    m = M(); m.l = ctypes.sizeof(M); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)); 
    grow = max(0.0, shutil.disk_usage("C:/").free / 2**30 - 18)   # Windows grows its page file on C: when needed; always leave C: 18 GB
    return m.ap / 2**30, m.apf / 2**30 + grow

def roomy(kind):
    r, c = mem(); return r >= MIN_RAM[kind] and c >= MIN_COMMIT[kind]

def job():
    class B(ctypes.Structure):
        _fields_ = [("a", w.LARGE_INTEGER), ("b", w.LARGE_INTEGER), ("flags", w.DWORD), ("c", ctypes.c_size_t), ("d", ctypes.c_size_t),
                    ("e", w.DWORD), ("f", ctypes.c_size_t), ("g", w.DWORD), ("h", w.DWORD)]
    class E(ctypes.Structure):
        _fields_ = [("basic", B), ("io", ctypes.c_ulonglong * 6), ("m", ctypes.c_size_t * 4)]
    k = ctypes.WinDLL("kernel32", use_last_error=True)
    k.CreateJobObjectW.restype = w.HANDLE
    k.SetInformationJobObject.argtypes = [w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD]
    k.AssignProcessToJobObject.argtypes = [w.HANDLE, w.HANDLE]
    h = k.CreateJobObjectW(None, None); e = E(); e.basic.flags = 0x2000
    k.SetInformationJobObject(h, 9, ctypes.byref(e), ctypes.sizeof(e))
    return k, h

def lock(path):
    """open + lock one byte; returns the open file, or None if somebody alive holds it"""
    try: f = open(path, "a+")
    except OSError: return None
    try: f.seek(0); msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1); return f
    except OSError: f.close(); return None

def grab(folder, name, count):
    os.makedirs(folder, exist_ok=True)
    for i in range(count):
        f = lock(os.path.join(folder, f"{name}{i}.lock"))
        if f: return f

class Ticket:
    """place in line: a locked file. A dead owner's lock is gone, so its ticket is swept away."""
    def __init__(self, kind, prio):
        self.d = os.path.join(OWN, "line_" + kind); os.makedirs(self.d, exist_ok=True)
        self.name = f"{0 if prio else 1}-{time.time():.3f}-{os.getpid()}.tk"; self.f = lock(os.path.join(self.d, self.name))
    def place(self):
        n = 0
        for x in sorted(os.listdir(self.d)):
            if x == self.name: return n
            f = lock(os.path.join(self.d, x))
            if f is None: n += 1; continue
            f.close()
            try: os.remove(os.path.join(self.d, x))
            except OSError: pass
        return n
    def done(self):
        self.f.close()
        try: os.remove(os.path.join(self.d, self.name))
        except OSError: pass

def acquire(kind, prio):
    k = Ticket(kind, prio); own = None; told = 0; t = time.time()
    while True:
        n = share() if kind == "gpu" else 4; p = k.place()
        if own is None and p < n: own = grab(OWN, kind, n)
        if own and roomy(kind):
            other = grab(SHARED, "gpu", 2) if kind == "gpu" else own
            if other and roomy(kind): k.done(); return [own, other]
            if other and other is not own: other.close()
        if time.time() - told > 120:
            told = time.time(); r, c = mem()
            if told - t > 2: print(f"[q] {kind}: {p} ahead of me, free RAM {r:.0f} GB, allocatable {c:.0f} GB", flush=True)
        time.sleep(0.5 + random.random() * 0.7)

def share():
    try: return max(1, min(2, int(open(os.path.join(ROOT, "core", "gpu_share.txt")).read().split()[0])))
    except Exception: return 1

def main():
    a = sys.argv[1:]; cut = a.index("--"); opt, cmd = a[:cut], a[cut + 1:]; kind = opt[0]
    if kind not in ("gpu", "cpu"): sys.exit("first argument must be gpu or cpu")
    limit = float(opt[opt.index("--max") + 1]) if "--max" in opt else 900.0
    t = time.time()
    held = acquire(kind, "--prio" in opt)
    if time.time() - t > 2: print(f"[q] waited {time.time() - t:.0f}s for a {kind} slot", flush=True)
    if cmd[0] == "blender": cmd[0] = BLENDER
    k, h = job(); t = time.time()
    p = subprocess.Popen(cmd, creationflags=0x4000)
    k.AssignProcessToJobObject(h, w.HANDLE(int(p._handle)))
    try: rc = p.wait(limit)
    except subprocess.TimeoutExpired:
        p.kill(); rc = 124; print("[q] killed: over --max", flush=True)
    print(f"[q] {kind} run took {time.time() - t:.1f}s, exit {rc}", flush=True); sys.exit(rc)
main()
