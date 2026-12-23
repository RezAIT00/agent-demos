"""SEAT 01: the REFUGE camera. build_camera(scene) -> CAM_main riding the curve CAM_path.

One continuous 50 mm move. Beats are given as (aim point, frame width at the aim, azimuth, elevation). They are
interpolated monotonically, smoothed (so velocity and acceleration stay continuous), and turned into ONE Bezier curve with a
control point at every path key frame. The camera rides that curve (Follow Path, offset keyed per frame) and aims by keyed quaternions.
"""
import sys, os, json, math
sys.path.insert(0, r"{{FOLDER}}/common")
import numpy as np
import bpy
from mathutils import Vector, Matrix, Quaternion
import refuge_common as rc

OUT = r"{{FOLDER}}/seat01/out"
LENS, SENSOR = 50.0, 36.0
F0, F1 = 1, 720
RES_U = 48

# frame, aim xyz, frame width (m) at aim, azimuth (+ = camera to screen right), elevation, smoothing sigma in frames
BEATS = [
    (-20, (-0.1765, -0.020, 0.9490), 0.108, 34.0, 1.5),
    (1,   (-0.1765, -0.020, 0.9487), 0.105, 33.0, 2.0),
    (21,  (-0.1755, -0.020, 0.9465), 0.099, 31.0, 3.0),
    (26,  (-0.1735, -0.020, 0.9215), 0.106, 28.5, 5.5),
    (30,  (-0.1700, -0.020, 0.8580), 0.135, 21.5, 11.0),
    (33,  (-0.1680, -0.020, 0.8120), 0.166, 16.0, 15.0),
    (38,  (-0.1680, -0.020, 0.7950), 0.196, 12.5, 16.5),
    (56,  (-0.1700, -0.018, 0.7920), 0.262, 8.5, 15.0),
    (84,  (-0.1750, -0.010, 0.7720), 0.380, 7.0, 12.5),
    (108, (-0.1800, 0.000, 0.7820), 0.560, 5.5, 10.5),
    (130, (-0.1900, 0.000, 0.9050), 0.970, 3.5, 8.5),
    (150, (-0.2250, 0.000, 1.1250), 1.600, 1.5, 6.5),
    (168, (-0.3850, 0.000, 1.2600), 2.260, -0.5, 5.0),
    (185, (-0.4650, 0.000, 1.2850), 2.590, -1.6, 4.2),
    (207, (-0.4250, 0.000, 1.2200), 2.960, -2.4, 3.7),
    (232, (-0.3950, 0.000, 1.1750), 3.120, -2.9, 3.4),
    (260, (-0.3700, 0.000, 1.1450), 3.320, -3.2, 3.2),
    (317, (-0.3650, 0.000, 1.0550), 3.720, -2.6, 2.9),
    (366, (-0.3700, 0.000, 0.9750), 3.960, -0.2, 2.8),
    (384, (-0.3600, 0.000, 0.9720), 4.000, 1.6, 2.9),
    (398, (-0.3300, 0.000, 0.9750), 3.860, 3.8, 4.2),
    (420, (-0.2100, 0.000, 0.9500), 3.020, 8.6, 8.2),
    (445, (-0.0800, 0.000, 0.8850), 1.830, 10.0, 11.6),
    (468, (-0.0050, 0.000, 0.8150), 1.110, 6.8, 11.8),
    (488, (0.0100, 0.000, 0.7860), 0.830, 3.8, 11.0),
    (520, (0.0050, 0.000, 0.7700), 0.680, 2.8, 10.3),
    (555, (0.0020, 0.000, 0.7580), 0.590, 2.2, 9.8),
    (610, (0.0000, 0.000, 0.7500), 0.480, 1.4, 9.2),
    (660, (0.0000, 0.000, 0.7470), 0.430, 0.5, 8.6),
    (720, (0.0000, 0.000, 0.7465), 0.400, -1.0, 8.2),
    (745, (0.0000, 0.000, 0.7465), 0.394, -1.5, 8.1),
]
SIGMA = [(1, 3.0), (18, 2.0), (24, 1.6), (34, 1.8), (45, 4.0), (100, 7.0), (190, 9.0), (330, 9.0), (400, 7.0), (480, 7.0), (560, 9.0), (720, 9.0)]

