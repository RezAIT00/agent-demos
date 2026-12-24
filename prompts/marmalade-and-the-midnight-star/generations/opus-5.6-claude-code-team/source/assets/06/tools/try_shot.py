"""Look at a shot with my half finished assets, without landing them.
    python tools/bl.py tools/_bl_build.py -- PRP_greattree mid <ROOT>/build/06_try/PRP_greattree__mid.blend     build for my own eyes
    python assets/06/tools/try_shot.py SH100 1825,1832,1950 half 06y                                            assemble into build/06_try/ and render to renders/stills/<shot>_f<nnnn>_06y.png
Only assets that lie in build/06_try/ replace the landed ones. Empty the folder when the freeze is over."""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / "tools"), str(ROOT)]
os.chdir(ROOT)

if __name__ == "__main__":
    import _film as F
    shot, frames, size, tag = sys.argv[1:5]                                       # further words: --again (assemble anew), --mb (motion blur), --only-assemble (no card)
    blend = ROOT / "build" / "06_try" / f"{shot}.blend"
    parts = [p for p in (ROOT / "build" / "06_try").glob("*__*.blend")]
    if not blend.exists() or any(p.stat().st_mtime > blend.stat().st_mtime for p in parts) or "--again" in sys.argv:
        r = subprocess.run([sys.executable, "tools/bl.py", "--label", f"06try-{shot}", "assets/06/tools/_try_assemble.py", "--", shot, str(blend)], capture_output=True, text=True, encoding="utf-8", errors="replace")
        t = [x for x in (r.stdout + r.stderr).splitlines() if "try06" in x or shot in x or "rror" in x or "BROKEN" in x]
        print("\n".join(sorted(set(t))[-12:]), flush=True)
        if r.returncode:
            raise SystemExit("not assembled")
    if "--only-assemble" in sys.argv:
        raise SystemExit(0)
    out = ROOT / "renders" / "stills" / f"{shot}_f{{f:04d}}_{tag}.png"
    stats, err = F.render_frames(blend, F.parse_frames(frames), out, "still", samples=16 if size != "full" else None, scale={"full": 100, "half": 50, "quarter": 25}[size], label=f"06try-{shot}-{tag}", quality="table", mb=True if "--mb" in sys.argv else None)
    print("->", *[str(out).format(f=f) for f in sorted(stats)], err or "")
