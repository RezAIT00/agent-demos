"""Gate B3: SH010 and SH020 (f1-624) as a moving picture with sound.

  python tools/gate_b3.py check --bg       (a) half size, motion blur with the keyed exposure times, enough samples that nothing smears, frame numbers burned in: renders/playblast/B3_check.mp4
  python tools/gate_b3.py final --bg       (b) full size, final quality, resumable, in our turns on the shared card (_turns.py): renders/b3/, then deliver/B3_SH010_SH020.mp4 with 11's sound for it, checked by encode.py
  python tools/gate_b3.py final --alone    the same with the graphics card for itself: faster, everybody else waits
  python tools/gate_b3.py final --side     both shots at the same time, a Blender for each; SH020 waits when memory or the card gets tight
  python tools/gate_b3.py stop             stop (b) after the frame in work; the same command goes on where it was
  python tools/gate_b3.py encode           only make the movie of (b) again, for instance with a new mix

The frames of (b) are the final ones: python tools/render_film.py --adopt b3 takes them into renders/final/ if nothing the shots were made from has changed since."""
import argparse
import subprocess
import sys

import _jobs
import _film as F
import _turns as T

SAMPLES = 48            # half size: four pixels of the full picture in one, so 48 are as clean as 192 at full size
FIRST, LAST = 1, 624
SOUND = "audio/preview/b3_f1-624.wav"            # 11, 22 Dec 21:18: 26 s from frame 1 with an ending of its own; goes in as it is


def run(*a):
    F.say("[film] " + " ".join(a))
    return subprocess.run([sys.executable, *a], cwd=F.ROOT).returncode


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("what", choices=["check", "final", "encode", "stop"])
    ap.add_argument("--alone", action="store_true", help="as without it since 22 Dec, 23:55")
    ap.add_argument("--share", action="store_true", help="others may render beside it during a portion too (as until 22 Dec, 23:52: 90 s a picture instead of 20)")
    ap.add_argument("--side", action="store_true", help="with final: SH010 and SH020 at the same time, a Blender for each (render_film.py --side)")
    ap.add_argument("--bg", action="store_true")
    a = ap.parse_args()
    if a.what == "stop":
        return run("tools/render_film.py", "--out", "b3", "--stop")
    if a.what == "check":
        return run("tools/playblast.py", "SH010,SH020", "--size", "half", "--mb", "--samples", str(SAMPLES), "--tag", "b3", "--out", "B3_check")
    if a.what == "final":
        rc = run("tools/render_film.py", "--shots", "SH010,SH020", "--out", "b3", "--breaks", "--chunk", "48", *([] if a.share else ["--alone"]), *(["--side"] if a.side else []))
        if rc or (F.ROOT / "renders" / "b3" / "STOP").exists():
            return rc
    return run(*(["tools/turn.py", "--seconds", "120", "--", "python"] if T.on() else []), "tools/encode.py", "--in", "b3", "--first", str(FIRST), "--last", str(LAST), "--out", "B3_SH010_SH020.mp4", *(["--audio", SOUND] if (F.ROOT / SOUND).exists() else []))


if __name__ == "__main__":
    sys.exit(main())