# frame, focus point, f-stop
FOCUS = [
    (1,   (-0.170, -0.022, 0.955), 4.0),
    (21,  (-0.170, -0.022, 0.953), 4.0),
    (32,  (-0.168, -0.040, 0.800), 4.5),
    (56,  (-0.160, -0.042, 0.775), 5.0),
    (84,  (-0.150, -0.045, 0.760), 5.6),
    (108, (-0.140, -0.050, 0.760), 5.6),
    (135, (-0.250, -0.080, 0.950), 4.5),
    (165, (-0.660, -0.150, 1.500), 3.2),
    (185, (-0.750, -0.190, 1.480), 3.2),
    (230, (-0.500, -0.120, 1.200), 2.4),
    (300, (-0.500, -0.120, 1.100), 2.0),
    (366, (-0.550, -0.120, 1.200), 1.8),
    (392, (-0.500, -0.120, 1.150), 1.8),
    (440, (-0.050, -0.060, 0.800), 2.4),
    (478, (0.000, -0.050, 0.710), 3.6),
    (505, (-0.050, -0.045, 0.760), 4.5),
    (545, (-0.055, -0.045, 0.770), 5.0),
    (575, (0.000, -0.012, 0.780), 5.6),
    (610, (0.000, -0.010, 0.790), 5.9),
    (690, (-0.010, -0.014, 0.790), 5.9),
    (720, (-0.010, -0.014, 0.790), 5.6),
]

# control points of the curve = path key frames (the diamonds of caption 2)
PATH_KEYS = [1, 12, 22, 27, 32, 38, 46, 56, 70, 84, 96, 108, 119, 130, 140, 150, 160, 170, 181, 196, 220, 250, 285, 317, 342, 366, 381, 396,
             408, 420, 432, 444, 456, 470, 486, 504, 528, 555, 585, 610, 640, 670, 696, 720]
CAPTION_KEYS = [317, 342, 366, 381, 396, 420, 444, 470, 486]


def _pchip(x, y, q):
    x, y, q = map(lambda a: np.asarray(a, float), (x, y, q))
    h = np.diff(x); d = np.diff(y) / h
    m = np.zeros_like(y)
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    m[0], m[-1] = d[0], d[-1]
    i = np.clip(np.searchsorted(x, q, side="right") - 1, 0, len(h) - 1)
    t = (q - x[i]) / h[i]
    return ((1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1])


def _smooth(vals, step, sig):
    """gaussian with a width that changes slowly along time. vals sampled every `step` frames."""
    n = len(vals); out = np.empty(n); idx = np.arange(n)
    ext = 200
    p = np.concatenate([vals[0] + (np.arange(-ext, 0)) * (vals[1] - vals[0]), vals, vals[-1] + np.arange(1, ext + 1) * (vals[-1] - vals[-2])])
    for i in idx:
        s = sig[i] / step; r = min(ext, int(4 * s) + 1); k = np.arange(-r, r + 1)
        w = np.exp(-0.5 * (k / s) ** 2); out[i] = (p[i + ext + k] * w).sum() / w.sum()
    return out


STEP = 0.25
_T = np.arange(-8, 730 + STEP / 2, STEP)


