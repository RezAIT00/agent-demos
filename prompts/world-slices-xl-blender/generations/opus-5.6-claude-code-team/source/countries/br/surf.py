"""Surf stance for the riders, posed on the Rocketbox skeleton (MIT) with the baked weights of agent 6. poses() is plain numpy, rider() needs Blender.
python -X utf8 countries/br/surf.py  -> checks the pose and writes cache/surf_<avatar>.npy"""
import os, sys, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); R_ = os.path.dirname(os.path.dirname(H)); sys.path.insert(0, os.path.join(R_, "flight", "people"))
N, LOOP = 12, 72
nz = lambda v: v / np.linalg.norm(v)


def align(a, b):
    a, b = nz(a), nz(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c + 1e-9)


def poses(av="Sports_Male_01", scale=.98):
    """(N, V, 3): body frame, chest to +Y, nose of the board to +X. Low, knees bent, arms out, looking down the line."""
    fn = os.path.join(H, "cache", f"surf_{av}.npy")
    if os.path.exists(fn) and os.path.getmtime(fn) > os.path.getmtime(__file__): return np.load(fn)
    import skin as sk
    A = sk.load(av)
    def mod(B, M, par):
        for i in range(len(M)):
            ph = 2 * np.pi * i / N; s, c = np.sin(ph), np.cos(ph); m = M[i:i + 1]
            J = lambda n: m[0, B[n], :3, 3].copy()
            def turn(n, R, skip=()): sk.rotate_branch(m, par, B[n], R[None], m[:, B[n], :3, 3].copy(), [B[k] for k in skip])
            foot0 = {q: m[0, B[q + " Foot"], :3, :3].copy() for q in "LR"}; ank = J("L Foot")[2]
            m[0, :, 2, 3] += .70 + .035 * s - J("Pelvis")[2]; m[0, :, :2, 3] += np.array([.02 * c, -.16 + .02 * s]) - J("Pelvis")[:2]
            turn("Pelvis", sk.rot("z", np.radians(-14))[0], ())
            for b, a in (("Spine", 11), ("Spine1", 11), ("Spine2", 8)): turn(b, sk.rot("z", np.radians(-9 - 3 * s))[0] @ sk.rot("x", np.radians(-a - 1.5 * c))[0] @ sk.rot("y", np.radians(2.5 * s))[0], ("L Thigh", "R Thigh"))
            turn("Neck", sk.rot("z", np.radians(-22))[0] @ sk.rot("x", np.radians(16))[0]); turn("Head", sk.rot("z", np.radians(-20))[0] @ sk.rot("x", np.radians(10))[0])
            for q, sx, yaw in (("R", 1, -48), ("L", -1, 12)):
                h, t = J(q + " Thigh"), np.array([sx * .43, -.02 + .06 * sx, ank]); l1, l2 = np.linalg.norm(J(q + " Calf") - h), np.linalg.norm(J(q + " Foot") - J(q + " Calf"))
                d = t - h; L = min(np.linalg.norm(d), (l1 + l2) * .995); u = nz(d); a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); r = np.sqrt(max(l1 * l1 - a * a, 0)); pole = np.array([sx * .55, 1., .15]); pole = nz(pole - u * (pole @ u)); k = h + u * a + pole * r
                turn(q + " Thigh", align(J(q + " Calf") - h, k - h)); turn(q + " Calf", align(J(q + " Foot") - J(q + " Calf"), h + u * L - J(q + " Calf")))
                turn(q + " Foot", sk.rot("z", np.radians(yaw))[0] @ foot0[q] @ np.linalg.inv(m[0, B[q + " Foot"], :3, :3]))
            for q, up, lo in (("R", (.92, .30, -.22 + .10 * s), (.95, .38, .16 + .14 * s)), ("L", (-.86, .10, -.12 - .12 * s), (-.62, .62, .30 - .10 * c))):
                turn(q + " UpperArm", align(J(q + " Forearm") - J(q + " UpperArm"), np.array(up))); turn(q + " Forearm", align(J(q + " Hand") - J(q + " Forearm"), np.array(lo)))
        return M
    V = sk.deform(A["co"], A["w"], sk.pose_mats(av, "m_idle_neutral_01", np.full(N, 40.), mod)); u = np.unique(A["tri"]); V = V[:, u] * scale; V[..., 2] -= np.median(V[..., 2].min(1))
    os.makedirs(os.path.dirname(fn), exist_ok=True); np.save(fn, V.astype(np.float32)); return V.astype(np.float32)


def rider(name, person, variant, coll, phase=0.0, mirror=False, av="Sports_Male_01"):
    """Local copy of a people.blend person with a new action "surf": blended between poses by the same player node group, so it is smooth at any fraction of a frame."""
    import bpy, people as pp
    src = pp._get("objects", f"ppl_{person}_stand_{variant}_L0"); V = poses(av).copy()
    o = src.copy(); o.name = name; o.data = src.data.copy(); o.data.name = name; me = o.data; assert len(me.vertices) == V.shape[1], (len(me.vertices), V.shape)
    if mirror: V[..., 0] *= -1
    for a in [a.name for a in me.attributes if a.data_type == "FLOAT_VECTOR" and a.name.rsplit("_", 1)[-1].isdigit()]: me.attributes.remove(me.attributes[a])
    for i, v in enumerate(V): me.attributes.new(f"surf_{i}", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", v.ravel())
    me.vertices.foreach_set("co", V[0].ravel())
    if mirror: me.flip_normals()
    md = o.modifiers[0]; ids = {s.name: s.identifier for s in md.node_group.interface.items_tree if getattr(s, "in_out", "") == "INPUT"}
    for k, v in (("Action", "surf"), ("Loop", float(LOOP)), ("Poses", float(N)), ("Phase", float(phase))): getattr(md.properties.inputs, ids[k]).value = v
    coll.objects.link(o); return o


if __name__ == "__main__":
    V = poses(); print("poses", V.shape, "height", (V[..., 2].max(1) - V[..., 2].min(1)).round(2), "x", V[..., 0].min().round(2), V[..., 0].max().round(2), "y", V[..., 1].min().round(2), V[..., 1].max().round(2))
    import skin as sk; A = sk.load("Sports_Male_01"); u = np.unique(A["tri"]); T = np.searchsorted(u, A["tri"])
    from PIL import Image, ImageDraw                                                   # quick shaded look from two sides
    im = Image.new("RGB", (1500, 520), (190, 215, 230)); dr = ImageDraw.Draw(im)
    for j, (i, e) in enumerate(((0, (0, 1)), (3, (0, 1)), (0, (1, 0)), (0, (0, -1)))):
        v = V[i]; e = np.array([*e, 0.]); rt = np.array([-e[1], e[0], 0]); s = np.stack([190 + j * 370 + v @ rt * 230, 470 - v[:, 2] * 230], 1); dp = v @ e; t = v[T]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        for k in np.argsort(dp[T].mean(1)):
            if n[k] @ e > 0: c = int(60 + 170 * max(0, n[k] @ nz(e + rt * .5 + np.array([0, 0, .8])))); dr.polygon([tuple(s[a]) for a in T[k]], fill=(c, int(c * .85), int(c * .75)))
    im.save(os.path.join(H, "stills", "_surf_pose.png"))
