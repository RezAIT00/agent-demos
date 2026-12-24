"""Inside Blender (the shot file is open): walk through every frame and collect problems. Called by validate.py.

Writes the problems to a JSON file and build/shotdata/<shot>.json, which holds camera and character paths per frame (11-SOUND uses it for panning).
"""
import json
import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

from core import allow, anim, registry, rig_core, shots, world
from tools import _deps, _linking

out, step = Path(sys.argv[1]), int(sys.argv[2])
ANIM = len(sys.argv) > 3 and sys.argv[3] == "anim"                 # motion only: nothing but skeletons and the camera is evaluated
SMALL = 20                                                         # a character less tall than this in pixels of the final picture cannot look frozen or stand in another
SEEN = 0.5                                                         # pixels: an error of a foot smaller than this on the screen is not reported
STILL = 12                                                         # longest time in frames that somebody in the picture may hold every bone
sc = bpy.context.scene
S = shots.shot(sc["film_shot"])
A = allow.load(sc)
P = []                                                             # problems
T0 = time.time()
CAM, HERO, CAST = 8, 9, 10


def owner_of(aid):
    return HERO if aid == "CHR_marmalade" else CAST if aid.startswith(("CHR_", "CRD_")) else registry.ASSETS[aid].owner if aid in registry.ASSETS else 1


def report(check, frame, owner, text, last=None, level="error"):
    P.append(dict(check=check, shot=S.id, frame=int(frame) if frame else None, last=int(last) if last else None, owner=owner, text=text, level=level))


def runs(frames):
    """[3,4,5,9] -> [(3,5),(9,9)]"""
    res = []
    for f in sorted(frames):
        if res and f - res[-1][1] <= step:
            res[-1][1] = f
        else:
            res.append([f, f])
    return res


def parents(o):
    r = []
    while o.parent:
        o = o.parent
        r.append(o)
    return r


