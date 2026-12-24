"""Small Windows helpers: job objects, process liveness, memory, byte-range file locks.

Everything here is standard library (ctypes + msvcrt). Nothing changes a system setting.
"""
import ctypes
import msvcrt
import os
import random
import time
from ctypes import wintypes

k32 = ctypes.WinDLL("kernel32", use_last_error=True)

BELOW_NORMAL = 0x00004000
NORMAL = 0x00000020
NO_WINDOW = 0x08000000
NEW_GROUP = 0x00000200
BREAKAWAY = 0x01000000

SYNCHRONIZE = 0x00100000
QUERY_LIMITED = 0x1000
WAIT_OBJECT_0 = 0

k32.OpenProcess.restype = wintypes.HANDLE
k32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
k32.WaitForSingleObject.argtypes = [wintypes.HANDLE, wintypes.DWORD]
k32.CloseHandle.argtypes = [wintypes.HANDLE]
k32.CreateJobObjectW.restype = wintypes.HANDLE
k32.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
k32.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
k32.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
k32.GetCurrentProcess.restype = wintypes.HANDLE
k32.CreateToolhelp32Snapshot.restype = wintypes.HANDLE
k32.CreateToolhelp32Snapshot.argtypes = [wintypes.DWORD, wintypes.DWORD]
k32.SetPriorityClass.argtypes = [wintypes.HANDLE, wintypes.DWORD]
k32.SetThreadExecutionState.argtypes = [wintypes.DWORD]


# ---------------------------------------------------------------- memory
class _MemStatus(ctypes.Structure):
    _fields_ = [("dwLength", wintypes.DWORD), ("dwMemoryLoad", wintypes.DWORD),
                ("ullTotalPhys", ctypes.c_ulonglong), ("ullAvailPhys", ctypes.c_ulonglong),
                ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong),
                ("ullAvailExtendedVirtual", ctypes.c_ulonglong)]


def free_ram_mb():
    st = _MemStatus()
    st.dwLength = ctypes.sizeof(st)
    k32.GlobalMemoryStatusEx(ctypes.byref(st))
    return st.ullAvailPhys / 1048576.0


def free_commit_mb():
    """What Windows can still promise to programs: RAM plus page file minus everything reserved, used or not. When this runs low the page file grows on C:."""
    st = _MemStatus()
    st.dwLength = ctypes.sizeof(st)
    k32.GlobalMemoryStatusEx(ctypes.byref(st))
    return st.ullAvailPageFile / 1048576.0


def commit_limit_mb():
    """All that Windows can promise at the moment, RAM and page file together: it rises when the page file grows. None when it cannot be read."""
    st = _MemStatus()
    st.dwLength = ctypes.sizeof(st)
    return st.ullTotalPageFile / 1048576.0 if k32.GlobalMemoryStatusEx(ctypes.byref(st)) and st.ullTotalPageFile else None


class _NvMem(ctypes.Structure):
    _fields_ = [("total", ctypes.c_ulonglong), ("free", ctypes.c_ulonglong), ("used", ctypes.c_ulonglong)]


def free_vram_mb():
    """Free memory of the first NVIDIA card, or None when the driver cannot be asked."""
    try:
        nv = ctypes.WinDLL("nvml.dll")
        if nv.nvmlInit_v2():
            return None
        try:
            h, m = ctypes.c_void_p(), _NvMem()
            if nv.nvmlDeviceGetHandleByIndex_v2(0, ctypes.byref(h)) or nv.nvmlDeviceGetMemoryInfo(h, ctypes.byref(m)):
                return None
            return m.free / 1048576.0
        finally:
            nv.nvmlShutdown()
    except (OSError, AttributeError):
        return None


class _PMC(ctypes.Structure):
    _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD),
                ("PeakWorkingSetSize", ctypes.c_size_t), ("WorkingSetSize", ctypes.c_size_t),
                ("a", ctypes.c_size_t), ("b", ctypes.c_size_t), ("c", ctypes.c_size_t), ("d", ctypes.c_size_t),
                ("PagefileUsage", ctypes.c_size_t), ("PeakPagefileUsage", ctypes.c_size_t)]


