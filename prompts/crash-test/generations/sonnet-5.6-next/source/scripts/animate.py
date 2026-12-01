"""Assembles the animated scene from assets + physics bakes and saves build/final.blend (60 fps timeline)."""
import os, sys, math, time, pickle, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bpy, bmesh
from mathutils import Vector, Matrix, Quaternion

import lib as L
import motion as MO
import cameras as CAM
import fx as FX
import env
from mats import M

FPS = 60
NF = int(round(VIDEO_LEN * FPS))
V = np.arange(NF) / FPS
W = world_time(V)
CUT_FRAMES = sorted(set(int(round(c * FPS)) for c in CAM.CUTS[1:-1]))
SHOT_ID = np.array([CAM.shot_index(v) for v in V])


def kf_of_world(w, after_cut=False):
    """First video frame whose world time is at or beyond w."""
    idx = np.nonzero(W >= w - 1e-6)[0]
    return int(idx[0]) if len(idx) else NF


def kf_of_video(v):
    return int(math.ceil(v * FPS - 1e-6))


# ---------------------------------------------------------------- fcurve writing
def channelbag(idb, name=None):
    ad = idb.animation_data or idb.animation_data_create()
    if ad.action is None:
        act = bpy.data.actions.new((name or idb.name) + "_act")
        slot = act.slots.new(id_type=idb.id_type, name=idb.name[:60])
        layer = act.layers.new("L")
        strip = layer.strips.new(type="KEYFRAME")
        ad.action = act
        ad.action_slot = slot
    act = ad.action
    return act.layers[0].strips[0].channelbag(ad.action_slot, ensure=True)


CONSTANT, LINEAR = 0, 1


def write_curve(cb, path, index, frames, values, constant=False):
    fc = cb.fcurves.new(path, index=index)
    n = len(frames)
    fc.keyframe_points.add(n)
    co = np.empty(n * 2, np.float32)
    co[0::2] = frames
    co[1::2] = values
    fc.keyframe_points.foreach_set("co", co)
    interp = np.full(n, CONSTANT if constant else LINEAR, np.int32)
    if not constant:
        cut_prev = set(c - 1 for c in CUT_FRAMES)
        for i, f in enumerate(frames):
            if int(f) in cut_prev:
                interp[i] = CONSTANT
            elif i + 1 < n and any(int(f) < c <= int(frames[i + 1]) for c in CUT_FRAMES) and frames[i + 1] - f > 1:
                interp[i] = CONSTANT
    fc.keyframe_points.foreach_set("interpolation", interp)
    fc.update()
    return fc


def thin(frames, vals, tol=1e-6):
    """Drop keys inside constant runs. vals: (n, k)."""
    n = len(frames)
    if n <= 2:
        return np.arange(n)
    same_prev = np.all(np.abs(vals[1:] - vals[:-1]) <= tol, axis=1)
    keep = np.ones(n, bool)
    keep[1:-1] = ~(same_prev[:-1] & same_prev[1:])
    for c in CUT_FRAMES:
        for f in (c - 1, c):
            keep |= (frames == f)
    return np.nonzero(keep)[0]


def anim_vec(idb, path, frames, vals, cb=None, constant=False):
    frames = np.asarray(frames)
    vals = np.asarray(vals, float)
    if vals.ndim == 1:
        vals = vals[:, None]
    sel = thin(frames, vals)
    cb = cb or channelbag(idb)
    for i in range(vals.shape[1]):
        write_curve(cb, path, i, frames[sel], vals[sel, i], constant)


def anim_visible(o, vis):
    """vis: bool array over all frames."""
    vis = np.asarray(vis, bool)
    if vis.all():
        return
    if not vis.any():
        o.hide_render = True
        o.hide_viewport = True
        return
    change = np.concatenate([[0], np.nonzero(vis[1:] != vis[:-1])[0] + 1])
    cb = channelbag(o)
    for path in ("hide_render", "hide_viewport"):
        write_curve(cb, path, 0, change, (~vis[change]).astype(float), True)


def anim_transform(o, mats_or_pq, frames):
    """frames + list of (loc, quat) -> keys with continuous quaternions."""
    P = np.array([p for p, q in mats_or_pq], float)
    Q = np.array([q for p, q in mats_or_pq], float)
    d = np.sum(Q[1:] * Q[:-1], axis=1)
    sign = np.cumprod(np.where(d < 0, -1.0, 1.0))
    Q[1:] *= sign[:, None]
    o.rotation_mode = "QUATERNION"
    cb = channelbag(o)
    anim_vec(o, "location", frames, P, cb)
    anim_vec(o, "rotation_quaternion", frames, Q, cb)


