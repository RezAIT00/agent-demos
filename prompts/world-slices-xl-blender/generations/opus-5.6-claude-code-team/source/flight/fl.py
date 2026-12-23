"""flight.json for the checks, old (1800 scene frames) or new (film frames with "wedges"). F = load(path): list of dict(i film frame, s scene frame, cam Vector, inv(cc) -> world to land space)."""
import json, math, os, sys
from mathutils import Matrix, Quaternion, Vector
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "lib")); import wscommon as ws
class E(dict):
    def mat(s, cc):
        k = ws.CODES.index(cc)
        if s["d"].get("wedges"): w = s["d"]["wedges"][k]; return Matrix.Translation(w[:3]) @ Quaternion(w[3:]).to_matrix().to_4x4()
        return ws.wedge_matrix(cc, s["d"]["gap"], math.radians(s["d"]["folds"][k]), s["d"]["lift"])
    def local(s, cc): return s.mat(cc).inverted() @ s["cam"]
def load(p):
    d = json.load(open(p if os.path.isabs(p) else os.path.join(R, p))); return [E(i=n + 1, s=float(e.get("scene_frame") or e["f"]), cam=Vector(e["cam"][:3]), d=e) for n, e in enumerate(d)]
