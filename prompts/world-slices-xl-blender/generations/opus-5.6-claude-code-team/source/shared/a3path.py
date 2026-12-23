"""Camera path from timed way points: clamped C2 cubic splines, auto bank, clearance check, hand-off keys. No bpy needed."""
import math, json
import numpy as np
H = math.radians(22.5)


def gate(side, z):
    s = -1 if side == "in" else 1
    p = np.array([s * math.sin(H) * 700 + s * math.cos(H) * 150 * math.sin(H), math.cos(H) * 700 - math.sin(H) * 150 * math.sin(H), z])
    d = np.array([math.cos(H), -s * math.sin(H), 0.0])
    return p, d


def spline(t, y, v0, v1):
    """clamped cubic spline through (t, y) with end slopes; returns f(q) -> (value, slope)"""
    t = np.asarray(t, float); y = np.asarray(y, float); y = y[:, None] if y.ndim == 1 else y
    n = len(t); h = np.diff(t)
    A = np.zeros((n, n)); b = np.zeros((n, y.shape[1]))
    A[0, 0] = A[-1, -1] = 1; b[0], b[-1] = v0, v1
    for i in range(1, n - 1):
        A[i, i - 1:i + 2] = [h[i], 2 * (h[i] + h[i - 1]), h[i - 1]]
        b[i] = 3 * (h[i] * (y[i] - y[i - 1]) / h[i - 1] + h[i - 1] * (y[i + 1] - y[i]) / h[i])
    m = np.linalg.solve(A, b)
    def f(q):
        q = np.asarray(q, float)
        i = np.clip(np.searchsorted(t, q, "right") - 1, 0, n - 2)
        s = ((q - t[i]) / h[i])[:, None]; hh = h[i][:, None]
        a, c, ma, mc = y[i], y[i + 1], m[i], m[i + 1]
        v = a * (2 * s**3 - 3 * s**2 + 1) + ma * hh * (s**3 - 2 * s**2 + s) + c * (-2 * s**3 + 3 * s**2) + mc * hh * (s**3 - s**2)
        d = (a * (6 * s**2 - 6 * s) + ma * hh * (3 * s**2 - 4 * s + 1) + c * (-6 * s**2 + 6 * s) + mc * hh * (3 * s**2 - 2 * s)) / hh
        return v, d
    return f


def build(f0, f1, z_in, z_out, way, looks, lens, v_gate=120.0, step=1, bank=.38, max_bank=9.0):
    """way: [(frame, x, y, z)] between the gates. looks: [(frame, x, y, z)] points; first/last default to 'straight on'."""
    a, da = gate("in", z_in); b, db = gate("out", z_out)
    t = np.array([f0] + [w[0] for w in way] + [f1], float)
    P = np.array([a] + [w[1:4] for w in way] + [b])
    f = spline(t, P, da * v_gate / 30, db * v_gate / 30)
    q = np.arange(f0, f1 + 1, step, dtype=float)
    pos, vel = f(q)
    vel = vel * 30
    L = [(f0, *(a + da * 100))] + list(looks) + [(f1, *(b + db * 100))]
    D = []
    for l in L:                                           # interpolate unit directions, so close look points stay calm
        p, _ = f(np.array([float(l[0])]))
        d = np.array(l[1:4]) - p[0]
        D.append(d / np.linalg.norm(d))
    g = spline([l[0] for l in L], np.array(D), np.zeros(3), np.zeros(3))
    d, _ = g(q)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    le = np.interp(q, [l[0] for l in lens], [l[1] for l in lens])
    acc = np.gradient(vel, 1 / 30 * step, axis=0)
    side = np.cross(d, [0, 0, 1.0]); side /= np.linalg.norm(side, axis=1, keepdims=True)
    roll = -np.degrees(np.arctan2((acc * side).sum(1), 9.81 * 14)) * bank
    k = np.exp(-np.linspace(-2, 2, 17)**2); k /= k.sum()
    roll = np.convolve(np.pad(np.clip(roll, -max_bank, max_bank), 8, mode="edge"), k, "valid")
    roll *= np.clip(np.minimum(q - f0, f1 - q) / 12, 0, 1)
    return q, pos, vel, d, le, roll


def report(q, pos, vel, height=None):
    sp = np.linalg.norm(vel, axis=1)
    out = []
    z = height(pos[:, 0], pos[:, 1]) if height else np.zeros(len(q))
    for i in range(0, len(q), 5):
        out.append(f"f{int(q[i])} v{sp[i]:4.0f} pos {pos[i][0]:6.0f} {pos[i][1]:5.0f} {pos[i][2]:5.1f} above {pos[i][2] - z[i]:5.1f}")
    return "\n".join(out)


def keys(q, pos, d, le, roll, every=5):
    return [dict(f=int(q[i]), pos=[round(float(v), 3) for v in pos[i]], look=[round(float(v), 3) for v in pos[i] + d[i] * 50], lens=round(float(le[i]), 2), roll=round(float(roll[i]), 2))
            for i in range(0, len(q), every)]


def blender_camera(name, q, pos, d, le, roll, coll=None):
    import bpy
    from mathutils import Vector, Matrix
    cam = bpy.data.objects.get(name) or bpy.data.objects.new(name, bpy.data.cameras.new(name))
    if not cam.users_collection:
        (coll or bpy.context.scene.collection).objects.link(cam)
    cam.rotation_mode = "QUATERNION"
    cam.data.clip_start, cam.data.clip_end = .1, 90000
    last = None
    for i in range(len(q)):
        r = Vector(d[i]).to_track_quat("-Z", "Y") @ Matrix.Rotation(math.radians(roll[i]), 3, "Z").to_quaternion()
        if last is not None and r.dot(last) < 0:
            r.negate()
        last = r
        cam.location, cam.rotation_quaternion, cam.data.lens = pos[i], r, le[i]
        cam.keyframe_insert("location", frame=q[i]); cam.keyframe_insert("rotation_quaternion", frame=q[i]); cam.data.keyframe_insert("lens", frame=q[i])
    return cam
