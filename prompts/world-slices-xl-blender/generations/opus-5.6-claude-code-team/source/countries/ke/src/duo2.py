"""second graphics card turn: Australia's views again after the last repairs, then where Kenya's time goes"""
import subprocess, sys, os
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))); os.chdir(R); B = sys.argv[1]
subprocess.run([B, "-b", "countries/au/au.blend", "--python", "countries/ke/src/multi.py", "--", "countries/au/stills/fill_", "1280x720", "48", "env", "@status/agent5/shots_au_2.txt"])
subprocess.run([B, "-b", "countries/ke/ke.blend", "--python", "countries/ke/src/prof.py", "--", "ke", "1303", "70,28"])
