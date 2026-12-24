"""09. What every hero.py needs: Marmalade on his place from lib/hero_path.py, his lantern, his pole, his steps as sound cues. Used by shots/*/hero.py only.

    from lib import hero_kit as hk
    a = hk.actor(shot, objs)                 mo.Actor, already standing where hero_path says on every frame, yaw included
    hk.lantern_paw(a, objs)                  in the right paw, elbow bent so that it clears the ground;  hk.lantern_tail(a, objs): on the hook of the tail
    hk.hide(shot, objs, "PRP_pole")
    a.finish();  hk.steps(a)                 a cue for every landing
"""
import math
from pathlib import Path

import numpy as np

from core import anim, cues, world as W
from lib import hero_path as hp, motion as mo

WHO = "CHR_marmalade"
SKIN = Path(__file__).resolve().parents[1] / "assets" / "09" / "head_sdf.npz"

# 03's recipes for his final head (assets/03/test/recipes.py). blink + smile or grin = happy arch, blink + brow_down = effort, squint on a grin = smirk.
FACES = {
    # eyes OPEN: brow_sad lowers the upper lid, wide and brow_up lift it again. A lid that hangs looks bored or sleepy (Gate B1, note 1). Never add blink to this one
    "heartbroken": dict(brow_sad=1.0, brow_up=0.25, wide=0.4, frown=0.9, pupil_big=0.75),
    "grin": {"grin": 1.0, "smile": 0.35, "brow_up.L": 0.85, "brow_up.R": 0.55, "pupil_big": 0.35},
    "wink": {"blink.L": 1.0, "smile.L": 1.0, "smile.R": 0.7, "brow_up.R": 0.6, "pupil_big": 0.4},
    "sleepy": dict(blink=0.52, smile=0.65, brow_sad=0.25, pupil_big=0.4),
    "determined": dict(brow_down=0.65, wide=0.8, smile=0.35, frown=0.1),       # eyes wide open and bright, or it turns into a smirk
    "content": dict(smile=0.95, squint=0.5, brow_up=0.4, pupil_big=0.35),          # the cheeks push the lower lids up; brow_up stays, or the lids look sly (03). Below amount .6 it reads as neutral
    "straining": {"brow_down": 1.0, "blink.L": 1.0, "blink.R": 0.85, "nose_scrunch": 0.8, "grin": 0.7, "frown": 1.0},       # both eyes squeezed, the right one open by a slit only (03)
    "startled": dict(wide=1.0, brow_up=1.0, mouth_o=1.0, pupil_small=0.85),
    "awe": dict(wide=0.75, brow_up=0.9, mouth_o=0.45, mouth_open=0.15, pupil_big=0.85),
    "presneeze": dict(nose_scrunch=0.7, blink=0.78, brow_sad=0.9, brow_up=0.7, mouth_open=0.6, frown=0.3),   # frown keeps the lower fangs inside the chin when mouth_open goes to 1
}

# a tickle lives in the inner brows, the lower lids, the nose and a mouth that trembles; the upper lids stay up (they alone look sly)
FACES.update({
    "tickle": dict(brow_sad=1.0, brow_up=0.6, wide=1.0, nose_scrunch=0.8, mouth_open=0.15, mouth_o=0.35, frown=0.3, smile=0.2),
    "tickle2": dict(brow_sad=0.6, brow_up=1.0, wide=1.0, nose_scrunch=0.35, squint=0.2, mouth_open=0.25, mouth_o=0.5, frown=0.6),
    "ah1": dict(brow_sad=0.6, brow_up=1.0, wide=1.0, nose_scrunch=0.3, squint=0.15, cheek_puff=0.3, mouth_open=0.4, mouth_o=0.5, frown=0.6),
    "ah2": dict(brow_sad=0.7, brow_up=1.0, wide=1.0, nose_scrunch=0.5, squint=0.4, mouth_open=0.58, mouth_o=0.4, frown=0.5),
    "ah3": dict(brow_sad=1.0, brow_up=0.7, nose_scrunch=1.0, blink=0.55, smile=0.15, mouth_open=0.78, mouth_o=0.4, frown=0.5),
    "phew": dict(brow_sad=0.7, brow_up=0.7, wide=0.4, smile=0.7, cheek_puff=0.4, mouth_o=0.25),
    "sheepish": dict(grin=0.5, smile=0.75, brow_sad=0.4, brow_up=0.9, wide=1.0, pupil_big=0.6),
    "resolute": dict(brow_down=0.5, wide=0.7, smile=0.45, pupil_big=0.2),
})

