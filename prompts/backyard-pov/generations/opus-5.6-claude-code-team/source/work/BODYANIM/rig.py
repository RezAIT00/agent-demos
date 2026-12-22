"""BODY's rig (work/BODY/rig.json) + skin (work/BODYANIM/body_mesh.npz, exported by export_mesh.py). Rest pose stands facing +Y, soles on z 0.
SEM[bone] = rest axes as columns: x = flexion axis (positive bends the joint), y = along the bone, z = x cross y (palm side in the hands)."""
import os, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
FING = ("thumb", "index", "middle", "ring", "pinky")
CHAIN = dict(thumb=("thumb_00", "thumb_01", "thumb_02", "thumb_03"), index=("index_01", "index_02", "index_03"), middle=("middle_01", "middle_02", "middle_03"), ring=("ring_01", "ring_02", "ring_03"), pinky=("pinky_00", "pinky_01", "pinky_02", "pinky_03"))
def load():
    j = json.load(open(os.path.join(ROOT, "work", "BODY", "rig.json"))); B, S = {}, {}
    for k, b in j["bones"].items(): B[k] = dict(parent=b["parent"], head=np.array(b["head"], float), tail=np.array(b["tail"], float)); S[k] = np.array([b["x_axis"], b["y_axis"], b["z_axis"]], float).T
    for k in S: u, _, v = np.linalg.svd(S[k]); S[k] = u @ v
    return B, S, j, np.array(j["eye"], float), "BODY rig.json"