# ------------------------------------------------------------------ what does not change over time
def default_grey(m):
    nt = m.node_tree
    if not nt or len(nt.nodes) > 3:
        return False
    p = next((n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"), None)
    return bool(p and not p.inputs["Base Color"].is_linked and all(abs(v - 0.8) < 1e-4 for v in list(p.inputs["Base Color"].default_value)[:3])
                and p.inputs["Emission Strength"].default_value == 0 and p.inputs["Transmission Weight"].default_value == 0)


def static_checks():
    for o in sc.objects:
        vals = [*o.location, *o.rotation_euler, *o.scale]
        if not all(math.isfinite(v) for v in vals):
            report("transform", None, 1, f"{o.name} has a transform that is not a number")
        elif max(abs(v) for v in o.location) > 20000 or max(abs(v) for v in o.scale) > 5000:
            report("transform", None, 1, f"{o.name} is absurdly far away or large: {[round(v, 1) for v in vals]}")
        if o.type != "MESH" or o.hide_render or not len(o.data.polygons):
            continue
        aid = next((p.get("film_root") for p in [o] + parents(o) if p.get("film_root")), None)
        who = registry.ASSETS[aid].owner if aid in registry.ASSETS else 7
        mats = [s.material for s in o.material_slots]
        if (not mats or all(m is None for m in mats)) and not any(m.type == "NODES" for m in o.modifiers):
            report("material", None, who, f"{o.name} has no material")
        for m in mats:
            if m and (m.name.split(".")[0] == "Material" or default_grey(m)):
                report("material", None, who, f"{o.name} uses the default material {m.name}")
                break
    for im in bpy.data.images:
        if im.source == "FILE" and im.users and not im.packed_file and not Path(bpy.path.abspath(im.filepath)).exists():
            report("missing_file", None, 1, f"picture {im.name} is missing on disk: {im.filepath}")
    for t in _linking.faults(bpy.data):
        report("light_linking", None, 8, t)
    bare = {}                                                      # 22 Dec: SH080's lantern gave him half its light, and less the more else glowed (review/bench/glow_judge.py)
    for o in sc.objects:
        if o.type == "LIGHT" and not o.data.use_shadow and o.data.cycles.use_multiple_importance_sampling and not o.name.startswith("L8_lamp"):      # the street lamps must keep it: the globe in their glass is a chance hit
            bare.setdefault(8 if o.name.startswith("L8_") else 7 if o.name.startswith(("LGT_FX", "FX")) else 1, []).append(o.name)
    for who, names in bare.items():
        report("lamp_chance", None, who, f"lamp without shadow, chance still on: {', '.join(names[:6])}{f' and {len(names) - 6} more' if len(names) > 6 else ''}. What stands around it eats its light, more of it the more else glows in the shot: "
               "core.lamps.aim_only(lamp) where it is made, then set its watts again by the picture and look at the glass near it", level="warning")
    for lib in bpy.data.libraries:
        report("missing_file", None, 1, f"linked library {lib.filepath}: shots must not link")


# ------------------------------------------------------------------ characters
class Char:
    def __init__(self, rig, asset, aid):
        """aid: the name in reports. The asset id, or for a further copy of the same character the name of its armature."""
        self.rig, self.aid, self.info, self.names = rig, aid, rig_core.info(rig), (aid, asset)
        self.h = rig.get("film_height") or registry.ASSETS[asset].height
        self.feet = []
        bones = rig.data.bones
        for bone, pts in self.info.get("sole", {}).items():
            if bone in bones:
                inv = bones[bone].matrix_local.inverted()
                self.feet.append((bone, [inv @ Vector(pts["heel"]), inv @ Vector(pts["ball"])]))
        self.tw = self.info.get("torso_w", 0.13 * self.h)
        self.hr = sum(self.info.get("head_radii", [0.15 * self.h] * 3)[:2]) / 2
        self.head_local = bones["head"].matrix_local.inverted() @ Vector(self.info.get("head_centre", bones["head"].head_local))
        self.soles, self.seen, self.heads, self.roots, self.shown = [], [], [], [], []
        names = [b.name for b in rig.pose.bones]
        self.body = np.array([n != "root" and not n.startswith(("MCH_", "ik_", "pole_", "look_target")) for n in names])
        self.root_i = names.index("root") if "root" in names else 0
        self.poses, self.inframe, self.ppm = [], [], []              # ppm: pixels per metre at the distance of this character
        self.hidden = next((c for c in anim.fcurves(rig) if c.data_path == "hide_render"), None)

    def read(self, dg, cam_ev):
        ev = self.rig.evaluated_get(dg)
        mw, pb = ev.matrix_world.copy(), ev.pose.bones
        now = {n: mw @ pb[n].head for n in ("hips", "chest") if n in pb}
        head = mw @ (pb["head"].matrix @ self.head_local)
        root = mw @ pb["root"].head if "root" in pb else mw.translation.copy()
        self.head_now, self.root_now = head, root
        self.ppm.append(cam_ev.data.lens / max(cam_ev.data.sensor_width, 1e-3) * 1920 / max(0.05, (head - cam_ev.matrix_world.translation).length))
        self.heads.append(tuple(head))
        self.roots.append(tuple(root))
        if self.hidden:
            vis = self.hidden.evaluate(sc.frame_current) < 0.5
        else:
            vis = not self.rig.hide_render and any(not c.hide_render for c in self.rig.children)
        self.shown.append(vis)
        self.balls = [(head, self.hr * 0.9)]
        if len(now) == 2:
            self.balls += [(now["hips"].lerp(now["chest"], t), self.tw * 0.95) for t in (0.0, 0.5, 1.0)]
        row, inframe = [], []
        for bone, pts in self.feet:
            m = mw @ pb[bone].matrix
            for p in pts:
                w = m @ p
                row.append(tuple(w))
                q = world_to_camera_view(sc, cam_ev, w)
                inframe.append(bool(vis and q.z > 0 and -0.02 < q.x < 1.02 and -0.02 < q.y < 1.02))
        n = len(self.body)                                           # the pose as the root bone sees it, so that being carried along is not acting
        a, b = np.empty(n * 3, "f"), np.empty(n * 3, "f")
        ev.pose.bones.foreach_get("head", a)
        ev.pose.bones.foreach_get("tail", b)
        inv = np.array((pb["root"].matrix if "root" in pb else mw.to_3x3().to_4x4()).inverted())
        X = np.concatenate([a.reshape(-1, 3)[self.body], b.reshape(-1, 3)[self.body]])
        self.poses.append((X @ inv[:3, :3].T + inv[:3, 3]).astype("f"))
        pts = [world_to_camera_view(sc, cam_ev, p) for p, _ in self.balls]
        self.inframe.append(bool(vis and (any(inframe) or any(q.z > 0 and -0.02 < q.x < 1.02 and -0.02 < q.y < 1.02 for q in pts))))
        self.soles.append(row)
        self.seen.append(inframe)

    def check_feet(self, frames):
        if not self.feet or not frames:
            return
        X = np.array(self.soles, float)                              # frames, points, xyz
        seen = np.array(self.seen, bool)
        up = X[..., 2] - world.ground_z(X[..., 0], X[..., 1])
        ice = np.hypot(X[..., 0] - world.LAKE[0], X[..., 1] - world.LAKE[1]) <= world.LAKE_RADIUS
        names = [f"{b} {p}" for b, _ in self.feet for p in ("heel", "ball")]
        own = owner_of(self.aid)
        low = up.min(axis=1)                                         # nearly on the ground, but not on it, for longer than a hop lasts
        limit = np.where(ice.any(axis=1), 0.09, 0.015)               # skates lift the foot
        ppm = np.array(self.ppm)
        bad = [f for i, f in enumerate(frames) if self.inframe[i] and limit[i] < low[i] < 0.25 and low[i] * ppm[i] > SEEN and not allow.allowed(A, "foot_float", f, self.names)]
        for a, b in runs(bad):
            if b - a + 1 > STILL:
                ks = [k for k, f in enumerate(frames) if a <= f <= b]
                report("foot_float", a, own, f"{self.aid} hovers: the lower foot stays {100 * low[ks].min():.1f} to {100 * low[ks].max():.1f} cm above the ground for {b - a + 1} frames", b)
        slide_ok = [allow.allowed(A, "foot_slide", f, self.names) for f in frames]
        for j, name in enumerate(names):
            bad = [f for i, f in enumerate(frames) if seen[i, j] and -1.5 < up[i, j] < -0.012 and -up[i, j] * ppm[i] > SEEN and not allow.allowed(A, "foot_below", f, self.names)]
            for a, b in runs(bad):
                ks = [k for k, f in enumerate(frames) if a <= f <= b]
                report("foot_below", a, own, f"{self.aid} {name} is up to {-100 * up[ks, j].min():.1f} cm below the ground", b)
            down = seen[:, j] & (np.abs(up[:, j]) < 0.006) & ~ice[:, j] & ~np.array(slide_ok)
            k = 0
            while k < len(frames):
                if not down[k]:
                    k += 1
                    continue
                e = k
                while e + 1 < len(frames) and down[e + 1]:
                    e += 1
                if e - k >= 2:
                    seg = X[k:e + 1, j, :2]
                    off = np.linalg.norm(seg - np.median(seg, axis=0), axis=1)
                    if off.max() > 0.010 and (off * ppm[k:e + 1]).max() > SEEN:
                        report("foot_slide", frames[k], own, f"{self.aid} {name} slides {100 * np.linalg.norm(seg.max(0) - seg.min(0)):.1f} cm while on the ground", frames[e])
                k = e + 1


    def check_alive(self, frames):
        """Nobody in the picture may hold every bone still. Being moved as a whole does not count as moving."""
        if len(frames) < STILL:
            return
        X = np.array(self.poses)
        eps, k = 0.0005 * self.h, 0
        ok = [self.inframe[i] and self.h * self.ppm[i] > SMALL and not allow.allowed(A, "frozen", f, self.names) for i, f in enumerate(frames)]
        while k < len(frames):
            e = k
            while ok[k] and e + 1 < len(frames) and ok[e + 1] and np.abs(X[e + 1] - X[k]).max() < eps:
                e += 1
            if e - k + 1 > STILL:
                go = float(np.linalg.norm(np.array(self.roots[e]) - np.array(self.roots[k])))
                report("frozen", frames[k], owner_of(self.aid), f"{self.aid} holds every bone still for {e - k + 1} frames" + (f" while moving {go:.1f} m like a statue" if go > 0.05 else ""), frames[e])
            k = e + 1


# ------------------------------------------------------------------ camera
DIRS = [Vector(d).normalized() for d in ((x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1)) if any(d)]
AXES = [Vector(d) for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]


def soft(ob):
    """Things a camera may fly through: anything with the property film_soft (on itself or a parent), snow, steam, clouds, sky."""
    return any(q.get("film_soft") for q in [ob] + parents(ob)) or ob.name.startswith(("ENV_sky", "ENV_clouds", "FX_"))


def cast(dg, origin, d, dist):
    """First hit on something solid: (distance, object, are we looking at its back?)"""
    done, o = 0.0, origin.copy()
    for _ in range(6):
        hit, loc, nrm, _, ob, _ = sc.ray_cast(dg, o, d, distance=dist - done)
        if not hit:
            return None
        if not (ob.hide_render or soft(ob)):
            return (loc - origin).length, ob, nrm.dot(d) > 0
        done = (loc - origin).length + 1e-3
        if done >= dist:
            return None
        o = origin + d * done
    return None


def centre(ob, dg):
    pts = [o.evaluated_get(dg).matrix_world @ Vector(c) for o in [ob] + list(ob.children_recursive) if o.type == "MESH" and not o.hide_render for c in o.bound_box]
    if not pts:
        return ob.evaluated_get(dg).matrix_world.translation.copy()
    return sum(pts, Vector()) / len(pts)


def reach(ob, dg, c):
    """Roughly how far a prop extends from its centre, so that a thing it sits on does not count as covering it."""
    pts = [o.evaluated_get(dg).matrix_world @ Vector(q) for o in [ob] + list(ob.children_recursive) if o.type == "MESH" and not o.hide_render for q in o.bound_box]
    return 0.6 * max((p - c).length for p in pts) if pts else 0.05


def belongs(ob, aid):
    held = {"CHR_marmalade": ("CHR_marmalade", "PRP_handlantern", "PRP_pole")}.get(aid, (aid,))
    return ob.name.startswith(held) or any(q.get("film_root") in held for q in [ob] + parents(ob))


def camera_smooth(frames, C):
    """Report frames whose acceleration stands out from the frames around them."""
    if len(frames) < 12:
        return
    pos, lens, q = C[:, :3], C[:, 7:8], C[:, 3:7]
    look = np.stack([2 * (q[:, 1] * q[:, 3] + q[:, 0] * q[:, 2]), 2 * (q[:, 2] * q[:, 3] - q[:, 0] * q[:, 1]), 1 - 2 * (q[:, 1] ** 2 + q[:, 2] ** 2)], 1)
    speed = np.linalg.norm(np.diff(pos, axis=0), axis=1)
    for name, X, floor, unit, scale in (("position", pos, 0.012 + 0.12 * float(np.median(speed)), "m", 1.0), ("direction", look, 0.006, "degrees", 57.3), ("lens", lens, 0.25, "mm", 1.0)):
        a = np.linalg.norm(X[2:] - 2 * X[1:-1] + X[:-2], axis=1)
        last = None
        for i in range(len(a)):
            f = frames[i + 1]
            around = float(np.median(np.concatenate([a[max(0, i - 7):max(0, i - 1)], a[i + 2:i + 8]])))
            if a[i] > floor and a[i] > 5 * around + 1e-9 and not allow.allowed(A, "camera_jerk", f):
                if last is not None and f - P[last]["last"] <= 2:
                    P[last]["last"] = f
                    continue
                report("camera_jerk", f, CAM, f"camera {name} jumps: {a[i] * scale:.3f} {unit}/frame^2 while the frames around have {around * scale:.3f}", f)
                last = len(P) - 1


# ------------------------------------------------------------------ budgets and data for others
def budget():
    """Triangles and hair of everything visible in a render, in the middle of the shot."""
    sc.render.use_simplify = False
    sc.frame_set((S.first + S.last) // 2)
    dg = bpy.context.evaluated_depsgraph_get()
    seen, unique, total = {}, 0, 0
    for inst in dg.object_instances:
        ob = inst.object
        if ob.type != "MESH" or not inst.is_instance and ob.original.hide_render:
            continue
        me = ob.data
        k = me.as_pointer()
        if k not in seen:
            seen[k] = max(0, len(me.loops) - 2 * len(me.polygons))
            unique += seen[k]
        total += seen[k]
    strands = 0
    for o in sc.objects:
        if o.hide_render:
            continue
        for ps in getattr(o, "particle_systems", []):
            s = ps.settings
            if s.type == "HAIR":
                strands += s.count * (max(1, s.rendered_child_count) if s.child_type != "NONE" else 1)
        if o.type == "CURVES":
            strands += len(o.data.curves)
    return unique, total, strands


def save_shotdata(frames, cam_rows, chars):
    r3 = lambda v: [round(float(x), 3) for x in v]
    d = dict(shot=S.id, frames=frames,
             camera=dict(position=[r3(c[:3]) for c in cam_rows], quaternion=[[round(float(x), 5) for x in c[3:7]] for c in cam_rows], lens=[round(float(c[7]), 2) for c in cam_rows]),
             characters={c.aid: dict(root=[r3(v) for v in c.roots], head=[r3(v) for v in c.heads], visible=[bool(v) for v in c.shown]) for c in chars})
    folder = Path(_deps.ROOT) / "build" / "shotdata"
    folder.mkdir(parents=True, exist_ok=True)
    _deps.write(folder / f"{S.id}.json", d)


# ------------------------------------------------------------------ everything
def main():
    if not ANIM:
        static_checks()
    frames = list(range(S.first, S.last + 1, step))
    in_globe = {o.name for o in bpy.data.collections["VILLAGE_IN_GLOBE"].all_objects} if "VILLAGE_IN_GLOBE" in bpy.data.collections else set()
    roots, copies = {}, []                                         # ensemble.py may copy a crowd member: same film_root, longer object name
    for o in sorted((o for o in bpy.data.objects if o.get("film_root") and o.name not in in_globe), key=lambda o: (len(o.name), o.name)):
        if roots.setdefault(o["film_root"], o) is not o and o.type == "ARMATURE" and o.name in sc.objects:
            copies.append(o)
    real = [Char(roots[aid], aid, aid) for aid in S.asset_ids if registry.ASSETS[aid].is_character and aid in roots and roots[aid].type == "ARMATURE"]
    real += [Char(o, o["film_root"], o.name) for o in copies if registry.ASSETS[o["film_root"]].is_character]
    subj = [s for s in S.subjects if s[0] in roots]
    cam_rows, near, inside, lost, hidden, overlaps, nonfinite = [], {}, {}, {}, {}, {}, []
    if not sc.camera:
        report("camera", S.first, CAM, "the shot has no camera")
        frames = []
    # hair and subdivision do not matter here and cost time
    for o in sc.objects:
        for m in o.modifiers:
            if m.type in {"PARTICLE_SYSTEM", "SUBSURF", "MULTIRES"}:
                m.show_viewport = False
        if ANIM and o.type not in {"ARMATURE", "EMPTY", "CAMERA"} and "hide_viewport" not in {c.data_path for c in anim.fcurves(o)}:
            o.hide_viewport = True
    for f in frames:
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        ce = sc.camera.evaluated_get(dg)
        mw = ce.matrix_world.copy()
        p, q = mw.translation.copy(), mw.to_quaternion()
        row = (*p, *q, ce.data.lens)
        cam_rows.append(row)
        if not all(math.isfinite(v) for v in row):
            nonfinite.append(f)
            continue
        for c in real:
            c.read(dg, ce)
        for aid, a, b in subj:                                       # in the frame, and not covered
            if not a <= f <= b:
                continue
            ch = next((c for c in real if c.aid == aid), None)
            pt = ch.head_now if ch else centre(roots[aid], dg)
            v = world_to_camera_view(sc, ce, pt)
            if v.z <= 0 or not (0.02 < v.x < 0.98 and 0.02 < v.y < 0.98):
                lost.setdefault(aid, []).append(f)
            elif not ANIM and (f % 4 == 0 or step > 1):
                d = pt - p
                h = cast(dg, p + d.normalized() * 0.02, d.normalized(), max(0.01, d.length - (ch.hr * 1.3 if ch else reach(roots[aid], dg, pt))))
                if h and not belongs(h[1], aid):
                    hidden.setdefault((aid, h[1].name), []).append(f)
        shown = [c for c in real if c.shown[-1] and c.h * c.ppm[-1] > SMALL]                     # characters inside each other
        for i, c in enumerate(shown):
            for e in shown[i + 1:]:
                if (c.root_now - e.root_now).length > 0.6 * (c.h + e.h):
                    continue
                worst = max((r1 + r2 - (u - w).length) / min(r1, r2) for u, r1 in c.balls for w, r2 in e.balls)
                if worst > 0.35 and not allow.allowed(A, "overlap", f, c.names + e.names):
                    overlaps.setdefault((c.aid, e.aid), {})[f] = worst
        if not ANIM and not allow.allowed(A, "camera_near", f):                   # camera against geometry
            hits = [h for h in (cast(dg, p, d, 0.10) for d in DIRS) if h]
            if hits:
                h = min(hits, key=lambda t: t[0])
                near.setdefault(h[1].name, {})[f] = h[0]
            back = [h for h in (cast(dg, p, d, 4.0) for d in AXES) if h and h[2]]
            if len(back) >= 5:
                inside.setdefault(back[0][1].name, []).append(f)
    for a, b in runs(nonfinite):
        report("camera", a, CAM, "the camera position is not a number", b)
    for aid, fs in lost.items():
        for a, b in runs([f for f in fs if not allow.allowed(A, "subject", f, aid)]):
            if b - a >= 2 * step:
                report("subject", a, CAM, f"{aid} should be the subject here but is outside the frame", b)
    for (aid, by), fs in hidden.items():
        fs = [f for f in fs if not allow.allowed(A, "subject", f, aid)]
        if len(fs) * max(step, 4) >= 12:
            report("subject", fs[0], CAM, f"{aid} is hidden behind {by} in about {len(fs) * max(step, 4)} frames", fs[-1], "warning")
    for (x, y), v in overlaps.items():
        for a, b in runs(v):
            w = max(q for f, q in v.items() if a <= f <= b)
            report("overlap", a, HERO if "CHR_marmalade" in (x, y) else CAST, f"{x} and {y} stand inside each other ({min(100, round(50 * w))} % deep)", b)
    for name, v in near.items():
        for a, b in runs(v):
            report("camera_near", a, CAM, f"the camera is {100 * min(d for f, d in v.items() if a <= f <= b):.0f} cm from {name}", b)
    for name, fs in inside.items():
        for a, b in runs(fs):
            report("camera_near", a, CAM, f"the camera is inside {name}", b)
    if step == 1 and not nonfinite:
        camera_smooth(frames, np.array(cam_rows))
        for c in real:
            c.check_feet(frames)
            c.check_alive(frames)
    save_shotdata(frames, cam_rows, real)
    t_frames = time.time() - T0
    unique, total, strands = (0, 0, 0) if ANIM else budget()
    most = 13_000_000 if S.id in ("SH080", "SH110") else 12_000_000           # 00, 23 Dec 01:20: the richer tree and street are wanted (07 counted 12.69 and 12.86). Condition: less memory on the card than SH010
    if unique > most:
        report("budget", None, 1, f"{unique:,} unique triangles, the limit is {most:,}")
    out.write_text(json.dumps(dict(problems=P, seconds=round(time.time() - T0, 1), frames=len(frames), triangles=unique, triangles_placed=total, strands=strands,
                                   objects=len(sc.objects), allow=A)), "utf-8")
    if ANIM:
        print(f"[film] {S.id}: motion of {len(real)} characters and the camera over {len(frames)} frames, {t_frames:.1f} s")
    else:
        print(f"[film] {S.id}: checked {len(frames)} frames in {t_frames:.0f} s; {unique:,} unique triangles, {total:,} placed, {strands:,} hair strands")


main()
