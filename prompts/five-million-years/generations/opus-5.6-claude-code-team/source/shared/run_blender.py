"""One Blender render at a time for the whole team, at low priority.

python shared/run_blender.py --who land [--max-min 10] -- path/to/script.py [args after -- for the script]
Waits for its turn, runs `blender -b --factory-startup --python script -- args`, frees the turn, returns Blender's exit code.
--cpu skips the queue: only for work that never touches the graphics card.
"""
import argparse, ctypes, json, os, subprocess, sys, time

BLENDER = os.environ.get("BLENDER", "blender")  # path to blender.exe (5.2.1)
LOCK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gpu.lock")
QUEUE = os.path.join(os.path.dirname(LOCK), "gpu_queue")   # one empty file per waiting job, named <time>_<pid>: first come, first served
BELOW_NORMAL = 0x4000


def alive(pid):
    """Asks Windows directly (tasklist fails under load). Only a clear "no such process" or "has ended" counts as dead."""
    k = ctypes.WinDLL("kernel32", use_last_error=True)
    k.OpenProcess.restype = ctypes.c_void_p
    k.GetExitCodeProcess.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_ulong)]
    k.CloseHandle.argtypes = [ctypes.c_void_p]
    h = k.OpenProcess(0x1000, False, int(pid))
    if not h:
        return ctypes.get_last_error() != 87
    code = ctypes.c_ulong()
    ok = k.GetExitCodeProcess(h, ctypes.byref(code))
    k.CloseHandle(h)
    return not ok or code.value == 259


def first(ticket):
    """true if no living job has waited longer"""
    for n in sorted(os.listdir(QUEUE)):
        if n == ticket:
            return True
        try:
            if alive(int(n.split("_")[1])):
                return False
            os.remove(os.path.join(QUEUE, n))      # left behind by a job that has ended
        except (OSError, ValueError, IndexError):
            pass
    return True


def take(who):
    os.makedirs(QUEUE, exist_ok=True)
    ticket = f"{time.time_ns()}_{os.getpid()}"
    open(os.path.join(QUEUE, ticket), "w").close()
    try:
        wait(who, ticket)
    finally:
        try:
            os.remove(os.path.join(QUEUE, ticket))
        except OSError:
            pass


def wait(who, ticket):
    told = 0
    while True:
        try:
            if not first(ticket):
                raise FileExistsError
            fd = os.open(LOCK, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.write(fd, json.dumps({"who": who, "pid": os.getpid(), "since": time.strftime("%H:%M:%S")}).encode())
            os.close(fd)
            return
        except (FileExistsError, PermissionError):
            try:
                info = json.load(open(LOCK))
                if not alive(info["pid"]):  # its owner has ended without cleaning up
                    os.remove(LOCK)
                    continue
            except (OSError, ValueError):
                info = {}
            if time.time() - told > 30:
                print("waiting for", info, flush=True)
                told = time.time()
            time.sleep(1)


a = argparse.ArgumentParser()
a.add_argument("--who", required=True)
a.add_argument("--max-min", type=float, default=10)
a.add_argument("--cpu", action="store_true")
a.add_argument("rest", nargs=argparse.REMAINDER)
o = a.parse_args()
rest = o.rest[1:] if o.rest[:1] == ["--"] else o.rest
script, args = rest[0], rest[1:]
if not o.cpu:
    take(o.who)
t = time.time()
p = subprocess.Popen([BLENDER, "-b", "--factory-startup", "--python-exit-code", "3", "--python", script, "--", *args], creationflags=BELOW_NORMAL)
try:
    code = p.wait(timeout=o.max_min * 60)
except subprocess.TimeoutExpired:
    p.kill()  # only the Blender started above
    code = 124
    print(f"stopped after {o.max_min} min (--max-min)")
finally:
    if not o.cpu:
        try:                                     # give back only our own turn
            if json.load(open(LOCK)).get("pid") == os.getpid():
                os.remove(LOCK)
        except (OSError, ValueError):
            pass
print(f"done in {time.time() - t:.0f} s, exit code {code}")
sys.exit(code)
