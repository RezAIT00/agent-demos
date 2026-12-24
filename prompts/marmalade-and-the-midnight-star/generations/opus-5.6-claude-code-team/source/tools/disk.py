"""How much room is left, who uses what, and tidying up. C: is the only drive of this PC and nearly full (contract section 11).

  python tools/disk.py                      free space, the size of every folder and what belongs to whom
  python tools/disk.py --big 20             the 20 largest files
  python tools/disk.py --trend              free space over time, from build/disk_log.csv, beside the size of ROOT
  python tools/disk.py --clean              what would be removed: leftovers, old logs, previews older than 12 hours. Removes nothing
  python tools/disk.py --clean --yes        removes it
  python tools/disk.py --clean --older 2 --match SH030 --yes       only pictures and movies with SH030 in their name, older than 2 hours

Only things that a tool can make again, only inside ROOT, only in renders/stills, renders/playblast, review/sheets and build. The frames of an animatic, the
final frames (renders/final), review/<nn>/, sources and downloads are never touched. Leftovers of dead jobs, old logs and finished background jobs go by
themselves every 15 minutes while the queue is in use.
"""
import argparse
import os
import re
import sys
import time

import _clean as C
import _film as F

LIB_OWNER = {"mat_lib.py": 2, "mat_nodes.py": 2, "sky.py": 2, "grade.py": 2, "motion.py": 9, "hero_path.py": 9, "stage.py": 10, "fx_lib.py": 7, "fx_front.py": 7, "dp.py": 8}
MODULE = {"camera": 8, "light": 8, "hero": 9, "ensemble": 10, "fx": 7}
LIMIT_GB = 60                                                        # ROOT before the final render (contract section 11, since 22 Dec 19:26)


def mb(n):
    return f"{n / 2 ** 30:7.2f} GB" if n >= 2 ** 30 else f"{n / 2 ** 20:7.1f} MB"


def owner(parts):
    """Whose is this? From the path inside ROOT."""
    top, name = parts[0], parts[-1]
    if top == "audio":
        return 11
    if top in ("assets", "review") and len(parts) > 1 and re.fullmatch(r"\d\d", parts[1]):
        return int(parts[1])
    if top == "lib":
        return LIB_OWNER.get(name, 0)
    if top == "shots" and len(parts) > 2:
        return MODULE.get(name.split(".")[0], 0)
    if top in ("core", "tools", "deliver"):
        return 1
    m = re.match(r"((?:CHR|CRD|PRP|ENV|SET)_[A-Za-z0-9_]+?)(?:__|_faces|\.|$)", name)
    if m:
        aid = m.group(1)
        while aid and aid not in F.registry.ASSETS:
            aid = aid.rpartition("_")[0]
        if aid:
            return F.registry.ASSETS[aid].owner
    m = re.search(r"_(0[1-9]|1[01])(?=[._]|$)", name) if top == "renders" else None      # --tag 09
    return int(m.group(1)) if m else 1 if top in ("build", "renders") else 0


