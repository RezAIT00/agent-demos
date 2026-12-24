p='tools/qlock.py'; t=open(p,encoding='utf-8').read()
t=t.replace('''def _try(kind):''','''# Reservations: a job is admitted only if everybody who already runs can still grow to the size we expect of them.
EXPECT = {"gpu": 9, "scene": 6, "cpu": 4, "run": 4, "render": 14}      # GB of commit at the peak; "render" = shot.py once it has the GPU
MARGIN = 5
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
                try: s += max(0, float(open(os.path.join(LOCKS, n)).read() or 0) - g)
                except (OSError, ValueError): pass
    return s
def room(skip=()): return free_gb() + 4 - MARGIN - outstanding(skip)
def _try(kind):''')
i=t.index("def acquire("); t=t[:i]+'''def acquire(kind, need=None, prio=False, expect=None):
    """Blocks until a slot of this kind is ours and there is room for our expected peak; closing the handle (or exiting) frees the slot."""
    expect = expect or EXPECT[kind]; me = os.getpid(); tk = os.path.join(LOCKS, f"wait-{kind}-{0 if prio else 1}_{time.time():.3f}_{me}.t"); open(tk, "w").close()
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
                        if room((me,)) > (3 if prio else max(1.5, expect - (proc_gb(me) or 0))):
                            f = _try(kind)
                            if f: reserve(expect); return f
                    finally: g.seek(0); msvcrt.locking(g.fileno(), msvcrt.LK_UNLCK, 1)
                except OSError: pass
                finally: g.close()
            time.sleep(.3)
    finally:
        try: os.remove(tk)
        except OSError: pass
'''
open(p+'.new','w',encoding='utf-8').write(t)
q=open('tools/q.py',encoding='utf-8').read(); import re
q=re.sub(r'fh = qlock\.acquire\(kind, .*?, prio\)','fh = qlock.acquire(kind, prio=prio)',q)
q=q.replace('''"Q_PRIO": "1" if prio else ""})\n''','''"Q_PRIO": "1" if prio else ""}); qlock.reserve(qlock.EXPECT[kind], p.pid); qlock.reserve(0)\n''')
open('tools/q.py.new','w',encoding='utf-8').write(q)
