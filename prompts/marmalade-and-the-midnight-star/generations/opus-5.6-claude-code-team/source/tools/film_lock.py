"""The freeze before the film (board/FREEZE.md, order of 00, 23 Dec). What it does stands in tools/_freeze.py.

  python tools/film_lock.py                                             is it on, what has 00 allowed since, which files that the shots use are not as they were
  python tools/film_lock.py --check                                     first line of every script that lands something: ends with 1 and the reason while the freeze is on
  python tools/film_lock.py --accept lib/x.py --word-of-00 "..."        00 has allowed this change (built assets are entered by build.py itself)
  python tools/film_lock.py --on  --word-of-00 "..."                    freeze lib/, core/, assets/ and the built assets as they are now
  python tools/film_lock.py --off --word-of-00 "..."                    the film is finished"""
import argparse
import sys
import time

import _film as F
import _freeze as Z

HELD = {"SH010": "renders/b3/shots/SH010.blend", "SH020": "renders/b3/shots/SH020.blend"}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--accept", nargs="+", metavar="FILE")
    ap.add_argument("--on", action="store_true")
    ap.add_argument("--off", action="store_true")
    a = ap.parse_args()
    if a.check:
        if Z.refuses():
            F.say(Z.SENTENCE)
        return bool(Z.refuses())
    if (a.accept or a.on or a.off) and not Z.word():
        F.say(f"only with the word of 00: {Z.SWITCH} \"...\"")
        return 1
    if a.on:
        gone = [p for p in HELD.values() if not (F.ROOT / p).exists() or not (F.ROOT / f"{p}.json").exists()]
        if gone:
            F.say(f"FAILED: {', '.join(gone)} is not there")
            return 1
        Z.FILE.parent.mkdir(parents=True, exist_ok=True)
        F._deps.write(Z.FILE, dict(since=time.strftime("%d %b %H:%M"), word=Z.word(), held=HELD, files=Z.baseline(), allowed=[]))
    if a.off:
        if Z.on():
            Z.note("the freeze ends")
            F._win.replace_retry(Z.FILE, Z.FILE.with_name(f"film_freeze_until_{time.strftime('%d%b_%H%M')}.json"))
        F.say("no freeze")
        return 0
    if a.accept:
        files = [p.replace("\\", "/").removeprefix("./") for p in a.accept]
        wrong = [p for p in files if not p.startswith(Z.TOPS) or not (F.ROOT / p).is_file()]
        if wrong:
            F.say(f"not a file of lib/, core/, assets/ or build/assets/: {', '.join(wrong)}")
            return 1
        Z.accept(files)
        F.say(f"allowed: {', '.join(files)}")
    if not Z.on():
        F.say("no freeze")
        return 0
    d = Z.data()
    F.say(f"FROZEN since {d.get('since')}: {len(d.get('files', {}))} files of lib/, core/, assets/ and build/assets/; held: {', '.join(d.get('held', {}))}")
    for t, p, w in d.get("allowed", []):
        F.say(f"  allowed {t}: {p} ({w})")
    used = {p for sid in F.shots.IDS for p in ((F._deps.read(f"{F.shot_blend(sid)}.json") or {}).get("deps") or {}) if sid not in d.get("held", {})}
    odd = [p for p in sorted(used) if p.startswith(Z.TOPS) and "#" not in p and F._deps.stamp(p) != d.get("files", {}).get(p)]
    for p in odd:
        F.say(f"  NOT AS FROZEN, not allowed: {p} ({Z.clock(p)})")
    F.say(f"  {len(used)} files are used by the shots" + ("" if odd else ", all as they were when the freeze began or allowed since"))
    return 3 if odd else 0


if __name__ == "__main__":
    F.friendly(main)
