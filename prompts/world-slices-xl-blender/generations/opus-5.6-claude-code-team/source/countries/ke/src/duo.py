"""one graphics card turn, two countries: runs the shot lists status/agent5/shots_{ke,au}_final.txt one after the other"""
import subprocess, sys, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))); os.chdir(R)
for cc in ("ke", "au"):
    if not os.path.exists(f"status/agent5/shots_{cc}_final.txt"): continue
    subprocess.run([sys.argv[1], "-b", f"countries/{cc}/{cc}.blend", "--python", "countries/ke/src/multi.py", "--", f"countries/{cc}/stills/fill_", "1280x720", "48", "env", f"@status/agent5/shots_{cc}_final.txt"])