def decompose(Mx):
    loc, q, _ = Mx.decompose()
    return (loc[:], (q.w, q.x, q.y, q.z))


# ---------------------------------------------------------------- rigs
def animate_rigs():
    frames = np.arange(NF)
    for veh in ("sedan", "truck"):
        root = bpy.data.objects[veh + "_root"]
        body = bpy.data.objects[veh + "_body"]
        roots = [MO.root_matrix(veh, float(w)) for w in W]
        anim_transform(root, [decompose(m) for m in roots], frames)
        bodies = [roots[k].inverted() @ MO.body_matrix(veh, float(W[k])) for k in range(NF)]
        anim_transform(body, [decompose(m) for m in bodies], frames)
        for o in list(bpy.data.objects):
            if o.name.startswith(veh + "_hub_"):
                name = o.name.split("_")[-1]
                base = tuple(o.location)
                hubs = [roots[k].inverted() @ MO.hub_matrix(veh, float(W[k]), base) for k in range(NF)]
                anim_transform(o, [decompose(m) for m in hubs], frames)
                spin = bpy.data.objects["%s_spin_%s" % (veh, name)]
                rear = name.startswith("r")
                ang = np.array([MO.wheel_angle(veh, float(w), rear) for w in W])
                spin.rotation_mode = "XYZ"
                cb = channelbag(spin)
                write_curve(cb, "rotation_euler", 1, frames, ang)


# ---------------------------------------------------------------- crumple
def vehicle_coords(o):
    me = o.data
    a = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", a)
    a = a.reshape(-1, 3).astype(float)
    Mx = np.array(o.matrix_basis)
    return a @ Mx[:3, :3].T + Mx[:3, 3]


def to_object_coords(o, v):
    Mi = np.array(o.matrix_basis.inverted())
    return v @ Mi[:3, :3].T + Mi[:3, 3]


def strip_custom_normals(me, angle=34):
    a = me.attributes.get("custom_normal")
    if a is not None:
        me.attributes.remove(a)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(angle))


LEVELS = (0.30, 0.62, 1.0)


def crumple_vehicle(veh):
    p = MO.VEH[veh]
    made = {}
    c_series = MO.crush_amount(veh, W)
    frames = np.arange(NF)
    weights = np.zeros((NF, len(LEVELS)))
    knots = [0.0] + [l * p["cmax"] for l in LEVELS]
    for k in range(NF):
        c = float(c_series[k])
        if c <= 0:
            continue
        j = int(np.searchsorted(knots, c) - 1)
        j = min(max(j, 0), len(LEVELS) - 1)
        lam = min(1.0, (c - knots[j]) / (knots[j + 1] - knots[j]))
        if j >= 1:
            weights[k, j - 1] = 1 - lam
        weights[k, j] = lam
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.get("veh") == veh and o.get("deform") == "crush"
            and o.get("kind") not in ("wheelpart", "engine", "shard")]
    for o in objs:
        v = vehicle_coords(o)
        if v[:, 0].max() < p["nose"] - p["L"] + 0.02:
            continue
        kind = "hood" if o.get("group") == "hood" else "panel"
        full = MO.crush_points(veh, v, p["cmax"], kind)
        if np.abs(full - v).max() < 0.004:
            continue
        n = o.copy()
        n.data = o.data.copy()
        n.name = o.name + "_crumple"
        for c_ in o.users_collection:
            c_.objects.link(n)
        strip_custom_normals(n.data, 48)
        n.shape_key_add(name="Basis", from_mix=False)
        for i, lv in enumerate(LEVELS):
            kb = n.shape_key_add(name="c%d" % i, from_mix=False)
            tgt = full if lv == 1.0 else MO.crush_points(veh, v, lv * p["cmax"], kind)
            kb.data.foreach_set("co", to_object_coords(o, tgt).astype(np.float32).ravel())
        sk = n.data.shape_keys
        cb = channelbag(sk, n.name + "_sk")
        for i in range(len(LEVELS)):
            sel = thin(frames, weights[:, i:i + 1])
            write_curve(cb, 'key_blocks["c%d"].value' % i, 0, frames[sel], weights[sel, i])
        # once the crush is over, a plain mesh takes over so the renderer stops rebuilding it every frame
        f_ = o.copy()
        f_.data = o.data.copy()
        f_.name = o.name + "_crushed"
        for c_ in o.users_collection:
            c_.objects.link(f_)
        strip_custom_normals(f_.data, 48)
        f_.data.vertices.foreach_set("co", to_object_coords(o, full).astype(np.float32).ravel())
        f_.data.update()
        made[o.name] = (n, f_)
    print(veh, "crumple meshes:", len(made))
    return made


