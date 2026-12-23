"""python flight/check_all.py flight=flight/flight.json jobs=jp:clearance,jp:clear_moving,us:clearance:near=4 [workers=2]     all jobs if jobs is left out. Results -> flight/work/chk/<cc>_<check>.txt
Two jobs at a time through ws.py, every check limits its own memory (memguard.py)."""
import subprocess, sys, os, time, re
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); a = dict(x.split("=", 1) for x in sys.argv[1:]); F = a.get("flight", "flight/flight.json"); O = os.path.join(R, "flight/work/chk"); os.makedirs(O, exist_ok=True)
EX = {("jp", "clearance"): ["extra=1345-1622"], ("eg", "clearance"): ["extra=1385-1622"], ("us", "clearance"): ["near=4", "extra=1425-1622"], **{(c, "clearance"): ["extra=1425-1622"] for c in ("is", "br", "in", "au", "ke")}, "clear_moving": ["step=2", "budget=150"]}
J = [j.split(":") for j in a["jobs"].split(",")] if a.get("jobs") else [[c, n] for n in ("clearance", "clear_moving", "fold_check") for c in ("jp", "eg", "is", "br", "us", "in", "au", "ke")]
KEEP = ("CLEAR", "MOVING", "FOLD", "OUTSIDE", "Error", "killed", "MEMORY", "NOT A", "NOTHING", "INVALID")
def run(j):
    c, n, *x = j; b = f"countries/{c}/{c}.blend"; t = lambda p: time.strftime("%H:%M", time.localtime(os.path.getmtime(os.path.join(R, p)))) if os.path.exists(os.path.join(R, p)) else "-"
    head = f"{c} {n} | blend {t(b)} handoff {t(f'countries/{c}/handoff.json')} flight {F} started {time.strftime('%H:%M')}"
    p = subprocess.run([sys.executable, "tools/ws.py", "cpu", "--max", "240", "--", "blender", "-b", b, "--python", f"flight/{n}.py", "--", "cc=" + c, "flight=" + F, *(x or EX.get((c, n)) or EX.get(n) or [])], cwd=R, capture_output=True, text=True, errors="replace")
    L = [l[:1300] for l in (p.stdout + p.stderr).splitlines() if any(k in l for k in KEEP)]
    if not L or p.returncode: L.append(f"NO RESULT, NOT A PASS (exit {p.returncode}) " + (p.stdout + p.stderr)[-300:].replace("\n", " / "))
    q = re.search(r"MOVING \w+ (\d+) of (\d+) frames", " ".join(L)); short = bool(q and q[1] != q[2])                       # out of time on a busy machine
    if short: L.append(f"ONLY {q[1]} of {q[2]} FRAMES, NOT A PASS: run again")
    open(os.path.join(O, f"{c}_{n}.txt"), "w", encoding="utf-8").write("\n".join([head] + L) + "\n"); print(head, "->", "ok" if len(L) and p.returncode == 0 and not short else "FAILED", flush=True)
with ThreadPoolExecutor(int(a.get("workers", 2))) as ex: list(ex.map(run, J))