# f449-481, SH010 into SH020: the flake has landed while he was reaching for his pole. Everything stopped in the middle of the movement
FLAKE_STILL = {"body": (0.012, -0.004, -0.002), "hips": (-2, 2, 3), "torso": (-6, 2, -1), "neck": (0, 0, 0), "head": (-8, -2, 0), "shoulders": (0, 10, 0), "arm.L": (10, 50, 0), "elbow.L": 34, "wrist.L": (-26, 0, 0), "grip.L": 0.0,
               "arm.R": (14, 4, 0), "elbow.R": 62, "ears": (10, -6, 0)}
# his face on the cut from SH010 to SH020: wonder, big pupils, the mouth just open
WONDER = dict(wide=0.45, brow_up=0.95, smile=0.45, mouth_open=0.10, pupil_big=0.7)
# the tail for tail_shape: six angles from root to tip, 0 = out to his right, 90 = up. Always an S or a hook: neighbours differ by 50 at most (more looks broken), the outer four never stand in one line (that is a stick)
TAIL = {"easy": (4, 20, 62, 102, 80, 32), "wide": (-2, 10, 48, 90, 84, 40), "low": (-6, 4, 44, 88, 76, 28), "low_curl": (-8, 0, 42, 86, 60, 10), "one": (12, 34, 70, 78, 46, 6), "two": (12, 40, 74, 66, 28, -14), "ah1": (12, 42, 66, 58, 28, -6), "ah2": (12, 47, 71, 52, 14, -26), "ah3": (12, 52, 76, 46, 0, -46),
        "whip": (38, 32, 24, 16, 8, 2), "limp": (-30, -26, -16, -4, 8, 18), "question": (0, 22, 64, 106, 78, 36)}


def rig(objs):
    r = objs.get(WHO)
    if r is None:
        raise KeyError("CHR_marmalade is not in this shot's list (core/shots.py, owner 01)")
    return r


def actor(shot, objs, sid=None, seed=9, on_path=True, **kw):
    a = mo.Actor(rig(objs), shot.first, shot.last, seed=seed, pos=(0, 0, 0), yaw=0, **kw)
    a.faces.update(FACES)
    a.keep_clear(SKIN)
    sid = sid or shot.id
    a.sid = sid
    if on_path:
        S = [hp.at(f, sid) for f in a.F]
        a.base = np.array([s.pos for s in S], float)
        a.yaw = np.degrees(np.unwrap([s.yaw for s in S]))
    return a


def hide(shot, objs, *names):
    for n in names:
        if objs.get(n) is not None:
            anim.show(objs[n], shot.first, False)


# at: (outward, forward, up) from the shoulder in arm lengths
CARRY = (0.42, 0.52, -0.52)


def lantern_paw(a, objs, side="R", frame=None, at=CARRY, first=None, last=None, move=1, **kw):
    """Hangs from the fist. He holds it a little away from himself, elbow bent, so that it never touches coat or ground."""
    a.paw(side, a.f0 if frame is None else frame, at, "chest", move=move, swivel=12)
    a.tweak(a.f0 if frame is None else frame, {f"grip.{side}": 0.95}, move=move)
    ob = objs.get("PRP_handlantern")
    if ob is not None:
        a.carry(ob, side, first=first, last=last, length=0.20, **kw)
    return ob


def lantern_tail(a, objs, first=None, last=None, **kw):
    ob = objs.get("PRP_handlantern")
    if ob is not None:
        a.carry(ob, "tail_06", first=first, last=last, length=0.20, **kw)
    return ob