k32.K32GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.POINTER(_PMC), wintypes.DWORD]


def process_memory_mb(handle):
    """(current working set, peak working set, peak commit) in MB of a process handle."""
    p = _PMC()
    p.cb = ctypes.sizeof(p)
    if not k32.K32GetProcessMemoryInfo(int(handle), ctypes.byref(p), p.cb):
        return 0.0, 0.0, 0.0
    m = 1048576.0
    return p.WorkingSetSize / m, p.PeakWorkingSetSize / m, p.PeakPagefileUsage / m


def process_commit_mb(handle):
    """(now, peak) in MB: the memory Windows has promised to a process, used or not. A render reserves about twice what it shows as RAM."""
    p = _PMC()
    p.cb = ctypes.sizeof(p)
    if not k32.K32GetProcessMemoryInfo(int(handle), ctypes.byref(p), p.cb):
        return 0.0, 0.0
    return p.PagefileUsage / 1048576.0, p.PeakPagefileUsage / 1048576.0


def commit_of(pid):
    """process_commit_mb() of any process by its number, None when it cannot be opened."""
    h = k32.OpenProcess(0x1000, False, pid)                          # PROCESS_QUERY_LIMITED_INFORMATION
    if not h:
        return None
    try:
        return process_commit_mb(h)
    finally:
        k32.CloseHandle(h)


# ---------------------------------------------------------------- job object: children die with us
class _Basic(ctypes.Structure):
    _fields_ = [("PerProcessUserTimeLimit", ctypes.c_int64), ("PerJobUserTimeLimit", ctypes.c_int64),
                ("LimitFlags", wintypes.DWORD), ("MinimumWorkingSetSize", ctypes.c_size_t),
                ("MaximumWorkingSetSize", ctypes.c_size_t), ("ActiveProcessLimit", wintypes.DWORD),
                ("Affinity", ctypes.c_size_t), ("PriorityClass", wintypes.DWORD),
                ("SchedulingClass", wintypes.DWORD)]


class _Ext(ctypes.Structure):
    _fields_ = [("Basic", _Basic), ("Io", ctypes.c_ulonglong * 6), ("ProcessMemoryLimit", ctypes.c_size_t),
                ("JobMemoryLimit", ctypes.c_size_t), ("PeakProcessMemoryUsed", ctypes.c_size_t),
                ("PeakJobMemoryUsed", ctypes.c_size_t)]


_job = None


def die_together():
    """Put this process in a kill-on-close job object. Windows closes the job handle when this process
    ends for ANY reason (exit, crash, taskkill), and closing it kills every child: no orphaned Blender."""
    global _job
    if _job:
        return True
    job = k32.CreateJobObjectW(None, None)
    info = _Ext()
    info.Basic.LimitFlags = 0x2000 | 0x0800  # KILL_ON_JOB_CLOSE | BREAKAWAY_OK
    ok = k32.SetInformationJobObject(job, 9, ctypes.byref(info), ctypes.sizeof(info))
    ok = ok and k32.AssignProcessToJobObject(job, k32.GetCurrentProcess())
    _job = job if ok else None
    return bool(ok)


# ---------------------------------------------------------------- who started me, and is it still there
class _PE32(ctypes.Structure):
    _fields_ = [("dwSize", wintypes.DWORD), ("cntUsage", wintypes.DWORD), ("th32ProcessID", wintypes.DWORD),
                ("th32DefaultHeapID", ctypes.c_size_t), ("th32ModuleID", wintypes.DWORD),
                ("cntThreads", wintypes.DWORD), ("th32ParentProcessID", wintypes.DWORD),
                ("pcPriClassBase", wintypes.LONG), ("dwFlags", wintypes.DWORD), ("szExeFile", wintypes.WCHAR * 260)]


def process_table():
    """{pid: (parent pid, exe name lower case)}"""
    snap = k32.CreateToolhelp32Snapshot(2, 0)
    out = {}
    e = _PE32()
    e.dwSize = ctypes.sizeof(e)
    ok = k32.Process32FirstW(wintypes.HANDLE(snap), ctypes.byref(e))
    while ok:
        out[e.th32ProcessID] = (e.th32ParentProcessID, e.szExeFile.lower())
        ok = k32.Process32NextW(wintypes.HANDLE(snap), ctypes.byref(e))
    k32.CloseHandle(snap)
    return out


