"""How big is the step when the camera flies through the core's glow sphere (film 2022/2023)? Measured in rings around the core, against the even course of the frames before and after. <python> flight/glow_step.py [src=renders/frames_png] [a=2016] [b=2030]"""
import sys, json, numpy as np, cv2; from scipy.spatial.transform import Rotation as Q
a = dict(x.split("=", 1) for x in sys.argv[1:]); src = a.get("src", "renders/frames_png"); A, B = int(a.get("a", 2016)), int(a.get("b", 2030)); FL = {e["f"]: e for e in json.load(open("renders/frames/flight.json"))}; YY, XX = np.mgrid[0:1080:3, 0:1920:3].astype(float)
def ang(f):
    e = FL[f]; c = e["cam"]; fo = c[7] / 36 * 1920; ray = np.stack([(XX - 959.5) / fo, -(YY - 539.5) / fo, -np.ones_like(XX)], -1); ray /= np.linalg.norm(ray, axis=2, keepdims=True); k = Q.from_quat([c[4], c[5], c[6], c[3]]).as_matrix().T @ (np.array(e["core_pos"]) - c[:3]); D = np.linalg.norm(k); return D / e["core_scale"], np.arccos(np.clip(ray @ (k / D), -1, 1))
E_ = [1.05, 1.15, 1.3, 1.5, 1.75, 2.0, 2.3, 2.7, 3.2]; T = []
for f in range(A, B + 1):
    D, t = ang(f); i = (cv2.imread(f"{src}/film_{f:04d}.png")[1::3, 1::3, ::-1].astype(np.float32) / 255) ** 2.2; b = np.sin(t) * D / 45.; b = np.where(t < np.pi / 2, b, 9); T.append([[np.median(i[(b >= p) & (b < q)], 0) if ((b >= p) & (b < q)).sum() > 50 else [np.nan] * 3 for p, q in zip(E_, E_[1:])] for _ in (0,)][0])
T = np.array(T); k = list(range(A, B + 1)); j = k.index(2023); print("ring (closest pass of the view ray, in ball radii) | red linear before, after, expected after | step in per cent of the light")
for r in range(len(E_) - 1):
    o = []
    for c in range(3): y = T[:, r, c]; e1 = np.polyval(np.polyfit(range(-4, 0), y[j - 4:j], 1), 0); o.append((y[j] / e1 - 1) * 100)
    print(f"{E_[r]:.2f}-{E_[r + 1]:.2f}: ", " ".join(f"{v:.3f}" for v in T[j - 4:j + 4, r, 0]), "| red green blue step", " ".join(f"{v:+.0f} %" for v in o))
