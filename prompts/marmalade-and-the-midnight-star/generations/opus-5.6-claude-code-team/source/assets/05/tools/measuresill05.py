"""Only the windowsill part of measure05.py: python tools/bl.py --label 05sill assets/05/tools/measuresill05.py
Same helpers, same tests, same limits: the text is taken from measure05.py itself, so the two can never differ. The village is not loaded, so little memory is enough.
For landings in which only SET_windowsill changed. Result: PASS or FAIL per line and assets/05/measure_sill.json (measure.json, the full check, stays as it is)."""
import sys
from pathlib import Path

src = (Path(__file__).parent / "measure05.py").read_text("utf-8")
a, b = "t0 = time.time()\n", "# ---------------------------------------------------------------- 11 the windowsill\n"
assert src.count(a) == 1 and src.count(b) == 1
head, tail = src[:src.index(a) + len(a)], src[src.index(b):]
assert tail.count("assets/05/measure.json") == 1
sys.argv = [sys.argv[0]]
exec(compile(head + tail.replace("assets/05/measure.json", "assets/05/measure_sill.json"), str(Path(__file__).parent / "measure05.py"), "exec"), {"__name__": "__main__", "__file__": str(Path(__file__).parent / "measure05.py")})