def cue(frame, name, pos=None, strength=0.6, **extra):
    """A cue at his place (or at pos)."""
    p = hp.at(frame).pos if pos is None else np.asarray(pos, float)
    cues.add(frame, name, pos=tuple(float(v) for v in p), strength=strength, **extra)


def steps(a, name="footstep_snow", strength=0.35, first=None, last=None, **extra):
    n = 0
    for f, s, p in a.footfalls(first, last):
        cues.add(float(f), name, pos=tuple(float(v) for v in p), strength=strength, foot=s, **extra)
        n += 1
    return n


def breath(a, frames, strength=0.3):
    """Little clouds in front of the mouth: 07 reads these."""
    e = a.on_body("head", (0, 0.24, 0.02))
    for f in frames:
        cues.add(f, "breath_out", pos=tuple(float(v) for v in e(f)), strength=strength)


def nose(a):
    """Track of the tip of his nose."""
    return a.on_body("head", tuple(np.array((0.0, -hp.NOSE[1], hp.NOSE[2])) - np.array((0, -a.B["head"]["rest"][1, 3], a.B["head"]["rest"][2, 3]))))


BROW = (0.0, -0.262, 1.030)          # between the eyes, under the brim, on the fur (rig space, he stands at 0)


def on_head(a, p):
    """Track of a point of his head given in rig space, for example BROW."""
    r = a.B["head"]["rest"]
    return a.on_body("head", (p[0] - r[0, 3], -(p[1] - r[1, 3]), p[2] - r[2, 3]))


def keyed(points, style="soft"):
    """[(frame, value or vector, frames of moving), ...] -> fn(frame): reached ON the frame, held until the next one."""
    P = [(float(f), np.atleast_1d(np.asarray(v, float)), float(m)) for f, v, m in points]

    def at(f):
        out, prev = P[0][1].copy(), P[0][1]
        for g, v, m in P[1:]:
            out = out + (v - prev) * float(mo.step_curve(np.array([f - g]), m, style)[0])
            prev = v
        return out if len(out) > 1 else float(out[0])
    return at


def own(a, fn):
    """A direction in his own frame (left, forward, up) -> world, turning with him."""
    def at(f):
        l, w, u = fn(f)
        y = math.radians(a.yaw[a.i(f)])
        c, s = math.cos(y), math.sin(y)
        return (c * l + s * w, s * l - c * w, u)
    return at


def tail_shape(a, keys, f0=None, f1=None, blend=6, lag=0.0, extra=None):
    """Draws the tail as a curve in his own upright plane. keys: [(frame, (six angles, root to tip), back, frames of moving[, style]), ...]
    angle: 0 = straight out to his RIGHT, 90 = up, 180 = to his left, -90 = down. back: how much it also points away behind him (0 flat, 1 = 45 degrees).
    lag: every bone arrives so many frames after the one before it: a whip runs from the root to the tip. extra: degrees on top, one row per frame, six columns.
    The springs still work on top."""
    K = [(float(k[0]), np.array(list(k[1]) + [k[2]], float), float(k[3]), k[4] if len(k) > 4 else "soft") for k in keys]
    F = a.F
    V = np.zeros((len(F), 6, 3))
    for j in range(6):
        out = np.tile(K[0][1], (len(F), 1))
        for (_, v0, _, _), (f, v1, m, st) in zip(K, K[1:]):
            out = out + (v1 - v0) * mo.step_curve(F - f - lag * j, m, st)[:, None]
        t, back, y = np.radians(out[:, j] + (0 if extra is None else extra[:, j])), out[:, 6], np.radians(a.yaw)
        l, w, u = -np.cos(t), -back, np.sin(t)
        V[:, j] = np.stack([np.cos(y) * l + np.sin(y) * w, np.sin(y) * l - np.cos(y) * w, u], 1)
    far = 200.0
    a.pull("tail", a.f0 if f0 is None else f0, a.f1 if f1 is None else f1, lambda f, j: a.base[a.i(f)] + far * V[a.i(f), j], blend=blend)
    return V