# ---------------------------------------------------------------- physics playback
class Bake:
    def __init__(self, plan):
        self.s = np.load(os.path.join(BUILD, "sim_sedan.npz"))
        self.t = np.load(os.path.join(BUILD, "sim_truck.npz"))
        self.rs = self.s["rec"]
        self.rt = self.t["rec"]
        self.prior = self.t["prior"]
        self.W0s, self.W0t = float(self.s["W0"]), float(self.t["W0"])
        self.FS = float(self.s["FS"])
        self.is_ = {n: i for i, n in enumerate(self.s["names"])}
        self.it = {n: i for i, n in enumerate(self.t["names"])}
        pn = self.t["prior_names"] if "prior_names" in self.t.files else [b["name"] for b in plan["sedan"]]
        self.ip = {str(n): i for i, n in enumerate(pn)}
        self.rs = self.rs.copy()
        self.rt = self.rt.copy()
        for veh, rec, names, W0 in (("sedan", self.rs, self.s["names"], self.W0s), ("truck", self.rt, self.t["names"], self.W0t)):
            self.tame(veh, plan[veh] + (plan["cells"] if veh == "truck" else []), rec, names, W0)

    def tame(self, veh, bodies, rec, names, W0):
        """A part the solver kicked out of the hall gets a plain ballistic path that stays inside it."""
        info = {b["name"]: b for b in bodies}
        for i, n in enumerate(names):
            a = rec[:, i]
            ok = ~np.isnan(a[:, 0])
            if str(n) not in info or not ok.any():
                continue
            if np.nanmax(a[:, 2]) < 6.8 and np.nanmax(np.abs(a[:, 1])) < 10.4 and np.nanmin(a[:, 2]) > -0.25:
                continue
            first = int(np.argmax(ok))
            p = a[first, :3].astype(float)
            q = a[first, 3:].astype(float)
            v = np.array(info[str(n)]["v0"], float)
            v *= min(1.0, 4.5 / (np.linalg.norm(v) + 1e-6))
            dt = 1.0 / self.FS
            for k in range(first, rec.shape[0]):
                v[2] -= 9.81 * dt
                p = p + v * dt
                if p[2] < 0.015:
                    p[2] = 0.015
                    v[2] = -v[2] * 0.25 if v[2] < -0.5 else 0.0
                    v[:2] *= 0.6 if v[2] != 0 else 0.995
                    if np.linalg.norm(v[:2]) < 0.05:
                        v[:2] = 0
                rec[k, i, :3] = p
                rec[k, i, 3:] = q
            print("tamed runaway part:", n)

    def sample(self, arr, i, W0, w):
        x = (w - W0) * self.FS
        n = arr.shape[0]
        i0 = int(min(max(math.floor(x), 0), n - 1))
        i1 = min(i0 + 1, n - 1)
        a, b = arr[i0, i], arr[i1, i]
        if math.isnan(a[0]):
            a = b
        if math.isnan(b[0]):
            b = a
        if math.isnan(a[0]):
            return None
        f = min(max(x - i0, 0.0), 1.0)
        pos = a[:3] * (1 - f) + b[:3] * f
        qa, qb = a[3:].astype(float), b[3:].astype(float)
        if np.dot(qa, qb) < 0:
            qb = -qb
        q = qa * (1 - f) + qb * f
        q /= np.linalg.norm(q)
        return pos, q

    def pose(self, veh, name, w):
        if veh == "sedan":
            i = self.is_[name]
            end_a = self.W0s + (self.rs.shape[0] - 2) / self.FS
            if w > self.W0t + 0.02:
                r = self.sample(self.prior, self.ip[name], self.W0t, w)
                if r is not None:
                    return r
                w = end_a
            return self.sample(self.rs, i, self.W0s, min(w, end_a))
        return self.sample(self.rt, self.it[name], self.W0t, w)


DIM_MATS = {"lamp_white": "satin_chrome", "lamp_proj": "chrome", "lamp_amber": "lens_amber"}


