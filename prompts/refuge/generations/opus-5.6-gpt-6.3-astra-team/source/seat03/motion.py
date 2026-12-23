"""motion quality in numbers: glides, pops, foot slip, tuft-to-beak gap. blender -b ... birds.blend --python motion.py"""
import sys; sys.path.insert(0, r"{{FOLDER}}/common")
import bpy, math, numpy as np
s = bpy.context.scene; R = {w: bpy.data.objects["BIRD_%s_rig" % w] for w in "AB"}; nc = bpy.data.objects["NEST_ctrl"]; tf = bpy.data.objects["TUFT"]
F = list(range(489, 721)); D = {w: {k: [] for k in ("head", "hp", "body", "bp", "fL", "fR", "beak")} for w in "AB"}; tu = []; crest = []
for f in F:
    s.frame_set(f); ni = nc.matrix_world.inverted(); tu.append(tf.matrix_world.translation.copy())
    for w, r in R.items():
        P = lambda b: r.matrix_world @ r.pose.bones[b].matrix
        D[w]["head"].append(P("head").to_quaternion()); D[w]["hp"].append(P("head").translation); D[w]["body"].append(P("body").to_quaternion()); D[w]["bp"].append(P("body").translation)
        D[w]["beak"].append(P("beak_tip").translation)
        for k in "LR": D[w]["f" + k].append(ni @ (r.matrix_world @ r.pose.bones["foot." + k].matrix).translation)
for w, land in (("A", 514), ("B", 580)):
    d = D[w]; i0 = F.index(land)
    ang = np.array([math.degrees(a.rotation_difference(b).angle) for a, b in zip(d["head"], d["head"][1:])]); ang = np.minimum(ang, 360 - ang)
    mv = np.array([(b - a).length * 1000 for a, b in zip(d["hp"], d["hp"][1:])]); a = ang[i0:]
    print(w, "head deg/frame: hold<1.2: %d%%  mid: %d%%  snap>7: %d%%  max %.0f" % (100 * (a < 1.2).mean(), 100 * ((a >= 1.2) & (a <= 7)).mean(), 100 * (a > 7).mean(), a.max()))
    run = 0; gl = []
    for i, v in enumerate(a):
        if 1.6 <= v <= 6: run += 1
        else:
            if run >= 5: gl.append((F[i0 + i - run], F[i0 + i]))
            run = 0
    print(w, "slow head turns 5+ frames (glide candidates):", gl)
    st = [F[i0 + i] for i in range(len(a)) if a[i] < 0.12 and mv[i0 + i] < 0.05]; print(w, "dead still frames:", st)
    acc = [(F[i + 1], round((d["bp"][i + 2] - 2 * d["bp"][i + 1] + d["bp"][i]).length * 1000, 1)) for i in range(i0, len(F) - 2)]; print(w, "largest body jolts mm/f2:", sorted(acc, key=lambda x: -x[1])[:8])
    for k in "LR":
        p = d["f" + k]; sl = [(F[i + 1], round((p[i + 1] - p[i]).length * 1000, 2)) for i in range(i0, len(F) - 1) if (p[i + 1] - p[i]).length > 0.0002]; print(w, "foot", k, "moves:", sl[:12])
gB = [(F[i], round((tu[i] - D["B"]["beak"][i]).length * 1000, 1)) for i in range(F.index(558), F.index(624), 6)]; gA = [(F[i], round((tu[i] - D["A"]["beak"][i]).length * 1000, 1)) for i in range(F.index(618), F.index(670), 2)]
print("tuft-B mm", gB); print("tuft-A mm", gA); print("beak gap A-B f616-628", [(f, round((D["A"]["beak"][F.index(f)] - D["B"]["beak"][F.index(f)]).length * 1000, 1)) for f in range(616, 629, 2)])
t = np.array([v[:] for v in tu[F.index(670):]]); print("tuft after f670 max move mm", round(float(np.abs(np.diff(t, axis=0)).max() * 1000), 2))
