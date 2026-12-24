"""Slot locks for tools/q.py and core/shot.py: first come first served (tickets), memory checked. By ASM."""
import os, json, time, msvcrt, ctypes
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); LOCKS = os.environ.get("Q_LOCKS") or os.path.join(ROOT, "tmp", "locks"); os.makedirs(LOCKS, exist_ok=True)
DEFAULT = {"gpu": 2, "cpu": 4, "run": 1, "scene": 3}
def free_gb():
    class M(ctypes.Structure): _fields_ = [("l", ctypes.c_ulong), ("p", ctypes.c_ulong)] + [(n, ctypes.c_ulonglong) for n in "tp ap tpf apf tv av ae".split()]
    m = M(); m.l = ctypes.sizeof(m); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)); return min(m.ap, m.apf - 4 * 2**30) / 2**30
def slots(kind):
    try: return int(json.load(open(os.path.join(ROOT, "tools", "slots.json")))[kind])
    except Exception: return DEFAULT.get(kind, 1)
# Reservations: a job is admitted only if everybody who already runs can still grow to the size we expect of them.
EXPECT = {"gpu": 12, "scene": 4, "cpu": 1.5, "run": 2.5, "render": 14}      # GB of commit at the peak; "render" = shot.py once it has the GPU
MARGIN = 3
def _k(): k = ctypes.windll.kernel32; k.OpenProcess.restype = ctypes.c_void_p; return k
def proc_gb(pid):
    """commit of a process in GB, None if it is gone"""
    class C(ctypes.Structure): _fields_ = [("cb", ctypes.c_ulong), ("pf", ctypes.c_ulong)] + [(n, ctypes.c_size_t) for n in "pws ws a b c d pu ppu".split()]
    k = _k(); h = k.OpenProcess(0x1000, False, int(pid))
    if not h: return None
    try:
        code = ctypes.c_ulong(); k.GetExitCodeProcess(ctypes.c_void_p(h), ctypes.byref(code)); m = C(); m.cb = ctypes.sizeof(m)
        if code.value != 259: return None
        k.K32GetProcessMemoryInfo(ctypes.c_void_p(h), ctypes.byref(m), m.cb); return m.pu / 2**30
    finally: k.CloseHandle(ctypes.c_void_p(h))
def reserve(gb, pid=None):
    """This process (or its child pid) may grow to gb. One entry per holder."""
    p = os.path.join(LOCKS, f"res-{pid or os.getpid()}"); t = p + f".{os.getpid()}.tmp"; open(t, "w").write(str(gb)); os.replace(t, p)
def outstanding(skip=()):
    s = 0
    for n in os.listdir(LOCKS):
        if n.startswith("res-") and not n.endswith(".tmp"):
            pid = int(n[4:]); g = proc_gb(pid)
            if g is None:
                try: os.remove(os.path.join(LOCKS, n))
                except OSError: pass
            elif pid not in skip:
                try: s += .6 * max(0, float(open(os.path.join(LOCKS, n)).read() or 0) - g)
                except (OSError, ValueError): pass
    return s
_V = [0, 99]
def vram_free():
    """free video memory in GB (all programs on this PC count), read at most every 2 s; unknown = 99"""
    if time.time() - _V[0] > 2:
        try: import subprocess; _V[1] = float(subprocess.run(["nvidia-smi", "--query-gpu=memory.free", "--format=csv,noheader,nounits"], capture_output=True, text=True, timeout=10, creationflags=0x08000000).stdout.split()[0]) / 1024
        except Exception: _V[1] = 99
        _V[0] = time.time()
    return _V[1]
def room(skip=()): return free_gb() + 4 - MARGIN - outstanding(skip)
def _try(kind):
    for i in range(slots(kind)):
        f = open(os.path.join(LOCKS, f"{kind}{i}.lock"), "a+")
        try: f.seek(0); msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1); return f
        except OSError: f.close()
def waiting(kind, pid): return any(n.endswith(f"_{pid}.t") for n in os.listdir(LOCKS) if n.startswith(f"wait-{kind}-"))
def leased():
    """pid that has the GPU alone right now (short measurements by ASM), or None. Ends by itself after 4 minutes or when the process is gone."""
    p = os.path.join(LOCKS, "exclusive")
    try: pid = int(open(p).read()); return pid if time.time() - os.path.getmtime(p) < 240 and proc_gb(pid) is not None else None
    except (OSError, ValueError): return None
def lease(wait=100):
    """Call while holding a gpu slot: nobody new gets the GPU, returns when the others have finished (or after wait seconds)."""
    open(os.path.join(LOCKS, "exclusive"), "w").write(str(os.getpid())); t = time.time(); held = []
    while time.time() - t < wait and len(held) < slots("gpu") - 1:
        f = _try("gpu")
        if f: held.append(f)
        else: time.sleep(.3)
    return held
def unlease(held):
    [f.close() for f in held]
    try: os.remove(os.path.join(LOCKS, "exclusive"))
    except OSError: pass
def acquire(kind, need=None, prio=False, expect=None, t0=None):
    """Blocks until a slot of this kind is ours and there is room for our expected peak; closing the handle (or exiting) frees the slot."""
    expect = expect or EXPECT[kind]; me = os.getpid(); tk = os.path.join(LOCKS, f"wait-{kind}-{0 if prio else 1}_{t0 or time.time():.3f}_{me}.t"); open(tk, "w").close()
    try:
        while True:
            os.utime(tk); now = time.time(); line = []
            for n in os.listdir(LOCKS):
                if n.startswith(f"wait-{kind}-"):
                    try: age = now - os.path.getmtime(os.path.join(LOCKS, n))
                    except OSError: continue
                    if age < 15: line.append(n)
                    elif age > 60:
                        try: os.remove(os.path.join(LOCKS, n))      # its process died
                        except OSError: pass
            if min(line, default=os.path.basename(tk)) == os.path.basename(tk):
                g = open(os.path.join(LOCKS, "gate.lock"), "a+"); g.seek(0)
                try:
                    msvcrt.locking(g.fileno(), msvcrt.LK_NBLCK, 1)
                    try:
                        if (kind != "gpu" or (leased() in (None, me) and vram_free() > 6.5)) and room((me,)) > (max(3, .6 * (expect - (proc_gb(me) or 0))) if prio else max(1.5, expect - (proc_gb(me) or 0))):
                            f = _try(kind)
                            if f: reserve(expect); return f
                    finally: g.seek(0); msvcrt.locking(g.fileno(), msvcrt.LK_UNLCK, 1)
                except OSError: pass
                finally: g.close()
            time.sleep(.3)
    finally:
        try: os.remove(tk)
        except OSError: pass
