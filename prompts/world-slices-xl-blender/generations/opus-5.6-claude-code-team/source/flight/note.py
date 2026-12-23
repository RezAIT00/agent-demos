"""Write a looked-at chunk down: python -X utf8 flight/note.py 1659-1733 "text"   -> looked.txt, and time and last film frame in status/agent6.md"""
import os, re, sys, time
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); r, x = sys.argv[1:3]; t = time.strftime("%H:%M"); open("flight/work/final/looked.txt", "a", encoding="utf8").write(f"{r} | {x}\n")
p = "status/agent6.md"; s = open(p, encoding="utf8").read(); s = re.sub(r"updated \d\d:\d\d", f"updated {t}", s, count=1); s, n = re.subn(r"Film 221-\d+ looked at;", f"Film 221-{r.split('-')[1]} looked at;", s, count=1); open(p, "w", encoding="utf8", newline="\n").write(s); print(t, "written" if n else "STATUS LINE NOT FOUND")
