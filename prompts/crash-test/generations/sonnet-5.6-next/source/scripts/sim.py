"""Rigid-body simulation of both crashes on lightweight convex proxies (Blender / Bullet).

usage: blender -b --factory-startup --python sim.py -- [--only sedan]
Writes build/sim_sedan.npz, build/sim_truck.npz and build/plan.pkl
"""
import os, sys, time, math, pickle, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bpy, bmesh
from mathutils import Vector, Matrix, Quaternion

import motion as MO
import release as RL

FS = 480
GRAV = np.array((0.0, 0.0, -9.81))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--only", default="")
ap.add_argument("--passes", type=int, default=3)
ap.add_argument("--diag", action="store_true")
args = ap.parse_args(argv)

WINDOW = dict(sedan=(W_SEDAN_HIT - 0.006, W_TRUCK_HIT), truck=(W_TRUCK_HIT - 0.006, W_TRUCK_HIT + 5.75))
UNUSED_KINDS = ("interior", "glass_intact", "crackline")


def extract_geometry():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(BUILD, "assets.blend"))
    geom = {"sedan": {}, "truck": {}}
    cells = {}
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        if o.get("group") == "cell":
            M_ = np.array(o.matrix_basis)
            v = np.empty(len(o.data.vertices) * 3, np.float32)
            o.data.vertices.foreach_get("co", v)
            v = v.reshape(-1, 3).astype(float) @ M_[:3, :3].T + M_[:3, 3]
            cells[o.name] = dict(v=v, mass=float(o["mass"]), cell_c=list(o["cell_c"]))
            continue
        veh = o.get("veh")
        if veh not in geom:
            continue
        M_ = np.array(o.matrix_basis)
        if o.get("kind") == "wheelpart":
            hub = o.parent if o.parent.name.startswith(veh + "_hub") else o.parent.parent
            T = np.eye(4)
            T[:3, 3] = np.array(hub.location)
            M_ = T @ M_
        v = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get("co", v)
        v = v.reshape(-1, 3).astype(float) @ M_[:3, :3].T + M_[:3, 3]
        geom[veh][o.name] = dict(v=v, kind=o.get("kind"), group=o.get("group"), mass=float(o.get("mass", 1.0)),
                                 side=float(o.get("side", 0)), host=str(o.get("host", "")), wheel=str(o.get("wheel", "")), role=str(o.get("role", "")))
    hubs = {veh: {o.name.split("_")[-1]: np.array(o.location) for o in bpy.context.scene.objects if o.name.startswith(veh + "_hub_")} for veh in geom}
    return geom, cells, hubs


# ---------------------------------------------------------------- body preparation
DIRS = None


def directions():
    global DIRS
    if DIRS is None:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
        DIRS = np.array([tuple(v.co) for v in bm.verts])
        bm.free()
    return DIRS


