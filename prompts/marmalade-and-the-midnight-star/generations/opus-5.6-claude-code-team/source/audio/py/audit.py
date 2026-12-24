"""Harmony check: what sounds on each beat, by pitch class, without runs. Prints bars where a semitone clash lasts longer than a passing note."""
import score
from tempo import BEAT, t
N = "C C# D D# E F F# G G# A A# B".split()
NOPITCH = {"susp", "crash", "tam", "bd", "snare", "sleigh", "wood", "tri", "belltree", "slide", "heart"}
s = score.build()
for bar in range(1, 71):
    row, clash = [], []
    for q in (1, 2, 3):
        a = t(bar, q) + .05
        on = {}
        for x in s.notes:
            ring = min(x.dur, BEAT) if x.art in ("pluck", "harm", "bell", "hit") else x.dur
            if x.track in NOPITCH or x.dur < .2 * BEAT + .01 and x.art == "sus":
                continue
            if x.time <= a < x.time + ring - .02:
                on.setdefault(x.pitch % 12, set()).add(x.track)
        row.append(" ".join(N[p] for p in sorted(on)))
        for p in on:
            if (p + 1) % 12 in on:
                clash.append(f"b{q} {N[p]}({','.join(sorted(on[p]))}) x {N[(p + 1) % 12]}({','.join(sorted(on[(p + 1) % 12]))})")
    print(f"{bar:3d} | " + " | ".join(f"{r:18s}" for r in row) + (" !! " + "; ".join(clash) if clash else ""))