def _channels():
    b = BEATS; fr = [k[0] for k in b]
    sig = np.interp(_T, [s[0] for s in SIGMA], [s[1] for s in SIGMA])
    raw = {"x": [k[1][0] for k in b], "y": [k[1][1] for k in b], "z": [k[1][2] for k in b],
           "w": [math.log(k[2]) for k in b], "az": [k[3] for k in b], "el": [k[4] for k in b]}
    ch = {n: _smooth(_pchip(fr, v, _T), STEP, sig) for n, v in raw.items()}
    ff = [k[0] for k in FOCUS]
    fsig = np.clip(sig, 1.5, 6)
    ch["fx"], ch["fy"], ch["fz"] = [_smooth(_pchip(ff, [k[1][i] for k in FOCUS], np.clip(_T, 1, 720)), STEP, fsig) for i in range(3)]
    ch["N"] = np.exp(_smooth(_pchip(ff, [math.log(k[2]) for k in FOCUS], np.clip(_T, 1, 720)), STEP, fsig))
    # organic life: a slow breath in the aim, only once the camera is close to the birds (also a trace in the wide)
    env = np.interp(_T, [0, 200, 260, 380, 440, 520, 580, 720], [0, 0, .5, .5, .25, .5, 1, 1])
    env = _smooth(env, STEP, np.full(len(_T), 12.0))
    width = np.exp(ch["w"])
    t = _T / 24.0
    nx = 0.55 * np.sin(2 * math.pi * t / 5.3 + 0.4) + 0.33 * np.sin(2 * math.pi * t / 3.1 + 1.9) + 0.12 * np.sin(2 * math.pi * t / 1.7 + 2.2)
    nz = 0.55 * np.sin(2 * math.pi * t / 4.3 + 2.0) + 0.33 * np.sin(2 * math.pi * t / 2.7 + 0.3) + 0.12 * np.sin(2 * math.pi * t / 1.5 + 5.0)
    ch["x"] = ch["x"] + env * width * 0.0032 * nx
    ch["z"] = ch["z"] + env * width * 0.0026 * nz
    ch["roll"] = env * 0.10 * (0.6 * np.sin(2 * math.pi * t / 6.1 + 1.0) + 0.4 * np.sin(2 * math.pi * t / 3.7))
    # position of the camera
    a, e, d = np.radians(ch["az"]), np.radians(ch["el"]), width * LENS / SENSOR
    clean = _channels.clean = {}
    clean["aim"] = np.stack([ch["x"], ch["y"], ch["z"]], 1)
    base = np.stack([ch["x"] - env * width * 0.0032 * nx, ch["y"], ch["z"] - env * width * 0.0026 * nz], 1)
    ch["pos"] = base + np.stack([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)], 1) * d[:, None]
    ch["aim"] = clean["aim"]
    return ch


def _at(arr, f):
    f = np.asarray(f, float)
    if arr.ndim == 1:
        return np.interp(f, _T, arr)
    return np.stack([np.interp(f, _T, arr[:, i]) for i in range(arr.shape[1])], -1)


def _hermite_points(ch):
    keys = PATH_KEYS
    P = _at(ch["pos"], keys)
    V = (_at(ch["pos"], np.array(keys) + 0.5) - _at(ch["pos"], np.array(keys) - 0.5))
    return keys, P, V