def loose_parts(plan, bake, crumples):
    """Create the break-away copies and hand visibility over from the bolted-on originals."""
    free_objs = {}
    hidden_from = {}
    coll = L.coll("loose")
    frames_all = np.arange(NF)
    for veh in ("sedan", "truck"):
        for b in plan[veh]:
            kr = kf_of_world(b["w_r"])
            if kr >= NF:
                continue
            ks = np.arange(kr, NF)
            poses = []
            last = (b["p0"], b["q0"])
            for k in ks:
                r = bake.pose(veh, b["name"], float(W[k]))
                if b.get("nudge") is not None and V_JUMP - 1e-6 <= V[k] and float(W[k]) <= W_TRUCK_HIT - 0.01:
                    r = b["nudge"]
                if r is None:
                    t = max(0.0, float(W[k]) - b["w_r"])
                    r = (b["p0"] + b["v0"] * t + np.array((0, 0, -4.905)) * t * t, b["q0"])
                poses.append((np.array(r[0], float), np.array(r[1], float)))
            for name in [b["name"]] + b["followers"]:
                o = bpy.data.objects[name]
                hidden_from[name] = kr
                me = o.data.copy()
                co = b["meshes"][name]
                orig = vehicle_coords(o) - b["cl"]
                warped = np.abs((orig - orig.mean(0)) - (co - co.mean(0))).max() > 0.006
                me.vertices.foreach_set("co", np.asarray(co, np.float32).ravel())
                if warped:
                    strip_custom_normals(me, 48)
                me.update()
                # engine-bay faces of the bonnet and wings are painted in body colour
                if b["group"] in ("hood", "fender_f_l", "fender_f_r", "trunk") and len(me.materials) > 1 and me.materials[1] and me.materials[1].name == "primer":
                    me.materials[1] = M("paint_" + veh)
                for i, m_ in enumerate(me.materials):
                    if m_ and m_.name in DIM_MATS:
                        me.materials[i] = M(DIM_MATS[m_.name])
                n = bpy.data.objects.new("free_" + name, me)
                coll.objects.link(n)
                n["veh"] = veh
                anim_transform(n, poses, ks)
                vis = frames_all >= kr
                anim_visible(n, vis)
                free_objs.setdefault(b["name"], []).append(n)
    # originals and their crumple twins
    for veh in ("sedan", "truck"):
        hit_k = kf_of_world(MO.VEH[veh]["hit"] + 0.0008)
        v_hit = V_SEDAN_HIT if veh == "sedan" else V_TRUCK_HIT
        k_ws = kf_of_video(10.12 if veh == "sedan" else 23.14)
        k_lamp = kf_of_video(v_hit + 0.035)
        full_c = MO.crush_amount(veh, W) >= MO.VEH[veh]["cmax"] * 0.9995
        k_final = int(np.argmax(full_c & (np.arange(NF) >= hit_k)))
        for o in [o for o in bpy.context.scene.objects if o.type == "MESH" and o.get("veh") == veh and not o.name.startswith("free_") and not o.name.endswith(("_crumple", "_crushed"))]:
            vis = np.ones(NF, bool)
            grp, kind = o.get("group", ""), o.get("kind", "")
            if kind == "shard":
                appear = k_ws if grp == "windscreen" else k_lamp
                vis[:appear] = False
                if grp == "windscreen":
                    pass
            if kind == "crackline":
                vis[:k_ws] = False
            if kind == "glass_intact":
                if grp.startswith("sidewin_f_"):
                    vis[kf_of_video(v_hit + 0.17):] = False          # tempered glass: gone in one go, as granules
                elif grp == "windscreen":
                    vis[k_ws:] = False
                elif grp.startswith("headlight"):
                    vis[k_lamp:] = False
            if o.name in hidden_from:
                vis[hidden_from[o.name]:] = False
            tw = crumples[veh].get(o.name)
            if tw is not None:
                moving, done = tw
                v1 = vis.copy()
                v1[hit_k:] = False
                v2 = vis.copy()
                v2[:hit_k] = False
                v2[k_final:] = False
                v3 = vis.copy()
                v3[:k_final] = False
                anim_visible(o, v1)
                anim_visible(moving, v2)
                anim_visible(done, v3)
            else:
                anim_visible(o, vis)
    return free_objs


def barrier_and_cells(plan, bake):
    k_hit = kf_of_world(W_TRUCK_HIT + 0.002)
    frames = np.arange(NF)
    intact = bpy.data.objects["barrier_t_intact"]
    anim_visible(intact, frames < k_hit)
    released = {b["name"]: b for b in plan["cells"]}
    for o in bpy.data.collections["barrier_cells"].objects:
        o.hide_render = False
        o.hide_viewport = False
        anim_visible(o, frames >= k_hit)
        b = released.get(o.name)
        if b is None:
            continue
        kr = max(k_hit, kf_of_world(b["w_r"]))
        p0 = np.array(o.location)
        keys = np.concatenate([[0], np.arange(kr, NF)])
        poses = [(p0, np.array((1.0, 0, 0, 0)))]
        for k in range(kr, NF):
            r = bake.pose("truck", o.name, float(W[k]))
            poses.append((np.array(r[0], float), np.array(r[1], float)) if r is not None else (p0, np.array((1.0, 0, 0, 0))))
        anim_transform(o, poses, keys)
    for key, hit, rmax in (("barrier_s", W_SEDAN_HIT, 0.95), ("barrier_t", W_TRUCK_HIT, 2.5)):
        nt = bpy.data.materials[key].node_tree
        vals = np.array([0.0 if w < hit else rmax * min(1.0, 0.35 + (w - hit) / 0.05) for w in W])
        sel = thin(frames, vals[:, None])
        cb = channelbag(nt, key + "_nt")
        write_curve(cb, 'nodes["crack_radius"].outputs[0].default_value', 0, frames[sel], vals[sel])