_SHELLS = {"bash.exe", "sh.exe", "zsh.exe", "powershell.exe", "pwsh.exe", "cmd.exe", "python.exe", "py.exe",
           "pythonw.exe", "env.exe", "timeout.exe", "uv.exe"}


class CallerWatch:
    """Holds handles on the shells that started us. `gone()` is true once any of them has died, which is what
    happens when an agent's shell command hits its time limit."""

    def __init__(self):
        self.handles = []
        if os.environ.get("FILM_JOB_ID"):       # background worker: no caller to follow
            return
        table = process_table()
        pid = table.get(os.getpid(), (0, ""))[0]
        for _ in range(8):
            if pid not in table or table[pid][1] not in _SHELLS:
                break
            h = k32.OpenProcess(SYNCHRONIZE | QUERY_LIMITED, False, pid)
            if h:
                self.handles.append((pid, table[pid][1], h))
            pid = table[pid][0]

    def gone(self):
        for pid, name, h in self.handles:
            if k32.WaitForSingleObject(h, 0) == WAIT_OBJECT_0:
                return f"{name} (pid {pid})"
        return None


# ---------------------------------------------------------------- byte-range locks (freed by Windows on death)
LOCK_AT = 1 << 30   # far beyond the content, so other processes can still read the file


class FileLock:
    """Exclusive OS lock on a file. Released by the OS when the process dies."""

    def __init__(self, path):
        self.path = str(path)
        self.fd = None

    def try_acquire(self):
        fd = os.open(self.path, os.O_RDWR | os.O_CREAT | os.O_BINARY)
        try:
            os.lseek(fd, LOCK_AT, os.SEEK_SET)
            msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
        except OSError:
            os.close(fd)
            return False
        self.fd = fd
        return True

    def acquire(self, timeout=60.0, what=None, poll=0.02, on_wait=None, fair=False):
        """fair: whoever has waited long asks more often than a newcomer. Without it the pauses grow, which is right for locks held for minutes and wrong for one that hundreds want for a moment."""
        t0 = time.time()
        told = False
        while not self.try_acquire():
            waited = time.time() - t0
            if waited > timeout:
                raise TimeoutError(f"could not lock {what or self.path} within {timeout:.0f} s")
            if on_wait and waited > 2 and not told:
                told = True
                on_wait()
            time.sleep(random.uniform(0.2, 1) * max(0.01, 0.12 / (1 + waited)) if fair else min(poll * (1 + waited), 0.5))
        return self

    def release(self):
        if self.fd is None:
            return
        try:
            os.lseek(self.fd, LOCK_AT, os.SEEK_SET)
            msvcrt.locking(self.fd, msvcrt.LK_UNLCK, 1)
        except OSError:
            pass
        os.close(self.fd)
        self.fd = None

    def __enter__(self):
        if self.fd is None:
            self.acquire()
        return self

    def __exit__(self, *a):
        self.release()


def is_locked(path):
    """True while a living process holds the FileLock on this path."""
    if not os.path.exists(path):
        return False
    try:
        fd = os.open(str(path), os.O_RDWR | os.O_BINARY)
    except OSError:
        return True
    try:
        os.lseek(fd, LOCK_AT, os.SEEK_SET)
        msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
        os.lseek(fd, LOCK_AT, os.SEEK_SET)
        msvcrt.locking(fd, msvcrt.LK_UNLCK, 1)
        return False
    except OSError:
        return True
    finally:
        os.close(fd)


def keep_awake(on=True):
    """Ask Windows not to sleep while this process runs. Ends with the process; changes no settings."""
    k32.SetThreadExecutionState(0x80000000 | (0x00000001 if on else 0))


def replace_retry(src, dst, seconds=60):
    """os.replace, waiting while another process still has dst open (Windows refuses until it is closed)."""
    t0 = time.time()
    while True:
        try:
            os.replace(src, dst)
            return
        except PermissionError:
            if time.time() - t0 > seconds:
                raise
            time.sleep(0.25)
