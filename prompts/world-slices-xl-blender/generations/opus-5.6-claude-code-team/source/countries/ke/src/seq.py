"""several system-Python steps in one place of the queue: seq.py "a.py x" "b.py y" (stops at the first error)"""
import sys, subprocess, shlex
for c in sys.argv[1:]:
    r = subprocess.run([sys.executable, "-X", "utf8", *shlex.split(c)])
    if r.returncode: sys.exit(r.returncode)
