"""own camera path of a country, every frame, as a flight file for flight/clearance.py: identity wedges, local positions. python -I countries/ke/src/mk_fl.py"""
import json, os, numpy as np
R = r"{{FOLDER}}"
for cc in ("au", "ke"):
    c = np.load(os.path.join(R, f"countries/{cc}/assets/cam.npy")); json.dump([dict(f=int(e[0]), scene_frame=int(e[0]), cam=[float(v) for v in e[1:4]], wedges=[[0, 0, 0, 1, 0, 0, 0]]*8) for e in c], open(os.path.join(R, f"status/agent5/fl_{cc}.json"), "w")); print(cc, len(c))
