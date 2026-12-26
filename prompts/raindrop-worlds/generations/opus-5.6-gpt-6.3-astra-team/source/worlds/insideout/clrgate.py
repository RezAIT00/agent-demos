"""reads clr output: all parts there, the two known near things found (so the check can see), nothing nearer than 1.5 m"""
import re, ast, sys
t = open(sys.argv[1]).read(); L = [ast.literal_eval(x) for x in re.findall(r"^CLEAR (\[.*\])", t, re.M)]; q = sorted(x for l in L for x in l); print("parts", len(L), "near things", q)
koi = any(n.startswith("IO_koi") and 260 <= f <= 270 for f, d, n in q); st = any(n.startswith("IO_string") and 224 <= f <= 230 for f, d, n in q); d = min([x[1] for x in q] or [0]); print("SEES koi", koi, "string", st, "| nearest", d, "|", "OK" if len(L) == 4 and koi and st and d >= 1.5 and "rror" not in t else "FAILED")