# ---------------------------------------------------------------- smoke, dust, pools
def volumes():
    coll = L.coll("fx_volumes")
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    base = bpy.data.meshes.new("puffmesh")
    bm.to_mesh(base)
    bm.free()
    specs = FX.puff_specs()
    made = 0
    for i, s in enumerate(specs):
        ks, locs, scales, dens, churn = [], [], [], [], []
        for k in range(NF):
            st = FX.puff_state(s, float(W[k]))
            if st is None:
                continue
            c, r, d, age = st
            ks.append(k)
            locs.append(c)
            scales.append((r, r, r * s["squash"]))
            dens.append(d)
        if len(ks) < 2:
            continue
        me = base.copy()
        mat = FX.puff_material("puff%d" % i, s["color"], s["scale"], i % 13)
        me.materials.append(mat)
        o = bpy.data.objects.new("puff%d" % i, me)
        coll.objects.link(o)
        ks = np.array(ks)
        cb = channelbag(o)
        anim_vec(o, "location", ks, np.array(locs), cb)
        anim_vec(o, "scale", ks, np.array(scales), cb)
        nt = mat.node_tree
        cb2 = channelbag(nt, mat.name + "_nt")
        sel = thin(ks, np.array(dens)[:, None])
        write_curve(cb2, 'nodes["density"].outputs[0].default_value', 0, ks[sel], np.array(dens)[sel])
        vis = np.zeros(NF, bool)
        vis[ks] = True
        anim_visible(o, vis)
        made += 1
    print("smoke/dust volumes:", made)
    pools = [("pool_s_cool", "coolant", (BARRIER_S - 1.55, LANE_S + 0.22), 0.78, W_SEDAN_HIT + 0.22, 3.4, 5),
             ("pool_s_oil", "oil", (BARRIER_S - 2.0, LANE_S - 0.18), 0.52, W_SEDAN_HIT + 0.45, 3.8, 6),
             ("pool_t_cool", "coolant", (BARRIER_T - 1.35, LANE_T + 0.30), 1.05, W_TRUCK_HIT + 0.30, 3.6, 7),
             ("pool_t_oil", "oil", (BARRIER_T - 1.95, LANE_T - 0.32), 0.82, W_TRUCK_HIT + 0.46, 3.8, 8)]
    for name, mat, c, r, w0, dur, seed in pools:
        o = FX.puddle(name, mat, c, r, seed)
        s = np.array([0.0 if w < w0 else min(1.0, 0.22 + 0.78 * (1 - math.exp(-(w - w0) / (dur * 0.35)))) * min(1.0, (w - w0) / 0.12) for w in W])
        anim_vec(o, "scale", np.arange(NF), np.stack([s, s, np.ones(NF)], 1))
        anim_visible(o, s > 0.01)


# ---------------------------------------------------------------- camera
def camera_rig(free_objs, plan, bake):
    wheel_body = [b for b in plan["truck"] if b["name"].startswith("truck_wfr") and b["name"].endswith("_tire")]
    if wheel_body:
        name = wheel_body[0]["name"]

        def wheel_pos(w):
            r = bake.pose("truck", name, w)
            return r[0] if r is not None else wheel_body[0]["p0"]

        CAM.register("truck_wheel", wheel_pos)
    turbo = [b for b in plan["truck"] if b["group"] in ("turbo_comp", "turbo_core", "turbo_wheel", "turbo_turb", "turbo_bell")]
    if turbo:
        weights = np.array([b["mass"] for b in turbo], float) ** 0.5

        def turbo_pos(w):
            """Where the middle of the turbo is (still bolted on, or in pieces)."""
            pts = []
            for b in turbo:
                r = bake.pose("truck", b["name"], w) if w >= b["w_r"] else None
                if r is None:
                    r = (np.array(MO.body_matrix("truck", w) @ Vector(np.array(b["cl"], float).tolist())), None)
                pts.append(r[0])
            return (np.array(pts) * weights[:, None]).sum(0) / weights.sum()

        CAM.register("turbo", turbo_pos)
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("cam")
    co = bpy.data.objects.new("cam", cam)
    sc.collection.objects.link(co)
    sc.camera = co
    cam.sensor_fit = "VERTICAL"
    cam.sensor_height = 36.0
    cam.clip_start = 0.08
    cam.clip_end = 400
    locs, quats, lens, dofuse, fstops, focus = [], [], [], [], [], []
    for k in range(NF):
        pos, aim, f, fstop, fd, roll = CAM.camera(float(V[k]))
        d = Vector((aim - pos).tolist())
        q = d.to_track_quat("-Z", "Y")
        if roll:
            q = q @ Quaternion((0, 0, 1), roll)
        locs.append(pos)
        quats.append((q.w, q.x, q.y, q.z))
        lens.append(f)
        dofuse.append(fstop is not None)
        fstops.append(fstop if fstop else 8.0)
        focus.append(fd if fd else float(d.length))
    anim_transform(co, list(zip(locs, quats)), np.arange(NF))
    cb = channelbag(cam)
    anim_vec(cam, "lens", np.arange(NF), np.array(lens), cb)
    anim_vec(cam, "dof.focus_distance", np.arange(NF), np.array(focus), cb)
    anim_vec(cam, "dof.aperture_fstop", np.arange(NF), np.array(fstops), cb)
    change = np.concatenate([[0], np.nonzero(np.diff(np.array(dofuse, int)))[0] + 1])
    write_curve(cb, "dof.use_dof", 0, change, np.array(dofuse, float)[change], True)
    cam.dof.aperture_blades = 9
    return co