def build_camera(scene, collection=None, export=False):
    for n in ("CAM_main", "CAM_path"):
        o = bpy.data.objects.get(n)
        if o:
            bpy.data.objects.remove(o)
    col = collection or rc.collection("CAMERA", scene.collection)
    ch = _channels()
    keys, P, V = _hermite_points(ch)

    cu = bpy.data.curves.new("CAM_path", "CURVE"); cu.dimensions = "3D"; cu.resolution_u = RES_U
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(keys) - 1); sp.resolution_u = RES_U
    H = []
    for i, bp in enumerate(sp.bezier_points):
        dl = (keys[i] - keys[i - 1]) if i else (keys[1] - keys[0]); dr = (keys[i + 1] - keys[i]) if i < len(keys) - 1 else (keys[-1] - keys[-2])
        bp.handle_left_type = bp.handle_right_type = "FREE"
        bp.co = P[i]; bp.handle_left = P[i] - V[i] * dl / 3; bp.handle_right = P[i] + V[i] * dr / 3
        H.append((P[i] - V[i] * dl / 3, P[i] + V[i] * dr / 3))
    cu.use_path = True; cu.path_duration = 720
    path = bpy.data.objects.new("CAM_path", cu); col.objects.link(path)
    path["key_frames"] = keys; path["caption_keys"] = CAPTION_KEYS
    path.hide_render = True

    # arc length table exactly as Blender walks the curve (RES_U steps per segment)
    def seg(i, t):
        p0, p1, p2, p3 = P[i], H[i][1], H[i + 1][0], P[i + 1]
        t = np.asarray(t)[:, None]; s = 1 - t
        return s ** 3 * p0 + 3 * s * s * t * p1 + 3 * s * t * t * p2 + t ** 3 * p3
    pts = [seg(i, np.arange(RES_U) / RES_U) for i in range(len(keys) - 1)] + [P[-1:]]
    pts = np.concatenate(pts); cum = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); total = cum[-1]

    frames = np.arange(F0, F1 + 1); offs = []
    for fr in frames:
        i = max(0, min(len(keys) - 2, int(np.searchsorted(keys, fr, side="right")) - 1))
        u = (i + (fr - keys[i]) / (keys[i + 1] - keys[i])) * RES_U
        offs.append(np.interp(u, np.arange(len(cum)), cum) / total)

    cd = bpy.data.cameras.new("CAM_main"); cam = bpy.data.objects.new("CAM_main", cd); col.objects.link(cam)
    cd.lens, cd.sensor_width, cd.sensor_fit = LENS, SENSOR, "HORIZONTAL"
    cd.clip_start, cd.clip_end = 0.01, 3000.0
    cd.dof.use_dof = True; cd.dof.aperture_blades = 0
    con = cam.constraints.new("FOLLOW_PATH"); con.target = path; con.use_fixed_location = True; con.use_curve_follow = False
    cam.rotation_mode = "QUATERNION"
    scene.camera = cam

    keyset = {"off": offs, "q": [[], [], [], []], "fd": [], "fs": []}
    aim = _at(ch["aim"], frames); foc = np.stack([_at(ch[k], frames) for k in ("fx", "fy", "fz")], 1)
    N = _at(ch["N"], frames); roll = _at(ch["roll"], frames)
    _key_scalar(cam, 'constraints["%s"].offset_factor' % con.name, frames, offs)
    scene.frame_set(1); bpy.context.view_layer.update()
    # read back where the curve really puts the camera, then aim from there
    pos = []
    for fr in frames:
        scene.frame_set(int(fr)); pos.append(np.array(cam.matrix_world.translation))
    pos = np.array(pos); prev = None
    for i in range(len(frames)):
        fwd = Vector(aim[i] - pos[i]).normalized()
        q = fwd.to_track_quat("-Z", "Y") @ Quaternion((0, 0, 1), math.radians(roll[i]))
        if prev and prev.dot(q) < 0: q.negate()
        prev = q
        for k in range(4): keyset["q"][k].append(q[k])
        keyset["fd"].append(float(Vector(foc[i] - pos[i]).dot(fwd))); keyset["fs"].append(float(N[i]))
    focus_on_birds(pos, aim, keyset)
    for k in range(4):
        _key_scalar(cam, "rotation_quaternion", frames, keyset["q"][k], index=k)
    _key_scalar(cd, "dof.focus_distance", frames, keyset["fd"])
    _key_scalar(cd, "dof.aperture_fstop", frames, keyset["fs"])
    build_camera.info = {"target": _at(ch["pos"], frames), "pos": pos, "aim": aim, "total": total, "width": np.exp(_at(ch["w"], frames)),
                         "fd": keyset["fd"], "fs": keyset["fs"], "keys": keys, "P": P}
    if export:
        export_json(scene, cam, path)
    scene.frame_set(1)
    return cam


FOCUS_FOLLOWS = True                        # director 13:56: from f515 (never before) the focus follows the birds, smooth start; path frozen; about f/5
N_LATE = 5.0
BLUR_PX, N_OPEN, N_MAX = 3.2, 3.2, 8.0      # largest blur allowed on a bird's eye (px at 1920), widest and smallest f-stop in the chest


