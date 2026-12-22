"""Same queue as shared/run_blender.py, for my own GPU work outside Blender. Hold it for short spells only."""
import ctypes, json, os, time
LOCK = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "shared", "gpu.lock")
def _alive(pid):
    """asks Windows directly (same as shared/run_blender.py)"""
    k = ctypes.WinDLL("kernel32", use_last_error=True); k.OpenProcess.restype = ctypes.c_void_p; k.GetExitCodeProcess.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_ulong)]; k.CloseHandle.argtypes = [ctypes.c_void_p]
    h = k.OpenProcess(0x1000, False, int(pid))
    if not h: return ctypes.get_last_error() != 87
    code = ctypes.c_ulong(); ok = k.GetExitCodeProcess(h, ctypes.byref(code)); k.CloseHandle(h); return not ok or code.value == 259
QUEUE = os.path.join(os.path.dirname(LOCK), "gpu_queue")
def _first(ticket):
    for n in sorted(os.listdir(QUEUE)):
        if n == ticket: return True
        try:
            if _alive(int(n.split("_")[1])): return False
            os.remove(os.path.join(QUEUE, n))      # left behind by a job that has ended (same rule as run_blender.py)
        except (OSError, ValueError, IndexError): pass
    return True
class Turn:
    """turn = Turn(); turn.take(); ... turn.breathe() -> goes to the back of the queue when somebody waits and the card was held longer than max_hold"""
    def __init__(self, who="life-sim", max_hold=60): self.who, self.max_hold, self.t = who, max_hold, 0
    def take(self):
        os.makedirs(QUEUE, exist_ok=True); ticket = f"{time.time_ns()}_{os.getpid()}"; tf = os.path.join(QUEUE, ticket); open(tf, "w").close()
        try:
            while True:
                try:
                    if not _first(ticket): raise FileExistsError
                    fd = os.open(LOCK, os.O_CREAT | os.O_EXCL | os.O_WRONLY); os.write(fd, json.dumps({"who": self.who, "pid": os.getpid(), "since": time.strftime("%H:%M:%S")}).encode()); os.close(fd); self.t = time.time(); return
                except (FileExistsError, PermissionError):
                    try:
                        if not _alive(json.load(open(LOCK))["pid"]): os.remove(LOCK); continue
                    except (OSError, ValueError): pass
                    time.sleep(1)
        finally:
            try: os.remove(tf)
            except OSError: pass
    def give(self):
        if self.t: self.t = 0; os.remove(LOCK)
    def breathe(self):
        if time.time() - self.t > self.max_hold and os.path.isdir(QUEUE) and os.listdir(QUEUE): self.give(); self.take()
    def __enter__(self): self.take(); return self
    def __exit__(self, *a): self.give()
