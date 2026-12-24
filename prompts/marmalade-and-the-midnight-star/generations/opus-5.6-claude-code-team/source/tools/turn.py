"""Heavy work that is not Blender (ffmpeg encodes, long audio analysis) in our turn on this PC (tools/_turns.py). It waits in our own queue like a render, runs inside our turn and shows its output.

  python tools/turn.py -- python tools/encode.py --in b3 --first 1 --last 624
  python tools/turn.py --seconds 300 -- ffmpeg -i in.wav ...        how long it takes, if that is known (default 120; a turn lasts 9 minutes)
  python tools/turn.py --beside film -- ...                         together with the other process of the film render, which has the card reserved (4 threads each)

Exit code of the command; 132: our turn ended six times while it ran."""
import os
import shutil
import sys

import _blq as q


def main():
    if "--" not in sys.argv or sys.argv[-1] == "--":
        print(__doc__)
        return 2
    i = sys.argv.index("--")
    mine, cmd = sys.argv[1:i], sys.argv[i + 1:]
    secs = float(mine[mine.index("--seconds") + 1]) if "--seconds" in mine else 120
    beside = mine[mine.index("--beside") + 1] if "--beside" in mine else False
    exe = sys.executable if cmd[0] in ("python", "python3") else shutil.which(cmd[0])
    if not exe:
        print(f"[turn] not found: {cmd[0]}")
        return 2
    name = next((os.path.basename(c).split(".")[0] for c in cmd[1:] if c.endswith(".py")), os.path.basename(cmd[0]).split(".")[0])
    return q.run_blender("turn", raw=[exe, *cmd[1:]], pool="gpu", label=f"cmd-{name}", alone=beside, expect_mb=2000, show="all", expect_s=secs, cwd=os.getcwd()).rc


if __name__ == "__main__":
    sys.exit(main())
