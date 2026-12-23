"""import memguard; memguard.start(gb=8, free=8)   ends this Blender process by itself when it uses more than gb, or when the PC has less than free GB left.
Written after clearance.py on the US took 50 GB and starved the other agents."""
import ctypes, os, threading, time
from ctypes import wintypes as W
class _P(ctypes.Structure): _fields_ = [("cb", W.DWORD), ("pf", W.DWORD)] + [(n, ctypes.c_size_t) for n in ("peak_ws", "ws", "a", "b", "c", "d", "commit", "peak_commit", "private")]
class _M(ctypes.Structure): _fields_ = [("n", W.DWORD), ("load", W.DWORD)] + [(n, ctypes.c_ulonglong) for n in ("tot", "avail", "tp", "ap", "tv", "av", "ae")]
_k = ctypes.WinDLL("kernel32"); _k.GetCurrentProcess.restype = W.HANDLE; _k.K32GetProcessMemoryInfo.argtypes = [W.HANDLE, ctypes.POINTER(_P), W.DWORD]
def used(): p = _P(); p.cb = ctypes.sizeof(p); ok = _k.K32GetProcessMemoryInfo(_k.GetCurrentProcess(), ctypes.byref(p), p.cb); assert ok, "cannot read memory use"; return p.private / 2**30
def peak(): p = _P(); p.cb = ctypes.sizeof(p); _k.K32GetProcessMemoryInfo(_k.GetCurrentProcess(), ctypes.byref(p), p.cb); return p.peak_commit / 2**30
def free(): m = _M(); m.n = ctypes.sizeof(m); _k.GlobalMemoryStatusEx(ctypes.byref(m)); return m.avail / 2**30
def start(gb=8, free_gb=8):
    used()
    def loop():
        while True:
            u, fr = used(), free()
            if u > gb or (fr < free_gb and u > 1.5): print(f"MEMORY LIMIT, NOT A PASS: this check used {u:.1f} GB, {fr:.1f} GB free on the PC, stopped itself", flush=True); os._exit(3)
            time.sleep(.2)
    threading.Thread(target=loop, daemon=True).start()