def _hull2d(pts):
    pts = sorted(map(tuple, pts))
    if len(pts) < 3:
        return pts

    def half(seq):
        out = []
        for p in seq:
            while len(out) >= 2 and (out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0]) <= 0:
                out.pop()
            out.append(p)
        return out

    lo, hi = half(pts), half(pts[::-1])
    return lo[:-1] + hi[:-1]


def occupancy(cam_obj, plan, bake, parts=(), step=6):
    """Screen-space masks of the vehicles and their wreckage, used to keep the readout and watermark off them."""
    GW, GH = 108, 135
    sc = bpy.context.scene
    objs = [o for o in sc.objects if o.type == "MESH" and (o.get("veh") or o.name.startswith("free_"))]
    pts_local = {}
    rng = np.random.default_rng(3)
    for o in objs:
        me = o.data
        n = len(me.vertices)
        if n == 0:
            continue
        a = np.empty(n * 3, np.float32)
        me.vertices.foreach_get("co", a)
        a = a.reshape(-1, 3)
        size = float((a.max(0) - a.min(0)).max())
        if size < 0.07:
            continue
        # big panels: many points rasterised individually (tight); small parts: their outline is enough
        take = 700 if size > 0.9 else (160 if size > 0.35 else 40)
        sel = a[rng.choice(n, min(take, n), replace=False)]
        ext = a[[int(a[:, k].argmin()) for k in range(3)] + [int(a[:, k].argmax()) for k in range(3)]]
        pts_local[o.name] = (np.concatenate([sel, ext]).astype(np.float64), size > 0.9)
    yy, xx = np.mgrid[0:GH, 0:GW] + 0.5
    masks = np.zeros((NF, GH, GW), bool)          # vehicles as bodies (still attached)
    debris = np.zeros((NF, GH, GW), bool)         # parts that have broken off
    sample_frames = sorted(set(range(0, NF, step)) | set(CUT_FRAMES) | set(c - 1 for c in CUT_FRAMES))
    cam = cam_obj.data
    for si, k in enumerate(sample_frames):
        sc.frame_set(k)
        dg = bpy.context.evaluated_depsgraph_get()
        cm = np.array(cam_obj.evaluated_get(dg).matrix_world)
        pos, R = cm[:3, 3], cm[:3, :3]
        f = float(CAM.camera(float(V[k]))[2])
        sy = 36.0 / f
        sx = sy * RES_X / RES_Y
        m = np.zeros((GH, GW), bool)
        md = np.zeros((GH, GW), bool)
        for o in objs:
            if o.name not in pts_local or o.hide_render:
                continue
            layer = md if o.name.startswith("free_") else m
            P, big = pts_local[o.name]
            mw = np.array(o.evaluated_get(dg).matrix_world)
            wp = P @ mw[:3, :3].T + mw[:3, 3]
            lc = (wp - pos) @ R
            front = lc[:, 2] < -0.25
            if not front.any():
                continue
            u = (lc[front, 0] / -lc[front, 2] / sx + 0.5) * GW
            v = (0.5 - lc[front, 1] / -lc[front, 2] / sy) * GH
            if u.max() < 0 or u.min() >= GW or v.max() < 0 or v.min() >= GH:
                continue
            if big:
                ok = (u >= 0) & (u < GW) & (v >= 0) & (v < GH)
                mm = np.zeros((GH, GW), bool)
                mm[v[ok].astype(int), u[ok].astype(int)] = True
                for _ in range(2):
                    mm = mm | np.roll(mm, 1, 0) | np.roll(mm, -1, 0) | np.roll(mm, 1, 1) | np.roll(mm, -1, 1)
                layer |= mm
            else:
                hull = _hull2d(np.stack([u, v], 1).tolist())
                if len(hull) < 3:
                    continue
                H = np.array(hull)
                x0, x1 = max(0, int(H[:, 0].min())), min(GW, int(H[:, 0].max()) + 1)
                y0, y1 = max(0, int(H[:, 1].min())), min(GH, int(H[:, 1].max()) + 1)
                if x1 <= x0 or y1 <= y0:
                    continue
                gx, gy = xx[y0:y1, x0:x1], yy[y0:y1, x0:x1]
                inside = np.ones(gx.shape, bool)
                for i in range(len(H)):
                    a_, b_ = H[i], H[(i + 1) % len(H)]
                    inside &= (b_[0] - a_[0]) * (gy - a_[1]) - (b_[1] - a_[1]) * (gx - a_[0]) >= -0.3
                layer[y0:y1, x0:x1] |= inside
        # flying chips, grit and glass granules (only where they bunch up enough to be seen)
        count = np.zeros((GH, GW), np.int32)
        for ps in parts:
            if ps.shape not in ("shard", "flake", "grit"):
                continue
            born, ppos, vel, rest = ps.state(float(W[k]))
            sel = born & ~rest
            if not sel.any():
                continue
            lc = (ppos[sel] - pos) @ R
            front = lc[:, 2] < -0.25
            u = (lc[front, 0] / -lc[front, 2] / sx + 0.5) * GW
            v = (0.5 - lc[front, 1] / -lc[front, 2] / sy) * GH
            ok = (u >= 0) & (u < GW) & (v >= 0) & (v < GH)
            np.add.at(count, (v[ok].astype(int), u[ok].astype(int)), 1)
        md |= count >= 2
        nxt = sample_frames[si + 1] if si + 1 < len(sample_frames) else NF
        masks[k:nxt] = m
        debris[k:nxt] = md
    np.savez_compressed(os.path.join(BUILD, "occupancy.npz"), masks=masks, debris=debris, shots=SHOT_ID)
    sc.frame_set(0)


