"""Cloth sim of one garment against the moving body -> tmp/sim_NAME.npy (frames, verts, 3) float32 world.
  python tools/q.py cpu --max 3000 -- blender -b -Y --factory-startup --python work/BODY/cloth_sim.py -- jeans [last_frame]"""
import bpy, sys, os, numpy as np, time
HERE = os.path.dirname(os.path.abspath(__file__)); TMP = HERE + "/tmp"; av = sys.argv[sys.argv.index("--") + 1:]; name = av[0]; p = np.load(HERE + "/patterns.npz"); PRE = int(np.load(HERE + "/sim_pose.npz")["PRE"]); NF = PRE + 1800; last = min(NF, PRE + int(av[1]) if len(av) > 1 else NF)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.frame_start, sc.frame_end = 0, NF - 1; sc.render.fps = 30
def mesh(n, f):
    z = np.load(f"{TMP}/{f}.npz"); me = bpy.data.meshes.new(n); me.from_pydata(z["v"].tolist(), [], z["f"].tolist()); me.update(); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); m = o.modifiers.new("cache", "MESH_CACHE"); m.cache_format = "PC2"; m.filepath = f"{TMP}/{f}.pc2"; m.frame_start = 0; m.interpolation = "LINEAR"; m.deform_mode = "OVERWRITE"; return o, z["v"]
col, _ = mesh("col", dict(jeans="body_legs", torso="body_trunk", sleeves="body_arms")[name]); col.modifiers.new("c", "COLLISION"); c = col.collision; c.thickness_outer = dict(jeans=.004, torso=.004, sleeves=.0015)[name]; c.thickness_inner = .05; c.cloth_friction = dict(jeans=12, torso=6, sleeves=5)[name]; c.damping = .5; c.use_culling = True; c.use_normal = False
ob, v = mesh("cloth", name); n = len(v); h = .0112
if name == "jeans":
    r = p["jeans_rows"]; pin = np.clip((5 - r) / 4, 0, 1) * np.interp(v[:, 1], [-.06, .03], [.12, 1.]); ic = int(p["jeans_ic"]); rest = v.copy(); k = v[:, 2] < .80; zz = v[:, 2]; rest[:, 2] = np.where(k, .80 - (.80 - zz) * 1.045, zz)   # 3.5 cm extra length stacks on the shoe
    S = dict(mass=.55, tension=60, comp=60, shear=30, bend=7., damp=8, bdamp=.6, air=1.0)
elif name == "torso":
    r = p["torso_rows"]; pin = np.clip((r - 47) / 8, 0, 1); rest = v.copy(); S = dict(mass=.35, tension=18, comp=18, shear=8, bend=.35, damp=5, bdamp=.4, air=1.0)
else:
    r = np.tile(p["sleeve_rows"], 2); s = np.tile(p["sleeve_s"], 2); pin = np.maximum(np.clip((7 - r) / 5, 0, 1), .75 * np.clip((s + .095) / .03, 0, 1)); rest = v.copy(); S = dict(mass=.35, tension=18, comp=18, shear=8, bend=.35, damp=5, bdamp=.4, air=1.0)
    n1 = n // 2; g = p["sleeve_v"]; ax0 = g[r[:n1] == 0].mean(0); st = 1.10
    cen = np.stack([g[p["sleeve_rows"] == i].mean(0) for i in range(p["sleeve_rows"].max() + 1)]); cum = np.cumsum(np.diff(cen, axis=0, prepend=cen[:1]) * np.where(np.arange(len(cen)) < len(cen) - 9, st, 1.)[:, None], 0); rr = p["sleeve_rows"]; q = g - cen[rr] + cen[0] + cum[rr]; rest = np.concatenate((q, q * np.array([-1, 1, 1])))   # 10% extra length: bunches at elbow and above the cuff
ob.shape_key_add(name="Basis"); sk = ob.shape_key_add(name="rest", from_mix=False); sk.data.foreach_set("co", rest.astype(np.float32).ravel()); sk.value = 0
vg = ob.vertex_groups.new(name="pin")
for x in np.unique(np.round(pin, 2)):
    if x > 0: vg.add(np.nonzero(np.round(pin, 2) == x)[0].tolist(), float(x), "REPLACE")
hemw = dict(jeans=lambda: np.clip((p["jeans_rows"] - (p["jeans_rows"].max() - 2)), 0, 1), torso=lambda: np.clip((6 - p["torso_rows"]) / 2, 0, 1), sleeves=lambda: np.clip((s + .070) / .006, 0, 1))[name](); sg = ob.vertex_groups.new(name="stiffgrp"); sg.add(np.nonzero(hemw > .01)[0].tolist(), 1., "REPLACE")   # ribs and hems are stiffer
m = ob.modifiers.new("cloth", "CLOTH"); s = m.settings; s.quality = 9; s.mass = S["mass"]; s.air_damping = S["air"]; s.tension_stiffness = s.tension_stiffness_max = S["tension"]; s.compression_stiffness = s.compression_stiffness_max = S["comp"]; s.shear_stiffness = s.shear_stiffness_max = S["shear"]; s.bending_model = "ANGULAR"; s.bending_stiffness = s.bending_stiffness_max = S["bend"]; s.tension_damping = s.compression_damping = S["damp"]; s.shear_damping = S["damp"]; s.bending_damping = S["bdamp"]; s.vertex_group_mass = "pin"; s.vertex_group_bending = "stiffgrp"; s.bending_stiffness_max = S["bend"] * (4 if name == "jeans" else 12); s.vertex_group_structural_stiffness = "stiffgrp"; s.tension_stiffness_max = s.compression_stiffness_max = S["tension"] * 1.6; s.pin_stiffness = 6; s.rest_shape_key = ob.data.shape_keys.key_blocks["rest"]
k = m.collision_settings; k.use_collision = True; k.collision_quality = 4; k.distance_min = .003 if name != "sleeves" else .001; k.use_self_collision = False; k.self_distance_min = .004; k.self_friction = 5; m.point_cache.frame_start = 0; m.point_cache.frame_end = NF - 1
out = np.lib.format.open_memmap(f"{TMP}/sim_{name}.npy", "w+", np.float32, (last, n, 3)); t0 = time.time(); buf = np.empty(n * 3, np.float32); e = np.array([tuple(x.vertices) for x in ob.data.edges]); L0 = np.linalg.norm(rest[e[:, 0]] - rest[e[:, 1]], axis=1)
for f in range(last):
    sc.frame_set(f); o = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); o.data.vertices.foreach_get("co", buf); out[f] = buf.reshape(-1, 3)
    if f % 100 == 0 or f == last - 1: x = out[f]; L = np.linalg.norm(x[e[:, 0]] - x[e[:, 1]], axis=1) / L0; print("sim", name, f - PRE + 1, round(time.time() - t0, 1), "s  stretch p50/p99/max", np.percentile(L, [50, 99, 100]).round(2), "z", x[:, 2].min().round(3), flush=True)
out.flush(); print("DONE", name, last, round(time.time() - t0, 1), "s")