def hull_points(v, seed=0):
    D = directions()
    if len(v) > 4000:
        v = v[np.random.default_rng(seed).choice(len(v), 4000, replace=False)] if False else np.concatenate([v[::max(1, len(v) // 4000)], v[np.argmax(v @ D.T, axis=0)]])
    idx = np.unique(np.argmax(v @ D.T, axis=0))
    return v[idx]


def shrink(pts, amount=0.0045):
    half = (pts.max(0) - pts.min(0)) / 2
    c = (pts.max(0) + pts.min(0)) / 2
    s = np.maximum(0.82, 1 - amount / np.maximum(half, 1e-4))
    return c + (pts - c) * s


def thicken(pts):
    c = pts.mean(0)
    u, s, vt = np.linalg.svd(pts - c, full_matrices=False)
    n = vt[2]
    ext = (pts - c) @ n
    if ext.max() - ext.min() < 0.006:
        pts = np.concatenate([pts + n * 0.0032, pts - n * 0.0032])
    return pts


def vehicle_velocity(veh, w):
    h = 0.002
    vx = float(MO.root_x(veh, w + h) - MO.root_x(veh, w - h)) / (2 * h)
    return np.array((min(0.4, max(-2.4, vx)), 0.0, 0.0))


def prepare(veh, geom, plan):
    p = MO.VEH[veh]
    for b in plan:
        names = [b["name"]] + b["followers"]
        w_r = float(world_time(b["t"]))
        c_amt = float(MO.crush_amount(veh, w_r))
        meshes = {}
        for n in names:
            g = geom[n]
            v = g["v"]
            if b["deform"] == "crush":
                kind = "hood" if g["group"] == "hood" else "panel"
                v = MO.crush_points(veh, v, c_amt, kind)
            elif b["deform"] in ("shift", "shiftg"):
                v = v + MO.engine_shift(veh, (v.min(0) + v.max(0)) / 2, w_r)
            meshes[n] = v
        allv = np.concatenate(list(meshes.values()))
        wall = float(MO.wall_local(veh, w_r))
        over = allv[:, 0].max() - (wall - 0.012)
        if over > 0:
            shift = np.array((-min(over, 0.45), 0.0, 0.0))
            meshes = {n: v + shift for n, v in meshes.items()}
            allv = allv + shift
        cl = (allv.min(0) + allv.max(0)) / 2
        Mb = MO.body_matrix(veh, w_r)
        if b["kind"] == "wheelpart" and b["name"].endswith("_tire"):
            hubname = geom[b["name"]]["wheel"]
        R = np.array(Mb.to_3x3())
        p0 = np.array(Mb @ Vector(cl.tolist()))
        low = (allv - cl) @ R.T + p0
        lift = 0.0
        if low[:, 2].min() < 0.004:
            lift = 0.004 - low[:, 2].min()
            p0[2] += lift
        b["lift"] = float(lift)
        q0 = Mb.to_quaternion()
        v_world = R @ b["v"] + vehicle_velocity(veh, w_r)
        face_w = None
        if b.get("target") is not None:
            # the exploded view: the launch that puts the part on its mark at the reference time, under gravity alone
            w_ref = float(world_time(b["ref"]))
            dt = max(0.075, w_ref - w_r)
            mark = np.array(MO.body_matrix(veh, w_ref) @ Vector(b["target"].tolist()))
            v_world = (mark - p0) / dt - 0.5 * GRAV * dt
            v_world = v_world * 1.065                       # makes up for the air drag these bodies get
            speed = float(np.linalg.norm(v_world))
            if speed > 8.8:
                v_world = v_world * (8.8 / speed)
            if b["face"] is not None:
                axis, angle = b["face"]
                face_w = R @ axis * (angle / dt)
        spin_q = None
        if b["kind"] == "wheelpart" and b["name"].endswith("_tire"):
            ang = MO.wheel_angle(veh, w_r, False)
            spin_q = Quaternion((0, 1, 0), ang % (2 * math.pi))
            q0 = q0 @ spin_q
            b["spin_q"] = spin_q
        w_world = R @ b["w"]
        if face_w is not None:
            w_world = w_world + face_w
            spin = float(np.linalg.norm(w_world))
            if spin > 16.0:
                w_world = w_world * (16.0 / spin)
        rel = allv - cl
        if b["kind"] == "wheelpart" and b["name"].endswith("_tire"):
            rad_ = p["wheel_r"] - 0.004
            hw = 0.125
            ang = np.linspace(0, 2 * math.pi, 41)[:-1]
            hp = np.array([(rad_ * math.cos(a), s, rad_ * math.sin(a)) for a in ang for s in (-hw, hw)])
        else:
            hp = thicken(shrink(hull_points(rel)))
        b.update(w_r=w_r, cl=cl, p0=p0, q0=np.array(q0), v0=v_world, om=w_world, hull=hp, half=(rel.max(0) - rel.min(0)) / 2,
                 meshes={n: (v - cl).astype(np.float32) for n, v in meshes.items()}, ghost=0.0)
    ghost_phase(veh, geom, plan)


def _hull_world(b, t):
    pos = b["p0"] + b["v0"] * t + 0.5 * GRAV * t * t
    q = quat_step(b["q0"], b["om"], t)
    R = np.array(q.to_matrix())
    return b["hull"] @ R.T + pos


def _overlap(A, B):
    """Approximate convex overlap: look for any separating direction."""
    D = directions()
    pa = A @ D.T
    pb = B @ D.T
    return bool(np.all((pa.max(0) > pb.min(0) + 0.003) & (pb.max(0) > pa.min(0) + 0.003)))


def ghost_phase(veh, geom, plan):
    """Hold a part on its ballistic path until its hull is clear of everything that is already loose."""
    order = sorted(range(len(plan)), key=lambda i: plan[i]["w_r"])
    radius = np.array([np.linalg.norm(b["hull"], axis=1).max() for b in plan])
    done = []
    for i in order:
        b = plan[i]
        if b["kind"] == "shard":
            b["ghost"] = 0.004
            done.append(i)
            continue
        cap = 0.040 + b.get("extra_ghost", 0.0)
        g = b.get("extra_ghost", 0.0) * 0.6
        while g < cap:
            t = b["w_r"] + g
            me = None
            c = b["p0"] + b["v0"] * g
            clear = True
            for j in order:
                if j == i:
                    continue
                o = plan[j]
                if o["kind"] == "shard" or radius[j] > 0.26 or not (set(layers(b)) & set(layers(o))):
                    continue
                tau = t - o["w_r"]
                if tau > o["ghost"] + 0.10:
                    continue
                if tau <= 0:
                    oc = o["p0"]
                else:
                    oc = o["p0"] + o["v0"] * tau + 0.5 * GRAV * tau * tau
                if np.linalg.norm(oc - c) > (radius[i] + radius[j]) * 0.85:
                    continue
                if me is None:
                    me = _hull_world(b, g)
                if _overlap(me, _hull_world(o, max(tau, 0.0))):
                    clear = False
                    break
            if clear:
                break
            g += 0.004
        b["ghost"] = g
        done.append(i)


def quat_step(q, om, t):
    ang = float(np.linalg.norm(om)) * t
    if ang == 0:
        return Quaternion(q)
    axis = Vector((om / np.linalg.norm(om)).tolist())
    return Quaternion(axis, ang) @ Quaternion(q)


def launch(b, t):
    """Ballistic path starting exactly where the part sat at the moment it let go."""
    pos = b["base_p"] + b["v0"] * t + 0.5 * GRAV * t * t
    return pos, quat_step(b["base_q"], b["om"], t)


def ballistic(b, t):
    pos = b["p0"] + b["v0"] * t + 0.5 * GRAV * t * t
    return pos, quat_step(b["q0"], b["om"], t)


# ---------------------------------------------------------------- Blender scene
def fresh_scene():
    bpy.ops.wm.read_homefile(use_empty=True)
    # Bezier keys would overshoot between sparse samples and hand Bullet absurd velocities
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    sc = bpy.context.scene
    sc.render.fps = FS
    return sc


def hull_obj(sc, name, pts):
    bm = bmesh.new()
    for q in pts:
        bm.verts.new((float(q[0]), float(q[1]), float(q[2])))
    res = bmesh.ops.convex_hull(bm, input=bm.verts)
    junk = [e for e in res.get("geom_interior", []) if isinstance(e, bmesh.types.BMVert)]
    junk += [e for e in res.get("geom_unused", []) if isinstance(e, bmesh.types.BMVert)]
    if junk:
        bmesh.ops.delete(bm, geom=list(set(junk)), context="VERTS")
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o)
    o.rotation_mode = "QUATERNION"
    return o


def box_pts(x0, x1, y0, y1, z0, z1):
    return np.array([(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], float)


def add_rigid(objs, kind):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.rigidbody.objects_add(type=kind)


def set_keys(o, frames, locs, quats):
    o.location = locs[0]
    o.rotation_quaternion = quats[0]
    prev = None
    cont = []
    for q in quats:
        q = Quaternion(q)
        if prev is not None and q.dot(prev) < 0:
            q.negate()
        cont.append(q)
        prev = q
    quats = cont
    for f, l, q in zip(frames, locs, quats):
        o.location = l
        o.rotation_quaternion = q
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("rotation_quaternion", frame=f)


PHYS = dict(shard=(0.45, 0.22, 0.05, 0.28), bolt=(0.75, 0.30, 0.05, 0.40), wheel=(0.95, 0.46, 0.008, 0.03), concrete=(0.85, 0.16, 0.04, 0.22),
            plastic=(0.55, 0.34, 0.05, 0.16), panel=(0.50, 0.22, 0.10, 0.20), metal=(0.58, 0.27, 0.035, 0.13))


# Parts that are modelled nested inside one another sit in different collision layers, because Bullet cannot ignore a
# single pair. Floor, walls, barrier, props and the car structure are in every layer, so nothing can get past those.
SHELL, NEST, INNER, FLEX, GLASS = (0,), (1,), (2,), (3,), (4,)
NORMAL = (0, 1, 2)
ALL_LAYERS = (0, 1, 2, 3, 4)
LAYERS = {}
for _g in ("head", "block", "cover", "intake", "timing", "airbox", "fanshroud", "turbo_comp", "turbo_turb", "turbo_bell", "fanhub", "radiator", "intercooler"):
    LAYERS[_g] = SHELL
for _g in ("cam", "piston", "crank", "coil", "vspring", "gear", "sprocket", "pushrod", "rockerarm", "turbo_core", "fanring", "injector", "gasket", "runner",
           "fuelrail", "throttle", "rad_tank", "intercooler_tank", "condenser"):
    LAYERS[_g] = NEST
for _g in ("valve", "wristpin", "rod", "maincap", "plug", "bolt", "fanblade", "turbo_wheel", "tappet", "injclamp", "airfilter", "rad_frame", "freezeplug"):
    LAYERS[_g] = INNER
for _g in ("belt", "hose", "wire", "clamp", "chain", "duct", "injline", "fuelpipe", "chargepipe"):
    LAYERS[_g] = FLEX


def layers(b):
    if b["kind"] == "shard":
        return GLASS
    if b["kind"] == "concrete":
        return NORMAL
    g, n = b["group"], b["name"]
    if g.startswith("fender") or g.startswith("susp"):
        return SHELL
    if g in ("grille", "intake", "vent") and b["kind"] == "plastic":
        if "slat" in n:
            return NEST
        if "web" in n or "mesh" in n:
            return INNER
        return SHELL
    return LAYERS.get(g, NORMAL)


def set_layers(o, which):
    o.rigid_body.collision_collections = [i in which for i in range(20)]


def phys_class(b):
    if b["kind"] == "shard":
        return "shard"
    if b["group"] == "bolt":
        return "bolt"
    if b["kind"] == "wheelpart" and b["name"].endswith("_tire"):
        return "wheel"
    if b["kind"] == "concrete":
        return "concrete"
    if b["kind"] in ("panel",):
        return "panel"
    if b["kind"] in ("piece", "plastic") or b["group"] in ("wire", "hose", "belt", "fanblade", "fanshroud", "duct", "airbox"):
        return "plastic"
    return "metal"


def wreck_boxes(veh):
    if veh == "sedan":
        B = [box_pts(-1.72, 1.00, -0.90, 0.90, 0.22, 0.95),
             np.array([(x, s * y, z) for x, y, z in ((0.97, 0.80, 0.95), (0.16, 0.56, 1.36), (-1.0, 0.56, 1.38), (-1.74, 0.72, 1.03), (-1.74, 0.80, 0.94)) for s in (1, -1)], float),
             box_pts(-2.40, -1.72, -0.88, 0.88, 0.35, 1.04),
             box_pts(1.00, 1.72, -0.55, 0.55, 0.150, 0.188)]
        for s in (1, -1):
            B.append(box_pts(1.03, 1.78, *sorted((s * 0.67, s * 0.87)), 0.725, 0.80))
    else:
        B = [box_pts(-0.66, 1.47, -1.0, 1.0, 0.62, 1.43),
             np.array([(x, s * y, z) for x, y, z in ((1.47, 0.92, 1.44), (0.92, 0.80, 1.97), (-0.54, 0.82, 2.05), (-0.66, 0.90, 1.44)) for s in (1, -1)], float),
             box_pts(-3.48, -0.74, -0.95, 0.95, 0.70, 0.875),
             box_pts(-0.84, -0.74, -1.0, 1.0, 0.87, 1.43), box_pts(-3.50, -3.42, -1.0, 1.0, 0.87, 1.43),
             box_pts(1.50, 2.45, -0.55, -0.43, 0.50, 0.62), box_pts(1.50, 2.45, 0.43, 0.55, 0.50, 0.62),
             box_pts(-3.4, 1.4, -0.55, 0.55, 0.52, 0.68)]
        for s in (1, -1):
            B.append(box_pts(-3.45, -0.76, *sorted((s * 0.92, s * 1.02)), 0.86, 1.43))
            B.append(box_pts(-2.85, -1.55, *sorted((s * 1.0, s * 1.22)), 0.70, 1.04))
            B.append(box_pts(1.55, 2.45, *sorted((s * 0.82, s * 1.0)), 1.08, 1.20))
    return B


def run(veh, plan, cells_dyn, cells_static, hubs, prior=None):
    t0 = time.time()
    sc = fresh_scene()
    W0, W1 = WINDOW[veh]
    nf = int(math.ceil((W1 - W0) * FS)) + 2
    sc.frame_start, sc.frame_end = 1, nf
    bpy.ops.rigidbody.world_add()
    rbw = sc.rigidbody_world
    rbw.substeps_per_frame = 2
    rbw.solver_iterations = 22
    rbw.use_split_impulse = True
    rbw.point_cache.frame_start, rbw.point_cache.frame_end = 1, nf

    def wf(w):
        return (w - W0) * FS + 1

    # ---- static world
    static = [box_pts(-40, BARRIER_T + 30, -20, 20, -2.0, 0.0)]
    static.append(box_pts(BARRIER_S, BARRIER_S + 1.30, LANE_S - BAR_HALF_S, LANE_S + BAR_HALF_S, 0.0, 1.75))
    fd, hw = 0.46, FRAC_HALF
    static.append(box_pts(BARRIER_T + fd, BARRIER_T + 1.30, LANE_T - BAR_HALF_T, LANE_T + BAR_HALF_T, 0.0, 1.75))
    static.append(box_pts(BARRIER_T, BARRIER_T + fd, LANE_T + hw, LANE_T + BAR_HALF_T, 0.0, 1.75))
    static.append(box_pts(BARRIER_T, BARRIER_T + fd, LANE_T - BAR_HALF_T, LANE_T - hw, 0.0, 1.75))
    static += [box_pts(-40, BARRIER_T + 30, 9.5, 10.5, 0, 4), box_pts(-40, BARRIER_T + 30, -10.5, -9.5, 0, 4), box_pts(BARRIER_T + 9, BARRIER_T + 10, -13, 13, 0, 4)]
    # lamp stands, high-speed cameras and guard rails are solid too
    for bx, ly in ((BARRIER_S, LANE_S), (BARRIER_T, LANE_T)):
        sg = 1 if ly > 0 else -1
        for dx, dy, hz in ((-1.2, 5.9, 3.1), (3.6, 3.6, 2.7), (-9.5, 5.6, 2.5)):
            static.append(box_pts(bx + dx - 0.05, bx + dx + 0.05, ly + sg * dy - 0.05, ly + sg * dy + 0.05, 0.0, hz - 0.3))
            static.append(box_pts(bx + dx - 0.45, bx + dx + 0.45, ly + sg * dy - 0.35, ly + sg * dy + 0.35, hz - 0.35, hz + 0.35))
        for dx, dy, hz in ((-4.8, 6.6, 1.15), (2.2, 4.9, 1.55)):
            static.append(box_pts(bx + dx - 0.14, bx + dx + 0.14, ly + sg * dy - 0.14, ly + sg * dy + 0.14, 0.0, hz + 0.12))
    xr_end = max(BARRIER_S, BARRIER_T) - 14
    for sg in (1, -1):
        static.append(box_pts(-12.0, xr_end, sg * 7.1 - 0.04, sg * 7.1 + 0.04, 0.55, 1.02))
    if veh == "sedan":
        # soft lane limit: stops rolling sedan debris from straying into the truck's path
        static.append(box_pts(80.0, BARRIER_S, -0.86, -0.78, 0.0, 0.30))
        static.append(box_pts(BARRIER_T - 0.02, BARRIER_T + 0.4, LANE_T - hw, LANE_T + hw, 0.0, 1.75))
    objs = []
    for i, pts in enumerate(static):
        c = (pts.min(0) + pts.max(0)) / 2
        o = hull_obj(sc, "static%d" % i, pts - c)
        o.location = c.tolist()
        objs.append(o)
    for name, d in cells_static.items():
        c = (d["v"].min(0) + d["v"].max(0)) / 2
        o = hull_obj(sc, "st_" + name, shrink(hull_points(d["v"] - c), 0.006))
        o.location = c.tolist()
        objs.append(o)
    add_rigid(objs, "PASSIVE")
    for o in objs:
        o.rigid_body.collision_shape = "CONVEX_HULL"
        o.rigid_body.use_margin = True
        o.rigid_body.collision_margin = 0.0015
        o.rigid_body.friction = 0.75
        o.rigid_body.restitution = 1.0
        set_layers(o, ALL_LAYERS)

    # ---- kinematic wreck structure and attached wheels
    kin = []
    key_ws = [W0] + list(np.arange(MO.VEH[veh]["hit"], min(MO.VEH[veh]["hit"] + 3.2, W1), 4.0 / FS))
    if veh == "truck":
        pass
    for i, pts in enumerate(wreck_boxes(veh)):
        c = (pts.min(0) + pts.max(0)) / 2
        o = hull_obj(sc, "wreck%d" % i, pts - c)
        locs, quats = [], []
        for w in key_ws:
            Mb = MO.body_matrix(veh, float(w))
            locs.append(tuple(Mb @ Vector(c.tolist())))
            quats.append(tuple(Mb.to_quaternion()))
        set_keys(o, [wf(w) for w in key_ws], locs, quats)
        kin.append(o)
    off = RL.WHEEL_OFF[veh]["hub"]
    for hname, hp in hubs.items():
        if hname == off:
            continue
        rad_ = MO.VEH[veh]["wheel_r"]
        ang = np.linspace(0, 2 * math.pi, 33)[:-1]
        pts = np.array([(rad_ * math.cos(a), s, rad_ * math.sin(a)) for a in ang for s in (-0.128, 0.128)])
        o = hull_obj(sc, "kwheel_" + hname, pts)
        locs, quats = [], []
        for w in key_ws:
            Mh = MO.hub_matrix(veh, float(w), tuple(hp))
            locs.append(tuple(Mh.translation))
            quats.append(tuple(Mh.to_quaternion()))
        set_keys(o, [wf(w) for w in key_ws], locs, quats)
        kin.append(o)
    add_rigid(kin, "PASSIVE")
    for o in kin:
        rb = o.rigid_body
        rb.collision_shape = "CONVEX_HULL"
        rb.use_margin = True
        rb.collision_margin = 0.0015
        rb.kinematic = True
        rb.friction = 0.6
        rb.restitution = 0.7
        set_layers(o, (1, 2, 3, 4) if o.name.startswith("kwheel") else ALL_LAYERS)

    # ---- break-away bodies
    dyn = []
    for i, b in enumerate(plan):
        dyn.append(hull_obj(sc, "b%04d" % i, b["hull"]))
    # concrete cells that break free
    for b in cells_dyn:
        b["_obj"] = hull_obj(sc, "c_" + b["name"], b["hull"])
    prior_objs = []
    if prior:
        for i, b in enumerate(prior):
            o = hull_obj(sc, "p%04d" % i, b["hull"])
            o.location = b["final_p"]
            o.rotation_quaternion = b["final_q"]
            prior_objs.append(o)
    allb = plan + cells_dyn
    objs = dyn + [b["_obj"] for b in cells_dyn]
    add_rigid(objs + prior_objs, "ACTIVE")
    for b, o in zip(allb, objs):
        rb = o.rigid_body
        fr, re, ld, ad = PHYS[phys_class(b)]
        rb.collision_shape = "CONVEX_HULL"
        rb.use_margin = True
        rb.collision_margin = 0.0012
        rb.mass = max(0.03, b["mass"])
        if b.get("target") is not None:
            ld, ad = max(ld, 0.34), max(ad, 0.16)
        rb.friction, rb.restitution, rb.linear_damping, rb.angular_damping = fr, re, ld, ad
        set_layers(o, layers(b))
        rb.use_deactivation = True
        rb.deactivate_linear_velocity = 0.06
        rb.deactivate_angular_velocity = 0.12
        # ballistic lead-in while kinematic, then Bullet takes over with the same velocity
        frames, locs, quats = [], [], []
        if b["kind"] == "concrete":
            f_s = max(1, int(round(wf(b["w_r"]))))
            base_p, base_q = np.array(b["p0"], float), Quaternion(b["q0"])
            frames.append(1)
            locs.append(tuple(base_p))
            quats.append(tuple(base_q))
        else:
            f_s = max(1, int(round(wf(b["w_r"]))))
            spin = b.get("spin_q")
            ride = sorted(set(list(range(1, f_s, 6)) + [f_s]))
            for f in ride:
                w = W0 + (f - 1) / FS
                Mb = MO.body_matrix(veh, w)
                pos = np.array(Mb @ Vector(b["cl"].tolist())) + np.array((0.0, 0.0, b["lift"]))
                q = Mb.to_quaternion()
                if spin is not None:
                    q = q @ spin
                frames.append(f)
                locs.append(tuple(pos))
                quats.append(tuple(q))
            base_p, base_q = np.array(locs[-1], float), Quaternion(quats[-1])
        f_dyn = max(f_s + 3, f_s + int(round(b["ghost"] * FS)))
        b["f_dyn"], b["f_s"], b["base_p"], b["base_q"] = f_dyn, f_s, base_p, tuple(base_q)
        for f in range(f_s, f_dyn):
            pos, q = launch(b, (f - f_s) / FS)
            if f == f_s and frames and frames[-1] == f_s:
                continue
            frames.append(f)
            locs.append(tuple(pos))
            quats.append(tuple(q))
        set_keys(o, frames, locs, quats)
        rb.kinematic = True
        rb.keyframe_insert("kinematic", frame=1)
        rb.keyframe_insert("kinematic", frame=b["f_dyn"] - 1)
        rb.kinematic = False
        rb.keyframe_insert("kinematic", frame=b["f_dyn"])
    for b, o in zip(prior or [], prior_objs):
        rb = o.rigid_body
        fr, re, ld, ad = PHYS[phys_class(b)]
        rb.collision_shape = "CONVEX_HULL"
        rb.use_margin = True
        rb.collision_margin = 0.0012
        rb.mass = max(0.03, b["mass"])
        rb.friction, rb.restitution, rb.linear_damping, rb.angular_damping = fr, re, ld, ad
        set_layers(o, layers(b))
        rb.use_deactivation = True
        rb.use_start_deactivated = True
        rb.deactivate_linear_velocity = 0.10
        rb.deactivate_angular_velocity = 0.2
    print(veh, "scene ready:", len(allb), "bodies,", len(prior_objs), "resting from before,", nf, "frames,", round(time.time() - t0, 1), "s", flush=True)

    # ---- step and record
    recobjs = objs + prior_objs
    rec = np.full((nf, len(recobjs), 7), np.nan, np.float32)
    fdyn = np.array([b["f_dyn"] for b in allb] + [1] * len(prior_objs))
    fstart = np.array([b["f_s"] for b in allb] + [1] * len(prior_objs))
    t1 = time.time()
    for f in range(1, nf + 1):
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        live = np.nonzero(fdyn <= f)[0]
        for i in live:
            m = recobjs[i].evaluated_get(dg).matrix_world
            t = m.translation
            q = m.to_quaternion()
            rec[f - 1, i] = (t.x, t.y, t.z, q.w, q.x, q.y, q.z)
        if f % 600 == 0:
            print("  frame", f, "/", nf, "live", len(live), "elapsed", round(time.time() - t1, 1), flush=True)
    # fill the kinematic launch stretch analytically
    for i, b in enumerate(allb):
        for f in range(b["f_s"], min(b["f_dyn"], nf + 1)):
            pos, q = launch(b, (f - b["f_s"]) / FS)
            rec[f - 1, i] = (*pos, q.w, q.x, q.y, q.z)
        b["f_first"] = b["f_s"]
    for b in cells_dyn:
        b.pop("_obj", None)
    return rec, nf, W0


def offenders(plan, rec):
    out = []
    for i, b in enumerate(plan):
        a = rec[:, i]
        v = a[~np.isnan(a[:, 0])]
        if len(v) < 6:
            continue
        sp = np.linalg.norm(np.diff(v[:, :3], axis=0), axis=1) * FS
        limit = max(15.0, np.linalg.norm(b["v0"]) * 1.6 + 4.0)
        if v[:, 2].min() < -0.04 or sp.max() > limit:
            out.append(i)
    return out


def diagnose(veh, plan, rec, W0, bad, limit=24):
    rows = []
    for i in bad:
        b = plan[i]
        a = rec[:, i]
        ok = np.nonzero(~np.isnan(a[:, 0]))[0]
        v = a[ok, :3]
        sp = np.linalg.norm(np.diff(v, axis=0), axis=1) * FS
        lim = max(15.0, np.linalg.norm(b["v0"]) * 1.6 + 4.0)
        first = int(np.argmax(sp > lim)) if (sp > lim).any() else int(np.argmin(v[:, 2]))
        k = ok[first]
        dt = (k + 1 - b["f_dyn"]) / FS * 1000
        pos = a[k, :3]
        near = []
        for j, o in enumerate(plan):
            if j == i or math.isnan(rec[k, j, 0]):
                continue
            d = float(np.linalg.norm(rec[k, j, :3] - pos))
            if d < 0.16:
                near.append((round(d, 2), o["name"]))
        rows.append((round(float(sp.max())), b["name"], "ms_after_handover=%.0f" % dt, "ghost_ms=%.0f" % (b["ghost"] * 1000),
                     "pos=", [round(float(x), 2) for x in (pos - np.array((MO.VEH[veh]["barrier"], MO.VEH[veh]["lane"], 0)))], sorted(near)[:3]))
    for r in sorted(rows, key=lambda t: -t[0])[:limit]:
        print("   DIAG", r, flush=True)
    t = np.array([float(r[2].split("=")[1]) for r in rows])
    if len(t):
        print("   DIAG spikes within 10 ms of handover: %d of %d" % (int((t < 10).sum()), len(t)))


def run_repaired(veh, plan, geom, cells_dyn, cells_static, hubs, prior, passes=None):
    passes = passes or args.passes
    """Simulate, then give any part the solver threw a softer start and simulate again."""
    best = None
    for p in range(passes):
        rec, nf, W0 = run(veh, plan, cells_dyn, cells_static, hubs, prior=prior)
        bad = offenders(plan, rec[:, :len(plan)])
        print(veh, "pass", p + 1, "offenders:", len(bad), [plan[i]["name"] for i in bad[:10]], flush=True)
        if args.diag:
            diagnose(veh, plan, rec[:, :len(plan)], W0, bad)
        if best is None or len(bad) < best[0]:
            best = (len(bad), rec, nf, W0, [dict(ghost=b["ghost"], f_first=b["f_first"], hull=b["hull"], v0=b["v0"]) for b in plan])
        if len(bad) == 0 or p == passes - 1:
            break
        for i in bad:
            b = plan[i]
            b["strikes"] = b.get("strikes", 0) + 1
            b["extra_ghost"] = 0.010 * b["strikes"]
            h = b["hull"]
            c = (h.max(0) + h.min(0)) / 2
            b["hull"] = c + (h - c) * 0.86
            if b["strikes"] >= 2:
                b["v0"] = b["v0"] + np.array((0.0, 0.0, 0.35))
        ghost_phase(veh, geom, plan)
    _, rec, nf, W0, state = best
    for b, s_ in zip(plan, state):
        b.update(s_)
    return rec, nf, W0


def settle_filter(rec):
    """Freeze bodies that have come to rest (removes solver shimmer) and keep quaternions continuous."""
    nf, nb, _ = rec.shape
    for i in range(nb):
        a = rec[:, i]
        valid = np.nonzero(~np.isnan(a[:, 0]))[0]
        if len(valid) < 2:
            continue
        s, e = valid[0], valid[-1] + 1
        q = a[s:e, 3:7]
        dots = np.sum(q[1:] * q[:-1], axis=1)
        sign = np.cumprod(np.where(dots < 0, -1.0, 1.0))
        q[1:] *= sign[:, None]
        p = a[s:e, 0:3]
        n = len(p)
        step = 48
        if n < step * 3:
            continue
        move = np.linalg.norm(p[step:] - p[:-step], axis=1) + np.linalg.norm(q[step:] - q[:-step], axis=1) * 0.15
        calm = move < 0.004
        idx = None
        run_len = 0
        for k, c in enumerate(calm):
            run_len = run_len + 1 if c else 0
            if run_len >= 96:
                if np.linalg.norm(p[k:] - p[k], axis=1).max() < 0.03:
                    idx = k
                    break
                run_len = 0
        if idx is not None:
            p[idx:] = p[idx]
            q[idx:] = q[idx]
    return rec


def report(veh, plan, rec, W0):
    nf = rec.shape[0]
    bad_low, fast, lane, far = [], [], [], []
    for i, b in enumerate(plan):
        a = rec[:, i]
        v = a[~np.isnan(a[:, 0])]
        if len(v) < 10:
            continue
        if v[:, 2].min() < -0.03:
            bad_low.append((b["name"], round(float(v[:, 2].min()), 3)))
        sp = np.linalg.norm(np.diff(v[:, :3], axis=0), axis=1) * FS
        if sp.max() > 16:
            fast.append((b["name"], round(float(sp.max()), 1)))
        fin = v[-1, :3]
        if veh == "sedan" and fin[1] < -0.78:
            lane.append((b["name"], round(float(fin[1]), 2)))
        if abs(fin[1]) > 9 or fin[0] < MO.VEH[veh]["barrier"] - 22:
            far.append((b["name"], [round(float(x), 1) for x in fin]))
    print("REPORT", veh, "bodies", len(plan))
    print("  below floor:", len(bad_low), bad_low[:8])
    print("  faster than 16 m/s:", len(fast), sorted(fast, key=lambda t: -t[1])[:12])
    print("  ended in truck lane:", len(lane), lane[:8])
    print("  flew far:", len(far), far[:8])


def main():
    geom, cells, hubs = extract_geometry()
    plans = {}
    for veh in ("sedan", "truck"):
        plan = RL.plan(veh, geom[veh])
        prepare(veh, geom[veh], plan)
        plans[veh] = plan
        print(veh, "break-away bodies:", len(plan), "ghosted:", sum(1 for b in plan if b["ghost"] > 0.004))
    # ---- concrete: which cells let go, and how
    rng = np.random.default_rng(99)
    dyn_cells, static_cells = [], {}
    hit_w = W_TRUCK_HIT
    for name, d in sorted(cells.items()):
        cx, cy, cz = d["cell_c"]
        dist = math.hypot((cy - LANE_T) / 1.12, (cz - 0.98) / 0.78) + (cx - BARRIER_T) * 1.7 + rng.uniform(-0.16, 0.16)
        top = cz > 1.45 and abs(cy - LANE_T) < 1.0 and cx - BARRIER_T < 0.3
        if dist < 1.02 or top:
            c = (d["v"].min(0) + d["v"].max(0)) / 2
            radial = np.array((0.0, cy - LANE_T, cz - 0.75))
            radial /= np.linalg.norm(radial) + 1e-6
            k = max(0.0, 1.15 - dist)
            v = np.array((-rng.uniform(0.15, 1.3) * (0.5 + k), 0, 0)) + radial * rng.uniform(1.0, 4.6) * (0.35 + k) * np.array((1.0, 0.8, 1.0))
            v[2] += rng.uniform(0.6, 3.6) * k
            if abs(cy - LANE_T) < 1.05 and cz < 1.35:
                # directly in front of the truck: thrown up and out, not into the grille
                v[0] *= 0.25
                v[2] += rng.uniform(0.8, 2.4)
                v[1] += math.copysign(rng.uniform(1.0, 2.8), cy - LANE_T + 1e-3)
            t_video = V_TRUCK_HIT + 0.015 + max(0.0, dist) * 0.10 + rng.uniform(0, 0.05)
            hp = shrink(hull_points(d["v"] - c), 0.008)
            rel = d["v"] - c
            dyn_cells.append(dict(name=name, kind="concrete", group="cell", followers=[], mass=d["mass"], w_r=float(world_time(t_video)), t=t_video,
                                  p0=c.copy(), q0=np.array((1.0, 0, 0, 0)), v0=v, om=rng.normal(0, 3.2, 3), hull=hp, half=(rel.max(0) - rel.min(0)) / 2, cl=c, ghost=0.0))
        else:
            static_cells[name] = d
    print("concrete cells released:", len(dyn_cells), "static:", len(static_cells))
    results = {}
    if args.only in ("", "sedan"):
        rec, nf, W0 = run_repaired("sedan", plans["sedan"], geom["sedan"], [], {}, hubs["sedan"], None)
        rec = settle_filter(rec)
        report("sedan", plans["sedan"], rec, W0)
        np.savez_compressed(os.path.join(BUILD, "sim_sedan.npz"), rec=rec, W0=W0, FS=FS, names=np.array([b["name"] for b in plans["sedan"]]),
                            f_first=np.array([b["f_first"] for b in plans["sedan"]]))
    else:
        z = np.load(os.path.join(BUILD, "sim_sedan.npz"))
        rec = z["rec"]
        for i, b in enumerate(plans["sedan"]):
            b["f_first"] = int(z["f_first"][i])
    for i, b in enumerate(plans["sedan"]):
        a = rec[:, i]
        v = a[~np.isnan(a[:, 0])]
        b["final_p"] = tuple(float(x) for x in v[-1, :3]) if len(v) else (0, 0, -5)
        b["final_q"] = tuple(float(x) for x in v[-1, 3:7]) if len(v) else (1, 0, 0, 0)
    # the truck sweeps y in [LANE_T - 1.30, LANE_T + 1.30] on its way in; anything resting there is moved to the lane edge
    edge = LANE_T + 1.36
    moved_aside = 0
    rng_ = np.random.default_rng(5)
    for b in plans["sedan"]:
        x, y, z = b["final_p"]
        reach = float(np.linalg.norm(b["hull"], axis=1).max())
        b["nudge"] = None
        if y - reach < edge and y > LANE_T - 2.6 and x < BARRIER_T - 3.5 and x > BARRIER_S - 30:
            ny = edge + reach + float(rng_.uniform(0.0, 0.35))
            b["final_p"] = (x, ny, z)
            b["nudge"] = (b["final_p"], b["final_q"])
            moved_aside += 1
    print("sedan debris moved out of the truck's path at the cut:", moved_aside)
    if args.only in ("", "truck"):
        rec_t, nf, W0 = run_repaired("truck", plans["truck"], geom["truck"], dyn_cells, static_cells, hubs["truck"], plans["sedan"])
        rec_t = settle_filter(rec_t)
        report("truck", plans["truck"], rec_t, W0)
        nt, nc, ns = len(plans["truck"]), len(dyn_cells), len(plans["sedan"])
        np.savez_compressed(os.path.join(BUILD, "sim_truck.npz"), rec=rec_t[:, :nt + nc], prior=rec_t[:, nt + nc:], prior_names=np.array([b["name"] for b in plans["sedan"]]), W0=W0, FS=FS,
                            names=np.array([b["name"] for b in plans["truck"]] + [b["name"] for b in dyn_cells]),
                            f_first=np.array([b["f_first"] for b in plans["truck"]] + [b["f_first"] for b in dyn_cells]))
        moved = 0
        for i in range(ns):
            a = rec_t[:, nt + nc + i, :3]
            v = a[~np.isnan(a[:, 0])]
            if len(v) > 1 and np.linalg.norm(v - v[0], axis=1).max() > 0.05:
                moved += 1
        print("sedan debris disturbed by the truck crash:", moved)
    slim = {k: [{kk: b.get(kk) for kk in ("name", "followers", "t", "w_r", "cl", "p0", "q0", "kind", "group", "mass", "meshes", "v0", "nudge")} for b in v] for k, v in plans.items()}
    slim["cells"] = [{kk: b[kk] for kk in ("name", "t", "w_r", "cl", "mass", "v0")} for b in dyn_cells]
    slim["sidewin"] = {veh: {side: geom[veh]["%s_sidewin_f_%s" % (veh[0], side)]["v"].astype(np.float32) for side in ("l", "r")} for veh in ("sedan", "truck")}
    with open(os.path.join(BUILD, "plan.pkl"), "wb") as fh:
        pickle.dump(slim, fh)
    print("SIM DONE")


main()
