"""Look at a shot with my trial builds, without landing them (copied from 06's tool of the same name).
    python tools/bl.py --label build-CHR_juniper-hero assets/04/tools/_try_one.py -- CHR_juniper hero <ROOT>/build/04_shot/CHR_juniper__hero.blend     the trial build, with the quality the shot uses
    python assets/04/tools/try_shot.py SH130 2560 full 04jun                         assemble into build/04_shot/ and render to renders/stills/<shot>_f<nnnn>_04jun.png; --bg = detached
Only assets that lie in build/04_shot/ replace the landed ones. Empty the folder afterwards: a shot is several hundred MB."""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / "tools"), str(ROOT)]
os.chdir(ROOT)

if __name__ == "__main__":
    if "--bg" in sys.argv:                                                      # runs on when the shell or the agent ends
        import _jobs
        jid = _jobs.launch("assets/04/tools/try_shot.py", [x for x in sys.argv[1:] if x != "--bg"])
        print("job", jid, "-> build/jobs/" + str(jid) + "/out.log")
        raise SystemExit
    import _film as F
    shot, frames, size, tag = sys.argv[1:5]
    blend = ROOT / "build" / "04_shot" / f"{shot}.blend"
    parts = [p for p in (ROOT / "build" / "04_shot").glob("*__*.blend")]
    if not blend.exists() or any(p.stat().st_mtime > blend.stat().st_mtime for p in parts) or "--again" in sys.argv:
        r = subprocess.run([sys.executable, "tools/bl.py", "--label", f"04try-{shot}", "assets/04/tools/_try_assemble.py", "--", shot, str(blend)], capture_output=True, text=True, encoding="utf-8", errors="replace")
        t = [x for x in (r.stdout + r.stderr).splitlines() if "try04" in x or shot in x or "rror" in x or "BROKEN" in x]
        print("\n".join(sorted(set(t))[-12:]), flush=True)
        if r.returncode:
            raise SystemExit("not assembled")
    out = ROOT / "renders" / "stills" / f"{shot}_f{{f:04d}}_{tag}.png"
    stats, err = F.render_frames(blend, F.parse_frames(frames), out, "still", samples=16 if size != "full" else None, scale={"full": 100, "half": 50, "quarter": 25}[size], label=f"04try-{shot}-{tag}", quality="table")
    print("->", *[str(out).format(f=f) for f in sorted(stats)], err or "")
