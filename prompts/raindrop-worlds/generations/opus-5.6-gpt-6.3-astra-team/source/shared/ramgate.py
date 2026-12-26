"""Machine guard: at most 2 heavy (render) and 3 light (build) Blenders at once, and none starts below the free-RAM floor.
A slot is an OS file lock, so it frees itself when the process ends or is killed."""
import ctypes, os, sys, time
_held = []
def free_gb():
    class M(ctypes.Structure): _fields_ = [("l", ctypes.c_ulong), ("p", ctypes.c_ulong)]+[(n, ctypes.c_ulonglong) for n in ("tot", "av", "tp", "ap", "tv", "avv", "ax")]
    m = M(); m.l = ctypes.sizeof(m); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)); return m.av/2**30
def enter(heavy=True, floor=14, slots=2, max_wait=900):
    if sys.platform != "win32": return
    import msvcrt
    floor = floor if heavy else 13; slots = slots if heavy else 3; d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "work"); os.makedirs(d, exist_ok=True); t = time.time(); said = False
    while True:
        for i in range(slots):
            f = open(os.path.join(d, ("heavy%d.lock" if heavy else "light%d.lock") % i), "a+")
            try: f.seek(0); msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError: f.close(); continue
            if free_gb() >= floor:
                _held.append(f)
                print("RAMGATE ok, free %.0f GB, waited %.0fs" % (free_gb(), time.time()-t), flush=True)
                return
            f.seek(0); msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1); f.close(); break
        if not said: print("RAMGATE waiting (free %.0f GB, need %d)" % (free_gb(), floor), flush=True); said = True
        if time.time()-t > max_wait: print("RAMGATE gave up after 15 min", flush=True); os._exit(75)
        time.sleep(4+os.getpid() % 5)
