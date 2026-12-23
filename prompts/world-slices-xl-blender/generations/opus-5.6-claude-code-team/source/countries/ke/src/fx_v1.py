"""water splashes, dust and small wild things for the river crossing"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
def splash(c, N=44, seed=0):
    """N poses of a burst thrown up by a hoof: a ragged crown plus flying drops (ballistic)"""
    g = np.random.default_rng(seed); pc = coll("pose_splash", c); pc.use_fake_user = True; n = mat("ke_splash"); n.out(n.mixs(.5, n.bsdf((.50, .42, .32), .12, spec=.8), n.shader("BsdfTransparent", Color=(.95, .93, .9)))); m = bpy.data.materials["ke_splash"]
    k = 900; a = g.uniform(0, 6.28, k); up = 1.0 + 4.6*g.random(k)**1.7; out = g.uniform(.2, 2.6, k)*(1 - .1*up); fw = g.uniform(-.5, 2.0, k); t0 = g.uniform(-.12, .10, k); s = .004 + .011*g.random(k)**4; ico = np.array([(0, 0, 1), (.94, 0, -.33), (-.47, .82, -.33), (-.47, -.82, -.33)]); F0 = np.array([(0, 1, 2), (0, 2, 3), (0, 3, 1), (1, 3, 2)])
    oct_ = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float); F8 = np.array([(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)])
    for i in range(N):
        t = (i/N)*.95 + t0; P0 = np.stack([out*np.cos(a)*t, out*np.sin(a)*t + fw*t, up*t - 4.9*t*t], 1); vz = up - 9.8*t; ok = (t > 0) & (P0[:, 2] > -.02); P1, S1, vv = P0[ok], s[ok], np.stack([out*np.cos(a), out*np.sin(a) + fw, vz], 1)[ok]; d = vv/np.linalg.norm(vv, axis=1, keepdims=True); V = P1[:, None] + oct_[None]*S1[:, None, None]; V = V + (np.einsum("ij,kj->ik", d, oct_)[..., None]*d[:, None])*S1[:, None, None]*1.6; F = (F8[None] + 6*np.arange(len(P1))[:, None, None]).reshape(-1, 3)
        th = np.linspace(0, 2*np.pi, 41); h = 0*max(0, .75*math.sin(math.pi*min(1, i/N*1.5)))*(1 + .45*np.sin(th*7+seed) + .3*np.sin(th*13)); r = .15 + 1.0*i/N; lv = np.linspace(0, 1, 5); C = np.stack([(r + .28*lv[:, None]*(1 + i/N))*np.cos(th)[None], (r + .28*lv[:, None])*np.sin(th)[None] + .5*i/N, h[None]*lv[:, None]], -1); q = [(p*41+j, p*41+j+1, (p+1)*41+j+1, (p+1)*41+j) for p in range(4) for j in range(40) if math.sin(j*2.1 + p*1.7 + seed) > -.35 + .3*p*0 - (0 if p < 2 else -.45)]
        V2 = np.concatenate([V.reshape(-1, 3), C.reshape(-1, 3)]) if h.max() > .03 else V.reshape(-1, 3); Fs = [tuple(x) for x in F] + ([tuple(x + len(P1)*6 for x in y) for y in q] if h.max() > .03 else []); 
        if not Fs: V2 = np.array([(0, 0, -5), (.01, 0, -5), (0, .01, -5)]); Fs = [(0, 1, 2)]
        ob = mesh(f"splash_{i:02d}", V2, Fs, pc, [m]); 
    return pc
def dust(name, c, line, half, h, dens=.05, col=(.62, .45, .29), step=6.0, seed=0, drift=1.6):
    """low band of dust along a line: one closed ribbon with a soft procedural density, big steps so it stays cheap"""
    P_ = np.asarray(line, float); T = np.gradient(P_[:, :2], axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N_ = np.stack([T[:, 1], -T[:, 0]], 1); n = len(P_); R_ = []
    for w, z in ((-half, -.3), (half, -.3), (half, h), (-half, h)): R_.append(np.c_[P_[:, :2] + N_*w, P_[:, 2] + z])
    V = np.concatenate(R_); F = [(a*n+i, b*n+i, b*n+i+1, a*n+i+1) for i in range(n-1) for a, b in ((0, 1), (1, 2), (2, 3), (3, 0))] + [(0, 3*n, 2*n, n), (n-1, 2*n-1, 3*n-1, 4*n-1)]
    k = mat(name); p = k.pos(); fr = k.new("ShaderNodeValue"); d = fr.outputs[0].driver_add("default_value").driver; d.expression = "sin(frame*0.0034906585)*28"; q = k.v("ADD", p, k.comb(fr.outputs[0], k.mul(fr.outputs[0], -.35), k.mul(fr.outputs[0], .12))); a = k.noise(k.scale(q, (1, 1, 1.5)), .075, 4, .6); b = k.noise(q, .4, 3, .6); z = k.sep(p)[2]; f = k.mul(k.ss(k.add(k.mul(a, .7), k.mul(b, .3)), .44, .72), k.ss(z, float(P_[:, 2].mean()) + h, float(P_[:, 2].mean()) + .2))
    # fade at the borders of the ribbon with its own coordinates
    tex = k.attr("ed"); vo = k.new("ShaderNodeVolumePrincipled"); k.set(vo.inputs["Color"], col); k.set(vo.inputs["Density"], k.mul(f, dens)); k.set(vo.inputs["Anisotropy"], .45); o = k.new("ShaderNodeOutputMaterial"); k.set(o.inputs[1], vo.outputs[0]); m = bpy.data.materials[name]; m.cycles.volume_step_rate = step; ob = mesh(name, V, F, c, [m], smooth=False)
    import bmesh; bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); ob.visible_shadow = False; return ob
