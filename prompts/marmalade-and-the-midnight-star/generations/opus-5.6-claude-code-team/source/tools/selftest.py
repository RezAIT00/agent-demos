"""Gate 0: prove that the whole pipeline works on this computer. Run from the film folder.

  python tools/selftest.py            everything, one to two minutes on this PC, longer while others work
  python tools/selftest.py --quick    only the pictures: still, playblast, validation (about a minute and a half)
  python tools/selftest.py --bg       in the background, for shells with a short time limit; then python tools/wait.py <job>

Steps: assemble the test shot TST001 from stand-ins (Marmalade walks with his lantern, Pip watches, the camera moves), render a still, a playblast
and the cast line-up, run the validator, put seven faults into the shot and see that the validator finds them, build and check the example assets, run the
example shot modules, break one on purpose and see that the shot still renders, then six jobs at once and a killed shell to show that the queue holds. The paths of the pictures are printed at the end.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

import _jobs
from concurrent.futures import ThreadPoolExecutor

os.environ["FILM_FREEZE"] = os.devnull + ".none"                      # the freeze before the film is for the film, not for tests
import _film as F

PY = sys.executable
T = F.ROOT / "tools"
OUT = F.ROOT / "build" / "selftest"


def tool(name, *args):
    """Run one of the command-line tools exactly as an agent would. Returns (exit code, output)."""
    env = dict(F.os.environ, PYTHONIOENCODING="utf-8")
    r = subprocess.run([PY, str(T / name), *map(str, args)], capture_output=True, text=True, encoding="utf-8", errors="replace", cwd=F.ROOT, env=env, creationflags=F._win.NO_WINDOW)
    return r.returncode, r.stdout + r.stderr


def paths(text):
    return [Path(m) for m in re.findall(r"^-> (.+)$", text, re.M)]


def alive(p, least=25.0):
    """Is this really a picture? (contrast, and not one flat colour)"""
    import numpy as np
    from PIL import Image
    a = np.asarray(Image.open(p).convert("RGB").resize((320, 134)), "f")
    return a.std() > least and 8 < a.mean() < 247, f"mean {a.mean():.0f}, contrast {a.std():.0f}"


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--bg", action="store_true")
    a = ap.parse_args()
    t0, rows, made = time.time(), [], []

    def step(name, ok, text):
        rows.append(ok)
        F.say(f"{'PASS' if ok else 'FAIL'}  {F.q.hms(time.time() - t0):>6}  {name}: {text}")

    with F.file_lock("selftest", "running the self-test"):
        OUT.mkdir(parents=True, exist_ok=True)
        rc, out = tool("assemble.py", "TST001", "--force")
        step("assemble", rc == 0, "TST001 from stand-ins" if rc == 0 else out[-1500:])
        rep = F._deps.read(f"{F.shot_blend('TST001')}.json") or {}
        rc, out = tool("still.py", "TST001", "--frame", "30")
        p = paths(out)
        ok, info = alive(p[0], 12) if rc == 0 and p else (False, out[-1500:])
        step("still", ok, f"full size, {info}")
        made += p
        rc, out = tool("playblast.py", "TST001", "--fresh")
        p = paths(out)
        n = 0
        if rc == 0 and p:
            import _video as V
            n = int(V.probe(p[0])["streams"][0]["nb_frames"])
            ok, info = alive(p[1], 12)
        step("playblast", rc == 0 and n == 48 and ok, f"{n} frames, {info}" if rc == 0 else out[-1500:])
        made += p
        rc, out = tool("validate.py", "--shot", "TST001")
        step("validation", rc == 0, out.strip().splitlines()[-1] if out else "no output")
        if rc:
            F.say(out)
        if not a.quick:
            r = F.q.run_blender("tools/_bl_lineup.py", [OUT / "lineup.png"], pool="gpu", label="lineup", show="none", quiet=True)
            ok, info = alive(OUT / "lineup.png", 12) if r.ok else (False, r.reason)
            step("cast line-up", ok, info)
            made.append(OUT / "lineup.png")
            r = F.q.run_blender("tools/_bl_rigtest.py", [OUT / "rig.png"], pool="gpu", label="rigtest", show="none", quiet=True)
            step("rig: reach, squat, head turn", r.ok, "; ".join(r.lines) if r.ok else r.reason)
            made.append(OUT / "rig.png")

            # the validator has to find what is wrong
            bad = OUT / "broken.blend"
            F.assemble("TST001")                                     # still there? With a full build/shots the test shot is the first to go, 45 s after its last use
            r = F.q.run_blender("tools/_bl_selftest_break.py", [bad], blend=F.shot_blend("TST001"), label="put-faults-in", show="none", quiet=True)
            res = OUT / "found.json"
            res.unlink(missing_ok=True)
            keep = F.ROOT / "build" / "shotdata" / "TST001.json"
            if r.ok:
                r = F.q.run_blender("tools/_bl_validate.py", [res, 1], blend=bad, label="find-faults", show="none", quiet=True)
            found = {x["check"] for x in json.loads(res.read_text("utf-8"))["problems"]} if r.ok else set()
            keep.unlink(missing_ok=True)
            want = {"foot_slide", "foot_below", "overlap", "camera_jerk", "camera_near", "material", "subject", "frozen", "foot_float"}
            step("validator finds planted faults", want <= found, f"{len(want & found)} of {len(want)}" + (f", missed: {', '.join(sorted(want - found))}" if want - found else "") + ("" if r.ok else f" {r.reason}"))

            # an asset with its own module, built, checked and used instead of a stand-in
            rc, out = tool("build.py", "--mine", "01", "--force")
            rc2, out2 = tool("validate.py", "--asset", "PRP_example", "CHR_example")
            step("example assets are built and valid", rc == 0 and rc2 == 0, (out2 if rc == 0 else out).strip().splitlines()[-1])
            rc, out = tool("still.py", "--asset", "CHR_example", "--views", "front,34,side,face")
            step("example character on the neutral set", rc == 0 and bool(paths(out)), "" if rc == 0 else out[-800:])
            made += paths(out)

            # the example modules run, and a broken module does not stop the shot
            mod = F.ROOT / "shots" / "TST001" / "hero.py"
            mod.parent.mkdir(parents=True, exist_ok=True)
            try:
                for n in ("camera", "light", "hero", "ensemble", "fx"):
                    (mod.parent / f"{n}.py").write_bytes((F.ROOT / "core" / "examples" / f"{n}.py").read_bytes())
                rc, out = tool("still.py", "TST001", "--frame", "20", "--size", "half", "--tag", "examples")
                step("the five example shot modules", rc == 0 and "BROKEN" not in out and "fx ok" in out, "camera, light, hero, ensemble and fx run" if rc == 0 else out[-800:])
                made += paths(out)
                for n in ("camera", "light", "ensemble", "fx"):
                    (mod.parent / f"{n}.py").unlink()
                mod.write_text("from core import anim\n\n\ndef apply(shot, scene, objs):\n    objs['CHR_marmalade'].location.x = 5\n    anim.pose(objs['CHR_marmalade'], 1, {'elbow.L': (0, 0, 10)})\n", "utf-8")
                rc, out = tool("assemble.py", "TST001")
                line = next((x.strip() for x in out.splitlines() if "shots/TST001/hero.py:6" in x), "")
                step("broken module is reported and replaced", rc == 3 and "BROKEN" in out and bool(line), line or out[-800:])
                rc, out = tool("still.py", "TST001", "--frame", "20", "--size", "quarter", "--preset", "draft", "--tag", "hole")
                step("  no picture is made of it", rc == 3 and "IS INCOMPLETE: hero" in out and not paths(out), out.strip().splitlines()[-1])
                rc, out = tool("still.py", "TST001", "--frame", "20", "--size", "quarter", "--preset", "draft", "--tag", "hole", "--allow-incomplete")
                step("  with --allow-incomplete it says INCOMPLETE in its name and does not end well", rc == 3 and all("_INCOMPLETE-hero." in x for x in paths(out)) and bool(paths(out)), " ".join(Path(x).name for x in paths(out)) or out[-800:])
                for x in paths(out):
                    Path(x).unlink(missing_ok=True)
                job = OUT / "whole.json"
                job.write_text(json.dumps(dict(frames=[20], out=str(OUT / "whole_{f:04d}.png"), preset="final", samples=1, scale=10, tmp=str(OUT / "whole"), whole=True, quality="table", modules="")), "utf-8")
                r = F.q.run_blender("tools/_bl_render.py", [job], pool="gpu", blend=F.shot_blend("TST001"), label="refuse", show="none", quiet=True)
                step("  nobody's own script renders it", not r.ok and "INCOMPLETE: hero" in r.reason, r.reason)
                os.environ["FILM_ALLOW_INCOMPLETE"] = "1"
                r = F.q.run_blender("tools/_bl_render.py", [job], pool="gpu", blend=F.shot_blend("TST001"), label="refuse", show="none", quiet=True)
                del os.environ["FILM_ALLOW_INCOMPLETE"]
                text = Path(r.log).read_text("utf-8", "replace") if r.log else ""
                step("  the final render refuses it", not r.ok and "refused: TST001 was assembled without a working hero" in text, next((x for x in text.splitlines() if "refused" in x), text[-600:]))
            finally:
                for n in ("camera", "light", "hero", "ensemble", "fx"):
                    (mod.parent / f"{n}.py").unlink(missing_ok=True)
                try:
                    mod.parent.rmdir()
                except OSError:
                    pass
            rc, out = tool("assemble.py", "TST001")
            step("back to normal", rc == 0, "TST001 assembled again")

            with ThreadPoolExecutor(2) as ex:                        # both have a queue of their own
                tests = [(n, ex.submit(tool, f)) for n, f in (("queue", "queue_test.py"), ("guards for memory, disk and turns", "guard_test.py"))]
            for name, t in tests:
                rc, out = t.result()
                last = [x for x in out.strip().splitlines() if x.strip()]
                for x in last:
                    F.say("        | " + x)
                step(name, rc == 0, last[-1] if last else "no output")
    good = all(rows)
    F.say(f"\n{'SELF-TEST PASSED' if good else 'SELF-TEST FAILED'}: {sum(rows)} of {len(rows)} steps in {F.q.hms(time.time() - t0)}. {len(rep.get('standins', []))} stand-ins were used. Open these:")
    F.show_paths(*made)
    return 0 if good else 1


if __name__ == "__main__":
    sys.exit(main())
