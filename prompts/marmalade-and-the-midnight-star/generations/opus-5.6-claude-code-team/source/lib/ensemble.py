"""10. What every ensemble.py shares. Not a second motion library: people act with lib/motion.py (09), places come from lib/stage.py (10). This adds what a crowd needs.

    from lib import ensemble as en
    C = en.Cast(shot, scene, objs)
    a = C.actor("CRD_01", (3.6, -17.6), yaw=180)          a motion.Actor; seed, detail and breath are chosen for you
    en.act(a, "clap", 1420, 1470)                          one of ACTS: what somebody in a crowd does for a while
    C.finish()                                             bakes everybody, carriers before riders, hides whoever is not in the shot, writes the cues

    RIDERS    P = en.Platform.of_bone(bear, "head")  /  en.Platform.of_frames(F, stage.sleigh)     something that moves and carries somebody
              r = C.rider("CHR_pip", P, seat=(0, 0, .3), yaw=0)      acts in the space of the platform; look at P.local(world point or track)
    SKATES    en.skate(a, f0, f1, way, push=34)            glides on the ice: the feet travel with the body, push out and come back
    SIT       en.sit(a, f0, f1)                            the seat is where the actor's pos is
    THINGS    C.level(ob, frames, points, yaw, pitch, roll)     bakes a prop;   C.held(ob, a, "R")  glues it to a paw;   en.toss(p0, f0, p1, f1) a throw
    COPIES    C.clone("CRD_05", "x", dye="teal")           a further individual with its own action and face, asset name CRD_05; dye: other clothes (CANDY)
              C.far([names], [(x, y, yaw), ...])           real instances of finished people for the distance: they cost nothing, but they all do the same
"""
import math
import random
import types

import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector
from mathutils.kdtree import KDTree

from core import anim, assets, cues, registry, shots, world as W
from lib import lids, motion as mo, slim, stage

try:
    from lib import fx_lib
except Exception as _e:                                  # 07 writes it in phase A; until then we do without
    fx_lib = None
    print(f"[film] note: lib/fx_lib.py not usable yet ({_e.__class__.__name__}: {_e}); the ensemble uses its own offsets")

A = lambda *v: np.array(v, float)
SIDE = {"L": 1.0, "R": -1.0}
rad, deg = math.radians, math.degrees
smooth = mo.smooth


def ramp(f, a, b):
    return smooth((np.asarray(f, float) - a) / (b - a))


def bump(f, at, up, down):
    """0-1-0: rises in `up` frames to frame `at`, falls in `down`."""
    f = np.asarray(f, float)
    return np.where(f <= at, smooth((f - at + up) / up), 1 - smooth((f - at) / down))


# ====================================================================================================== things that carry somebody
class Platform:
    """A space that moves. M: (n, 4, 4) for the frames first, first + 1, ..."""

    def __init__(self, first, M):
        self.first, self.M = int(first), np.asarray(M, float)
        self.R = mo.unit_cols(self.M[:, :3, :3])

    @classmethod
    def of_bone(cls, actor, bone):
        """The space of a bone of a finished actor, with the axes and origin of the rest pose (feet at the origin, facing -Y)."""
        if bone not in actor.W:
            actor._fk((bone,))
        M = actor.W[bone] @ np.linalg.inv(actor.B[bone]["rest"])
        if getattr(actor, "platform", None):
            M = actor.platform.span(actor.f0, actor.n) @ M
        return cls(actor.f0, M)

    @classmethod
    def of_frames(cls, first, last, fn):
        """fn(frame) -> stage.Frame(pos, yaw, pitch, roll) or a 4x4 matrix. Computed for the shot and the margins that motion.Actor uses."""
        F = np.arange(first - mo.PRE, last + mo.POST + 1)
        out = []
        for f in F:
            q = fn(f)
            out.append(frame_matrix(q) if hasattr(q, "yaw") else np.asarray(q, float))
        return cls(F[0], np.array(out))

    def moved(self, offset):
        """The same platform with its origin somewhere else: (his left, back, up) in its own axes."""
        T = np.eye(4)
        T[:3, 3] = offset
        return Platform(self.first, self.M @ T)

    def at(self, f):
        return self.M[int(np.clip(round(f - self.first), 0, len(self.M) - 1))]

    def span(self, f0, n):
        return self.M[np.clip(np.arange(f0, f0 + n) - self.first, 0, len(self.M) - 1)]

    def world(self, p):
        """Track of a point fixed to the platform."""
        return mo.Track(self.first, np.einsum("nij,j->ni", self.M, np.append(np.asarray(p, float), 1))[:, :3])

    def out(self, track):
        """A track given in the platform's space, seen from the world."""
        return mo.Track(self.first, np.array([(self.M[i] @ np.append(track(self.first + i), 1))[:3] for i in range(len(self.M))]))

    def local(self, t):
        """A world point, track, function or character as the rider sees it: a function of the frame."""
        if hasattr(t, "matrix_world"):
            t = eyes_of(t)
        inv = np.linalg.inv(self.M)
        n, first = len(self.M), self.first

        def fn(f):
            w = np.asarray(t(f) if callable(t) else t, float)
            return (inv[int(np.clip(round(f - first), 0, n - 1))] @ np.append(w, 1))[:3]
        return fn

    def airflow(self, a, k=1.0, limit=9.0):
        """The wind of the ride, so that ears, tail and hat stream."""
        p = self.span(a.f0, a.n)[:, :3, 3]
        v = -np.gradient(mo.gauss(p, 1.5), axis=0) * 24 * k
        s = np.linalg.norm(v, axis=1, keepdims=True)
        v = v * np.minimum(1, limit / np.maximum(s, 1e-6))
        a.wind_v += np.einsum("nji,nj->ni", mo.unit_cols(self.span(a.f0, a.n)[:, :3, :3]), v)

    def apply(self, a):
        """After a.finish(): put the actor, who was animated in this space, into the world."""
        O = self.span(a.f0, a.n) @ a.O
        k = mo.PRE - 1
        e = mo.mats_to_euler(O[:, :3, :3])
        for i in range(3):
            anim.bake(a.rig, "location", i, a.first - 1, O[k:, i, 3])
            anim.bake(a.rig, "rotation_euler", i, a.first - 1, e[k:, i])
        a.platform = self


def frame_matrix(q):
    """stage.Frame -> 4x4, the same axes as stage.in_sleigh: pitch lifts the nose, roll leans to its own left."""
    cy, sy, cp, sp, cr, sr = math.cos(q.yaw), math.sin(q.yaw), math.cos(q.pitch), math.sin(q.pitch), math.cos(q.roll), math.sin(q.roll)
    M = np.eye(4)
    M[:3, :3] = A([cy, -sy, 0], [sy, cy, 0], [0, 0, 1]) @ A([1, 0, 0], [0, cp, sp], [0, -sp, cp]) @ A([cr, 0, sr], [0, 1, 0], [-sr, 0, cr])
    M[:3, 3] = q.pos
    return M


def moves(points, style="soft"):
    """A value (number or vector) that is reached ON frames, like a.pose: [(frame, value, frames of moving), ...]; the first one holds from the start. Returns a function of the frame."""
    pts = [(float(p[0]), np.asarray(p[1], float), float(p[2]) if len(p) > 2 else 8.0, p[3] if len(p) > 3 else style) for p in points]

    def at(f):
        v = pts[0][1]
        for (g, x, m, st), (_, w, _, _) in zip(pts[1:], pts[:-1]):
            v = v + (x - w) * float(mo.step_curve(np.array([f - g]), m, st)[0])
        return v
    return at


def apart(places, near=2.4):
    """{who: phase 0 to 1}: nobody has the phase of a neighbour. places: one or more dicts {who: (x, y)}, e.g. before and after a cut. Everybody gets the phase that is furthest from those who are already there and near."""
    out = {}
    for k in places[0]:
        by = [out[q] for q in out for p in places if q in p and k in p and math.dist(p[q][:2], p[k][:2]) < near]
        gap = lambda c: min((min(abs(c - o), 1 - abs(c - o)) for o in by), default=1.0)
        tries = [(0.13 + 0.618034 * (len(out) + n)) % 1 for n in range(24)]
        out[k] = max(tries, key=gap) if by else tries[0]
    return out


def turned(yaw, forward, left=0.0, up=0.0):
    """World offset of something `forward` and `left` of somebody who faces yaw (degrees)."""
    a = rad(yaw)
    return A(math.sin(a) * forward + math.cos(a) * left, -math.cos(a) * forward + math.sin(a) * left, up)


def camera_matrix(cam, f):
    """World matrix of the camera from its curves: baked (euler or quaternion) or with a TRACK_TO on an animated empty."""
    f = int(f)
    loc = Vector(anim.evaluate(cam, "location", f, 3, cam.location))
    aim = next((c.target for c in cam.constraints if c.type in {"TRACK_TO", "DAMPED_TRACK"} and c.target), None)
    if aim is not None:
        q = (Vector(anim.evaluate(aim, "location", f, 3, aim.location)) - loc).to_track_quat("-Z", "Y")
    elif cam.rotation_mode == "QUATERNION":
        q = Quaternion(anim.evaluate(cam, "rotation_quaternion", f, 4, cam.rotation_quaternion)).normalized()
    else:
        q = anim.object_matrix(cam, f).to_quaternion()
    return Matrix.LocRotScale(loc, q, None)


def eyes_of(rig):
    """Track function of the point between somebody's eyes, from his keyed place (not from his pose)."""
    z = float(rig.data.bones["eye.L"].head_local.z) if rig.type == "ARMATURE" and "eye.L" in rig.data.bones else 0.5
    return lambda f: np.array(anim.object_matrix(rig, f) @ Vector((0, 0, z)))


def bones_in_world(rig, bones, first, last):
    """{bone: Track}: evaluated places of bones of a character that another module animates. Only skeletons are evaluated, so it is quick."""
    keep = []
    for o in bpy.context.scene.objects:
        if o.type not in {"ARMATURE", "EMPTY", "CAMERA"} and not o.hide_viewport:
            keep.append(o)
            o.hide_viewport = True
    try:
        pts = anim.world_points(rig, bones, range(first, last + 1))
    finally:
        for o in keep:
            o.hide_viewport = False
    return {b: mo.Track(first, v) for b, v in pts.items()}


def on_skin(rig, path, frames, lift=0.001):
    """Something that sticks to a face: path(frame, head) -> (point near the skin, direction outwards), both in the world; head(p) turns a point of the rest pose into the world.
    Returns {frame: (point on the evaluated skin, normal)}. Only this character is evaluated."""
    sc, keep = bpy.context.scene, []
    skin = [o for o in rig.children_recursive if o.type == "MESH" and any(m.type == "ARMATURE" for m in o.modifiers)]
    for o in sc.objects:
        if o.type not in {"ARMATURE", "EMPTY", "CAMERA"} and o not in skin and not o.hide_viewport:
            keep.append(o)
            o.hide_viewport = True
    out, was = {}, sc.frame_current
    rest = np.linalg.inv(np.array(rig.data.bones["head"].matrix_local))
    try:
        for f in frames:
            sc.frame_set(int(f))
            dg = bpy.context.evaluated_depsgraph_get()
            ev = rig.evaluated_get(dg)
            M = np.array(ev.matrix_world @ ev.pose.bones["head"].matrix) @ rest
            head = lambda p, w=1.0: (M @ np.append(np.asarray(p, float), w))[:3]
            p, d = path(f, head)
            d = np.asarray(d, float) / np.linalg.norm(d)
            best = None
            for o in skin:
                e = o.evaluated_get(dg)
                inv = e.matrix_world.inverted()
                a, b = inv @ Vector(p + 0.08 * d), inv @ Vector(p - 0.08 * d)
                ok, hit, n, _ = e.ray_cast(a, (b - a).normalized(), distance=(b - a).length)
                if ok:
                    h = np.array(e.matrix_world @ hit)
                    k = float(np.linalg.norm(h - (p + 0.08 * d)))
                    if best is None or k < best[0]:
                        best = (k, h, np.array((e.matrix_world.to_3x3() @ n).normalized()))
            out[f] = (best[1] + lift * best[2], best[2]) if best else (np.asarray(p, float), d)
    finally:
        for o in keep:
            o.hide_viewport = False
        sc.frame_set(was)
    return out