def refresh_materials():
    """Rebuild node trees that changed after assets.blend was baked."""
    import mats
    made = {}
    for key, builder in (("barrier_s", lambda n: mats.barrier_concrete(n, BARRIER_S, LANE_S, BAR_HALF_S)),
                         ("barrier_t", lambda n: mats.barrier_concrete(n, BARRIER_T, LANE_T, BAR_HALF_T))):
        old = bpy.data.materials[key]
        old.name = key + "_old"
        mats._C.pop(key, None)
        new = builder(key)
        mats._C[key] = new
        old.user_remap(new)
        bpy.data.materials.remove(old)
        made[key] = new
    print("materials refreshed", list(made))


def swap(o, table):
    """Replace materials on one object (mesh data is made unique first so nothing else is affected)."""
    if not any(m and m.name in table for m in o.data.materials):
        return
    if o.data.users > 1:
        o.data = o.data.copy()
    for i, m_ in enumerate(o.data.materials):
        if m_ and m_.name in table:
            o.data.materials[i] = table[m_.name]


def polish():
    """Look fixes found while reviewing test renders."""
    import mats
    dark_bottle = mats.plastic("bottle_dark", (0.020, 0.021, 0.023), 0.30, 0.04, 700.0, 0.5, 0.2)
    # a thin spill: dark, mirror-wet and patchy, so the floor and its paint show through it
    nt_ = mats.NT("pool_coolant")
    nt_.P(color=(0.004, 0.032, 0.009), rough=0.020, ior=1.36, alpha=nt_.mrange(nt_.noise(4.5, 4.0), 0.36, 0.66, 0.34, 0.76))
    pool_green = nt_.m
    clamp_steel = M("steel")
    n = 0
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        nm = o.name
        if "coolantres" in nm or "washer" in nm:
            swap(o, {"reservoir": dark_bottle, "coolant_res": dark_bottle, "milky": dark_bottle})
            n += 1
        if "compvolute" in nm or "inletbell" in nm or "backplate" in nm:
            swap(o, {"alu_cast": M("alu_machined")})
        if "clamp" in nm or "vband" in nm:
            swap(o, {"satin_chrome": clamp_steel})
        if "strutbrace" in nm:
            swap(o, {"alu_machined": M("satin_chrome")})
        if nm.startswith(("s_hood", "t_hood", "free_s_hood", "free_t_hood", "s_fender_f", "t_fender_f", "free_s_fender_f", "free_t_fender_f")):
            paint = M("paint_sedan" if "s_" in nm.replace("free_", "")[:2] else "paint_truck")
            swap(o, {"primer": paint})
        if nm.startswith("pool_") and "cool" in nm:
            o.data.materials[0] = pool_green
    # a soft low key from the front so the opening frame (the thumbnail) pops
    for name, loc, aim, sx, sy, power, until in (("key_idle_r", (4.6, 3.6, 1.5), (0.0, 1.4, 0.7), 1.6, 0.9, 55.0, 3.4), ("key_idle_l", (4.4, -4.0, 2.0), (0.0, -1.8, 0.9), 1.6, 0.9, 70.0, 3.4)):
        a = env.area_light(name, loc, env.look_rot(loc, aim), sx, sy, power, (0.96, 0.98, 1.0))
        a.visible_camera = False
        vals = np.array([power if v < 3.0 else power * max(0.0, 1 - (v - 3.0) / 0.4) for v in V])
        sel = thin(np.arange(NF), vals[:, None])
        write_curve(channelbag(a.data, name + "_d"), "energy", 0, np.arange(NF)[sel], vals[sel])
    # soft camera-car fill that rides alongside the truck during its run (it is dark blue and eats light)
    a = env.area_light("run_fill_truck", (0, 0, -5), (0, 0, 0), 2.6, 0.7, 0.0, (0.95, 0.97, 1.0))
    a.visible_camera = False
    ks = np.arange(kf_of_video(17.0), kf_of_video(22.76))
    locs, quats, power = [], [], []
    for k in ks:
        w = float(W[k])
        x = float(MO.root_x("truck", w))
        p_ = Vector((x + 3.2, MO.lane_y("truck", w) - 3.35, 1.75))
        d = Vector((x + 1.0, MO.lane_y("truck", w), 0.9)) - p_
        q = d.to_track_quat("-Z", "Y")
        locs.append(tuple(p_))
        quats.append((q.w, q.x, q.y, q.z))
    anim_transform(a, list(zip(locs, quats)), ks)
    vals = np.array([48.0 if 17.0 <= v < 22.76 else 0.0 for v in V])
    change = np.concatenate([[0], np.nonzero(np.diff(vals))[0] + 1])
    write_curve(channelbag(a.data, "run_fill_truck_d"), "energy", 0, change, vals[change], True)
    print("polish applied, bottles:", n)


