import ctypes
def peak():
    class C(ctypes.Structure): _fields_=[("cb",ctypes.c_ulong),("pf",ctypes.c_ulong)]+[(n,ctypes.c_size_t) for n in "pws ws a b c d pu ppu".split()]
    k=ctypes.windll.kernel32; k.GetCurrentProcess.restype=ctypes.c_void_p; m=C(); m.cb=ctypes.sizeof(m); k.K32GetProcessMemoryInfo(ctypes.c_void_p(k.GetCurrentProcess()),ctypes.byref(m),m.cb); return round(m.ppu/2**30,1)
