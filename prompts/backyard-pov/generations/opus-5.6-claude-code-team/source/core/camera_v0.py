"""Draft eye path. Writes core/camera.json: {"fps","frames","data":[[x,y,z, qw,qx,qy,qz, hfov_deg, focus_m, exposure_ev, blink0..1], ...]} index 0 = frame 1.
Quaternion is a Blender camera (looks down -Z, +Y up). CAMERA replaces this with the real performance, same format."""
import sys, os, json, math
import numpy as np
from scipy.interpolate import PchipInterpolator as I
sys.path.insert(0, os.path.dirname(__file__)); import layout as L
# t, x, y, z, yaw(+ = left of +Y), pitch(+ = up), focus, ev
K = [(0,-1.75,-4.05,1.17,12,-14,2.0,0),(1.6,-1.75,-4.05,1.17,6,-4,3.9,0),(3,-1.75,-4.02,1.17,2,-10,3.0,0),(3.9,-1.70,-3.62,1.12,-4,-24,1.8,0),
 (5.2,-1.66,-3.62,1.67,-10,-6,3.5,0),(6.3,-1.45,-3.35,1.68,-24,-5,3.8,0),(8.6,-0.45,-1.95,1.68,-14,-9,2.0,0),(10.3,-0.05,-1.02,1.68,6,-14,0.9,0),
 (11.2,-0.12,-0.88,1.67,18,-32,0.75,0),(12.3,-0.20,-1.15,1.67,4,-12,1.5,-.6),(13.4,-0.08,-0.75,1.68,2,-6,6,-1.8),(14.6,0.0,0.15,1.60,2,-26,2.0,-2.6),
 (15.6,-0.05,0.85,1.53,4,-4,9,-3),(17.6,-0.2,2.3,1.53,16,0,10,-3),(19.2,-0.35,3.5,1.50,6,-34,2.2,-3),(20.8,-0.65,4.6,1.49,2,-50,1.8,-3),
 (22.4,-1.0,5.9,1.49,16,-4,6,-3),(24.2,-1.32,7.3,1.49,34,14,5,-3),(27,-1.38,7.5,1.50,42,44,6,-3.2),(29.5,-1.38,7.5,1.50,24,56,8,-3.4),
 (31.5,-1.36,7.5,1.49,16,16,2,-3.1),(33.2,-1.36,7.52,1.48,26,-3,0.62,-2.9),(35.6,-1.36,7.52,1.48,24,-6,0.55,-2.9),(37.2,-1.33,7.5,1.49,2,-2,9,-3),
 (39.5,-1.28,7.45,1.49,-46,-2,10,-3),(41.6,-1.2,7.35,1.49,-112,1,9,-3),(43.6,-1.05,7.05,1.49,-172,3,7.5,-3),(46,-0.75,5.2,1.49,-184,-3,6,-3),
 (48.6,-0.35,3.0,1.53,-181,-9,4,-3),(50.8,-0.05,1.0,1.53,-180,-18,2.4,-2.6),(52,0,0.15,1.58,-179,-16,2.5,-1.6),(53.2,-0.05,-0.75,1.68,-182,-6,4,-.4),
 (55,-0.35,-1.75,1.68,-206,-5,3.5,0),(57,-0.75,-2.45,1.68,-150,-8,3.4,0),(58.8,-0.85,-2.6,1.68,-184,-12,2.4,0),(60,-0.85,-2.62,1.68,-186,-13,2.4,0)]
a = np.array(K, float); t = np.arange(L.FRAMES) / L.FPS; v = np.stack([I(a[:, 0], a[:, i])(t) for i in range(1, 8)], 1)
sp = np.hypot(np.gradient(v[:, 0]), np.gradient(v[:, 1])) * L.FPS; ph = np.cumsum(sp) / L.FPS / 0.70 * math.pi; am = np.clip(sp / 1.0, 0, 1)
v[:, 2] += 0.016 * am * np.cos(2 * ph); v[:, 0] += 0.012 * am * np.sin(ph)
bl = np.zeros(L.FRAMES)
for b in (2.3, 9.4, 13.9, 21.6, 30.6, 38.3, 45.0, 52.4, 57.9): bl = np.maximum(bl, np.clip(1 - np.abs(t - b) / 0.10, 0, 1))
def quat(yaw, pitch):   # R = Rz(yaw) * Rx(90 + pitch)
    y, p = math.radians(yaw) / 2, math.radians(90 + pitch) / 2
    return [math.cos(y) * math.cos(p), math.cos(y) * math.sin(p), math.sin(y) * math.sin(p), math.sin(y) * math.cos(p)]
out, last = [], None
for r, b in zip(v, bl):
    q = quat(r[3], r[4])
    if last and sum(x * y for x, y in zip(q, last)) < 0: q = [-x for x in q]
    last = q; out.append([round(float(x), 5) for x in (r[0], r[1], r[2], *q, L.EYE["hfov_deg"], r[5], r[6], b)])
json.dump({"fps": L.FPS, "frames": L.FRAMES, "version": "v0-draft", "data": out}, open(os.path.join(os.path.dirname(__file__), "camera.json"), "w")); print("camera v0", len(out))