def focus_on_birds(pos, aim, ks):
    """from f486 the focus lies between the two heads and the lens is as open as the blur limit allows, from the birds' real eye positions"""
    fn = OUT + "/eyes.json"
    if not os.path.exists(fn):
        return
    E = json.load(open(fn)); fr = np.arange(F0, F1 + 1); i0 = 440; n = len(fr)
    fwd = aim - pos; fwd /= np.linalg.norm(fwd, axis=1)[:, None]

    def depth(b, first):                       # before the landing use the landing place
        P = np.array([E[b][str(max(first, min(720, int(f))))] for f in fr]); d = ((P - pos) * fwd).sum(1)
        p = np.pad(d, 40, mode="edge"); k = np.arange(-40, 41); w = np.exp(-0.5 * (k / 6.0) ** 2); w /= w.sum()
        return np.convolve(p, w, mode="valid")
    st = lambda a, b: np.clip((fr - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((fr - a) / (b - a), 0, 1))
    zA, zB = depth("A", 509), depth("B", 574); w = st(555, 576); zB2 = zA + (zB - zA) * w
    fd = 2 * zA * zB2 / (zA + zB2)
    need = 2.5 * np.maximum(np.abs(zA - fd) / zA, np.abs(zB2 - fd) / zB2) / (fd - 0.05) / 36 * 1920 / BLUR_PX
    N = np.clip(need, N_OPEN, N_MAX); p = np.pad(N, 40, mode="edge"); k = np.arange(-40, 41); g = np.exp(-0.5 * (k / 7.0) ** 2); g /= g.sum(); N = np.convolve(p, g, mode="valid")
    m = st(474, 506)
    ks["fd"] = [float(1 / ((1 - a) / x + a / y)) for a, x, y in zip(m, ks["fd"], fd)]
    ks["fs"] = [float(np.exp((1 - a) * np.log(x) + a * np.log(y))) for a, x, y in zip(m, ks["fs"], N)]
    ff = OUT + "/camera_frozen.json"           # since 13:49: focus distance frozen everywhere, f-stop frozen up to f514; after that only the f-stop follows the birds
    if os.path.exists(ff):
        Z = json.load(open(ff)); fd = np.array(Z["focus"]); live = np.array(ks["fd"]); k0 = 538
        print("S1 FROZEN focus differs from the ideal one by max %.1f mm at f%d (f539-720)" % (np.abs(fd - live)[k0:].max() * 1e3, k0 + 1 + np.abs(fd - live)[k0:].argmax()))
        a = st(514, 536); mix = (1 - a) * fd + a * live                   # the change hides in the full wireframe
        opt = lambda d: 2.5 * np.maximum(np.abs(zA - d) / zA, np.abs(zB2 - d) / zB2) / (d - 0.05) / 36 * 1920 / BLUR_PX
        for nm, d in (("frozen focus", fd), ("focus follows birds", mix)): print("S1 OPTION %s: f-stop needed" % nm, " ".join("f%d %.1f" % (i, max(N_OPEN, opt(d)[i - 1])) for i in (560, 582, 600, 618, 640, 666, 688, 705, 720)))
        if FOCUS_FOLLOWS: fd = mix
        need = opt(fd)
        p = np.pad(np.clip(need, N_LATE if FOCUS_FOLLOWS else N_OPEN, N_MAX), 40, mode="edge"); N = np.convolve(p, g, mode="valid")
        ks["fd"] = [float(x) for x in fd]; ks["fs"] = [float(np.exp((1 - q) * np.log(x) + q * np.log(y))) for q, x, y in zip(a, Z["fstop"], N)]
        print("S1 FROZEN f-stop at 514 %.2f, 540 %.2f, 600 %.2f, 640 %.2f, 690 %.2f, 720 %.2f" % tuple(ks["fs"][i - 1] for i in (514, 540, 600, 640, 690, 720)))


def _key_scalar(owner, path, frames, vals, index=0):
    """fast per-frame keys, linear between neighbours"""
    ad = owner.animation_data or owner.animation_data_create()
    act = ad.action or bpy.data.actions.new("S1_" + owner.name); ad.action = act
    owner_is_vec = path == "rotation_quaternion"
    try:
        fc = act.fcurve_ensure_for_datablock(owner, path, index=index)
    except Exception:
        fc = act.fcurves.new(path, index=index)
    n = len(frames)
    fc.keyframe_points.clear(); fc.keyframe_points.add(n)
    co = np.empty(2 * n); co[0::2] = frames; co[1::2] = vals
    fc.keyframe_points.foreach_set("co", co)
    lin = bpy.types.Keyframe.bl_rna.properties["interpolation"].enum_items["LINEAR"].value
    fc.keyframe_points.foreach_set("interpolation", np.full(n, lin, dtype=np.int32))
    fc.update()
    return fc


def export_json(scene, cam, path, fn=None):
    I = build_camera.info; fr = []
    for f in range(F0, F1 + 1):
        scene.frame_set(f); m = cam.matrix_world
        fr.append({"f": f, "matrix": [[round(v, 7) for v in r] for r in m], "lens": cam.data.lens, "focus": round(cam.data.dof.focus_distance, 6),
                   "fstop": round(cam.data.dof.aperture_fstop, 4), "width_at_aim": round(float(I["width"][f - 1]), 5), "aim": [round(float(v), 6) for v in I["aim"][f - 1]]})
    d = {"sensor_width": SENSOR, "lens": LENS, "res": [1920, 1080], "curve_object": "CAM_path",
         "path_keys": [{"f": k, "co": [round(float(v), 6) for v in p]} for k, p in zip(I["keys"], I["P"])],
         "caption_keys": CAPTION_KEYS, "caption_range": [317, 486], "frames": fr}
    fn = fn or OUT + "/camera.json"; os.makedirs(os.path.dirname(fn), exist_ok=True)
    with open(fn + ".tmp", "w") as h: json.dump(d, h)
    os.replace(fn + ".tmp", fn); print("S1 wrote", fn)


def check(scene):
    """numbers: distance curve vs wanted path, speed/acceleration of position, view direction and zoom"""
    I = build_camera.info; pos, aim = I["pos"], I["aim"]
    err = np.linalg.norm(pos - I["target"], axis=1); rel = err / I["width"] * 1920
    print("S1 path error max %.2f mm at f%d; in px of frame width max %.2f" % (err.max() * 1e3, err.argmax() + 1, rel.max()))
    # speed in screen widths per frame (what the eye sees)
    v = np.diff(pos, axis=0) / I["width"][1:, None]; a = np.diff(v, axis=0); j = np.diff(a, axis=0)
    dirs = aim - pos; dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    r = np.degrees(np.linalg.norm(np.diff(dirs, axis=0), axis=1)); ra = np.diff(r)
    print("S1 |v| max %.4f f%d  |a| max %.4f f%d  |jerk| max %.4f f%d" % (np.linalg.norm(v, axis=1).max(), np.linalg.norm(v, axis=1).argmax() + 1, np.linalg.norm(a, axis=1).max(),
          np.linalg.norm(a, axis=1).argmax() + 1, np.linalg.norm(j, axis=1).max(), np.linalg.norm(j, axis=1).argmax() + 1))
    print("S1 turn deg/frame max %.3f f%d, change max %.3f f%d" % (r.max(), r.argmax() + 1, np.abs(ra).max(), np.abs(ra).argmax() + 1))
    for f in (1, 12, 22, 27, 32, 38, 56, 84, 108, 130, 150, 165, 181, 200, 258, 317, 366, 380, 396, 420, 445, 470, 486, 510, 555, 570, 620, 690, 720):
        k = f - 1
        print("  f%3d pos (%.3f %.3f %.3f) w %.3f v %.4f a %.4f turn %.3f focus %.3f f/%.1f" % (f, *pos[k], I["width"][k], np.linalg.norm(v[min(k, 718)]), np.linalg.norm(a[min(k, 717)]),
              r[min(k, 718)], I["fd"][k], I["fs"][k]))
    np.savetxt(OUT + "/camera_motion.csv", np.column_stack([np.arange(2, 720), np.linalg.norm(v, axis=1)[:-1], np.linalg.norm(a, axis=1), r[:-1]]), delimiter=",", header="frame,v,a,turn", fmt="%.6f")


if __name__ == "__main__":
    s = rc.reset(); cam = build_camera(s, export=True); check(s)
    tmp = OUT + "/_camera_tmp.blend"; bpy.ops.wm.save_as_mainfile(filepath=tmp, copy=True); os.replace(tmp, OUT + "/camera.blend"); print("S1 wrote camera.blend")