# ====================================================================================================== hands
class Folk(mo.Actor):
    """09's Actor with hands that look like hands. Everybody in a Cast is one.

    a.hand("R", 300, "splay", move=4)                      the fingers: a name from SHAPES; "free" = back to grip/index/thumb of the pose
    a.palm("R", 296, 330, to=C.lens)                       the flat of the hand turns to a point (in the space he acts in); the fingers go on in the line of the forearm
    a.palm("L", 1, 99, face=(0, 0, 1), fingers=(0, 1, 0))  or to a direction (outward, forward, up) of his own body: a tray, a book
    The wrist never bends further than a wrist does. Without any of this a hand hangs relaxed: the little finger curls more than the index."""
    #              index: first joint, second joint, spread     middle           little            thumb: + into the palm, - away from it
    SHAPES = {
        "rest":  ((12, 18, -3), (20, 26, 0), (29, 34, 4), (4, 8)),
        "open":  ((2, 5, -9), (0, 7, 0), (5, 9, 10), (-14, 4)),
        "splay": ((-9, 0, -17), (-7, 0, 0), (-7, 2, 18), (-26, -6)),
        "fist":  ((70, 76, 0), (72, 78, 0), (74, 80, 0), (36, 40)),
        "wrap":  ((46, 50, -5), (52, 56, 0), (58, 60, 5), (30, 26)),          # round a stick, an arm, a rail
        "hold":  ((22, 32, -9), (25, 36, 0), (30, 40, 9), (12, 14)),          # flat round something large: a box, a child
        "point": ((-3, 0, 0), (66, 74, 0), (71, 78, 0), (34, 38)),
        "pinch": ((46, 32, -4), (22, 26, 0), (6, 16, 9), (32, 26)),
    }
    shaped = awake = None

    def hand(self, sides, frame, shape="rest", move=5, style="soft", k=1.0):
        self.shaped = self.shaped or {"L": [], "R": []}
        for s in sides:
            first = not self.shaped[s]
            self.shaped[s].append((float(frame), float(move), 0.0 if shape == "free" else 1.0))
            rows = ((0, 0, 0),) * 3 + ((0, 0),) if shape == "free" else self.SHAPES[shape] if isinstance(shape, str) else shape
            sg = self._thumb_side(s)
            wob = self.rnd.uniform(0.88, 1.12) * k
            d = {}
            for f, (c1, c2, sp) in zip("abc", rows):
                d[f"finger_{f}_01.{s}"], d[f"finger_{f}_02.{s}"] = (c1 * wob, 0, sg * sp), (c2 * wob, 0, 0)
            d[f"thumb_01.{s}"], d[f"thumb_02.{s}"] = (rows[3][0], 0, 0), (rows[3][1], 0, 0)
            for i, (b, v) in enumerate(d.items()):
                if b in self.B:                               # the fingers one after the other, half a frame apart
                    self.tracks.setdefault(b, []).append((float(frame) + (0 if first and frame <= self.f0 + 1 else 0.5 * (i // 2)), mo._v3(v), float(move), style))
        return self

    def palm(self, sides, f0, f1, to=None, face=None, fingers=None, blend=5.0, wag=None, k=1.0):
        for s in sides:
            self.thumbs.append(dict(side=s, f0=f0, f1=f1, to=to, face=face, fingers=fingers, blend=blend, wag=wag, k=k, palm=True))
        return self

    # ---- lids. A lid that hangs over a smile looks smug, not happy (00, 22 Dec). Joy = the LOWER lid comes up (smile does that), the upper one stays open, the brows go up; or both eyes are quite shut.
    # Sorrow = the inner ends of the brows up, eyes large and wet, the corners of the mouth down a little: half a lid under a sad brow is anger (00). Half lids are for sleepy and cross faces only. And the upper lid goes up with the gaze: whoever is small and looks up at him or at the lens had the iris half behind it.
    GLAD = {"content": dict(smile=0.80, brow_up=0.65, pupil_big=0.3), "delighted": dict(smile=1.0, brow_up=0.85, wide=0.25, mouth_open=0.35, pupil_big=0.6),
            "grin": dict(grin=1.0, smile=0.55, brow_up=0.80, cheek_puff=0.2),
            "worried": dict(brow_sad=0.85, brow_up=0.35, wide=0.4, frown=0.4, pupil_big=0.45), "heartbroken": dict(brow_sad=1.0, brow_up=0.35, wide=0.5, frown=0.6, pupil_big=0.8)}
    lids_free = False                                                              # a.lids_free = True: the lids do exactly what the mood says

    def __init__(self, *args, **kw):
        super().__init__(*args, **kw)
        self.faces.update({k: dict(v) for k, v in self.GLAD.items()})

    def mood(self, frame, name, move=5, style="snap", amount=1.0, **more):
        v = {k: q * amount for k, q in (self.faces[name] if isinstance(name, str) else name).items()}
        v.update(more)
        if not self.lids_free and max(v.get("smile", 0), v.get("grin", 0)) >= 0.4 and v.get("brow_down", 0) < 0.25 and 0.03 < v.get("blink", 0) < 0.97:
            v["blink"] = 1.0 if v["blink"] >= 0.5 else 0.0
        if not self.lids_free and v.get("brow_sad", 0) >= 0.5 and v.get("nose_scrunch", 0) < 0.3 and 0.03 < v.get("blink", 0) < 0.45:
            v["blink"] = 0.0
        return super().mood(frame, v, move, style)

    def _face_track(self, name):
        v, prev = np.zeros(self.n), 0.0
        for f, x, move, style in sorted(self.face_tracks.get(name, []), key=lambda e: e[0]):
            v += (x - prev) * (np.ones(self.n) if f <= self.f0 + 1 else mo.step_curve(self.F - f, move, style))
            prev = x
        return np.clip(v, 0, 1)

    def eye_pitch(self):
        """Degrees the eyes look up (+) or down (-) in the head, frame by frame."""
        M = self.W["head"] @ np.linalg.inv(self.B["head"]["rest"])
        H = M[:, :3, :3] / np.linalg.norm(M[:, :3, :3], axis=1, keepdims=True)
        eye = np.einsum("nij,j->ni", M, np.append(self.eye_mid, 1))[:, :3]
        d = np.einsum("nji,nj->ni", H, self.gaze - eye)
        return np.degrees(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))

    def _write_face(self, first, a):
        super()._write_face(first, a)
        if self.lids_free:
            return
        k = np.ones(5) / 5
        up = np.convolve(np.pad(np.clip(self.eye_pitch(), 0, 32), 2, "edge"), k, "valid")
        old = {q: self._face_track(q) for q in lids.NAMES}
        new, high, where = lids.rule(str(getattr(self, "aid", "")), old, up, (self.info or {}).get("lids"))
        have = {}
        for o in anim.face_meshes(self.rig):
            for b in o.data.shape_keys.key_blocks:
                have.setdefault(b.name, []).append(o.data.shape_keys)
                if b.name.startswith(("brow_down", "lid_brow_down")):                 # joy lifts the inner ends of lid and brow with a little less than nothing of this shape
                    b.slider_min = -1
        for name, v in new.items():
            if name.startswith("wide"):
                v = v * (1 - self.blink_l[name[-1]])
            if max(v.max(), old[name].max()) > 1e-4 and (name.startswith("wide") or np.abs(v - old[name]).max() > 1e-4):
                for sk in have.get(name, []):
                    anim.bake(sk, f'key_blocks["{name}"].value', 0, first, v[a:])
        seen = [high[s][(where[s] > 0.6) & (self.blink_l[s] < 0.1)] for s in "LR"]
        q = np.concatenate(seen)
        self.lid_report = (len(q), float(np.percentile(q, 5)) if len(q) else 99.0, float(np.percentile(up, 95)))      # frames of joy or sorrow, how far above the middle of the iris its lid stands at worst, eyes up

    def eyes_open(self, f0, f1):
        """No chance blink between these frames: the few in which we see the face."""
        self.awake = (self.awake or []) + [(f0 - 4, f1)]
        return self

    def blink(self, frame, hold=0, **kw):
        if hold == 0 and any(a <= frame <= b for a, b in self.awake or ()):
            return self
        return super().blink(frame, hold, **kw)

    # ---- 09's small performances, with hands
    def wave(self, side, f0, f1, every=10, height=1.0, to=None, shape="splay"):
        """The hand beside the head, the palm to whoever is greeted (to), the fingers a little later than the arm."""
        x = SIDE[side]
        self.tweak(f0 + 7, {f"arm.{side}": (24, 80, 0), f"elbow.{side}": 74, f"grip.{side}": 0, "torso": (-4, 5 * x, -5 * x), "head": (0, 0, 7 * x)}, 7, "pop")
        sh, al = self.B[f"upper_arm.{side}"]["rest"][:3, 3], self.arm_len
        out = min(0.74, max(0.46, (1.30 * self.head_r[0] - abs(sh[0])) / al))        # clear of the head, whatever its size
        self.paw(side, f0 + 7, at=(out, 0.30, 0.50 * height, 0.17, 2 * math.pi / every, f0 + 7), space="wave", move=7, style="pop", swivel=-6)
        self.paw(side, f1, space="free", move=9)
        self.hand(side, f0 + 7, shape, 5, "pop")
        self.palm(side, f0 + 5, f1 - 2, to=to, face=None if to is not None else (0, 1, 0), wag=lambda f: 15 * np.sin(2 * math.pi * (f - f0 - 7) / every - 1.0))
        self.tweak(f1, {f"arm.{side}": mo.STAND[f"arm.{side}"], f"elbow.{side}": mo.STAND[f"elbow.{side}"], f"grip.{side}": 0.25, "torso": 0, "head": 0}, 9, "soft")
        self.hand(side, f1 + 2, "rest", 7)
        return self

    def clap(self, f0, f1, every=8):
        super().clap(f0, f1, every)
        self.hand("LR", f0 + 4, "open", 5)
        self.hand("LR", f1 + 7, "rest", 7)
        return self

    # ---- inside
    def _paw_target(self, e, s, fk, CR):
        if e["space"] != "wave":
            return super()._paw_target(e, s, fk, CR)
        out, fwd, up, size, w, f0 = e["at"]                    # from the shoulder in arm lengths, swinging round the elbow
        q = size * np.sin(w * (self.F - f0)) * smooth((self.F - f0 + 4) / 6)
        v = np.stack([out + q, 0 * q + fwd, up - 0.35 * np.abs(q) - 0.10 * q], 1)
        v = v * np.minimum(1.0, 0.93 / np.linalg.norm(v, axis=1))[:, None]
        M = self.W["chest"] @ np.linalg.inv(self.B["chest"]["rest"])
        p = self.B[f"upper_arm.{s}"]["rest"][:3, 3] + np.stack([SIDE[s] * v[:, 0], -v[:, 1], v[:, 2]], 1) * self.arm_len
        return np.einsum("nij,nj->ni", M, np.concatenate([p, np.ones((self.n, 1))], 1))[:, :3]

    def pose(self, frame, pose="stand", move=7, style="pop", overlap=None, keep=()):
        return super().pose(frame, pose, move, style, overlap, tuple(keep) + tuple(k for k in self.tracks if k.startswith(("finger_", "thumb_"))))

    def _thumb_side(self, s):
        R = np.linalg.inv(self.B[f"hand.{s}"]["rest"])[:3, :3]
        return 1.0 if (R @ (self.B[f"thumb_01.{s}"]["rest"][:3, 3] - self.B[f"hand.{s}"]["rest"][:3, 3]))[0] > 0 else -1.0

    def _spread(self):
        super()._spread()
        names = set(self.tracks) | set(self.layers) | set(mo.STAND)
        for s in "LR":
            if f"finger_a_01.{s}" not in self.B:
                continue
            g = self._value(f"grip.{s}")[:, 0]
            idx = self._value(f"index.{s}")[:, 0] if f"index.{s}" in names else 0 * g
            th = self._value(f"thumb.{s}")[:, 0] if f"thumb.{s}" in names else 0 * g
            w = 0 * g
            for f, move, on in (self.shaped or {}).get(s, []):
                q = smooth((self.F - f + move) / move) if f > self.f0 + 1 else np.ones(self.n)
                w = w * (1 - q) + on * q
            sg, c, Z = self._thumb_side(s), np.clip(g, 0, 1), 0 * g
            for f, p, sp in (("a", 1.45, -1.0), ("b", 1.0, 0.0), ("c", 0.72, 1.1)):
                was = g * (1 - idx) if f == "a" else g
                now = c ** p * (1 - idx) if f == "a" else c ** p
                now = np.where(g > 1, g, now) if f != "a" else now
                for q, d in (("01", 62), ("02", 70)):
                    b = f"finger_{f}_{q}.{s}"
                    self.rot[b] = self.rot[b] + np.stack([(now * (1 - w) - was) * d, Z, sg * sp * 9 * (1 - c) * (1 - w) * (q == "01")], 1)
            for q, d in (("01", 34), ("02", 40)):
                was = g * (1 - th) * d - (th * 24 if q == "01" else 0)
                self.rot[f"thumb_{q}.{s}"] = self.rot[f"thumb_{q}.{s}"] + np.stack([-was * w, Z, Z], 1)

    def _thumb_up(self, t, s):
        if not t.get("palm"):
            return super()._thumb_up(t, s)
        hd = f"hand.{s}"
        w = smooth((self.F - t["f0"] + t["blend"]) / t["blend"]) * (1 - smooth((self.F - t["f1"]) / t["blend"])) * t["k"]
        fore, pos = mo.unit(self.W[f"forearm.{s}"][:, :3, 1]), self.W[hd][:, :3, 3]
        r = np.radians(self.yaw)
        own = lambda v: v[1] * np.stack([np.sin(r), -np.cos(r), 0 * r], 1) + SIDE[s] * v[0] * np.stack([np.cos(r), np.sin(r), 0 * r], 1) + v[2] * np.array((0, 0, 1.0))
        n = own(t["face"]) if t["to"] is None else np.array([np.asarray(t["to"](f) if callable(t["to"]) else t["to"], float) for f in self.F]) - pos
        n = mo.unit(n)
        y = fore if t["fingers"] is None else mo.unit(own(t["fingers"]))
        if t["fingers"] is None:                              # half of the way from the line of the forearm to upright
            up = np.array((0, 0, 1.0)) - n * n[:, 2:3]
            y = mo.unit(y + 0.45 * up)
        z = n - y * np.sum(n * y, 1)[:, None]
        z = mo.unit(z)
        if t["wag"] is not None:
            q = np.radians(np.asarray(t["wag"](self.F), float))[:, None] * SIDE[s]
            y = y * np.cos(q) + np.cross(z, y) * np.sin(q)
        M = np.stack([np.cross(y, z), y, z], 2)
        P = mo.unit_cols((self.W[f"forearm.{s}"] @ self.B[hd]["L"])[:, :3, :3])
        D = np.einsum("nji,njk->nik", P, M)                   # wanted turn of the wrist: first the swing of the fingers, then the twist round them; both stay within what a wrist can do
        ax = np.cross(np.array((0, 1.0, 0)), D[:, :, 1])
        sn = np.linalg.norm(ax, axis=1)
        ang = np.arctan2(sn, D[:, 1, 1])
        ax = ax / np.maximum(sn, 1e-6)[:, None]
        S = _about(ax, ang)
        T = np.einsum("nji,njk->nik", S, D)
        tw = np.arctan2(T[:, 0, 2], T[:, 2, 2])
        soft = lambda a, lim: lim * np.tanh(a / lim)
        T = _about(np.tile((0, 1.0, 0), (self.n, 1)), soft(np.unwrap(tw), 1.9))
        D = np.einsum("nij,njk->nik", _about(ax, soft(ang, 1.05)), T)
        self.rot[hd] = np.degrees(mo.mats_to_euler(mo._blend_rot(mo.rot_mats(self.rot.get(hd, np.zeros((self.n, 3)))), D, w)))
        self._fk((hd,))


def _about(ax, a):
    """Rotation matrices about unit axes (n, 3) by angles (n,)."""
    x, y, z = ax.T
    c, s = np.cos(a), np.sin(a)
    C = 1 - c
    return np.stack([np.stack([c + x * x * C, x * y * C - z * s, x * z * C + y * s], 1), np.stack([y * x * C + z * s, c + y * y * C, y * z * C - x * s], 1), np.stack([z * x * C - y * s, z * y * C + x * s, c + z * z * C], 1)], 1)


# ====================================================================================================== the cast of a shot
# the candy colours of the colour round (22 Dec). No orange: that belongs to Marmalade alone (00), so coral is a pink here and mustard a yellow. Strong on purpose: mint and powder blue go grey in our gold light
LIGHT = "light"                 # the name of 04's quality for villagers who never come nearer than slim.FAR metres
CANDY = dict(raspberry="#D11E5E", teal="#0A9C98", mustard="#F2BC1E", mint="#3FCB9B", blue="#3A8CE6", plum="#8B3CA8", coral="#F2637E", pistachio="#A2CC48", berry="#C0143A", royal="#2D4FC4", rose="#F47FA6", cream="#F7E9D0")


def _hsv(c):
    mx, mn = c.max(1), c.min(1)
    d = np.maximum(mx - mn, 1e-9)
    h = np.where(mx == c[:, 0], ((c[:, 1] - c[:, 2]) / d) % 6, np.where(mx == c[:, 1], (c[:, 2] - c[:, 0]) / d + 2, (c[:, 0] - c[:, 1]) / d + 4)) * 60
    return h, np.where(mx > 1e-6, (mx - mn) / np.maximum(mx, 1e-9), 0), mx


def _rgb(h, s, v):
    k = (np.array([[5, 3, 1]]) + (h / 60)[:, None]) % 6
    return v[:, None] * (1 - s[:, None] * np.clip(np.minimum(k, 4 - k), 0, 1))


_to_srgb = lambda x: np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - 0.055)
_to_lin = lambda x: np.where(x <= 0.04045, x / 12.92, ((np.maximum(x, 0) + 0.055) / 1.055) ** 2.4)


def dye(rig, colour):
    """Other clothes for a copy: the largest cloth colour becomes `colour` (a name of CANDY or a hex), stripes and trims keep their distance to it, what would be too close turns cream. 04 paints clothes per vertex
    in the attribute `tint` and loose wool per hair in `fur_col`; only the copy in this shot changes. Fur, faces, bows and buttons stay."""
    want = CANDY.get(colour, colour).lstrip("#")
    th, ts, tv = (float(x[0]) for x in _hsv(np.array([[int(want[i:i + 2], 16) / 255 for i in (0, 2, 4)]])))
    for o in rig.children_recursive:
        if o.type != "MESH" or "tint" not in o.data.attributes or o.data.attributes["tint"].domain != "POINT":
            continue
        me = o.data
        cloth = [i for i, m in enumerate(me.materials) if m and m.name.startswith(("CAST_cloth", "CAST_knit", "CAST_plaid"))]
        if not cloth:
            continue
        mi, lt = np.empty(len(me.polygons), int), np.empty(len(me.polygons), int)
        me.polygons.foreach_get("material_index", mi)
        me.polygons.foreach_get("loop_total", lt)
        vi = np.empty(len(me.loops), int)
        me.loops.foreach_get("vertex_index", vi)
        on = np.zeros(len(me.vertices), bool)
        on[vi[np.repeat(np.isin(mi, cloth), lt)]] = True
        if me.users > 1:
            me = o.data = me.copy()
        T = np.empty(4 * len(me.vertices))
        me.attributes["tint"].data.foreach_get("color", T)
        T = T.reshape(-1, 4)
        old = T.copy()
        idx = np.flatnonzero(on)
        h, sa, v = _hsv(_to_srgb(np.clip(T[idx, :3], 0, 1)))
        kind = np.where(v < 0.16, 99, np.where(sa < 0.30, np.where(v > 0.45, 90, 91), (h / 24).astype(int)))      # black, light, grey, or one of 15 hues
        n = {k: int((kind == k).sum()) for k in np.unique(kind)}
        lively = {k: c for k, c in n.items() if k < 90 and c > 0.15 * len(idx)}
        main = max(lively or {k: c for k, c in n.items() if k != 99} or n, key=(lively or n).get)
        g = kind == main
        if main < 90:
            hm = float(np.degrees(np.angle(np.exp(1j * np.radians(h[g])).mean())))
            g = (np.abs((h - hm + 180) % 360 - 180) < 26) & (sa >= 0.30) & (v >= 0.16)
        else:
            hm = None
        sm, vm = max(float(np.median(sa[g])), 0.02), max(float(np.median(v[g])), 0.05)
        h2, s2, v2 = h.copy(), sa.copy(), v.copy()
        h2[g] = th + ((h[g] - hm + 180) % 360 - 180 if hm is not None else 0)
        s2[g] = np.clip(ts * (sa[g] / sm if hm is not None else 1), 0, 1)
        v2[g] = np.clip(tv * v[g] / vm, 0, 1)
        near = ~g & (sa > 0.30) & (v > 0.16) & (np.abs((h - th + 180) % 360 - 180) < 30)
        h2[near], s2[near], v2[near] = 38, 0.14, 0.96
        T[idx, :3] = _to_lin(_rgb(h2 % 360, s2, v2))
        me.attributes["tint"].data.foreach_set("color", T.ravel())
        for c in rig.children_recursive:                       # loose wool: the hairs that grow on cloth
            if c.type == "CURVES" and c.parent == o and "fur_col" in c.data.attributes:
                cu, k = c.data, len(c.data.curves)
                P, off = np.empty(3 * len(cu.points)), np.empty(k + 1, int)
                cu.points.foreach_get("position", P)
                cu.curve_offset_data.foreach_get("value", off)
                tree = KDTree(len(me.vertices))
                for i, w in enumerate(me.vertices):
                    tree.insert(w.co, i)
                tree.balance()
                near_v = np.array([tree.find(q)[1] for q in P.reshape(-1, 3)[off[:-1]]])
                hit = np.flatnonzero(on[near_v])
                if len(hit):
                    B = np.empty(4 * k)
                    cu.attributes["fur_col"].data.foreach_get("color", B)
                    B = B.reshape(-1, 4)
                    q = near_v[hit]
                    shade = np.clip(B[hit, :3].mean(1) / np.maximum(old[q, :3].mean(1), 1e-3), 0.4, 1.8)
                    B[hit, :3] = np.clip(T[q, :3] * shade[:, None], 0, 1)
                    cu.attributes["fur_col"].data.foreach_set("color", B.ravel())
    return rig


def _link_like(col, o, c):
    """The copy c goes into a collection of its original o and keeps o's light-linking state there (08: one object with INCLUDE takes a lamp away from all others)."""
    col.objects.link(c)
    by = dict(zip(col.objects, col.collection_objects))  # collection_objects cannot be asked by name (TypeError)
    a, b = by.get(o), by.get(c)
    if a is not None and b is not None:
        b.light_linking.link_state = a.light_linking.link_state


class Cast:
    def __init__(self, shot, scene, objs):
        self.shot, self.scene, self.o = shot, scene, objs
        self.first, self.last = shot.first, shot.last
        self.F = np.arange(shot.first, shot.last + 1)
        self.actors, self.used, self.hidden, self.after = [], set(), set(), []
        cam = scene.camera
        self.cam = np.array([anim.evaluate(cam, "location", f, 3, cam.location) for f in self.F]) if cam else np.zeros((len(self.F), 3))
        self.aim = bpy.data.objects.get(f"AIM_{shot.id}")
        self.hero = objs.get("CHR_marmalade")

    # ---- people
    def actor(self, aid, pos, yaw=0.0, first=None, last=None, seed=None, detail=None, energy=None, mood=None, pose=None):
        rig = self.o[aid]
        k = int(aid[4:6]) if aid.startswith("CRD_") else 40 + sum(map(ord, aid)) % 37
        extra = sum(map(ord, aid[6:])) % 91 if aid.startswith("CRD_") else 0
        v = mo.crowd(k + extra)
        if detail is None:                                    # scarf and hat swing on everybody who comes within 12 m of the lens
            near = float(np.min(np.linalg.norm(self.cam[:, :2] - np.asarray(pos, float)[:2], axis=1))) if self.scene.camera else 0.0
            detail = 0 if aid.startswith("CRD_") and near > 12 else 1
        a = Folk(rig, first or self.first, last or self.last, seed=v.seed if seed is None else seed, pos=pos, yaw=yaw, energy=v.energy if energy is None else energy, detail=detail)
        a.aid, a.v, a.platform, a.on = aid, v, None, None
        if pose is not None:
            p = POSES.get(pose, None) or mo.POSES.get(pose, None) if isinstance(pose, str) else pose
            a.pose(a.f0, p)
        if mood is not None:
            a.mood(a.f0, mood)
        self.actors.append(a)
        self.used.add(aid)
        return a

    def adopt(self, a, aid):
        """An Actor that somebody else made (mo.waltz) joins the cast."""
        k = int(aid[4:6]) if aid.startswith("CRD_") else 40 + sum(map(ord, aid)) % 37
        a.__class__ = Folk
        a.faces.update({q: dict(v) for q, v in Folk.GLAD.items()})
        a.aid, a.v, a.platform, a.on = aid, mo.crowd(k), None, None
        self.actors.append(a)
        self.used.add(aid)
        return a

    def couple(self, lead, follow, centre, turn, start, seed, downbeat, gap=None, open=0.0, shift=0.0, clock=None, **kw):
        """A waltzing pair, solved but not baked: add looks and moods, C.finish() bakes it. turn: degrees a bar. The two go round a point between them that is nearer to the one with the shorter legs, so that both can keep up.
        open: degrees by which both turn towards their joined paws (the lead's left), or a function of the frame. Two who face each other never show both faces; opened by 40 to 55 they do, when the lens is on that side. shift: metres added to the distance."""
        opened = open if callable(open) else lambda f: open
        for k in (lead, follow):
            if k and k.startswith("CRD_"):
                kw.setdefault("detail", 0)
        A_ = [mo.Actor(self.o[k], self.first, self.last) for k in (lead, follow) if k]
        leg = [sum(a.leg["L"]) for a in A_]
        if follow:
            big, small = max(a.h for a in A_), min(a.h for a in A_)
            if gap is None:                                     # the same distance as in mo.waltz
                gap = 0.65 * sum(a.info["torso_w"] for a in A_) + 0.16 * small + (0.10 if small < 0.72 * big else 0.14) * big
            gap += shift
            share = [leg[0] / sum(leg), leg[1] / sum(leg)]
        else:
            gap, share = 0.0, [0.0]

        def place(q, f):
            b = ((clock(f) if clock else f) - downbeat) / 48.0
            y = start + turn * (b - 0.045 * math.sin(2 * math.pi * b)) + 180 * q                # quicker on 2, at rest on 1
            c = np.asarray(centre(f), float)[:2]
            return (*(c - turned(y, gap * share[q])[:2]), y + (-1 if q else 1) * float(opened(f)))
        kw["moods"] = tuple(Folk.GLAD.get(m, m) if isinstance(m, str) else m for m in kw.get("moods", ("content", "delighted")))
        r = mo.waltz(self.o[lead], self.o[follow] if follow else None, self.first, self.last, None, place=place, gap=gap, seed=seed, downbeat=downbeat, solve_only=True, **kw)
        for a in r:
            waltz_feet(a, downbeat)
        return [self.adopt(a, k) for a, k in zip(r, (lead, follow))]

    def rider(self, aid, platform, seat=(0, 0, 0), yaw=0.0, wind=0.0, **kw):
        """Somebody who is carried. pos, looks and world paws are in the platform's space: use platform.local(...)."""
        a = self.actor(aid, seat, yaw, **kw)
        a.on, a.has_ground = platform, False
        a.ground = lambda x, y, z=float(seat[2]): np.full(np.shape(x), z) if np.ndim(x) else z
        if wind:
            platform.airflow(a, wind)
        return a

    def bake(self, a):
        """Finish one actor now, because somebody else hangs on to him."""
        if not a.done:
            if a.breath is None:
                a.alive()
            a.finish()
            if a.on:
                a.on.apply(a)
        return a

    def later(self, fn):
        """fn() runs in finish(), when every actor is baked: for things that hang between two paws."""
        self.after.append(fn)

    def lens(self, f):
        """Where the camera is: a function of the frame, to be looked at."""
        return self.cam[int(np.clip(round(f - self.first), 0, len(self.cam) - 1))]

    def passes(self, y):
        """The frame on which the camera flies past this y (for a camera that only travels north)."""
        c = np.maximum.accumulate(self.cam[:, 1])
        return float(np.interp(y, c + np.arange(len(c)) * 1e-6, self.F))

    def between(self, ob, a, lift=0.0, fwd=0.0, pitch=0.0, first=None, last=None):
        """A thing held with both paws (a book, a box): baked after the actor, level, facing where he faces."""
        def go():
            l, r = a.where("grip.L"), a.where("grip.R")
            if a.on:
                l, r = a.on.out(l), a.on.out(r)
            f0, f1 = first or self.first - 1, last or self.last + 1
            F = np.arange(f0, f1 + 1)
            yaw = np.array([a.yaw[a.i(f)] for f in F])
            P = np.array([0.5 * (l(f) + r(f)) + turned(y, fwd, 0, lift) for f, y in zip(F, yaw)])
            self.level(ob, f0, P, yaw, pitch if np.ndim(pitch) == 0 else np.array([pitch[a.i(f)] for f in F]))
        self.later(go)
        return ob

    def finish(self):
        for a in self.actors:
            self.bake(a)
        for fn in self.after:
            fn()
        low = sorted((a.lid_report[1], a.aid, a.lid_report[2]) for a in self.actors if getattr(a, "lid_report", (0,))[0] > 6)
        print("[film] lids of the glad and the sad, degrees above the middle of the iris (52 = touches its edge), lowest first:", ", ".join(f"{q} {d:.0f} (eyes up {u:.0f})" for d, q, u in low[:12]))
        for k, o in list(self.o.items()):
            if k.startswith(("CHR_", "CRD_")) and k != "CHR_marmalade" and k not in self.used and getattr(o, "type", "") == "ARMATURE":
                anim.show(o, self.first, False)
        try:
            self.track()
        except Exception as e:                                # only a measuring aid
            print(f"[film] note: no track file for see10.py ({e.__class__.__name__}: {e})")
        slim.crowd(self)

    def track(self):
        """Where everybody is, on every frame, for assets/10/tools/see10.py: build/10/track_<shot>.json."""
        import json
        from pathlib import Path
        cam, F = self.scene.camera, self.F
        out = {"first": self.first, "last": self.last, "who": {}}
        if cam:
            out["cam"] = [[round(x, 4) for row in camera_matrix(cam, f) for x in row] for f in F]
            out["lens"] = [round(anim.evaluate(cam.data, "lens", int(f), 1, cam.data.lens), 3) for f in F]
        for a in self.actors:
            if a.aid in getattr(self, "distant", ()):
                continue
            i = np.clip(F - a.f0, 0, a.n - 1)                 # (an actor may cover only a part of the shot)
            M = a.W["head"][i]
            if a.on:
                M = a.on.span(self.first, len(F)) @ M
            base = a.base[i] + np.stack([0 * a.hop[i], 0 * a.hop[i], a.hop[i]], 1) if not a.on else None
            hc = np.einsum("nij,j->ni", M @ np.linalg.inv(a.B["head"]["rest"]), np.append(a.head_c, 1))[:, :3]
            hid = [f for f in F if anim.evaluate(a.rig, "hide_render", int(f), 1, 0.0) > 0.5]
            foot = base if base is not None else hc - (0, 0, 0.75 * a.h)
            out["who"][a.aid] = dict(h=a.h, head=hc.round(3).tolist(), foot=np.asarray(foot).round(3).tolist(), w=float(a.info["torso_w"]), hidden=[int(f) for f in hid])
        self.near = slim.nearest(out)
        q = Path(__file__).resolve().parents[1] / "build" / "10"
        q.mkdir(parents=True, exist_ok=True)
        whole = all(k in self.o for k in shots.shot(self.shot.id).asset_ids if k.startswith("CRD_"))
        (q / f"track_{self.shot.id}{'' if whole else '_part'}.json").write_text(json.dumps(out))      # a sketch without the villagers (09's tools) must not replace the real one

    def show(self, aid, a=None, b=None):
        """Visible only from a to b (inclusive)."""
        o = self.o[aid] if isinstance(aid, str) else aid
        late = a is not None and a > self.first
        anim.show(o, self.first, not late)                     # a single key would hold for the whole shot, backwards too
        if late:
            anim.show(o, a, True)
        if b is not None and b < self.last:
            anim.show(o, b + 1, False)

    def clone(self, aid, tag, dye=None, fur=True, light=None):
        """A further copy of a crowd member with its own action and face. Returns its name, which actor() understands. dye: a colour of CANDY for its clothes. fur=False: no hairs, for people who never come nearer than about 9 m."""
        name = f"{aid}{tag}"
        src = self.light(aid) if (slim.is_far(self.shot.id, name) if light is None else light) else self.fetch(aid)      # light=True: somebody for Cast.far
        fur = fur and getattr(self, "furry", True)              # C.furry = False: from here on copies without hairs (memory: contract section 11)
        old = [src] + [o for o in src.children_recursive if fur or o.type != "CURVES"]
        new = {}
        for o in old:
            c = o.copy()
            c.name = o.name.replace(aid, name, 1) if aid in o.name else f"{name}_{o.name}"
            if o.data is not None and o.type in {"MESH", "CURVES"}:
                c.data = o.data.copy() if o.type == "CURVES" or o.data.shape_keys else o.data
            c.animation_data_clear()
            if o.type == "MESH" and c.data.shape_keys:
                c.data.shape_keys.animation_data_clear()
            new[o] = c
        for o, c in new.items():
            for col in o.users_collection:
                _link_like(col, o, c)
            if o.parent in new:
                c.parent, c.parent_type, c.parent_bone = new[o.parent], o.parent_type, o.parent_bone
                c.matrix_parent_inverse = o.matrix_parent_inverse.copy()
            for m in c.modifiers:
                for p in m.bl_rna.properties:
                    if p.type == "POINTER" and not p.is_readonly and getattr(m, p.identifier, None) in new:
                        setattr(m, p.identifier, new[getattr(m, p.identifier)])
                if m.type == "NODES":                          # Blender 5.2: the inputs are in m.properties.inputs, no longer m["Socket_2"]. The fur ("follow") has none
                    ins = getattr(getattr(m, "properties", None), "inputs", None)
                    for q in ins.bl_rna.properties if ins is not None else ():
                        v = getattr(ins, q.identifier, None)
                        if isinstance(getattr(v, "value", None), bpy.types.Object) and v.value in new:
                            v.value = new[v.value]
            if o.type == "CURVES" and getattr(o.data, "surface", None) in new:
                c.data.surface = new[o.data.surface]
            if o.type == "ARMATURE":
                for pb in c.pose.bones:
                    for k in pb.constraints:
                        if getattr(k, "target", None) in new:
                            k.target = new[k.target]
                        if getattr(k, "pole_target", None) in new:
                            k.pole_target = new[k.pole_target]
            for k in c.constraints:
                if getattr(k, "target", None) in new:
                    k.target = new[k.target]
        r = new[src]
        r["film_root"] = aid
        self.o[name] = r
        if dye:
            globals()["dye"](r, dye)
        return name

    def fetch(self, aid):
        """The rig of a villager, as a source for copies: loaded now if the shot does not bring them along (core/shots.py). finish() hides the source itself."""
        if aid not in self.o:
            self.o[aid] = assets.load(aid, "mid", parent=self.scene.collection).root
        return self.o[aid]

    def light(self, aid):
        """The rig of 04's light version of a villager, loaded once, for copies that never come nearer than slim.FAR metres (assets/10/near.json). As long as 04 has not built it: the usual one."""
        k = f"{aid}@{LIGHT}"
        if k not in self.o:
            if not assets.built_path(aid, LIGHT).exists():
                return self.fetch(aid)
            keep = bpy.data.collections.get(aid)
            got = assets.load(aid, LIGHT, parent=self.scene.collection)
            if keep:                                            # load() renames the collection of the same name: give both a clear one
                got.collection.name, keep.name = k, aid
            got.root.name = k
            self.o[k] = got.root
        return self.o[k]

    def far(self, names, places, tag="far"):
        """People for the distance as real instances. `names` are clones who act round the origin (0, 0); they leave the scene and stand once at every place (x, y, yaw in degrees), or (x, y, yaw, z) on a roof. Call it before finish()."""
        col = bpy.data.collections.new(f"L10_{tag}_{self.shot.id}")
        for k in names:
            r = self.o[k]
            for o in [r] + list(r.children_recursive):
                for c in list(o.users_collection):
                    c.objects.unlink(o)
                col.objects.link(o)
        out = []
        for i, (x, y, yaw, *z) in enumerate(places):
            e = bpy.data.objects.new(f"{col.name}_{i}", None)
            e.instance_type, e.instance_collection = "COLLECTION", col
            e.location, e.rotation_euler = (x, y, z[0] if z else W.ground_z(x, y)), (0, 0, math.radians(yaw))
            e.empty_display_size = 0.1
            self.scene.collection.objects.link(e)
            out.append(e)
        self.distant = getattr(self, "distant", set()) | set(names)
        return out

    # ---- things
    def prop(self, aid):
        """A prop, or None when it is not in this shot."""
        return self.o.get(aid)

    def part(self, aid, name):
        """A single part of one of my own props: part("PRP_snowman", "nose")."""
        return next((c for c in self.o[aid].children_recursive if c.name.split(".")[0] == f"{aid}_{name}"), None) if aid in self.o else None

    def copy_prop(self, aid, tag):
        """A second one of the same prop (linked mesh)."""
        src = self.o[aid]
        new = {}
        for o in [src] + list(src.children_recursive):
            c = o.copy()
            c.animation_data_clear()
            for k in list(c.constraints):
                c.constraints.remove(k)
            c.name = f"{o.name}_{tag}"
            for col in o.users_collection:
                _link_like(col, o, c)
            new[o] = c
        for o, c in new.items():
            if o.parent in new:
                c.parent = new[o.parent]
        return new[src]

    def level(self, ob, first, P, yaw=0.0, pitch=0.0, roll=0.0, unwrap=True):
        """Bake a prop: P (n, 3) or a function or Track of the frame, angles in degrees (numbers, arrays or functions). pitch lifts its front (-Y), roll leans to its left (+X down)."""
        last = self.last + 1 if callable(P) else first + len(P) - 1
        F = np.arange(first, last + 1)
        g = lambda v: np.array([v(f) for f in F], float) if callable(v) else np.broadcast_to(np.asarray(v, float), (len(F),))
        X = np.array([P(f) for f in F], float) if callable(P) else np.asarray(P, float)
        e = np.radians(np.stack([-g(pitch), g(roll), g(yaw)], 1))
        ob.rotation_mode = "XYZ"
        for i in range(3):
            anim.bake(ob, "location", i, first, X[:, i])
            anim.bake(ob, "rotation_euler", i, first, np.unwrap(e[:, i]) if unwrap else e[:, i])
        return ob

    def matrices(self, ob, first, M):
        """Bake a prop from (n, 4, 4)."""
        ob.rotation_mode = "XYZ"
        e = mo.mats_to_euler(M[:, :3, :3])
        for i in range(3):
            anim.bake(ob, "location", i, first, M[:, i, 3])
            anim.bake(ob, "rotation_euler", i, first, e[:, i])
        return ob

    def held(self, ob, a, side, first=None, last=None, rot=(0, 0, 0), at=None):
        """Glued to the paw. If 04 or 07 have an ATT_ empty for it, that decides."""
        rig = a.rig
        att = next((c for c in rig.children_recursive if c.type == "EMPTY" and c.name.split(".")[0] == f"ATT_{ob.get('film_root', ob.name)}"), None)
        if att is not None and at is None:
            k = ob.constraints.new("CHILD_OF")
            k.target, k.inverse_matrix, k.set_inverse_pending = att, Matrix.Identity(4), False
            f = first or self.first
            anim.keys(ob, "location", [(f, (0, 0, 0))], "CONSTANT")
            anim.keys(ob, "rotation_euler", [(f, (0, 0, 0))], "CONSTANT")
            anim.keys(ob, f'constraints["{k.name}"].influence', ([(f - 1, 0.0)] if f > 1 else []) + [(f, 1.0)] + ([(last + 1, 0.0)] if last else []), "CONSTANT")
            return k
        return anim.hold(ob, rig, f"hand.{side}", first or self.first, last, at=at, rot=rot)

    def rope(self, rope, a, side="R"):
        """My sledge rope (1 m along +Y) from where it is fixed to somebody's paw."""
        rope.hide_render = False
        k = rope.constraints.new("STRETCH_TO")
        k.target, k.subtarget, k.rest_length, k.keep_axis = a.rig, f"hand.{side}", 1.0, "PLANE_Z"
        k.volume = "NO_VOLUME"

    # ---- sounds
    def cue(self, frame, name, pos, strength=0.5, **kw):
        if self.first <= frame <= self.last:
            cues.add(frame, name, pos=tuple(pos), strength=strength, **kw)

    def steps(self, a, name=None, strength=None, first=None, last=None, every=1):
        """Footfalls of one actor as cues. Small ones are quiet, bears are heavy; on the ice there is no cue here."""
        heavy = a.h > 1.6
        name = name or ("heavy_step" if heavy else "footstep_snow")
        s = strength if strength is not None else 0.16 + 0.30 * a.h / 2.2
        for i, (f, _, p) in enumerate(a.footfalls(first, last)):
            if i % every == 0 and self.first <= f <= self.last:
                cues.add(f, name, pos=p, strength=s, who=a.aid)


# ====================================================================================================== moves the motion library does not have
def toss(p0, f0, p1, f1, g=9.81, up=None):
    """A throw: exact parabola from p0 on f0 to p1 on f1 (function of the frame). up: height of the top above the higher end, instead of real gravity."""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    T = f1 - f0
    h = g * (T / 24) ** 2 / 8 if up is None else up

    def at(f):
        t = np.clip((f - f0) / T, 0, 1)
        q = p0 + (p1 - p0) * t
        q[2] += 4 * h * t * (1 - t)
        return q
    return at


def lerp_track(a, b, f0, f1):
    """From one track to another between two frames."""
    g = lambda t, f: np.asarray(t(f) if callable(t) else t, float)

    def at(f):
        k = float(smooth((f - f0) / max(1e-6, f1 - f0)))
        return g(a, f) * (1 - k) + g(b, f) * k
    return at


def put(a, frames_pos, yaw=None):
    """Set the place of an actor on every frame: fn(frame) -> (x, y, z)."""
    a.base[:] = np.array([frames_pos(f) for f in a.F], float)
    if yaw is not None:
        a.yaw[:] = np.unwrap(np.array([yaw(f) for f in a.F], float), period=360)


def sit(a, f0=None, f1=None, sink=0.075, legs=None, move=8):
    """Sit on the place where the actor stands (his pos is the seat). Outside f0 to f1 he stands on it."""
    p = dict(legs or {"leg.L": (82, 6, 0), "leg.R": (76, 8, 0), "knee.L": 74, "knee.R": 62, "ankles": 4})
    down = -(a.hip_z / a.h - sink)
    a.has_ground = False
    s, e = f0 is None or f0 <= a.first, f1 is None or f1 >= a.last
    p["body"] = (0, 0, down)
    a.tweak(a.f0 if s else f0, p, move, "soft", overlap=0)
    a.air("LR", a.f0 if s else f0 - move, a.f1 + 9 if e else f1 + move, blend=move)
    if not e:
        a.tweak(f1 + move, {"body": (0, 0, 0)}, move, "pop", overlap=0)
    return a


def swing_legs(a, f0=None, f1=None, every=34, size=16):
    """Dangling legs that swing, not together."""
    r = a.rnd.uniform(0, 6)
    for s, ph, k in (("L", r, 1.0), ("R", r + 2.3, 1.13)):
        w = 2 * math.pi * a.F / (every * k) + ph
        a.add(f"knee.{s}", size * np.sin(w), f0, f1, 12)
        a.add(f"leg.{s}", 0.18 * size * np.sin(w + 0.6), f0, f1, 12)


def skate(a, f0, f1, way, push=34, phase=0.0, face="along", stroke=1.0, crouch=0.045, bend=14, arms="swing", lean=1.0, sway=1.0, fade=8, ground=True, turn_lean=1.0):
    """Skating: the body follows way(frame) -> (x, y), the feet travel with it. push: frames for one push with each foot; the left foot pushes off on f0 + n * push.
    stroke 0 = just glide on both feet. arms: swing, back (hands on the back), out (balance), free (leave them to me)."""
    a.travel(f0, f1, way, face=face, ground=ground)
    F, h, n = a.F, a.h, a.n
    leg = sum(a.leg["L"])
    crouch = crouch * min(1.0, leg / (0.20 * h))              # penguins have no knees to speak of
    w = a.window(f0 if f0 > a.first else None, f1 if f1 < a.last else None, fade)
    c = (F - f0) / push - phase
    out = getattr(a, "skating", None) or {s: dict(w=np.zeros(n), out=np.zeros(n), fwd=np.zeros(n), lift=np.zeros(n), pitch=np.zeros(n), toe=np.zeros(n)) for s in "LR"}
    for s, off in (("L", 0.0), ("R", 0.5)):
        u = (c - off) % 1.0
        p = np.where(u < 0.24, smooth(u / 0.24), np.where(u < 0.62, 1 - smooth((u - 0.24) / 0.38), 0.0))          # out and back
        lift = np.where((u >= 0.20) & (u < 0.62), np.sin(np.pi * np.clip((u - 0.20) / 0.42, 0, 1)), 0.0)
        k = stroke * leg
        q = out[s]
        q["w"] = np.maximum(q["w"], w)
        q["out"] = q["out"] * (1 - w) + w * 0.42 * k * p
        q["fwd"] = q["fwd"] * (1 - w) + w * (0.05 * leg - 0.72 * k * p * np.where(u < 0.24, 0.65, 1.0))
        q["lift"] = q["lift"] * (1 - w) + w * 0.26 * k * lift
        q["pitch"] = q["pitch"] * (1 - w) + w * 40 * stroke * lift
        q["toe"] = q["toe"] * (1 - w) + w * (5 + 24 * p * stroke)
    a.skating = out
    def path(side):
        def fn(f):                                         # called in solve(), when the way of the body is final
            i, q, x0 = a.i(f), out[side], SIDE[side]
            r = rad(a.yaw[i])
            x, y = x0 * (a.hip_x + q["out"][i]), -q["fwd"][i]
            p = a.base[i] + (x * math.cos(r) - y * math.sin(r), x * math.sin(r) + y * math.cos(r), q["lift"][i] + a.hop[i])
            return p, a.yaw[i] + x0 * q["toe"][i], q["pitch"][i]
        return fn
    a.ride(f0, f1, fade)
    for s in "LR":
        a.foot_track(s, f0, f1, path(s), blend=fade)
    # the body: over the gliding foot, low while pushing, into the curve
    side = np.sin(2 * np.pi * (c - 0.05))                                 # + while he stands on the right foot (the left one is pushing)
    dip = 0.5 + 0.5 * np.cos(4 * np.pi * (c - 0.06))
    st = stroke * sway
    v = np.linalg.norm(np.gradient(mo.gauss(a.base[:, :2], 1.5), axis=0), axis=1) * 24
    turn = np.radians(np.gradient(mo.gauss(np.unwrap(a.yaw, period=360), 3.0))) * 24                            # rad/s, + = to his left
    into = np.clip(np.degrees(np.arctan(v * turn / 9.81)), -26, 26) * turn_lean * lean * w
    a.tilt = a.tilt + np.stack([0 * into, into], 1)
    a.hop += a.hip_x * np.abs(np.sin(np.radians(into)))                  # he leans over the edge of the inner foot, not through the ice
    add = lambda name, x: a.layers.__setitem__(name, a.layers.get(name, 0) + np.asarray(x) * w[:, None])
    Z = 0 * F
    add("body", np.stack([-0.05 * side * st, Z, -crouch * (0.6 + 0.8 * dip * stroke)], 1))
    add("hips", np.stack([Z + 0.45 * bend, 9 * side * st, -5 * side * st], 1))
    add("torso", np.stack([Z + 0.75 * bend + 4 * dip * stroke, -12 * side * st, 6 * side * st], 1))
    add("head", np.stack([Z - 0.95 * bend, 5 * side * st, 0 * Z], 1))
    if arms == "swing":
        for s in "LR":
            x = SIDE[s] * side
            add(f"arm.{s}", np.stack([30 * x * st, 26 + 14 * np.abs(side), Z], 1))
            add(f"elbow.{s}", np.stack([12 + 14 * np.maximum(x, 0), Z, Z], 1))
    elif arms == "out":
        for s in "LR":
            add(f"arm.{s}", np.stack([-8 + 8 * SIDE[s] * side, 58 + 8 * SIDE[s] * side, Z], 1))
            add(f"wrist.{s}", np.stack([Z - 14, Z, Z], 1))
    elif arms == "back":
        for s in "LR":
            add(f"arm.{s}", np.stack([Z - 34, Z - 6, Z], 1))
            add(f"elbow.{s}", np.stack([Z + 46, Z, Z], 1))
    a.push_frames = [f0 + (i * 0.5 + phase) * push for i in range(int(2 * (f1 - f0) / push) + 1)]
    return a


def free_foot(a, side, keys):
    """After skate(): a foot does something of its own while the body glides. keys: [(frame, (outward, forward, up) metres from its place under the body, heel up, toe out, frames of moving, style)]; None instead of the place = back to skating."""
    q = a.skating[side]
    w, v = np.zeros(a.n), np.zeros((a.n, 5))
    for key in keys:
        f, to, heel, toe, move, style = (tuple(key) + (0, 7, 5, "soft")[len(key) - 2:])[:6]
        k = mo.step_curve(a.F - f, move, style)
        if to is None:
            w = w * (1 - k)
        else:
            v = v * (1 - k)[:, None] + np.array((*to, heel, toe), float) * k[:, None]
            w = w * (1 - k) + k
    for i, n in enumerate(("out", "fwd", "lift", "pitch", "toe")):
        q[n][:] = q[n] * (1 - w) + v[:, i] * w
    return a


def belly(a, f0, f1, move=5):
    """Lies on the belly (penguins): tips forward about the feet, legs straight out behind, flippers out."""
    a.lean(f0, forward=84, move=move, style="slam")
    a.lean(f1 + 8, forward=0, move=9, style="soft")
    w = np.minimum(smooth((a.F - f0 + move) / move), 1 - smooth((a.F - f1) / 9))
    a.hop += 0.20 * a.h * w
    a.air("LR", f0 - move, f1 + 6, blend=4)
    a.tweak(f0, {"legs": (-14, 10, 0), "knees": 4, "ankles": -58, "head": (-42, 0, 0), "neck": (-16, 0, 0), "torso": (-10, 0, 0), "arms": (10, 74, 0), "elbows": 8}, move, "pop", overlap=0.3)
    a.tweak(f1 + 8, {"legs": 0, "knees": 0, "ankles": 0, "head": 0, "neck": 0, "torso": 0, "arms": (4, -20, 0), "elbows": 20}, 9, "soft", overlap=0.3)
    return a


# ====================================================================================================== poses and acts for a crowd
P_ = mo.POSES
POSES = {
    "fold": {"body": (-0.015, 0.0, -0.014), "hips": (-3, -5, -5), "torso": (-7, 3, 5), "head": (3, 0, -4), "arm.L": (34, -20, 0), "elbow.L": 104, "arm.R": (30, -26, 0), "elbow.R": 98, "wrists": (14, 0, 0)},
    "hug_self": {"body": (0, 0, -0.022), "hips": (5, 0, 3), "torso": (11, 0, -3), "head": (8, 0, 6), "arm.L": (46, -34, 0), "elbow.L": 112, "arm.R": (40, -36, 0), "elbow.R": 106, "shoulders": (8, 8, 0), "ears": (-14, 14, 0)},
    "hands_back": {"body": (0, -0.012, -0.008), "hips": (-5, 0, 3), "torso": (-9, 0, -3), "arm.L": (-34, -12, 0), "elbow.L": 44, "arm.R": (-30, -14, 0), "elbow.R": 52, "head": (-3, 4, 3)},
    "clasp": {"body": (0, 0, -0.012), "hips": (0, 3, 3), "torso": (2, -2, -4), "arm.L": (38, -30, 0), "elbow.L": 86, "arm.R": (34, -34, 0), "elbow.R": 92, "head": (2, 0, 7), "grips": 0.6},
    "hands_to_mouth": {"body": (0, -0.012, -0.018), "hips": (-3, 0, 0), "torso": (6, 0, 0), "arm.L": (58, -30, 0), "elbow.L": 124, "arm.R": (54, -32, 0), "elbow.R": 120, "shoulders": (6, 10, 0), "ears": (-10, 10, 0)},
    "carry": {"body": (0, -0.02, -0.02), "hips": (-5, 0, 0), "torso": (-9, 0, 0), "arms": (52, -8, 0), "elbows": 60, "wrists": (4, 0, 0), "grips": 0.2},
    "open": {"body": (0, 0.01, 0), "hips": (-5, 0, 4), "torso": (-14, 0, -5), "head": (-14, 0, 3), "arm.L": (10, 64, 0), "elbow.L": 20, "arm.R": (4, 52, 0), "elbow.R": 34, "grips": 0.0, "tail": (22, 0, 4)},
    "blown": {"body": (0, -0.06, -0.03), "hips": (-12, 0, 0), "torso": (-22, 0, 0), "head": (-8, 0, 0), "arm.L": (-26, 52, 0), "elbow.L": 22, "arm.R": (-18, 66, 0), "elbow.R": 36, "ears": (-44, 6, 0), "grips": 0.0, "tail": (-20, 0, -4)},
    "shade": {"hips": (0, 4, 4), "torso": (-10, 0, -5), "head": (-10, 0, 4), "arm.R": (62, 34, 0), "elbow.R": 118, "grip.R": 0.0, "arm.L": (-10, -16, 0), "elbow.L": 42},
    "hat_in_hands": {"body": (0, 0, -0.02), "hips": (3, 0, 0), "torso": (9, 0, 0), "head": (6, 0, 3), "arm.L": (30, -34, 0), "elbow.L": 76, "arm.R": (28, -36, 0), "elbow.R": 80, "grips": 0.7},
}
for _k, _v in POSES.items():
    P_.setdefault(_k, _v)                                       # so that a.pose("fold") works too

WATCH = ("relaxed", "hands_back", "clasp", "fold", "hug_self", "stand", "listen", "proud", "hands_on_hips", "shy")


def watch(a, f0, f1, target, head=0.62, change=70, poses=WATCH, glance=None, start=None):
    """Stand and look at something, like people do: change the pose every few seconds, look away for a moment, look back. glance: things to glance at."""
    r = a.rnd
    f = f0 + r.uniform(0, 0.6) * change
    p = start or r.choice(poses)
    q = P_[p] if isinstance(p, str) else p
    a.pose(max(f0, a.f0), mo.mirror(q) if r.random() < 0.5 else q, move=9, style="soft")
    a.look(max(f0, a.f0), target, head=head * r.uniform(0.8, 1.1))
    while f < f1 - 14:
        k = r.random()
        if k < 0.55:
            q = P_[r.choice(poses)]
            a.pose(f, mo.mirror(q) if r.random() < 0.5 else q, move=r.uniform(9, 17), style="soft")
        elif k < 0.80 and glance:
            a.look(f, r.choice(glance), head=0.5)
            a.look(min(f1, f + r.uniform(14, 30)), target, head=head)
        else:
            a.nod(f, count=1 + r.randint(0, 1), size=7)
        if r.random() < 0.35:
            s = r.choice("LR")
            a.step(s, f + 6, (r.uniform(0, 0.05) * a.h, r.uniform(-0.05, 0.07) * a.h), move=7, lift=0.03 * a.h)
        f += change * r.uniform(0.6, 1.4)
    return a


def triple(a, f0, f1, down=1, size=1.0):
    """The body hears a waltz: down on beat 1 (frames down + 48 n), up on 2 and 3. For people who only listen to it."""
    b = ((a.F - down) % 48) / 16.0
    z = np.interp(b, [0, 0.3, 1.0, 1.7, 2.3, 3.0], [-0.6, -1.0, 0.3, 0.6, 0.25, -0.6])
    side = np.cos(2 * math.pi * (a.F - down) / 96)
    Z = 0 * z
    a.add("body", np.stack([0.022 * side, Z, 0.024 * (z - 0.6)], 1) * size, f0, f1, 10)
    a.add("hips", np.stack([Z, Z, 4 * side], 1) * size, f0, f1, 10)
    a.add("torso", np.stack([-3 * z, 5 * side, -7 * np.roll(side, 2)], 1) * size, f0, f1, 10)
    a.add("head", np.stack([5 * np.roll(z, 3), Z, 7 * np.roll(side, 5)], 1) * size, f0, f1, 10)
    return a


def bounces(a, f0, f1, every=13.0, height=0.07, stand=4.0):
    """Hopping on the spot for joy: `stand` frames on the ground, then a real parabola, again and again. The feet do not slide. (motion.hops crouches so long between quick hops that nobody leaves the ground.)"""
    legs = sum(a.leg["L"])
    H = max(height, 0.045)
    T = max(every, stand + 2 * math.sqrt(2 * H / 9.81) * 24 * 0.8)
    n = max(1, int((f1 - f0) / T))
    for s in "LR":
        a._rooted(s)
    dip = min(0.035 * a.h, 0.30 * legs)
    k = np.zeros(a.n)
    for i in range(n):
        up, down = f0 + i * T, f0 + (i + 1) * T - stand
        q = np.clip((a.F - up) / (down - up), 0, 1)
        h = H * (0.82 + 0.36 * a.rnd.random())
        a.hop += h * 4 * q * (1 - q)
        for s in "LR":
            a._land(s, down + (0.0 if s == "L" else 0.6), a.spot(s, down), a.yaw[a.i(down)] + SIDE[s] * 9, move=down - up, lift=0.80 * h, peel=26, strike=-10)
        k += np.where((a.F > down) & (a.F < down + stand), np.sin(np.pi * np.clip((a.F - down) / stand, 0, 1)), 0)
    k += bump(a.F, f0 - 2, 5, 3) * (a.F <= f0 + 1)
    k = mo.gauss(k, 0.7)
    a.add("body", np.stack([0 * k, 0 * k, -dip / a.h * k], 1))
    a.add("torso", np.stack([7 * k - 2, 0 * k, 0 * k], 1), f0 - 3, f1)
    a.add("ears", np.stack([-16 * np.roll(k, 2), 0 * k, 0 * k], 1), f0 - 3, f1) if "ears" in a.layers else None
    return a


def hop_along(a, f0, f1, way, every=8.0, phase=0.0, face="along", end="stand", ground=True, height=1.0):
    """Penguins and owls (3 to 5 cm of leg) in a hurry: little hops with both feet along way(frame) -> (x, y)."""
    if way is not None:
        a.travel(f0, f1, way, face=face, ground=ground)
    start = f0 <= a.first
    for s in "LR":
        a._rooted(s)
        if start:
            a.contacts[s] = []
    if not start:
        phase = 0.0                                             # out of a stand the first hop begins when the way begins
        if end != "moving":                                     # and the last one comes down when the way ends
            every = (f1 - f0) / max(1, round((f1 - f0) / every))
    elif end != "moving":
        phase = ((f1 - f0) / every) % 1.0
    H = height * 0.8 * 9.81 * (every / 24) ** 2 / 8
    g0, g1 = (a.f0 - 1 if start else f0), (a.f1 + 1 if end == "moving" else f1)
    t = f0 + phase * every
    while t > g0 + every and start:
        t -= every
    hips = lambda f, s: a._base_at(f)[0][:2] + SIDE[s] * a.hip_x * np.array((math.cos(rad(a._base_at(f)[1])), math.sin(rad(a._base_at(f)[1]))))
    ts = np.arange(t, g1 + 0.01, every)
    for i, t in enumerate(ts):
        last = i == len(ts) - 1 and end != "moving"
        if not last:
            q = (a.F - t) / every
            a.hop += np.where((q >= 0) & (q < 1), H * 4 * q * (1 - q), 0)
        for s in "LR":
            if i == 0 and not start:
                continue
            at = max(t, f1 + 0.5) if last else t + 0.4          # the last time he lands where the body will come to rest, not where it is just now
            X = hips(at, s)
            a._land(s, t, (X[0], X[1], a.ground(X[0], X[1])), a._base_at(at if last else t)[1] + SIDE[s] * 8, off=math.inf if last else t + 0.8, move=every - 0.8, lift=0.9 * H, peel=20, strike=-12)
            if i == 1 and not start and len(a.contacts[s]) > 1:
                c = a.contacts[s][-2]                           # both feet leave the stand flat and with the body, or the heels creep up for eight frames and the toes are dragged for one
                c["peel"], c["off"] = 3.0, max(c["on"] + 0.5, f0 - 0.4)
    w = a.window(None if start else f0, None if end == "moving" else f1, 4)
    u = np.cos(2 * math.pi * (a.F - ts[0]) / every) * w
    a.add("torso", np.stack([4 * u, 0 * u, 3 * np.sin(math.pi * (a.F - ts[0]) / every) * w], 1))
    a.add("head", np.stack([-4 * np.roll(u, 1), 0 * u, 0 * u], 1))
    return a


def brace(a, f0, f1, way, start=True, stop=True):
    """Before he sets off he sinks and leans back, the ears go flat; when he stops the weight runs on, sinks and comes up again. The faster, the more; nobody takes exactly as long as the next."""
    F = np.arange(math.ceil(f0), math.floor(f1) + 1)
    P = np.array([way(f)[:2] for f in F], float)
    v = float(np.max(np.linalg.norm(np.diff(P, axis=0), axis=1))) * 24 / a.h if len(F) > 1 else 0.0
    k, slow = float(np.clip(0.30 * v, 0.25, 1.0)) * (0.8 + 0.3 * a.v.energy), (0.85 + 0.35 * a.weight) * a.v.tempo
    dip = min(0.050, 0.20 * sum(a.leg["L"]) / a.h)
    if start and f0 > a.first:
        b = bump(a.F, f0 - 3 * slow, 6 * slow, 5 * slow) * k
        a.add("body", np.stack([0 * b, -0.35 * dip * b, -dip * b], 1))
        a.add("torso", np.stack([-7 * b, 0 * b, 0 * b], 1))
        a.add("head", np.stack([4 * np.roll(b, 2), 0 * b, 0 * b], 1))
        a.add("arms", np.stack([-16 * np.roll(b, 1), 5 * b, 0 * b], 1))
    if stop and f1 < a.last:
        b, c = bump(a.F, f1 + 2 * slow, 5 * slow, 7 * slow) * k, bump(a.F, f1 + 11 * slow, 7 * slow, 9 * slow) * k
        a.add("body", np.stack([0 * b, 0.45 * dip * b, -0.9 * dip * b + 0.15 * dip * c], 1))
        a.add("torso", np.stack([9 * b - 3.5 * c, 0 * b, 0 * b], 1))
        a.add("head", np.stack([-5 * b + 5 * np.roll(b, 3) - 1.5 * c, 0 * b, 0 * b], 1))
        a.add("arms", np.stack([13 * np.roll(b, 2) - 5 * np.roll(c, 2), 4 * b, 0 * b], 1))
    return a


def go(a, f0, f1, way, gait="walk", cycle=None, end=None, face="along", **kw):
    """Walk, or hop along where the legs are too short for steps."""
    if way is not None and isinstance(a, Folk):
        brace(a, f0, f1, way, start=kw.get("start") not in ("moving", "join"), stop=end not in ("moving", "join"))
    if sum(a.leg["L"]) < 0.06:
        return hop_along(a, f0, f1, way, every=(8.0 if a.h < 0.62 else 9.0) * (0.91 + 0.18 * a.v.phase), phase=kw.get("phase", a.v.phase), end=end or ("moving" if f1 >= a.last else "stand"), face=face)
    a.walk(f0, f1, way, gait=gait, cycle=cycle, end=end, face=face, **kw)
    return let_go(a, f0, f1, stood=kw.get("start") != "moving" and f0 > a.first)


def let_go(a, f0, f1, stood=True):
    """After walk() out of a stand. A step that would come down before the way has really begun is left out (he would stamp on the spot, both feet in the air); the first foot leaves the ground when the way begins,
    the other as soon as the body is further away than the leg is long, instead of being dragged until its turn comes."""
    legs, ball = sum(a.leg["L"]), abs(a.ball["L"])
    old = {}
    for s in "LR" if stood else "":
        C = a.contacts[s]
        k = max((i for i, c in enumerate(C) if c["on"] < f0 - 1), default=None)
        if k is None:
            continue
        while k + 2 < len(C) and C[k + 1]["on"] < f0 + 3.5:
            del C[k + 1]
        if k + 1 < len(C) and C[k + 1]["on"] <= f1 + 12:
            old[s] = (C[k], C[k + 1])
    for n, s in enumerate(sorted(old, key=lambda s: old[s][1]["on"])):
        c, d = old[s]
        c["off"] = max(c["off"], min(f0 - 0.5 + 40 * n, d["on"] - 3.0))
        c["peel"] = min(c["peel"], 14.0)
    for s in "LR":
        for c in a.contacts[s]:
            t0 = max(c["on"], f0 - 1)
            reach = 0.32 * legs + 0.3 * ball if stood and c["on"] < f0 else 0.55 * legs + 0.4 * ball      # out of a stand early, in full stride as late as the leg allows
            if c["on"] > f1 or c["off"] <= t0:
                continue
            for t in np.arange(t0, min(c["off"], f1 + 12) + 0.01, 0.5):
                P, y = a._base_at(t)
                h = np.asarray(P[:2]) + SIDE[s] * a.hip_x * np.array((math.cos(rad(y)), math.sin(rad(y))))
                if np.linalg.norm(h - c["pos"][:2]) > reach:
                    if c["off"] != math.inf or t < f1 - 1:
                        c["off"] = max(c["on"] + 0.5, t)
                    break
        if s in old:                                            # higher, so that the toes come clear of the snow
            old[s][0]["lift"] = max(1.7 * old[s][0]["lift"], 0.09 * a.h)
    return a


def arrive(mark, yaw, dist, speed, at, curve=0.0, brake=5.0):
    """way(frame) -> (x, y): comes `dist`-ish metres from behind (opposite to yaw, degrees), slows down and stands on the mark about `at`."""
    d, n = turned(yaw, 1.0)[:2], turned(yaw, 0.0, 1.0)[:2]
    m = np.asarray(mark, float)[:2]

    def way(f):
        r = speed * brake * math.log1p(math.exp(min(50.0, (at - f) / brake)))
        r = 0.0 if f > at + 3.5 * brake else r - speed * brake * math.log1p(math.exp(-3.5))
        r = max(r, 0.0)
        return tuple(m - d * r + n * curve * r * r)
    return way


def waltz_feet(a, down, periods=(16.0, 8.0)):
    """Steps for a dancer of C.couple(): one step a beat, for short legs two. A foot stands still while it stands, and it stands no longer than leg and turn allow; the rest of the beat is a small leap.
    Penguins and owls (3 to 5 cm of leg) cannot step that far: they bounce on both feet like a ball, twice a beat. The left foot lands on `down`. mo.waltz() keeps body, arms and head."""
    legs, ball = sum(a.leg["L"]), abs(a.ball["L"])
    reach = min(0.82 * legs + 0.6 * ball, 1.9 * legs)
    P = np.stack([a.base[:, 0], a.base[:, 1]], 1)
    Y = np.unwrap(a.yaw, period=360)
    at = lambda t: (np.array([np.interp(t, a.F, P[:, 0]), np.interp(t, a.F, P[:, 1])]), float(np.interp(t, a.F, Y)))

    def hip(t, s, wide=1.0):
        p, y = at(t)
        r = rad(y)
        return p + SIDE[s] * a.hip_x * wide * np.array((math.cos(r), math.sin(r)))

    def plan(T):
        out = []
        for n in range(int(math.floor((a.f0 - down) / T)) - 2, int(math.ceil((a.f1 - down) / T)) + 2):
            s, t = "LR"[n % 2], down + n * T
            h0, y0, d = hip(t, s), at(t)[1], 2.0
            while d < 1.3 * T and np.linalg.norm(hip(t + d + 0.5, s) - h0) < reach and abs(at(t + d + 0.5)[1] - y0) < 50:
                d += 0.5
            out.append((t, s, d))
        return out
    for T in periods:
        steps = plan(T)
        gap = max(T - d for _, _, d in steps)
        if gap <= (6.1 if T > 10 else 4.6):
            break
    ball_mode = legs < 0.06 or gap > 4.6 and T < 10
    k = 0.0 if ball_mode else min(1.0, legs / (0.15 * a.h))     # short legs cannot sink as deep as the others
    if k < 1:
        for n in ("body", "hips"):
            a.layers[n] = np.asarray(a.layers.get(n, 0)) * k
    if ball_mode:
        a.contacts = {"L": [], "R": []}
        big = lambda n: 1.25 if n % 6 == 0 else 0.9             # the highest one on beat 1
        a.hop[:] = 0
        for n in range(int(math.floor((a.f0 - down) / T)) - 1, int(math.ceil((a.f1 - down) / T)) + 2):
            t = down + n * T
            H = big(n) * 9.81 * (T / 24) ** 2 / 8
            q = (a.F - t) / T
            a.hop += np.where((q >= 0) & (q < 1), H * 4 * q * (1 - q), 0)
            for s in "LR":
                X = hip(t + 0.4, s, 0.95)
                a._land(s, t, (X[0], X[1], a.ground(X[0], X[1])), at(t)[1] + SIDE[s] * 8, off=t + 0.8, move=T - 0.8, lift=0.92 * H, peel=20, strike=-12)
        u = np.cos(2 * math.pi * (a.F - down) / T)               # squash on the ground, stretch in the air
        a.add("torso", np.stack([4 * u, 0 * u, 0 * u], 1))
        a.add("head", np.stack([-5 * np.roll(u, 1), 0 * u, 0 * u], 1))
        a.beat_steps, a.leap = T, T
        return a
    a.contacts = {"L": [], "R": []}
    a.hop[:] = 0
    off = {}
    for i, (t, s, d) in enumerate(steps):
        m = t + 0.48 * d
        X = hip(m, s, 0.95)
        a._land(s, t, (X[0], X[1], a.ground(X[0], X[1])), at(m)[1] + SIDE[s] * 6, off=t + d, move=max(1.5, t - off.get(s, t - T)), lift=(0.030 if T > 10 else 0.045) * a.h, peel=24, strike=4)
        off[s] = t + d
        g = T - d
        if g > 0.4 and i + 1 < len(steps):
            q = np.clip((a.F - t - d) / g, 0, 1)
            a.hop += 1.3 * 9.81 * (g / 24) ** 2 / 8 * 4 * q * (1 - q)
    if T < 10:                                                  # quick feet: the body feels them a little
        z = np.cos(2 * math.pi * (a.F - down) / T)
        a.add("body", np.stack([0 * z, 0 * z, -0.006 * k * z], 1))
    a.beat_steps, a.leap = T, gap
    return a


def on_the_square(C, who, energy=0.8, at=None, **kw):
    """Somebody on his mark of stage.SQUARE_SPOTS, facing the tree, each turned a little differently."""
    x, y = at or stage.SQUARE_SPOTS[who]
    a = C.actor(who, (x, y), deg(W.yaw_to((x, y), W.TREE)), **kw)
    a.yaw[:] += 16 * (a.v.phase - 0.5)
    a.energy = energy * a.v.energy
    return a


def on_crate(C, a):
    """Hoot on his crate (PRP_podium), wherever he stands on the first frame."""
    from core import allow
    a.base[:, 2] = stage.PODIUM
    a.ground = lambda u, w, z=stage.PODIUM: np.full(np.shape(u), z) if np.ndim(u) else z
    allow.add("foot_float", C.first, C.last, "stands on his crate", who=a.aid)
    pod = C.prop("PRP_podium")
    if pod is not None:
        anim.keys(pod, "location", [(C.first, (a.base[0, 0], a.base[0, 1], 0))], "CONSTANT")
        anim.keys(pod, "rotation_euler", [(C.first, (0, 0, math.radians(4)))], "CONSTANT")
        C.used.add("PRP_podium")


def singing(a, f0, f1, beat=48, amount=1.0):
    """Mouth and breath of a carol: two to four syllables a bar, not the same ones as the neighbour."""
    r = a.rnd
    f = f0 + r.uniform(0, 8)
    while f < f1:
        d = r.choice((16, 16, 32, 24))
        o = r.uniform(0.35, 0.8) * amount
        a.face(f, mouth_open=o, mouth_o=r.uniform(0.0, 0.55), move=4)
        a.face(f + d * 0.72, mouth_open=0.10, mouth_o=0.0, move=5)
        f += d
    a.face(f1, mouth_open=0.0, mouth_o=0.0, move=6)
    return a


def sway(a, f0, f1, every=96, size=1.0, phase=0.0):
    """Rocking from foot to foot with the music (every = frames for left and right)."""
    w = 2 * math.pi * ((a.F - (a.f0 if f0 is None else f0)) / every + phase)
    s = np.sin(w)
    Z = 0 * s
    a.add("body", np.stack([0.030 * s, Z, -0.008 * np.abs(s)], 1) * size, f0, f1, 10)
    a.add("hips", np.stack([Z, Z, 5 * s], 1) * size, f0, f1, 10)
    a.add("torso", np.stack([Z, 3 * np.roll(s, 3), -9 * np.roll(s, 2)], 1) * size, f0, f1, 10)
    a.add("head", np.stack([Z, Z, 8 * np.roll(s, 6)], 1) * size, f0, f1, 10)
    return a


def act(a, what, f0, f1, target=None, **kw):
    """One thing somebody in a crowd does between two frames. Everybody does it in his own time and size."""
    v, r = a.v, a.rnd
    s = v.side
    o = "R" if s == "L" else "L"
    if what == "clap":
        a.pose(f0, "clasp", move=8, style="soft")
        a.clap(f0, f1, every=max(6, round(kw.get("every", 9) * v.tempo)))
    elif what == "cheer":
        ev, hop = kw.get("every", 15 * v.tempo), kw.get("hop", 0.06 * v.energy)
        a.cheer(f0, f1, every=ev, hop=0, phase=kw.get("phase", 0.3 * v.phase))
        if isinstance(a, Folk) and v.phase < 0.65:              # two of three with open hands, the others with fists
            a.hand("LR", f0 + 6, "splay", 4, "pop")
            a.hand("LR", f1 + 6, "rest", 8)
        if hop:
            bounces(a, f0 + 7, f1, every=ev, height=hop * a.h)
    elif what == "wave":
        a.wave(s, f0, f1, every=round(9.5 * v.tempo), height=r.uniform(0.9, 1.25))
    elif what == "hops":
        bounces(a, f0, f1, every=13 * v.tempo, height=kw.get("height", 0.08 * v.energy) * a.h)
    elif what == "laugh":
        a.mood(f0, "delighted")
        a.laugh(f0, f1, every=round(7 * v.tempo), size=v.energy)
        a.tweak(f0 + 4, {"torso": (12, 0, 4 * SIDE[s]), f"arm.{s}": (40, -30, 0), f"elbow.{s}": 100, "head": (-8, 0, 0)}, 7, "pop")
        if isinstance(a, Folk):
            a.hand(s, f0 + 4, "open", 5)
    elif what == "point":
        a.pose(f0, P_["point.R"] if s == "R" else mo.mirror(P_["point.R"]), move=6, style="pop")
        if target is not None:
            a.paw(s, f0 + 1, at=(0.15, 0.9, 0.55), space="chest", move=6, style="soft")
            a.paw(s, f1, space="free", move=9)
        a.tweak(f1, {f"arm.{s}": mo.STAND[f"arm.{s}"], f"elbow.{s}": 22, f"grip.{s}": 0.25, f"index.{s}": 0}, 9, "soft")
    elif what == "cold":
        a.pose(f0, "hug_self", move=8, style="soft")
        q = np.sin(2 * math.pi * (a.F - f0) / (7 * v.tempo))
        a.add("arm.L", np.stack([5 * q, 0 * q, 0 * q], 1), f0, f1)
        a.add("arm.R", np.stack([-5 * q, 0 * q, 0 * q], 1), f0, f1)
        f = f0 + 6
        while f < f1 - 10:                                      # stamping
            a.step(s, f + 5, (0, 0), move=5, lift=0.07 * a.h, peel=6, strike=2)
            s, f = ("R" if s == "L" else "L"), f + r.uniform(9, 15)
    elif what == "chat":
        a.look(f0, target, head=0.75)
        f = f0 + r.uniform(0, 12)
        while f < f1 - 8:
            k = r.random()
            if k < 0.5:
                h = r.choice("LR")
                a.tweak(f, {f"arm.{h}": (r.uniform(24, 46), r.uniform(-14, 12), 0), f"elbow.{h}": r.uniform(70, 96), f"wrist.{h}": (-24, 0, 0), f"grip.{h}": 0.0, "torso": (r.uniform(-4, 6), 6 * SIDE[h], 4 * SIDE[h])}, 6, "pop")
                if isinstance(a, Folk):                         # the palm turns up while he explains
                    a.palm(h, f - 3, f + 11, face=(0.1, 0.2, 1.0), fingers=(0.5, 0.9, 0.2), blend=6, k=0.8)
                a.tweak(f + r.uniform(12, 20), {f"arm.{h}": (8, -24, 0), f"elbow.{h}": 34, f"wrist.{h}": (8, 0, 0), f"grip.{h}": 0.25, "torso": (0, 0, 0)}, 9, "soft")
            elif k < 0.8:
                a.nod(f, count=2, size=9)
            else:
                a.laugh(f, f + 20, size=0.7)
            f += r.uniform(18, 34)
    elif what == "sway":
        sway(a, f0, f1, every=96, size=v.energy, phase=v.phase * 0.12)
    elif what == "shade":
        a.pose(f0, P_["shade"] if s == "R" else mo.mirror(P_["shade"]), move=7, style="pop")
    else:
        raise ValueError(f"act(): unknown '{what}'")
    return a


SLOW = (("CRD_01", "CRD_08", 6), ("CRD_04", "CRD_12", 38), ("CRD_05", "CRD_02", 72), ("CRD_06", "CRD_09", -24), ("CRD_03", "CRD_07", -55), ("CRD_11", "CRD_10", -84), ("CHR_fergus", "CHR_hazel", 104), ("CRD_18", "CRD_15", -112))


def slow_place(n, f):
    """Middle of the slow couple n of SLOW on film frame f, f2689 to f3216 without a jump: a third of the speed of SH120, two lanes."""
    r, v = ((11.2, 0.055), (15.3, 0.042))[n % 2]
    return stage.ring(r + 0.15 * math.sin(f / 61.0 + n), SLOW[n][2] + v * (f - 2689))


def slow_couples(C, only=None):
    """The last dance (SH140, SH150, SH150B): cheek to cheek, one turn in twelve bars, sleepy. Same clock in all three shots."""
    from core import allow
    out = []
    for n, (p, q, _) in enumerate(SLOW):
        if p not in C.o or q not in C.o or (only and not (p in only and q in only)):
            continue
        a, b = C.couple(p, q, lambda f, n=n: slow_place(n, f), 30.0, 47 * n, 400 + n, 2689 + 6 * (n % 3), moods=("content", "content"))
        for x, y in ((a, b), (b, a)):
            allow.add("overlap", C.first, C.last, "they dance cheek to cheek", who=x.aid)
            x.mood(x.f0, dict(blink=0.75 if (n + (x is a)) % 2 else 0.35, smile=0.6))
            x.tweak(x.f0, {"torso": (5, 0, 4 if x is a else -4), "head": (6, 0, 10 if x is a else -8)}, 1, "float", overlap=0)
        out += [a, b]
    return out


def ridge_pip(C):
    """Pip on the ridge on Marmalade's left (START-A). The whole evening from f2689 to f3072 on one clock: SH140 shows it, SH150 keeps the end of it."""
    from core import allow
    from lib import hero_seat as seat
    if "CHR_pip" not in C.o:
        return None
    s, p, yaw = stage.ridge()
    y = deg(yaw)
    p = np.asarray(p, float)
    a = C.actor("CHR_pip", tuple(p), y, energy=0.6, detail=1)
    sit(a, legs={"leg.L": (76, 10, 0), "leg.R": (72, 8, 0), "knee.L": 66, "knee.R": 58, "ankles": 6})
    lap = lambda out, fw, up: tuple(p + turned(y, fw, out, up))
    # the tail lies on the snow behind Marmalade's back, the whole evening: standing up it was a loose red stick at the edge of the picture (00, C4)
    a.pull("tail", a.f0, a.f1, lambda f, j: np.array(lap((0.0, -0.05, -0.13, -0.21, -0.29, -0.37)[min(j, 5)], (-0.13, -0.17, -0.19, -0.19, -0.18, -0.16)[min(j, 5)], (0.03, 0.01, 0.0, 0.0, 0.0, 0.01)[min(j, 5)])))
    star = tuple(W.STAR)
    him = eyes_of(C.hero) if C.hero is not None else (lambda f: s + (0, 0, 0.75))
    a.paw("L", a.f0, at=lap(0.045, 0.135, 0.085), space="world", move=1)
    a.paw("R", a.f0, at=lap(-0.045, 0.140, 0.080), space="world", move=1)
    asleep = {"torso": (7, 0, -15), "neck": (4, 0, -8), "head": (15, 4, -24), "hips": (0, 0, -7), "ears": (-20, 20, 0), "hat": (16, 0, 0), "shoulders": (2, -8, 0), "grips": 0.0}
    dream = dict(blink=1.0, smile=0.35, mouth_open=0.14, brow_up=0.15)
    if C.first >= 2977:
        a.tweak(a.f0, asleep, 1, "float", overlap=0)
        a.mood(a.f0, dream)
        a.keep_blinks = False
    else:
        a.look(a.f0, star, head=0.6)
        a.mood(a.f0, dict(wide=0.5, brow_up=0.7, mouth_open=0.20, smile=0.3, pupil_big=0.6))
        a.tweak(a.f0, {"torso": (-4, 0, 0), "ears": (6, 0, 0)}, 1, "float")
        # the feet swing, not together, and stop one after the other
        for side, T, ph, end in (("L", 37.0, 0.0, 2787), ("R", 43.0, 2.1, 2800)):
            w = 1 - mo.smooth((a.F - end) / 14.0)
            a.add(f"knee.{side}", 17 * w * np.sin(2 * math.pi * a.F / T + ph))
            a.add(f"leg.{side}", 3 * w * np.sin(2 * math.pi * a.F / T + ph + 0.6))
        a.blink(2709)
        for f in (2733, 2736, 2739):                              # a small shiver (Marmalade sees it on f2736)
            a.tweak(f, {"shoulders": (4, 12, 0), "torso": (2, 0, 2 if f % 2 else -2)}, 1.5, "snap", overlap=0)
        a.tweak(2744, {"shoulders": (4, 6, 0), "torso": (2, 0, 0), "ears": (-12, 10, 0)}, 6, "soft")
        a.look(2752, lap(-0.18, 0.18, 0.45), head=0.7, move=8)    # the scarf comes round: looks at it, up at him, back at the star
        a.mood(2753, dict(wide=0.6, brow_up=0.8, mouth_o=0.15))
        a.look(2766, him, head=0.75, move=8)
        a.mood(2769, dict(brow_up=0.6, brow_sad=0.35, smile=0.8, squint=0.2), move=8)
        a.tweak(2776, {"shoulders": (2, -8, 0), "torso": (4, 0, -4), "ears": (2, 0, 0)}, 12, "soft")
        a.look(2780, star, head=0.40, move=9)                       # Marmalade's forearm lies behind the nape from f2783 on: 10 degrees less backwards than before (09)
        a.tweak(2784, {"head": (8, 0, -5)}, 8, "soft")            # nose into the wool
        a.mood(2786, dict(smile=0.7, squint=0.25, blink=0.15), move=9)
        # f2805 a yawn that is far too big
        a.face(2801, brow_up=0.7, mouth_o=0.3, blink=0.3, move=5)
        a.tweak(2811, {"head": (-15, 0, 4), "neck": (-6, 0, 0), "torso": (-12, 0, 0), "shoulders": (-4, 16, 0), "ears": (-34, 24, 0)}, 9, "soft")
        a.mood(2811, dict(mouth_open=1.0, blink=1.0, brow_up=0.8, squint=0.8, tongue_out=0.3), move=9)
        for f in (2823, 2825, 2827, 2829):
            a.tweak(f, {"shoulders": (0, 18 if f % 4 == 3 else 10, 0)}, 1.5, "snap", overlap=0)
        a.tweak(2832, {"head": (4, 0, -3), "neck": 0, "torso": (3, 0, -3), "shoulders": (0, -4, 0), "ears": (4, 0, 0)}, 6, "pop")
        a.mood(2832, dict(blink=0.5, mouth_open=0.1, smile=0.2), move=4)
        a.mood(2837, dict(wide=1.0, brow_up=1.0, mouth_o=0.12), move=3)      # surprised by it. "I am not tired"
        a.look(2838, star, head=0.42, move=4)
        a.tweak(2838, {"torso": (-6, 0, 0), "head": (-4, 0, 0)}, 5, "pop")
        # f2850 the first nod, f2859 up again
        a.mood(2851, dict(blink=0.65, brow_up=0.3, smile=0.2), move=8)
        a.tweak(2856, {"head": (24, 0, -4), "neck": (8, 0, 0), "torso": (6, 0, -2), "ears": (-14, 16, 0)}, 9, "soft")
        a.face(2856, blink=1.0, move=5)
        a.tweak(2860, {"head": (-3, 0, 2), "neck": 0, "torso": (-6, 0, 0), "ears": (12, -4, 0)}, 3, "snap")
        a.mood(2860, dict(wide=0.8, brow_up=0.9), move=2)
        a.look(2863, him, head=0.35, move=4)                      # did he see?
        a.blink(2866)
        a.look(2869, star, head=0.5, move=5)
        a.mood(2874, dict(blink=0.55, smile=0.3), move=8)
        a.tweak(2882, {"head": (18, 0, -16), "neck": (6, 0, -6), "torso": (6, 0, -7), "ears": (-14, 16, 0)}, 13, "soft")
        a.face(2882, blink=0.95, move=7)
        a.tweak(2890, {"head": (6, 0, -8), "neck": (2, 0, -2), "torso": (3, 0, -4)}, 7, "soft")       # almost up again
        a.face(2889, blink=0.7, move=5)
        # f2893 to 2915 leans, slides, arrives. The hat slips
        a.mood(2899, dream, move=9)
        a.look(2896, lap(0.1, 0.5, 0.1), head=0.0, move=9)
        a.tweak(2912, asleep, 20, "soft", overlap=0.2)
        a.paw("L", 2925, at=lap(0.07, 0.125, 0.070), space="world", move=14)      # the mittens open
        a.keep_blinks = False
        for f in (2951, 2954):                                    # one ear
            a.tweak(f, {"ear.L": (14, -16, 0) if f == 2951 else (-20, 20, 0)}, 2, "snap", overlap=0)
        C.cue(2806, "yawn_small", tuple(p), 0.5)
        C.cue(2893, "cloth_soft", tuple(p), 0.3)
    for f in range(2930, C.last + 1, 84):
        if f >= C.first:
            C.cue(f, "breath_sleep", tuple(p), 0.3)
    seat.breath(a)
    a.alive(energy=0.25, blinks=C.first < 2977, shift=0)
    for what in ("foot_float", "foot_below", "foot_slide", "overlap"):
        allow.add(what, C.first, C.last, "sits on the ridge beside Marmalade", who="CHR_pip")
    if C.first >= 2930:
        allow.add("frozen", C.first, C.last, "asleep: only the breath moves", who="CHR_pip")
    else:
        allow.add("frozen", 2915, C.last, "asleep: only the breath moves", who="CHR_pip")
    return a


def seen_place(C, f, u, v, far=140.0):
    """What the film camera sees on frame f at u, v (0-1 from the bottom left): (x, y, z) of the scenery there, or None. Characters and props do not count."""
    cam, sc = C.scene.camera, C.scene
    M = np.asarray(camera_matrix(cam, f), float)
    lens = anim.evaluate(cam.data, "lens", int(f), 1, cam.data.lens)
    asp = sc.render.resolution_y / sc.render.resolution_x
    d = unit3(M[:3, :3] @ np.array(((u - 0.5) * 36.0 / lens, (v - 0.5) * 36.0 * asp / lens, -1.0)))
    p, dg = Vector(M[:3, 3]), bpy.context.evaluated_depsgraph_get()
    for _ in range(20):
        ok, hit, _, _, ob, _ = sc.ray_cast(dg, p, Vector(d), distance=far)
        if not ok:
            return None
        if ob.name.startswith("ENV_"):
            return tuple(hit)
        p = hit + 0.02 * Vector(d)
    return None


def unit3(v):
    return np.asarray(v, float) / np.linalg.norm(v)


def rooftop(x, y, reach=3.0, step=0.5):
    """The highest place that can carry somebody within `reach` metres of (x, y): the ridge of a roof, or the ground. Returns (x, y, z), measured on what is loaded."""
    dg, sc = bpy.context.evaluated_depsgraph_get(), bpy.context.scene
    best = (x, y, float(W.ground_z(x, y)))
    n = int(reach / step)
    top = {}
    for i in range(-n, n + 1):
        for j in range(-n, n + 1):
            p = Vector((x + i * step, y + j * step, 45.0))
            ok, hit, _, _, ob, _ = sc.ray_cast(dg, p, Vector((0, 0, -1)))
            if ok and ob.name.startswith("ENV_"):
                top[i, j] = hit.z
    for (i, j), z in top.items():
        near = [top.get((i + a, j + b), -99.0) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        if z > best[2] + 0.05 and sorted(near)[-2] > z - 0.45:      # a ridge goes on to two sides; a chimney does not
            best = (x + i * step, y + j * step, z)
    return best


# ====================================================================================================== Juniper (four legs: motion.Actor is for bipeds)
class Juniper:
    """juniper = Juniper(objs["CHR_juniper"], first, last); fill .M (place of the body, 4x4 per frame) and the bone tracks with add(); then bake()."""
    HOOVES = ("f.L", "f.R", "b.L", "b.R")

    def __init__(self, rig, first, last):
        self.rig, self.first, self.last = rig, first, last
        self.F = np.arange(first - 1, last + 2).astype(float)
        self.n = len(self.F)
        self.rot, self.loc = {}, {}
        self.M = np.tile(np.eye(4), (self.n, 1, 1))
        self.rest = {b.name: np.array(b.matrix_local) for b in rig.data.bones}
        self.leg_on = {h: np.ones(self.n) for h in self.HOOVES}

    def add(self, bone, x=0.0, y=0.0, z=0.0):
        """Degrees in the bone's own axes, +X = forward or up (JUNIPER_RIG.md)."""
        self.rot[bone] = self.rot.get(bone, 0) + np.stack([np.zeros(self.n) + x, np.zeros(self.n) + y, np.zeros(self.n) + z], 1)

    def body(self, x=0.0, fwd=0.0, up=0.0):
        """The body moves, hooves stay (metres, his left, forward, up)."""
        self.loc["hips"] = self.loc.get("hips", 0) + np.stack([np.zeros(self.n) + x, np.zeros(self.n) - fwd, np.zeros(self.n) + up], 1)

    def hoof(self, h, fwd=0.0, up=0.0, pitch=0.0, side=0.0):
        """Hoof control relative to its place under the body."""
        k = f"ik_hoof_{h}"
        self.loc[k] = self.loc.get(k, 0) + np.stack([np.zeros(self.n) + side, np.zeros(self.n) - fwd, np.zeros(self.n) + up], 1)
        self.rot[k] = self.rot.get(k, 0) + np.stack([np.zeros(self.n) + pitch, np.zeros(self.n), np.zeros(self.n)], 1)

    def alive(self, seed=5, energy=1.0):
        w = lambda p, s: mo.wobble(self.F, p, seed + s, 1) * energy
        self.add("head", 2.2 * w(63, 1), 0, 2.0 * w(88, 2))
        self.add("neck_01", 1.5 * w(97, 3), 0, 2.0 * w(120, 4))
        br = np.sin(2 * math.pi * self.F / 62)
        self.add("spine_02", 0.5 * br)
        r = random.Random(seed)
        for s, x in (("L", 1), ("R", -1)):                      # ears that listen: quick turns, then still
            f, v, cur = self.F[0], np.zeros(self.n), 0.0
            while f < self.F[-1]:
                new = r.uniform(-28, 30)
                v += (new - cur) * smooth((self.F - f) / 4)
                cur, f = new, f + r.uniform(20, 55)
            self.add(f"ear_01.{s}", 0.4 * v, 0, x * v)
        t = np.zeros(self.n)
        f = self.F[0] + r.uniform(5, 40)
        while f < self.F[-1]:
            t += 26 * bump(self.F, f, 3, 7)
            f += r.uniform(30, 90)
        self.add("tail_01", t)

    def bake(self):
        rig, first = self.rig, self.first - 1
        e = mo.mats_to_euler(self.M[:, :3, :3])
        for i in range(3):
            anim.bake(rig, "location", i, first, self.M[:, i, 3])
            anim.bake(rig, "rotation_euler", i, first, e[:, i])
        for b, v in self.rot.items():
            for i in range(3):
                anim.bake(rig, f'pose.bones["{b}"].rotation_euler', i, first, np.radians(v[:, i]))
        for b, v in self.loc.items():
            R = self.rest[b][:3, :3]
            q = v @ R                                             # world-aligned offset into the bone's own axes
            for i in range(3):
                anim.bake(rig, f'pose.bones["{b}"].location', i, first, q[:, i])


# ====================================================================================================== the train
def train(C, whistle=()):
    """Drives the train as stage.TRAINS says. 07's fx_lib.train_run also makes its sounds; without it only `dist` is keyed."""
    if "PRP_train" not in C.o:
        return
    sid = C.shot.id
    f0, m0, v = stage.TRAINS.get(sid, stage.TRAINS["SH150"])
    done = False
    if fx_lib is not None and hasattr(fx_lib, "train_run"):
        try:
            fx_lib.train_run(C.shot, [(C.first, v * 24), (C.last, v * 24)], at=(f0, m0), whistle=list(whistle))
            done = True
        except Exception as e:
            print(f"[film] note: fx_lib.train_run failed for {sid} ({e}); keying dist directly")
    if not done:
        anim.ctrl("PRP_train", "dist", [(C.first, stage.train_dist(sid, C.first)), (C.last, stage.train_dist(sid, C.last))], "LINEAR")
        for f in np.arange(C.first, C.last, 8.0):
            cues.add(f, "train_chuff", pos=W.rail_at(stage.train_dist(sid, f)), strength=0.35)
        for f in whistle:
            cues.add(f, "train_whistle", pos=W.rail_at(stage.train_dist(sid, f)), strength=0.8)
    for part in range(1, 5):
        pass


def carriage(C, part="car1"):
    """Platform of a carriage: origin on the rail under its middle, its front to -Y."""
    def fn(f):
        m = stage.train_part_dist(part, stage.train_dist(C.shot.id, f))
        yaw, pitch = W.rail_heading(m)
        return stage.Frame(A(*W.rail_at(m)), yaw, pitch, 0.0)
    return Platform.of_frames(C.first, C.last, fn)


def equip(C, prop, aid, first=None, side="R", rot=(0, 0, 0), at=None, last=None):
    """fx_lib.equip when it is there, else glued to the paw."""
    ob = C.prop(prop)
    if ob is None:
        return
    first = first or C.first
    if fx_lib is not None and hasattr(fx_lib, "equip"):
        try:
            return fx_lib.equip(C.o, prop, aid, first)
        except Exception as e:
            print(f"[film] note: fx_lib.equip({prop}, {aid}) failed ({e})")
    a = types.SimpleNamespace(rig=C.o[aid])
    return C.held(ob, a, side, first, last, rot=rot, at=at)


def skates(C, *aids):
    """Skates on everybody's feet, when 07's helper is there."""
    if fx_lib is None or not hasattr(fx_lib, "wear_skates") or "PRP_skates" not in C.o:
        return
    for k in aids:
        try:
            fx_lib.wear_skates(C.o, C.o[k], C.first)
        except Exception as e:
            print(f"[film] note: fx_lib.wear_skates({k}) failed ({e})")
            return
