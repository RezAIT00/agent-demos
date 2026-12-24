"""Is it faster to render SH010 and SH020 of the opening side by side? Measured with pictures that are needed anyway, in renders/b3, then it goes on with what is faster (orchestrator, 23 Dec 04:17).

  python tools/pair_try.py --bg          one turn SH010 alone, one SH020 alone, two side by side, the result into review/bench/pair_b3.md, then the rest of gate B3 (gate_b3.py final, with or without --side)
  python tools/pair_try.py --report      only the table, from what has been rendered

What counts is a whole turn, with the loading: how many seconds of work, by the times of the pictures alone, were done in a second of our turn. At least 10 % more than alone, or the pair is dropped."""
import json
import re
import statistics
import subprocess
import sys
import time
from datetime import datetime

import _film as F
import _jobs
import _turns as T

OUT, MARK, LEAST = F.ROOT / "renders" / "b3", F.ROOT / "build" / "pair_try.json", 1.10


def lines():
    out = []                                                         # every line: a picture that is rendered again later still belongs to its first turn
    for s in (OUT / "frames.jsonl").read_text("utf-8").splitlines():
        try:
            x = json.loads(s)
            x["end"] = datetime.strptime(x["at"], "%Y-%m-%d %H:%M:%S").timestamp()
            out.append(x)
        except (ValueError, KeyError, TypeError):
            pass
    return sorted(out, key=lambda x: x["end"])


def turns():
    out, year = [], datetime.now().year
    for s in (T.DIR / "turns.txt").read_text("utf-8").splitlines():
        m = re.match(r"(\d+ \w+ \d+:\d+:\d+) (\w+), (\d+) s", s)
        if m:
            end = datetime.strptime(f"{year} {m[1]}", "%Y %d %b %H:%M:%S").timestamp()
            out.append((end - int(m[3]), end))
    return out


def report(m):
    """The table and the gain, or None while something is missing. m: when the parts began."""
    rows, tab, one, eff = lines(), [], {}, {"alone": [], "pair": []}
    for t0, t1 in turns():
        got = [x for x in rows if t0 < x["end"] <= t1 + 2]
        shots = {s: [x for x in got if x["shot"] == s] for s in ("SH010", "SH020")}
        n = {s: len(v) for s, v in shots.items()}
        if t1 - t0 < 200 or max(n.values()) < 5 or t0 < m["began"] - 5:             # an earlier turn may have loaded several times
            continue
        kind = "pair" if all(n.values()) else "alone"
        tab.append(dict(at=time.strftime("%H:%M", time.localtime(t0)), kind=kind, s=t1 - t0, n=n, sec={s: statistics.median(x["seconds"] for x in v[1:] or v) for s, v in shots.items() if v}, f={s: (min(x["f"] for x in v), max(x["f"] for x in v)) for s, v in shots.items() if v},
                        load=min(x["end"] - x["seconds"] for x in got) - t0, span=t1 - t0))
    for r in tab:
        if r["kind"] == "alone":
            s = next(s for s, k in r["n"].items() if k)
            one[s] = r["sec"][s]                                     # the last turn alone before the pair counts
            r["work"] = r["n"][s] * r["sec"][s] / r["span"]
            eff["alone"].append(r["work"])
        elif len(one) == 2:
            r["work"] = sum(k * one[s] for s, k in r["n"].items()) / r["span"]
            eff["pair"].append(r["work"])
    if len(one) < 2 or not eff["pair"]:
        return None, "not enough yet: " + json.dumps(tab)
    gain = statistics.mean(eff["pair"]) / statistics.mean(eff["alone"])
    out = ["# SH010 and SH020 side by side, measured on the pictures of gate B3", "", f"**Gain of the pair over a whole turn, loading included: {100 * (gain - 1):+.0f} %** (at least {100 * (LEAST - 1):.0f} % is asked). Written {time.strftime('%d %b %H:%M')} by tools/pair_try.py", "",
           "| turn | how | length | loading | SH010 | SH020 | work per second |", "|---|---|---|---|---|---|---|"]
    for r in tab:
        cell = lambda s: f"{r['n'][s]} pictures, {r['sec'][s]:.1f} s each (f{r['f'][s][0]}-{r['f'][s][1]})" if r["n"][s] else "-"       # noqa: E731, B023
        out.append(f"| {r['at']} | {r['kind']} | {r['s']:.0f} s | {r['load']:.0f} s | {cell('SH010')} | {cell('SH020')} | {r.get('work', 0):.2f} |")
    out += ["", "Seconds each: the middle value of the turn, its first picture left out. Work per second: the pictures of the turn times their seconds alone, divided by the length of the turn."]
    return gain, "\n".join(out)


def film(*a):
    return subprocess.run([sys.executable, "tools/render_film.py", "--out", "b3", "--breaks", "--alone", *a], cwd=F.ROOT).returncode


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    if "--report" in sys.argv:
        print(report(json.loads(MARK.read_text()) if MARK.exists() else {"began": 0})[1])
        return 0
    m = {"began": time.time()}
    MARK.write_text(json.dumps(m))
    for part in (["--shots", "SH010", "--turns", "1"], ["--shots", "SH020", "--turns", "1"], ["--shots", "SH010,SH020", "--side", "--turns", "2"]):
        rc = film(*part)
        if rc != 3:                                                  # stopped, failed, or all pictures there: no guess
            F.say(f"[film] pair_try: {' '.join(part)} ended with code {rc}")
            if rc or (OUT / "STOP").exists():
                return rc or 1
    time.sleep(2)                                                    # the runner writes its line about the turn at its very end
    gain, text = report(m)
    (F.ROOT / "review" / "bench" / "pair_b3.md").write_text(text + "\n", "utf-8", newline="\n")
    F.say(text)
    side = bool(gain and gain >= LEAST)
    F.say(f"[film] pair_try: goes on {'side by side' if side else 'with one process'}" + ("" if gain else ": no gain could be measured"))
    return subprocess.run([sys.executable, "tools/gate_b3.py", "final", *(["--side"] if side else [])], cwd=F.ROOT).returncode


if __name__ == "__main__":
    sys.exit(main())