def walk():
    seen = set()
    for d, dirs, files in os.walk(F.ROOT):
        dirs[:] = [x for x in dirs if not C.is_link(os.path.join(d, x))]
        for f in files:
            p = os.path.join(d, f)
            try:
                st = os.stat(p, follow_symlinks=False)
            except OSError:
                continue
            if st.st_nlink > 1:
                if (st.st_dev, st.st_ino) in seen:
                    continue
                seen.add((st.st_dev, st.st_ino))
            yield os.path.relpath(p, F.ROOT).replace("\\", "/"), st.st_size, st.st_mtime


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--big", type=int, nargs="?", const=20, metavar="N")
    ap.add_argument("--trend", action="store_true")
    ap.add_argument("--clean", action="store_true")
    ap.add_argument("--older", type=float, default=12, metavar="HOURS", help="with --clean: previews last changed before this many hours (default 12)")
    ap.add_argument("--match", metavar="TEXT", help="with --clean: only previews with this text in their name")
    ap.add_argument("--yes", action="store_true", help="with --clean: really remove")
    a = ap.parse_args()
    if a.trend:
        F.q.log_disk(C.size(F.ROOT) / 2 ** 30)
        rows = [x.split(",") for x in F.q.DISKLOG.read_text("utf-8").splitlines()]
        rooted = [r for r in rows if r[2]]
        step = max(1, len(rows) // 24)
        F.say("time                  free GB   ROOT GB   lowest free GB since the line before, at   lowest promise of Windows, at")
        for i, r in list(enumerate(rows))[-1:0:-1]:                          # lines that are left out hand their lowest value on to the next one that is shown
            r += [""] * (7 - len(r))
        shown = [i for i, r in enumerate(rows) if i % step == 0 or r[2] or i == len(rows) - 1][-40:]
        for before, i in zip([shown[0] - 1, *shown], shown):
            r, part = rows[i], rows[before + 1:i + 1]
            low, vow = (min(((float(x[k]), x[k + 1]) for x in part if len(x) > k + 1 and x[k]), default=None) for k in (3, 5))
            F.say(f"{r[0]}  {float(r[1]):7.2f}   {r[2] or '':>7}" + (f"   {low[0]:7.2f}  {low[1]}" + ("  !!" if low[0] < F.q.DISK_START_GB else "    ") if low else "") + (f"   {vow[0]:7.2f}  {vow[1]}" if vow else ""))
        lows = sorted((float(x[3]), x[0][:11] + x[4]) for x in rows if len(x) > 4 and x[3])
        if lows:
            F.say(f"lowest of all: {lows[0][0]:.2f} GB at {lows[0][1]}")
        if len(rooted) > 1:
            f0, f1, r0, r1 = float(rooted[0][1]), float(rooted[-1][1]), float(rooted[0][2]), float(rooted[-1][2])
            F.say(f"since {rooted[0][0]}: free {f1 - f0:+.2f} GB, ROOT {r1 - r0:+.2f} GB, so everything outside ROOT {-(f1 - f0) - (r1 - r0):+.2f} GB")
        return 0
    if a.clean:
        before, log = F.q.free_disk_gb(), []
        C.clean(a.older, log, dry=not a.yes, match=a.match)
        for name, n in sorted(log, key=lambda x: -x[1])[:25]:
            F.say(f"{mb(n)}  {name}")
        if len(log) > 25:
            F.say(f"            and {len(log) - 25} more")
        F.say(f"{'removed' if a.yes else 'would remove'} {len(log)} things, {mb(sum(n for _, n in log)).strip()}"
              + (f"; free: {before:.1f} -> {F.q.free_disk_gb():.1f} GB" if a.yes else ". Add --yes to do it"))
        return 0
    rows = list(walk())
    total = sum(n for _, n, _ in rows)
    free = F.q.free_disk_gb()
    F.say(f"free on this drive: {free:.1f} GB" + ("   TOO LITTLE: start nothing large" if free < 10 else "") + f"      the final render needs 40 GB\nROOT: {mb(total).strip()} of {LIMIT_GB} GB allowed"
          + ("   OVER THE LIMIT" if total > LIMIT_GB * 2 ** 30 else ""))
    if a.big:
        for name, n, t in sorted(rows, key=lambda r: -r[1])[:a.big]:
            F.say(f"{mb(n)}  {owner(name.split('/')) or '-':>2}  {(time.time() - t) / 3600:5.1f} h old  {name}")
        return 0
    folders, people = {}, {}
    for name, n, _ in rows:
        parts = name.split("/")
        k = "/".join(parts[:2]) if parts[0] in ("build", "renders", "assets", "review", "audio") and len(parts) > 2 else parts[0] if len(parts) > 1 else "(files in ROOT)"
        folders[k] = folders.get(k, 0) + n
        people[owner(parts)] = people.get(owner(parts), 0) + n
    F.say("\nfolders")
    for k, n in sorted(folders.items(), key=lambda kv: -kv[1]):
        if n > 1e6:
            F.say(f"{mb(n)}  {k}")
    F.say("\nagents (built files and pictures of an asset count for its owner; shot files, shot previews and logs for 01)")
    for k, n in sorted(people.items(), key=lambda kv: -kv[1]):
        F.say(f"{mb(n)}  {f'{k:02d}' if k else 'nobody in particular'}")
    return 0


if __name__ == "__main__":
    F.friendly(main)