def tail_wave(F, period=48.0, size=1.0, lag=3.0, phase=0.0):
    """extra= for tail_shape: a slow wave that runs from the root to the tip, small at the root. A tail that hangs still looks like wood."""
    return np.stack([size * d * np.sin(2 * math.pi * (F - lag * j - phase) / period) for j, d in enumerate((1.0, 2.5, 5.0, 8.0, 11.0, 14.0))], 1)


def tail_flick(F, f, size=30.0, up=4, down=7):
    """extra= for tail_shape: the root gives a hint, the tip snaps on frame f and swings back once."""
    return np.stack([size * d * (pulse(F, f - 5 + j, up, down) - 0.35 * pulse(F, f + 4 + j, down, down)) for j, d in enumerate((-0.05, -0.10, -0.10, 0.10, 0.55, 1.0))], 1)


def tremble(a, f0, f1, every=2, **size):
    """Face keys that shiver round their present value: tremble(a, 519, 527, mouth_open=0.1). Call it after the mood it shakes."""
    for k, d in size.items():
        T = sorted(a.face_tracks.get(k, [(0, 0.0, 1, "soft")]), key=lambda e: e[0])
        base = [e[1] for e in T if e[0] <= f0][-1] if any(e[0] <= f0 for e in T) else 0.0
        for i, f in enumerate(range(int(f0), int(f1), every)):
            a.face(f, {k: base + (d if i % 2 else -d) * a.rnd.uniform(0.6, 1.0)}, move=every, style="linear")
        a.face(f1, {k: base}, move=every, style="linear")


def pulse(F, f, up, down):
    """0-1-0: up frames before f, down frames after it."""
    return np.where(F <= f, mo.smooth((F - f + up) / up), 1 - mo.smooth((F - f) / down))


def check_touch(a, limit=0.03):
    """Says so when the tip of the pole misses its lamp."""
    for st in a.sticks:
        for f, g, *_ in st["touch"]:
            d = float(np.linalg.norm(np.asarray(st["tip_track"](f)) - np.asarray(g)))
            print(f"[hero] f{f}: pole misses the lamp by {100 * d:.1f} cm" if d > limit else f"[hero] f{f}: pole on the lamp, {1000 * d:.0f} mm")


def fall_flat(ob, base, first, hit, way, length=0.95, lean=0.0, bounce=9.0):
    """A pole that stands with its foot at `base` tips over in the direction `way` (degrees, 0 = -Y) from `first` and lies flat on `hit`."""
    F = np.arange(first, hit + 14)
    t = np.clip((F - first) / (hit - first), 0, 1)
    a = lean + (90 - lean) * t ** 2.4
    a = a - bounce * np.abs(np.sin(math.pi * np.clip((F - hit) / 12, 0, 1))) * (F > hit)
    y = math.radians(way)
    for f, d in zip(F, np.radians(a)):
        n = np.array((math.sin(y) * math.sin(d), -math.cos(y) * math.sin(d), math.cos(d)))
        p = np.asarray(base, float) + n * length
        anim.key(ob, "location", int(f), p, "LINEAR")
        anim.key(ob, "rotation_euler", int(f), (d, 0.0, y), "LINEAR")


def clear_report(a):
    """Prints where sleeve or paw still touches the cheek after Actor.keep_clear, and how far the arm had to give way."""
    for s, c in a.cleared.items():
        k = np.flatnonzero(c["after"] > 0.012)
        i = int(np.abs(c["change"][:, 1:]).sum(1).argmax())
        print(f"[hero] arm {s}: {int((c['before'] > 0.012).sum())} frames were in the head, {len(k)} still are" + (f", worst f{int(a.F[c['after'].argmax()])} {c['after'].max() * 1000:.0f} mm" if len(k) else "")
              + f"; biggest change f{int(a.F[i])}: swing {c['change'][i, 0]:.0f}, out {c['change'][i, 1] * 100:.0f}, forward {c['change'][i, 2] * 100:.0f}, down {c['change'][i, 3] * 100:.0f} cm")
