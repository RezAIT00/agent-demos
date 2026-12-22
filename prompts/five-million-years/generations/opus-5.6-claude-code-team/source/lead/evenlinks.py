"""python lead/evenlinks.py : hard links of the even final frames (30 fps) into renders/even30, so the checks see an evenly spaced film; no extra disk space"""
import os, glob
os.makedirs("renders/even30", exist_ok=True); n = 0
for i in range(0, 1440, 2):
    a = "renders/final/t_%07.4f.exr" % (i / 60); b = "renders/even30/" + os.path.basename(a)
    if os.path.exists(a) and not os.path.exists(b): os.link(a, b); n += 1
print(n, "new links,", len(glob.glob("renders/even30/*.exr")), "in all")
