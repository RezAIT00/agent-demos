"""Wait for the final render: returns when it is done (0), when it failed or died (1), or after 100 minutes (75: still running, start this again).
Run it as a background shell command. It does not poll the GPU or disturb the render.

  python tools/wait_render.py                    renders/final, at most 100 minutes
  python tools/wait_render.py --out test_pass --max 9
"""
import argparse
import json
import sys
import time

import _film as F


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="final")
    ap.add_argument("--max", type=float, default=100, help="minutes")
    a = ap.parse_args()
    folder = F.ROOT / "renders" / a.out
    t0, seen_failed = time.time(), None
    time.sleep(2)
    while True:
        alive = F._win.is_locked(folder / "render.lock") or F._win.is_locked(folder / "run.lock")          # film_run.py starts it again after a crash
        try:
            p = json.loads((folder / "progress.json").read_text("utf-8"))
        except (OSError, ValueError):
            p = {}
        failed = p.get("failed_frames") or []
        if seen_failed is None:
            seen_failed = len(failed)
        line = (f"{p.get('done', '?')} of {p.get('total', '?')} frames ({p.get('percent', '?')} %), {p.get('seconds_per_frame')} s per frame, "
                f"about {p.get('eta_minutes')} minutes left ({p.get('finishes')}), at {p.get('note')}")
        if not alive:
            if p.get("state") == "done":
                F.say(f"DONE: {line}")
                return 0
            F.say(f"NOT RUNNING, state {p.get('state')}: {line}. Failed: {failed}. Start render_film.py again to go on.")
            return 1
        if len(failed) > seen_failed:
            F.say(f"NEW FAILURE, still running: {failed}. {line}")
            return 1
        if time.time() - t0 > a.max * 60:
            F.say(f"STILL RUNNING: {line}")
            return 75
        time.sleep(5)


if __name__ == "__main__":
    sys.exit(main())
