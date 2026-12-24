"""Wait for a background job started with --bg, then print what it printed and return its exit code.

  python tools/wait.py 142530-playblast-SH010               waits at most 110 s (fits a 2-minute shell limit)
  python tools/wait.py 142530-playblast-SH010 --timeout 570 for a 10-minute shell limit
  python tools/wait.py 142530-playblast-SH010 --timeout 0   no limit: run this one as a background shell command
  python tools/wait.py --list                               recent jobs

Exit code 75 means still running: call it again. Any other code is the job's own (0 = ok).
"""
import argparse
import sys
import time

import _jobs


def tail(jid, n):
    try:
        return (_jobs.JOBS / jid / "out.log").read_text("utf-8", "replace").rstrip().splitlines()[-n:]
    except OSError:
        return []


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("job", nargs="*", help="one or more job ids")
    ap.add_argument("--timeout", type=float, default=110, help="seconds to wait; 0 = no limit")
    ap.add_argument("--lines", type=int, default=30, help="how many lines of output to show at the end")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    if a.list or not a.job:
        for p in sorted(_jobs.JOBS.glob("*/cmd.json"), key=lambda p: p.stat().st_mtime)[-15:]:
            st = _jobs.state(p.parent.name)
            print(p.parent.name, "running" if st["rc"] is None else "died" if st.get("died") else f"finished, code {st['rc']}")
        return 0 if a.list else 2
    for n, j in enumerate(a.job):                                  # the beginning of an id is enough if only one job fits
        hit = [d.name for d in _jobs.JOBS.glob(f"{j}*") if (d / "cmd.json").exists()]
        a.job[n] = j if j in hit else hit[0] if len(hit) == 1 else j
    for j in a.job:
        if not (_jobs.JOBS / j).is_dir():
            print(f"no such job: {j} (python tools/wait.py --list)")
            return 2
    t0 = time.time()
    left = list(a.job)
    worst = 0
    while left:
        for j in list(left):
            st = _jobs.state(j)
            if st["rc"] is None:
                continue
            left.remove(j)
            print(f"--- {j}: " + ("worker died without a result (PC restart, or killed)" if st.get("died")
                                 else f"finished with code {st['rc']} in {st.get('seconds', 0):.0f} s"))
            for ln in tail(j, a.lines):
                print("  " + ln)
            worst = worst or (st["rc"] if 0 <= st["rc"] < 256 else 1)
        if not left:
            break
        if a.timeout and time.time() - t0 > a.timeout:
            for j in left:
                print(f"--- {j}: still running. Last lines:")
                for ln in tail(j, 4):
                    print("  " + ln)
            print("call wait.py again")
            return 75
        time.sleep(0.5)
    return worst


if __name__ == "__main__":
    sys.exit(main())