def render_settings(sc):
    sc.frame_start, sc.frame_end = 0, NF - 1
    sc.render.fps = FPS
    sc.render.resolution_x, sc.render.resolution_y = RES_X, RES_Y
    sc.render.resolution_percentage = 100
    sc.render.use_motion_blur = True
    sc.render.motion_blur_shutter = 0.5
    sc.render.motion_blur_position = "START"
    sc.render.use_persistent_data = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.compression = 30
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.07
    c = sc.cycles
    c.samples = 96
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.03
    c.adaptive_min_samples = 24
    c.max_bounces = 8
    c.diffuse_bounces = 3
    c.glossy_bounces = 4
    c.transmission_bounces = 8
    c.transparent_max_bounces = 24
    c.volume_bounces = 0
    c.sample_clamp_indirect = 6.0
    c.sample_clamp_direct = 0.0
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.blur_glossy = 0.6
    c.use_light_tree = True
    c.volume_biased = True
    c.volume_step_rate = 2.0
    c.volume_max_steps = 128
    c.filter_width = 1.4


def main():
    t0 = time.time()
    bpy.ops.wm.open_mainfile(filepath=os.path.join(BUILD, "assets.blend"))
    sc = bpy.context.scene
    with open(os.path.join(BUILD, "plan.pkl"), "rb") as fh:
        plan = pickle.load(fh)
    bake = Bake(plan)
    refresh_materials()
    animate_rigs()
    print("rigs", round(time.time() - t0, 1), flush=True)
    cr = {veh: crumple_vehicle(veh) for veh in ("sedan", "truck")}
    print("crumple", round(time.time() - t0, 1), flush=True)
    free = loose_parts(plan, bake, cr)
    print("loose parts", len(free), round(time.time() - t0, 1), flush=True)
    barrier_and_cells(plan, bake)
    volumes()
    polish()
    parts = FX.build_particles(plan)
    pc = L.coll("fx_particles")
    for ps in parts:
        pc.objects.link(FX.make_mesh(ps))
    print("particles", sum(len(p.t0) for p in parts), round(time.time() - t0, 1), flush=True)
    cam = camera_rig(free, plan, bake)
    occupancy(cam, plan, bake, parts)
    print("camera + occupancy", round(time.time() - t0, 1), flush=True)
    render_settings(sc)
    sc.frame_set(0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BUILD, "final.blend"), compress=False)
    print("ANIMATE DONE", round(time.time() - t0, 1))


main()
